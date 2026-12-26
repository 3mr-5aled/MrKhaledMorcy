import { db } from "@/lib/db";
import { getSupabaseClient, getSupabasePublicUrl } from "@/lib/supabase";
import type { FileType, FileUsage } from "@prisma/client";
import { existsSync } from "fs";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

export const MAX_VERSIONS_TO_KEEP = 5;

export const FILE_SIZE_LIMITS = {
  PDF: 10 * 1024 * 1024, // 10MB
  IMAGE: 5 * 1024 * 1024, // 5MB
};

export const ALLOWED_FILE_TYPES = {
  PDF: ["pdf"],
  IMAGE: ["jpg", "jpeg", "png", "gif", "webp"],
};

const SAFE_FOLDER_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,64}$/;

/** Validates a single storage folder segment (e.g. gradeId, unitId, studentId, quizId). */
export function isSafeFolderSegment(value: string | null | undefined): boolean {
  return typeof value === "string" && SAFE_FOLDER_SEGMENT_RE.test(value);
}

/** Verifies the `%PDF-` file header magic bytes to reject spoofed `.pdf` uploads. */
export function hasPdfMagicBytes(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

export interface MediaPreset {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  thumbnail?: {
    width: number;
    height: number;
    quality: number;
  };
}

export const MEDIA_PRESETS: Record<"ANSWER" | "STUDENT" | "QUIZ", MediaPreset> =
  {
    ANSWER: {
      maxWidth: 1920,
      maxHeight: 1080,
      quality: 85,
      thumbnail: { width: 400, height: 300, quality: 85 },
    },
    STUDENT: {
      maxWidth: 1080,
      maxHeight: 1080,
      quality: 85,
      thumbnail: { width: 200, height: 200, quality: 85 },
    },
    QUIZ: {
      maxWidth: 1600,
      maxHeight: 1600,
      quality: 85,
    },
  };

export interface StorageAdapter {
  kind: "local" | "supabase" | "memory";
  put: (
    key: string,
    buffer: Buffer,
    contentType: string,
    options?: { upsert?: boolean },
  ) => Promise<string>;
  get: (key: string) => Promise<Buffer | null>;
  remove: (keys: string[]) => Promise<void>;
  exists: (key: string) => Promise<boolean>;
  toPublicPath: (key: string) => string;
  fromPublicPath: (publicPath: string) => string | null;
  listLocalFiles?: (prefixes: string[]) => Promise<string[]>;
  cleanupEmptyLocalDirs?: (prefixes: string[]) => Promise<number>;
}

export interface MediaFileRecord {
  id: string;
  path: string;
  type: FileType;
  size: number;
  usedIn: FileUsage;
  linkedRecordId: string | null;
  isOrphaned: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MediaVersionRecord {
  id: string;
  fileId: string;
  path: string;
  versionNumber: number;
  size: number;
}

export interface MediaMetadataStore {
  createFileWithInitialVersion: (data: {
    path: string;
    type: FileType;
    size: number;
    originalName: string;
    mimeType: string;
    usedIn: FileUsage;
    linkedRecordId: string | null;
    uploadedBy: string | null;
    initialVersionPath?: string;
  }) => Promise<string>;
  findFileByPath: (filePath: string) => Promise<MediaFileRecord | null>;
  findFileById: (fileId: string) => Promise<MediaFileRecord | null>;
  updateFile: (
    fileId: string,
    data: Partial<{
      size: number;
      isActive: boolean;
      isOrphaned: boolean;
      linkedRecordId: string | null;
      updatedAt: Date;
    }>,
  ) => Promise<void>;
  listVersionsDesc: (fileId: string) => Promise<MediaVersionRecord[]>;
  findVersion: (
    fileId: string,
    versionNumber: number,
  ) => Promise<MediaVersionRecord | null>;
  createVersion: (data: {
    fileId: string;
    path: string;
    versionNumber: number;
    size: number;
    createdBy: string | null;
    changeReason: string;
  }) => Promise<void>;
  deleteVersion: (versionId: string) => Promise<void>;
}

const defaultMetadataStore: MediaMetadataStore = {
  async createFileWithInitialVersion(data) {
    const file = await db.file.create({
      data: {
        path: data.path,
        type: data.type,
        size: data.size,
        originalName: data.originalName,
        mimeType: data.mimeType,
        usedIn: data.usedIn,
        linkedRecordId: data.linkedRecordId,
        uploadedBy: data.uploadedBy,
        isOrphaned: false,
        isActive: true,
      },
    });
    await db.fileVersion.create({
      data: {
        fileId: file.id,
        path: data.initialVersionPath ?? data.path,
        versionNumber: 1,
        size: data.size,
        createdBy: data.uploadedBy,
        changeReason: "Initial upload",
      },
    });
    return file.id;
  },
  findFileByPath: (filePath) =>
    db.file.findUnique({ where: { path: filePath } }),
  findFileById: (fileId) => db.file.findUnique({ where: { id: fileId } }),
  async updateFile(fileId, data) {
    await db.file.update({ where: { id: fileId }, data });
  },
  listVersionsDesc: (fileId) =>
    db.fileVersion.findMany({
      where: { fileId },
      orderBy: { versionNumber: "desc" },
    }),
  findVersion: (fileId, versionNumber) =>
    db.fileVersion.findUnique({
      where: { fileId_versionNumber: { fileId, versionNumber } },
    }),
  async createVersion(data) {
    await db.fileVersion.create({ data });
  },
  async deleteVersion(versionId) {
    await db.fileVersion.delete({ where: { id: versionId } });
  },
};

export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .substring(0, 200);
}

export function getFileExtension(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return ext.startsWith(".") ? ext.substring(1) : ext;
}

export function validateFileSize(size: number, maxSize: number): boolean {
  return size <= maxSize;
}

export function validateFileType(
  filename: string,
  allowedTypes: string[],
): boolean {
  const ext = getFileExtension(filename);
  return allowedTypes.includes(ext);
}

export function calculateSizeReduction(
  originalSize: number,
  optimizedSize: number,
): number {
  if (originalSize <= 0) return 0;
  return Math.round(((originalSize - optimizedSize) / originalSize) * 100);
}

function normalizeStorageKey(rawKey: string): string | null {
  const forward = rawKey.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!forward || forward.includes("..") || path.isAbsolute(forward)) {
    return null;
  }
  return forward;
}

