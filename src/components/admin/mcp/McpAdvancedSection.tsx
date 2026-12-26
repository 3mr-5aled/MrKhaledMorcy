"use client";

import type {
  McpManualClientItem,
  NewlyGeneratedSecret,
} from "@/hooks/useMcpConnections";
import showToast from "@/lib/toast";
import {
  AlertCircle,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";

interface McpAdvancedSectionProps {
  manualClients: McpManualClientItem[];
  creating: boolean;
  busyId: string | null;
  generatedSecret: NewlyGeneratedSecret | null;
  onCreatePat: (name: string, expiresInDays?: number | null) => Promise<boolean>;
  onCreateManualClient: (
    clientName: string,
    redirectUris: string[],
  ) => Promise<boolean>;
  onDeleteManualClient: (id: string) => void;
  onClearSecret: () => void;
}

const DEFAULT_GEMINI_REDIRECTS = [
  "https://oauth-redirect.googleusercontent.com/r/*",
  "https://oauth-redirect-sandbox.googleusercontent.com/r/*",
  "https://oauth-redirect.googleusercontent.com/a/*",
  "https://vertexaisearch.cloud.google.com/oauth-redirect",
].join("\n");

export default function McpAdvancedSection({
  manualClients,
  creating,
  busyId,
  generatedSecret,
  onCreatePat,
  onCreateManualClient,
  onDeleteManualClient,
  onClearSecret,
}: McpAdvancedSectionProps) {
  const [open, setOpen] = useState(false);
  const [patName, setPatName] = useState("");
  const [patDays, setPatDays] = useState("90");
  const [clientName, setClientName] = useState("");
  const [redirectUrisText, setRedirectUrisText] = useState(
    DEFAULT_GEMINI_REDIRECTS,
  );

  const handleCopyValue = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast.success(`تم نسخ ${label}`);
    } catch {
      showToast.error("تعذر النسخ");
    }
  };

  const handlePatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!patName.trim()) {
      showToast.error("أدخل اسماً للمفتاح أولاً");
      return;
    }
    const parsedDays = patDays.trim() ? Number.parseInt(patDays, 10) : null;
    const ok = await onCreatePat(
      patName.trim(),
      parsedDays && Number.isFinite(parsedDays) ? parsedDays : null,
    );
    if (ok) setPatName("");
  };

  const handleManualClientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      showToast.error("أدخل اسم التطبيق أولاً");
      return;
    }
    const uris = redirectUrisText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (uris.length === 0) {
      showToast.error("أدخل رابط إعادة توجيه واحد على الأقل");
      return;
    }
    const ok = await onCreateManualClient(clientName.trim(), uris);
    if (ok) setClientName("");
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-6 py-4 flex items-center justify-between text-right hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gray-100 text-gray-700 flex items-center justify-center">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              إعدادات متقدمة (مفتاح CLI / بيانات OAuth يدوية)
            </h2>
            <p className="text-xs text-gray-500">
              للربط عبر Gemini CLI أو MCP Inspector أو خانة Additional settings في Gemini
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-gray-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* One-time secret banner (always visible when newly created) */}
      {generatedSecret && (
        <div className="mx-6 mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>انسخ هذه البيانات الآن — لن تظهر مرة أخرى بعد إغلاقها</span>
            </div>
            <button
              type="button"
              onClick={onClearSecret}
              aria-label="إغلاق"
              className="p-1 rounded-lg hover:bg-amber-200/60 text-amber-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {generatedSecret.kind === "PAT" ? (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-amber-900">
                Bearer Token ({generatedSecret.name})
              </div>
              <div className="flex items-center gap-2">
                <code
                  dir="ltr"
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-amber-200 font-mono text-xs break-all select-all"
                >
                  {generatedSecret.token}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyValue(generatedSecret.token, "المفتاح")
                  }
                  className="px-3 py-2 rounded-xl bg-amber-900 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  نسخ
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-900 w-24">
                  Client ID:
                </span>
                <code
                  dir="ltr"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-amber-200 font-mono text-xs break-all select-all"
                >
                  {generatedSecret.clientId}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyValue(generatedSecret.clientId, "Client ID")
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-bold"
                >
                  نسخ
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-amber-900 w-24">
                  Client Secret:
                </span>
                <code
                  dir="ltr"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-amber-200 font-mono text-xs break-all select-all"
                >
                  {generatedSecret.clientSecret}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyValue(
                      generatedSecret.clientSecret,
                      "Client Secret",
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-bold"
                >
                  نسخ
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {open && (
        <div className="px-6 pb-6 pt-2 border-t border-gray-100 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Access Token Form */}
          <form
            onSubmit={handlePatSubmit}
            className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <KeyRound className="w-4 h-4 text-[#1B9AAA]" />
              إنشاء مفتاح وصول مباشر (Bearer PAT)
            </div>
            <p className="text-xs text-gray-500">
              مفيد لـ Gemini CLI أو MCP Inspector مع الهيدر{" "}
              <code dir="ltr" className="font-mono">
                Authorization: Bearer ...
              </code>
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={patName}
                onChange={(e) => setPatName(e.target.value)}
                placeholder="مثال: Gemini CLI - اللابتوب"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-sm focus:outline-none focus:border-[#1B9AAA]"
              />
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-gray-600">
                  الصلاحية (بالأيام):
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={patDays}
                  onChange={(e) => setPatDays(e.target.value)}
                  className="w-24 px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-sm focus:outline-none focus:border-[#1B9AAA]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              توليد مفتاح وصول
            </button>
          </form>

          {/* Manual OAuth Client Form */}
          <form
            onSubmit={handleManualClientSubmit}
            className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
              <Settings2 className="w-4 h-4 text-[#06D6A0]" />
              تطبيق OAuth يدوي (Fallback لـ Additional settings)
            </div>
            <p className="text-xs text-gray-500">
              للاستخدام فقط لو احتجت إدخال Client ID و Client Secret يدوياً.
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="مثال: Google Gemini Manual"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-sm focus:outline-none focus:border-[#1B9AAA]"
              />
              <textarea
                dir="ltr"
                rows={3}
                value={redirectUrisText}
                onChange={(e) => setRedirectUrisText(e.target.value)}
                placeholder="https://oauth-redirect.googleusercontent.com/..."
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-gray-200 font-mono text-xs focus:outline-none focus:border-[#1B9AAA]"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B9AAA] hover:bg-[#158391] text-white text-xs font-bold disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              إنشاء بيانات OAuth
            </button>
          </form>

          {/* Existing Manual Clients List */}
          {manualClients.length > 0 && (
            <div className="lg:col-span-2 space-y-2 pt-2 border-t border-gray-100">
              <h3 className="text-xs font-bold text-gray-600">
                تطبيقات OAuth اليدوية المسجلة ({manualClients.length})
              </h3>
              <div className="space-y-2">
                {manualClients.map((cl) => (
                  <div
                    key={cl.id}
                    className="p-3 rounded-xl bg-gray-50 border border-gray-200/70 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-gray-900">
                        {cl.clientName}
                      </div>
                      <code dir="ltr" className="text-gray-500 font-mono">
                        {cl.clientId}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteManualClient(cl.id)}
                      disabled={busyId === cl.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-[#EF476F] font-bold"
                    >
                      {busyId === cl.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      حذف
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
