import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  createMemoryStorageAdapter,
  deleteMediaAsset,
  hasPdfMagicBytes,
  isSafeFolderSegment,
  restoreMediaVersion,
  uploadMediaAsset,
  type MediaFileRecord,
  type MediaMetadataStore,
  type MediaVersionRecord,
} from "./mediaLifecycle";

function createFakeMetadataStore(): MediaMetadataStore & {
  files: Map<string, MediaFileRecord>;
  versions: MediaVersionRecord[];
} {
  const files = new Map<string, MediaFileRecord>();
  const versions: MediaVersionRecord[] = [];
  let seq = 1;

  return {
    files,
    versions,
    async createFileWithInitialVersion(data) {
      const id = `file-${seq++}`;
      const now = new Date();
      files.set(id, {
        id,
        path: data.path,
        type: data.type,
        size: data.size,
        usedIn: data.usedIn,
        linkedRecordId: data.linkedRecordId,
        isOrphaned: false,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      versions.push({
        id: `ver-${seq++}`,
        fileId: id,
        path: data.initialVersionPath ?? data.path,
        versionNumber: 1,
        size: data.size,
      });
      return id;
    },
    async findFileByPath(filePath) {
      for (const f of files.values()) {
        if (f.path === filePath) return f;
      }
      return null;
    },
    async findFileById(fileId) {
      return files.get(fileId) ?? null;
    },
    async updateFile(fileId, data) {
      const existing = files.get(fileId);
      if (existing) {
        files.set(fileId, { ...existing, ...data });
      }
    },
    async listVersionsDesc(fileId) {
      return versions
        .filter((v) => v.fileId === fileId)
        .sort((a, b) => b.versionNumber - a.versionNumber);
    },
    async findVersion(fileId, versionNumber) {
      return (
        versions.find(
          (v) => v.fileId === fileId && v.versionNumber === versionNumber,
        ) ?? null
      );
    },
    async createVersion(data) {
      versions.push({
        id: `ver-${seq++}`,
        fileId: data.fileId,
        path: data.path,
        versionNumber: data.versionNumber,
        size: data.size,
      });
    },
    async deleteVersion(versionId) {
      const idx = versions.findIndex((v) => v.id === versionId);
      if (idx !== -1) versions.splice(idx, 1);
    },
  };
}

async function createSamplePngBuffer(width = 800, height = 600): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 27, g: 154, b: 170 },
    },
  })
    .png()
    .toBuffer();
}