function buildVersionKey(key: string, timestamp: number): string {
  const dir = path.posix.dirname(key);
  const base = path.posix.basename(key);
  const versionName = `${timestamp}-${base}`;
  return dir === "."
    ? `.versions/${versionName}`
    : `${dir}/.versions/${versionName}`;
}

export function isProductionStorageEnv(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.NETLIFY === "true" ||
    process.env.VERCEL === "1" ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  );
}

/** Local filesystem (`public/`) adapter for development. */
export function createLocalStorageAdapter(
  publicRoot: string = path.join(process.cwd(), "public"),
): StorageAdapter {
  const resolvedRoot = path.resolve(/*turbopackIgnore: true*/ publicRoot);
  const resolveDiskPath = (key: string) => {
    const normalized = normalizeStorageKey(key);
    if (!normalized) throw new Error("Invalid storage key");
    const full = path.resolve(/*turbopackIgnore: true*/ resolvedRoot, normalized);
    if (!full.startsWith(`${resolvedRoot}${path.sep}`)) {
      throw new Error("Path traversal detected");
    }
    return full;
  };

  return {
    kind: "local",
    async put(key, buffer) {
      const fullPath = resolveDiskPath(key);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, buffer);
      return this.toPublicPath(key);
    },
    async get(key) {
      try {
        const fullPath = resolveDiskPath(key);
        return await fs.readFile(/*turbopackIgnore: true*/ fullPath);
      } catch {
        return null;
      }
    },
    async remove(keys) {
      for (const key of keys) {
        try {
          const fullPath = resolveDiskPath(key);
          await fs.unlink(fullPath);
        } catch {
          // Idempotent: ignore missing file
        }
      }
    },
    async exists(key) {
      try {
        const fullPath = resolveDiskPath(key);
        await fs.access(fullPath);
        return true;
      } catch {
        return false;
      }
    },
    toPublicPath(key) {
      return `/${key.replace(/^\/+/, "").replace(/\\/g, "/")}`;
    },
    fromPublicPath(publicPath) {
      if (publicPath.startsWith("http://") || publicPath.startsWith("https://")) {
        return null;
      }
      return normalizeStorageKey(publicPath);
    },
    async listLocalFiles(prefixes) {
      const found: string[] = [];
      async function walk(dir: string) {
        if (!existsSync(dir)) return;
        const items = await fs.readdir(dir);
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = await fs.stat(fullPath);
          if (stat.isDirectory()) {
            if (item === ".versions") continue;
            await walk(fullPath);
          } else if (stat.isFile()) {
            found.push(
              "/" + path.relative(publicRoot, fullPath).replace(/\\/g, "/"),
            );
          }
        }
      }
      for (const prefix of prefixes) {
        await walk(path.join(/*turbopackIgnore: true*/ publicRoot, prefix));
      }
      return found;
    },
    async cleanupEmptyLocalDirs(prefixes) {
      let deletedCount = 0;
      async function cleanDir(dir: string): Promise<boolean> {
        if (!existsSync(dir)) return false;
        const items = await fs.readdir(dir);
        let hasFiles = false;
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = await fs.stat(fullPath);
          if (stat.isDirectory()) {
            if (item === ".versions") {
              hasFiles = true;
              continue;
            }
            if (await cleanDir(fullPath)) hasFiles = true;
          } else {
            hasFiles = true;
          }
        }
        if (!hasFiles) {
          await fs.rmdir(dir);
          deletedCount += 1;
          return false;
        }
        return true;
      }
      for (const prefix of prefixes) {
        await cleanDir(path.join(/*turbopackIgnore: true*/ publicRoot, prefix));
      }
      return deletedCount;
    },
  };
}

/** Supabase Storage (`uploads` bucket) adapter for serverless production. */
export function createSupabaseStorageAdapter(
  bucket: string = "uploads",
): StorageAdapter {
  const publicPrefix = `/storage/v1/object/public/${bucket}/`;

  return {
    kind: "supabase",
    async put(key, buffer, contentType, options) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) throw new Error("Invalid storage key");
      const supabase = getSupabaseClient();
      const { error } = await supabase.storage
        .from(bucket)
        .upload(normalized, buffer, {
          contentType,
          upsert: options?.upsert ?? false,
        });
      if (error) {
        throw new Error(`Supabase upload failed: ${error.message}`);
      }
      return this.toPublicPath(normalized);
    },
    async get(key) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) return null;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.storage
        .from(bucket)
        .download(normalized);
      if (error || !data) return null;
      return Buffer.from(await data.arrayBuffer());
    },
    async remove(keys) {
      const normalized = keys
        .map((k) => normalizeStorageKey(k))
        .filter((k): k is string => Boolean(k));
      if (normalized.length === 0) return;
      const supabase = getSupabaseClient();
      const { error } = await supabase.storage.from(bucket).remove(normalized);
      if (error) {
        console.error(
          `[Supabase Storage] Failed to remove ${normalized.length} object(s):`,
          error.message,
        );
      }
    },
    async exists(key) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) return false;
      const supabase = getSupabaseClient();
      const dir = path.posix.dirname(normalized);
      const name = path.posix.basename(normalized);
      const { data, error } = await supabase.storage
        .from(bucket)
        .list(dir === "." ? "" : dir, { search: name, limit: 5 });
      if (error || !data) return false;
      return data.some((item) => item.name === name);
    },
    toPublicPath(key) {
      return getSupabasePublicUrl(bucket, key.replace(/^\/+/, ""));
    },
    fromPublicPath(publicPath) {
      const idx = publicPath.indexOf(publicPrefix);
      if (idx !== -1) {
        return normalizeStorageKey(
          publicPath.substring(idx + publicPrefix.length),
        );
      }
      if (!publicPath.startsWith("http")) {
        return normalizeStorageKey(publicPath);
      }
      return null;
    },
  };
}

/** In-memory storage adapter for fast, isolated unit tests. */
export function createMemoryStorageAdapter(): StorageAdapter & {
  files: Map<string, Buffer>;
} {
  const files = new Map<string, Buffer>();
  return {
    kind: "memory",
    files,
    async put(key, buffer) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) throw new Error("Invalid storage key");
      files.set(normalized, Buffer.from(buffer));
      return this.toPublicPath(normalized);
    },
    async get(key) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) return null;
      return files.get(normalized) ?? null;
    },
    async remove(keys) {
      for (const k of keys) {
        const normalized = normalizeStorageKey(k);
        if (normalized) files.delete(normalized);
      }
    },
    async exists(key) {
      const normalized = normalizeStorageKey(key);
      if (!normalized) return false;
      return files.has(normalized);
    },
    toPublicPath(key) {
      return `/${key.replace(/^\/+/, "")}`;
    },
    fromPublicPath(publicPath) {
      if (publicPath.startsWith("http")) return null;
      return normalizeStorageKey(publicPath);
    },
  };
}

export const DEFAULT_SUPABASE_BUCKET = "uploads";

export function resolveStorageAdapter(): StorageAdapter {
  return isProductionStorageEnv()
    ? createSupabaseStorageAdapter(DEFAULT_SUPABASE_BUCKET)
    : createLocalStorageAdapter();
}