describe("Media Lifecycle Module", () => {
  it("applies uniform domain presets (ANSWER 400x300, STUDENT 200x200, QUIZ no-thumb)", async () => {
    const adapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();
    const png = await createSamplePngBuffer();

    const answerRes = await uploadMediaAsset(
      {
        buffer: png,
        originalName: "page1.png",
        usage: "ANSWER",
        kind: "image",
        folder: "answers/g1/u1",
        timestamp: 1000,
      },
      { adapter, store },
    );
    expect(answerRes.ok).toBe(true);
    if (answerRes.ok) {
      expect(answerRes.data.path).toBe("/answers/g1/u1/1000-page1.webp");
      expect(answerRes.data.thumbnail).toBe(
        "/answers/g1/u1/1000-page1-thumb.webp",
      );
      const thumbMeta = await sharp(
        adapter.files.get("answers/g1/u1/1000-page1-thumb.webp"),
      ).metadata();
      expect(thumbMeta.width).toBe(400);
      expect(thumbMeta.height).toBe(300);
    }

    const studentRes = await uploadMediaAsset(
      {
        buffer: png,
        originalName: "avatar.png",
        usage: "STUDENT",
        kind: "image",
        folder: "images/students/s1",
        timestamp: 2000,
      },
      { adapter, store },
    );
    expect(studentRes.ok).toBe(true);
    if (studentRes.ok) {
      const thumbMeta = await sharp(
        adapter.files.get("images/students/s1/2000-avatar-thumb.webp"),
      ).metadata();
      expect(thumbMeta.width).toBe(200);
      expect(thumbMeta.height).toBe(200);
    }

    const quizRes = await uploadMediaAsset(
      {
        buffer: png,
        originalName: "diagram.png",
        usage: "QUIZ",
        kind: "image",
        folder: "quizzes/q1",
        timestamp: 3000,
      },
      { adapter, store },
    );
    expect(quizRes.ok).toBe(true);
    if (quizRes.ok) {
      expect(quizRes.data.thumbnail).toBeUndefined();
      expect(adapter.files.has("quizzes/q1/3000-diagram.webp")).toBe(true);
    }
  });

  it("rolls back main image if thumbnail upload fails", async () => {
    const baseAdapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();
    const png = await createSamplePngBuffer();
    let putCount = 0;

    const flakyAdapter = {
      ...baseAdapter,
      async put(key: string, buffer: Buffer, contentType: string) {
        putCount += 1;
        if (putCount === 2) {
          throw new Error("Simulated thumbnail upload failure");
        }
        return baseAdapter.put(key, buffer, contentType);
      },
    };

    await expect(
      uploadMediaAsset(
        {
          buffer: png,
          originalName: "rollback.png",
          usage: "STUDENT",
          kind: "image",
          folder: "images/students/s1",
          timestamp: 4000,
        },
        { adapter: flakyAdapter, store },
      ),
    ).rejects.toThrow("Simulated thumbnail upload failure");

    expect(baseAdapter.files.size).toBe(0);
    expect(store.files.size).toBe(0);
  });

  it("rejects path traversal and cascades deletion to thumbnails with versioning + restore", async () => {
    const adapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();
    const png = await createSamplePngBuffer();

    const traversal = await deleteMediaAsset(
      "/answers/../secret.pdf",
      { allowedPrefixes: ["answers/"] },
      { adapter, store },
    );
    expect(traversal).toEqual({
      ok: false,
      status: 400,
      error: "مسار الملف غير صالح",
    });

    const upload = await uploadMediaAsset(
      {
        buffer: png,
        originalName: "lesson.png",
        usage: "ANSWER",
        kind: "image",
        folder: "answers/g1/u1",
        timestamp: 5000,
      },
      { adapter, store },
    );
    expect(upload.ok).toBe(true);
    if (!upload.ok) return;

    const del = await deleteMediaAsset(
      upload.data.path,
      { userId: "admin-1", changeReason: "Replaced" },
      { adapter, store },
    );
    expect(del).toEqual({ ok: true });

    // Both main and thumbnail removed from active paths, versions created
    expect(adapter.files.has("answers/g1/u1/5000-lesson.webp")).toBe(false);
    expect(adapter.files.has("answers/g1/u1/5000-lesson-thumb.webp")).toBe(
      false,
    );

    const fileRecord = await store.findFileByPath(upload.data.path);
    expect(fileRecord?.isActive).toBe(false);
    expect(fileRecord).not.toBeNull();
    if (!fileRecord) return;

    const versions = await store.listVersionsDesc(fileRecord.id);
    expect(versions.length).toBe(2);

    // Restore version 1 (from immutable .versions/ snapshot) even after active file deletion
    const restore = await restoreMediaVersion(fileRecord.id, 1, "admin-1", {
      adapter,
      store,
    });
    expect(restore).toEqual({ success: true });
    expect(adapter.files.has("answers/g1/u1/5000-lesson.webp")).toBe(true);
  });

  it("prunes versions past MAX_VERSIONS_TO_KEEP without deleting the live active object", async () => {
    const adapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();
    const png = await createSamplePngBuffer();

    const upload = await uploadMediaAsset(
      {
        buffer: png,
        originalName: "pruned.png",
        usage: "QUIZ",
        kind: "image",
        folder: "quizzes/q1",
        timestamp: 6000,
      },
      { adapter, store },
    );
    expect(upload.ok).toBe(true);
    if (!upload.ok) return;

    const fileRecord = await store.findFileByPath(upload.data.path);
    expect(fileRecord).not.toBeNull();
    if (!fileRecord) return;

    // Simulate 5 restores (creating versions 2..6 while keeping active file)
    for (let v = 1; v <= 5; v++) {
      const res = await restoreMediaVersion(fileRecord.id, v, "admin-1", {
        adapter,
        store,
      });
      expect(res).toEqual({ success: true });
    }

    const retained = await store.listVersionsDesc(fileRecord.id);
    expect(retained).toHaveLength(5);
    expect(adapter.files.has("quizzes/q1/6000-pruned.webp")).toBe(true);

    // Arabic error message on missing version
    const missingVer = await restoreMediaVersion(fileRecord.id, 999, "admin-1", {
      adapter,
      store,
    });
    expect(missingVer).toEqual({ success: false, error: "الإصدار غير موجود" });
  });

  it("treats already-missing storage objects as idempotent on delete", async () => {
    const adapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();

    const fileId = await store.createFileWithInitialVersion({
      path: "/answers/g1/u1/missing.pdf",
      type: "PDF",
      size: 123,
      originalName: "missing.pdf",
      mimeType: "application/pdf",
      usedIn: "ANSWER",
      linkedRecordId: null,
      uploadedBy: "admin-1",
    });

    const res = await deleteMediaAsset(
      "/answers/g1/u1/missing.pdf",
      { fileId },
      { adapter, store },
    );
    expect(res).toEqual({ ok: true });
    expect((await store.findFileById(fileId))?.isActive).toBe(false);
  });

  it("rejects spoofed PDFs without %PDF- magic bytes and protects .versions/ backups from upload delete", async () => {
    const adapter = createMemoryStorageAdapter();
    const store = createFakeMetadataStore();

    expect(isSafeFolderSegment("prep-1")).toBe(true);
    expect(isSafeFolderSegment("../evil")).toBe(false);
    expect(isSafeFolderSegment(".versions")).toBe(false);
    expect(hasPdfMagicBytes(Buffer.from("%PDF-1.7\n"))).toBe(true);
    expect(hasPdfMagicBytes(Buffer.from("<script>alert(1)</script>"))).toBe(
      false,
    );

    const fakePdf = await uploadMediaAsset(
      {
        buffer: Buffer.from("<html>not a pdf</html>"),
        originalName: "fake.pdf",
        usage: "ANSWER",
        kind: "pdf",
        folder: "answers/g1/u1",
      },
      { adapter, store },
    );
    expect(fakePdf).toEqual({
      ok: false,
      status: 400,
      error: "محتوى ملف PDF غير صالح",
    });

    const validPdf = await uploadMediaAsset(
      {
        buffer: Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n"),
        originalName: "real.pdf",
        usage: "ANSWER",
        kind: "pdf",
        folder: "answers/g1/u1",
        timestamp: 7000,
      },
      { adapter, store },
    );
    expect(validPdf.ok).toBe(true);

    const blockedVersionDelete = await deleteMediaAsset(
      "/answers/g1/u1/.versions/7000-real.pdf",
      { allowedPrefixes: ["answers/"] },
      { adapter, store },
    );
    expect(blockedVersionDelete).toEqual({
      ok: false,
      status: 400,
      error: "مسار الملف غير صالح",
    });
  });
});