/** Resolves the storage folder prefix for a Media Asset usage domain. */
export function resolveMediaFolder(
  usage: "ANSWER" | "STUDENT" | "QUIZ",
  segments: string[],
  adapter: StorageAdapter = resolveStorageAdapter(),
): string {
  const clean = segments.map((s) => s.replace(/^\/+|\/+$/g, "")).filter(Boolean);
  if (usage === "STUDENT") {
    const root = adapter.kind === "supabase" ? "students" : "images/students";
    return [root, ...clean].join("/");
  }
  if (usage === "QUIZ") {
    return ["quizzes", ...clean].join("/");
  }
  return ["answers", ...clean].join("/");
}

function resolveKeyFromAnyPath(
  publicPath: string,
  adapter: StorageAdapter,
): string | null {
  const fromAdapter = adapter.fromPublicPath(publicPath);
  if (fromAdapter) return fromAdapter;
  return createSupabaseStorageAdapter(DEFAULT_SUPABASE_BUCKET).fromPublicPath(
    publicPath,
  );
}

/**
 * Validates, optimizes (in-memory Sharp with domain preset), uploads, and tracks
 * a Media Asset in both storage and the File/FileVersion tables.
 */
export async function uploadMediaAsset(
  input: {
    buffer: Buffer;
    originalName: string;
    usage: "ANSWER" | "STUDENT" | "QUIZ";
    kind: "image" | "pdf";
    folder: string;
    linkedRecordId?: string | null;
    uploadedBy?: string | null;
    timestamp?: number;
  },
  deps?: {
    adapter?: StorageAdapter;
    store?: MediaMetadataStore;
  },
): Promise<
  | {
      ok: true;
      data: {
        path: string;
        thumbnail?: string;
        size: number;
        originalSize: number;
        thumbnailSize?: number;
        reduction?: number;
        type: string;
      };
    }
  | { ok: false; status: 400; error: string }
> {
  const adapter = deps?.adapter ?? resolveStorageAdapter();
  const store = deps?.store ?? defaultMetadataStore;
  const fileExt = getFileExtension(input.originalName);

  const allowedTypes =
    input.kind === "pdf" ? ALLOWED_FILE_TYPES.PDF : ALLOWED_FILE_TYPES.IMAGE;
  if (!validateFileType(input.originalName, allowedTypes)) {
    return {
      ok: false,
      status: 400,
      error: `نوع الملف غير مسموح. الأنواع المسموح بها: ${allowedTypes.join(", ")}`,
    };
  }

  const maxSize =
    input.kind === "pdf" ? FILE_SIZE_LIMITS.PDF : FILE_SIZE_LIMITS.IMAGE;
  if (!validateFileSize(input.buffer.length, maxSize)) {
    const maxSizeMB = maxSize / (1024 * 1024);
    return {
      ok: false,
      status: 400,
      error: `حجم الملف كبير جداً. الحد الأقصى: ${maxSizeMB}MB`,
    };
  }

  const timestamp = input.timestamp ?? Date.now();
  const baseRaw = input.originalName.replace(new RegExp(`\\.${fileExt}$`, "i"), "");
  const sanitizedName = sanitizeFilename(baseRaw);
  const baseName = `${timestamp}-${sanitizedName}`;
  const cleanFolder = input.folder.replace(/^\/+|\/+$/g, "");
  const folderSegments = cleanFolder.split("/");
  if (
    !cleanFolder ||
    folderSegments.some((seg) => !seg || seg === "." || seg === ".." || seg === ".versions")
  ) {
    return {
      ok: false,
      status: 400,
      error: "مسار مجلد الرفع غير صالح",
    };
  }

  if (input.kind === "pdf") {
    if (!hasPdfMagicBytes(input.buffer)) {
      return {
        ok: false,
        status: 400,
        error: "محتوى ملف PDF غير صالح",
      };
    }

    const key = `${cleanFolder}/${baseName}.pdf`;
    const publicPath = await adapter.put(
      key,
      input.buffer,
      "application/pdf",
    );
    const initialVersionPath = await adapter.put(
      buildVersionKey(key, timestamp),
      input.buffer,
      "application/pdf",
      { upsert: true },
    );

    await store.createFileWithInitialVersion({
      path: publicPath,
      initialVersionPath,
      type: "PDF",
      size: input.buffer.length,
      originalName: input.originalName,
      mimeType: "application/pdf",
      usedIn: input.usage,
      linkedRecordId: input.linkedRecordId ?? null,
      uploadedBy: input.uploadedBy ?? null,
    });

    return {
      ok: true,
      data: {
        path: publicPath,
        size: input.buffer.length,
        originalSize: input.buffer.length,
        type: fileExt,
      },
    };
  }

  const preset = MEDIA_PRESETS[input.usage];
  const optimizedBuffer = await sharp(input.buffer)
    .resize(preset.maxWidth, preset.maxHeight, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: preset.quality })
    .toBuffer();

  const mainKey = `${cleanFolder}/${baseName}.webp`;
  const mainPublicPath = await adapter.put(
    mainKey,
    optimizedBuffer,
    "image/webp",
  );

  let thumbnailPublicPath: string | undefined;
  let thumbnailVersionPath: string | undefined;
  let thumbnailSize: number | undefined;

  if (preset.thumbnail) {
    const thumbBuffer = await sharp(input.buffer)
      .resize(preset.thumbnail.width, preset.thumbnail.height, {
        fit: "cover",
        position: "center",
      })
      .webp({ quality: preset.thumbnail.quality })
      .toBuffer();

    const thumbKey = `${cleanFolder}/${baseName}-thumb.webp`;
    try {
      thumbnailPublicPath = await adapter.put(
        thumbKey,
        thumbBuffer,
        "image/webp",
      );
      thumbnailVersionPath = await adapter.put(
        buildVersionKey(thumbKey, timestamp),
        thumbBuffer,
        "image/webp",
        { upsert: true },
      );
      thumbnailSize = thumbBuffer.length;
    } catch (thumbError) {
      await adapter.remove([mainKey]);
      throw thumbError;
    }
  }

  const mainVersionPath = await adapter.put(
    buildVersionKey(mainKey, timestamp),
    optimizedBuffer,
    "image/webp",
    { upsert: true },
  );

  await store.createFileWithInitialVersion({
    path: mainPublicPath,
    initialVersionPath: mainVersionPath,
    type: "IMAGE",
    size: optimizedBuffer.length,
    originalName: input.originalName,
    mimeType: "image/webp",
    usedIn: input.usage,
    linkedRecordId: input.linkedRecordId ?? null,
    uploadedBy: input.uploadedBy ?? null,
  });

  if (thumbnailPublicPath && thumbnailSize !== undefined) {
    await store.createFileWithInitialVersion({
      path: thumbnailPublicPath,
      initialVersionPath: thumbnailVersionPath,
      type: "THUMBNAIL",
      size: thumbnailSize,
      originalName: `${baseName}-thumb.webp`,
      mimeType: "image/webp",
      usedIn: input.usage,
      linkedRecordId: input.linkedRecordId ?? null,
      uploadedBy: input.uploadedBy ?? null,
    });
  }

  return {
    ok: true,
    data: {
      path: mainPublicPath,
      ...(thumbnailPublicPath && { thumbnail: thumbnailPublicPath }),
      size: optimizedBuffer.length,
      originalSize: input.buffer.length,
      ...(thumbnailSize !== undefined && { thumbnailSize }),
      reduction: calculateSizeReduction(
        input.buffer.length,
        optimizedBuffer.length,
      ),
      type: "webp",
    },
  };
}

async function pruneVersionsForFile(
  fileId: string,
  activeFilePath: string,
  adapter: StorageAdapter,
  store: MediaMetadataStore,
): Promise<number> {
  const versions = await store.listVersionsDesc(fileId);
  if (versions.length <= MAX_VERSIONS_TO_KEEP) return 0;

  const toDelete = versions.slice(MAX_VERSIONS_TO_KEEP);
  const keysToRemove: string[] = [];

  for (const v of toDelete) {
    if (v.path !== activeFilePath) {
      const key = resolveKeyFromAnyPath(v.path, adapter);
      if (key) keysToRemove.push(key);
    }
    await store.deleteVersion(v.id);
  }

  if (keysToRemove.length > 0) {
    await adapter.remove(keysToRemove);
  }

  return toDelete.length;
}

async function createBackupVersion(
  filePath: string,
  fileId: string,
  userId: string | null,
  changeReason: string,
  adapter: StorageAdapter,
  store: MediaMetadataStore,
): Promise<{ success: boolean; versionPath?: string; error?: string }> {
  const key = resolveKeyFromAnyPath(filePath, adapter);
  if (!key) {
    return { success: false, error: "Invalid file path" };
  }

  const bytes = await adapter.get(key);
  if (!bytes) {
    return { success: false, error: "File not found" };
  }

  const versionKey = buildVersionKey(key, Date.now());
  const ext = getFileExtension(key);
  const contentType = ext === "pdf" ? "application/pdf" : "image/webp";
  const versionPublicPath = await adapter.put(versionKey, bytes, contentType, {
    upsert: true,
  });

  const existingVersions = await store.listVersionsDesc(fileId);
  const nextVersionNumber =
    existingVersions.length > 0 ? existingVersions[0].versionNumber + 1 : 1;

  await store.createVersion({
    fileId,
    path: versionPublicPath,
    versionNumber: nextVersionNumber,
    size: bytes.length,
    createdBy: userId,
    changeReason,
  });

  await pruneVersionsForFile(fileId, filePath, adapter, store);
  return { success: true, versionPath: versionPublicPath };
}

/**
 * Deletes (or archives with versioning) a Media Asset and optionally its `-thumb.webp`
 * sibling. Rejects path traversal and treats missing storage objects as idempotent.
 */
export async function deleteMediaAsset(
  publicPath: string,
  options?: {
    fileId?: string;
    userId?: string | null;
    changeReason?: string;
    skipVersioning?: boolean;
    deleteThumbnail?: boolean;
    allowedPrefixes?: string[];
  },
  deps?: {
    adapter?: StorageAdapter;
    store?: MediaMetadataStore;
  },
): Promise<{ ok: true } | { ok: false; status: 400; error: string }> {
  if (publicPath.includes("..")) {
    return { ok: false, status: 400, error: "مسار الملف غير صالح" };
  }

  const adapter = deps?.adapter ?? resolveStorageAdapter();
  const store = deps?.store ?? defaultMetadataStore;
  const key = resolveKeyFromAnyPath(publicPath, adapter);

  if (!key) {
    return { ok: false, status: 400, error: "مسار الملف غير صالح" };
  }

  if (options?.allowedPrefixes && options.allowedPrefixes.length > 0) {
    const cleanAllowed = options.allowedPrefixes.map((p) => p.replace(/^\/+/, ""));
    if (
      !cleanAllowed.some((prefix) => key.startsWith(prefix)) ||
      key.split("/").includes(".versions")
    ) {
      return { ok: false, status: 400, error: "مسار الملف غير صالح" };
    }
  }

  const fileRecord = options?.fileId
    ? await store.findFileById(options.fileId)
    : await store.findFileByPath(publicPath);

  if (fileRecord && !options?.skipVersioning) {
    await createBackupVersion(
      publicPath,
      fileRecord.id,
      options?.userId ?? null,
      options?.changeReason ?? "File deleted",
      adapter,
      store,
    );
  }

  await adapter.remove([key]);

  if (fileRecord) {
    await store.updateFile(fileRecord.id, {
      isActive: false,
      updatedAt: new Date(),
    });
  }

  if (
    options?.deleteThumbnail !== false &&
    publicPath.endsWith(".webp") &&
    !publicPath.includes("-thumb.webp")
  ) {
    const thumbPublicPath = publicPath.replace(/\.webp$/, "-thumb.webp");
    const thumbKey = resolveKeyFromAnyPath(thumbPublicPath, adapter);
    if (thumbKey) {
      const thumbRecord = await store.findFileByPath(thumbPublicPath);
      if (thumbRecord && !options?.skipVersioning) {
        await createBackupVersion(
          thumbPublicPath,
          thumbRecord.id,
          options?.userId ?? null,
          options?.changeReason ?? "Thumbnail deleted",
          adapter,
          store,
        );
      }
      await adapter.remove([thumbKey]);
      if (thumbRecord) {
        await store.updateFile(thumbRecord.id, {
          isActive: false,
          updatedAt: new Date(),
        });
      }
    }
  }

  return { ok: true };
}

/** Restores a Media Asset to a specific historical version across any adapter. */
export async function restoreMediaVersion(
  fileId: string,
  versionNumber: number,
  userId: string | null,
  deps?: {
    adapter?: StorageAdapter;
    store?: MediaMetadataStore;
  },
): Promise<{ success: boolean; error?: string }> {
  const adapter = deps?.adapter ?? resolveStorageAdapter();
  const store = deps?.store ?? defaultMetadataStore;

  const version = await store.findVersion(fileId, versionNumber);
  if (!version) {
    return { success: false, error: "الإصدار غير موجود" };
  }

  const file = await store.findFileById(fileId);
  if (!file) {
    return { success: false, error: "سجل الملف غير موجود" };
  }

  const versionKey = resolveKeyFromAnyPath(version.path, adapter);
  const currentKey = resolveKeyFromAnyPath(file.path, adapter);
  if (!versionKey || !currentKey) {
    return { success: false, error: "مسار الملف غير صالح" };
  }

  const versionBytes = await adapter.get(versionKey);
  if (!versionBytes) {
    return { success: false, error: "ملف الإصدار غير موجود في التخزين" };
  }

  if (file.isActive) {
    await createBackupVersion(
      file.path,
      fileId,
      userId,
      `Backup before restoring version ${versionNumber}`,
      adapter,
      store,
    );
  }

  const ext = getFileExtension(currentKey);
  const contentType = ext === "pdf" ? "application/pdf" : "image/webp";
  await adapter.put(currentKey, versionBytes, contentType, { upsert: true });

  await store.updateFile(fileId, {
    size: versionBytes.length,
    isActive: true,
    isOrphaned: false,
    updatedAt: new Date(),
  });

  return { success: true };
}

/** Scans tracked File records across Study Answers, Honor Roll Students, and Quizzes. */
export async function scanMediaOrphans(
  adapter: StorageAdapter = resolveStorageAdapter(),
) {
  const allFiles = await db.file.findMany({ where: { isActive: true } });

  let orphanedCount = 0;
  let linkedCount = 0;
  let missingCount = 0;

  // Preload Answer, Student, and Quiz references once for O(1) lookup (eliminating N+1 queries)
  const [answers, students, quizSections, quizQuestions] = await Promise.all([
    db.answer.findMany({
      select: { id: true, url: true, images: true, thumbnails: true },
    }),
    db.student.findMany({
      select: { id: true, image: true },
    }),
    db.quizSection.findMany({
      where: { passageImage: { not: null } },
      select: { id: true, quizId: true, passageImage: true },
    }),
    db.quizQuestion.findMany({
      select: { id: true, quizId: true, imageUrl: true, options: true },
    }),
  ]);

  const answerIds = new Set<string>();
  const answerPathToId = new Map<string, string>();
  for (const ans of answers) {
    answerIds.add(ans.id);
    if (ans.url) answerPathToId.set(ans.url, ans.id);
    for (const img of ans.images) {
      if (img) answerPathToId.set(img, ans.id);
    }
    for (const thumb of ans.thumbnails) {
      if (thumb) answerPathToId.set(thumb, ans.id);
    }
  }

  const studentIds = new Set<string>();
  const studentPathToId = new Map<string, string>();
  for (const stu of students) {
    studentIds.add(stu.id);
    if (stu.image) studentPathToId.set(stu.image, stu.id);
  }

  const quizImageToQuizId = new Map<string, string>();
  for (const sec of quizSections) {
    if (sec.passageImage) quizImageToQuizId.set(sec.passageImage, sec.quizId);
  }
  for (const q of quizQuestions) {
    if (q.imageUrl) quizImageToQuizId.set(q.imageUrl, q.quizId);
    if (Array.isArray(q.options)) {
      for (const opt of q.options as Array<{ imageUrl?: string | null }>) {
        if (opt?.imageUrl) quizImageToQuizId.set(opt.imageUrl, q.quizId);
      }
    }
  }

  for (const file of allFiles) {
    const key = resolveKeyFromAnyPath(file.path, adapter);
    if (key && adapter.kind === "local") {
      const exists = await adapter.exists(key);
      if (!exists) {
        await db.file.update({
          where: { id: file.id },
          data: { isOrphaned: true, isActive: false },
        });
        missingCount += 1;
        continue;
      }
    }

    let recordExists = false;
    const isFresh =
      Date.now() - new Date(file.createdAt).getTime() < 15 * 60 * 1000;

    if (file.usedIn === "ANSWER") {
      let matchedAnswerId =
        file.linkedRecordId &&
        file.linkedRecordId !== "temp" &&
        answerIds.has(file.linkedRecordId)
          ? file.linkedRecordId
          : answerPathToId.get(file.path);

      if (!matchedAnswerId && file.type === "THUMBNAIL") {
        const mainImagePath = file.path.replace("-thumb.webp", ".webp");
        matchedAnswerId = answerPathToId.get(mainImagePath);
      }

      if (matchedAnswerId) {
        recordExists = true;
        if (file.linkedRecordId !== matchedAnswerId) {
          await db.file.update({
            where: { id: file.id },
            data: { linkedRecordId: matchedAnswerId },
          });
        }
      }
    } else if (file.usedIn === "STUDENT") {
      let matchedStudentId =
        file.linkedRecordId &&
        file.linkedRecordId !== "temp" &&
        studentIds.has(file.linkedRecordId)
          ? file.linkedRecordId
          : studentPathToId.get(file.path);

      if (!matchedStudentId && file.type === "THUMBNAIL") {
        const mainImagePath = file.path.includes("/thumb_")
          ? file.path.replace("/thumb_", "/")
          : file.path.replace("-thumb.webp", ".webp");
        matchedStudentId = studentPathToId.get(mainImagePath);
      }

      if (matchedStudentId) {
        recordExists = true;
        if (file.linkedRecordId !== matchedStudentId) {
          await db.file.update({
            where: { id: file.id },
            data: { linkedRecordId: matchedStudentId },
          });
        }
      }
    } else if (file.usedIn === "QUIZ") {
      const matchedQuizId = quizImageToQuizId.get(file.path);
      if (matchedQuizId) {
        recordExists = true;
        if (file.linkedRecordId !== matchedQuizId) {
          await db.file.update({
            where: { id: file.id },
            data: { linkedRecordId: matchedQuizId },
          });
        }
      }
    }

    if (!recordExists && !isFresh) {
      if (!file.isOrphaned) {
        await db.file.update({
          where: { id: file.id },
          data: { isOrphaned: true, linkedRecordId: null },
        });
        orphanedCount += 1;
      }
    } else if (file.isOrphaned) {
      await db.file.update({
        where: { id: file.id },
        data: { isOrphaned: false },
      });
      linkedCount += 1;
    }
  }

  let untracked: string[] = [];
  if (adapter.listLocalFiles) {
    const localPaths = await adapter.listLocalFiles([
      "answers",
      path.join("images", "students"),
      "quizzes",
    ]);
    const trackedSet = new Set(
      (
        await db.file.findMany({
          where: { path: { in: localPaths } },
          select: { path: true },
        })
      ).map((f) => f.path),
    );
    untracked = localPaths.filter((p) => !trackedSet.has(p));
  }

  return {
    totalScanned: allFiles.length,
    newOrphans: orphanedCount,
    relinked: linkedCount,
    missingFiles: missingCount,
    untrackedFiles: untracked.length,
    untrackedPaths: untracked,
  };
}

/** Runs scheduled retention cleanup: scans orphans, deletes 30+ day orphans/archives, prunes >5 versions, cleans empty local dirs. */
export async function runScheduledMediaCleanup(
  adapter: StorageAdapter = resolveStorageAdapter(),
  store: MediaMetadataStore = defaultMetadataStore,
) {
  const results = {
    scanSummary: null as {
      totalScanned: number;
      newOrphans: number;
      relinked: number;
      missingFiles: number;
    } | null,
    orphanedFilesDeleted: 0,
    versionsDeleted: 0,
    emptyDirectoriesDeleted: 0,
    errors: [] as string[],
  };

  try {
    const scan = await scanMediaOrphans(adapter);
    results.scanSummary = {
      totalScanned: scan.totalScanned,
      newOrphans: scan.newOrphans,
      relinked: scan.relinked,
      missingFiles: scan.missingFiles,
    };
  } catch (error) {
    results.errors.push(`Orphan scan failed: ${String(error)}`);
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const orphanedFiles = await db.file.findMany({
    where: {
      OR: [{ isOrphaned: true }, { isActive: false }],
      updatedAt: { lt: thirtyDaysAgo },
    },
    include: { versions: true },
  });

  for (const file of orphanedFiles) {
    try {
      const keysToRemove: string[] = [];
      const mainKey = resolveKeyFromAnyPath(file.path, adapter);
      if (mainKey) keysToRemove.push(mainKey);

      for (const v of file.versions) {
        const vKey = resolveKeyFromAnyPath(v.path, adapter);
        if (vKey) keysToRemove.push(vKey);
      }

      if (keysToRemove.length > 0) {
        await adapter.remove(keysToRemove);
      }

      await db.fileVersion.deleteMany({ where: { fileId: file.id } });
      await db.file.delete({ where: { id: file.id } });
      results.orphanedFilesDeleted += 1;
    } catch (error) {
      results.errors.push(`Failed to delete ${file.path}: ${String(error)}`);
    }
  }

  // Only query and prune active files that actually exceed MAX_VERSIONS_TO_KEEP
  const overLimitGroups = await db.fileVersion.groupBy({
    by: ["fileId"],
    _count: { id: true },
    having: {
      id: {
        _count: {
          gt: MAX_VERSIONS_TO_KEEP,
        },
      },
    },
  });

  if (overLimitGroups.length > 0) {
    const candidateFiles = await db.file.findMany({
      where: {
        id: { in: overLimitGroups.map((g) => g.fileId) },
        isActive: true,
      },
      select: { id: true, path: true },
    });

    for (const file of candidateFiles) {
      try {
        results.versionsDeleted += await pruneVersionsForFile(
          file.id,
          file.path,
          adapter,
          store,
        );
      } catch (error) {
        results.errors.push(
          `Failed to prune versions of ${file.path}: ${String(error)}`,
        );
      }
    }
  }

  if (adapter.cleanupEmptyLocalDirs) {
    results.emptyDirectoriesDeleted = await adapter.cleanupEmptyLocalDirs([
      "answers",
      path.join("images", "students"),
      "quizzes",
    ]);
  }

  return results;
}
