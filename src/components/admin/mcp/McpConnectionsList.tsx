"use client";

import type { McpConnectionItem } from "@/hooks/useMcpConnections";
import {
  Clock,
  KeyRound,
  Loader2,
  Plug,
  ShieldOff,
  Sparkles,
  User,
} from "lucide-react";

interface McpConnectionsListProps {
  connections: McpConnectionItem[];
  busyId: string | null;
  onRevoke: (id: string) => void;
}

export default function McpConnectionsList({
  connections,
  busyId,
  onRevoke,
}: McpConnectionsListProps) {
  const activeConnections = connections.filter((c) => !c.isRevoked);
  const revokedConnections = connections.filter((c) => c.isRevoked);

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center">
            <Plug className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">
              الاتصالات النشطة ({activeConnections.length})
            </h2>
            <p className="text-xs text-gray-500">
              كل تطبيق مرتبط بحساب أدمن ويمكن إلغاء صلاحيته بضغطة زر
            </p>
          </div>
        </div>
      </div>

      {activeConnections.length === 0 ? (
        <div className="text-center py-10 px-4 rounded-2xl bg-gray-50 border border-dashed border-gray-200 space-y-2">
          <Sparkles className="w-8 h-8 mx-auto text-gray-300" />
          <p className="text-sm font-bold text-gray-700">
            لا توجد تطبيقات مرتبطة حالياً
          </p>
          <p className="text-xs text-gray-500">
            انسخ رابط خادم MCP من الأعلى وأضفه في Gemini للبدء.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeConnections.map((conn) => (
            <div
              key={conn.id}
              className="p-4 rounded-2xl border border-gray-200/80 bg-gray-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-gray-900">
                    {conn.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      conn.kind === "OAUTH"
                        ? "bg-[#06D6A0]/15 text-emerald-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {conn.kind === "OAUTH" ? (
                      <>
                        <Sparkles className="w-3 h-3" />
                        OAuth 2.1
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3 h-3" />
                        مفتاح CLI
                      </>
                    )}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                    نشط
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5" />
                    {conn.user.name || conn.user.email}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    تاريخ الربط: {conn.createdAtEgypt}
                  </span>
                  {conn.lastUsedAtEgypt && (
                    <span>آخر استخدام: {conn.lastUsedAtEgypt}</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRevoke(conn.id)}
                disabled={busyId === conn.id}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#EF476F] font-bold text-xs transition-colors disabled:opacity-50 flex-shrink-0"
              >
                {busyId === conn.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldOff className="w-3.5 h-3.5" />
                )}
                إلغاء الوصول
              </button>
            </div>
          ))}
        </div>
      )}

      {revokedConnections.length > 0 && (
        <details className="pt-2 border-t border-gray-100">
          <summary className="cursor-pointer text-xs font-bold text-gray-500 hover:text-gray-700 select-none">
            الاتصالات الملغاة سابقاً ({revokedConnections.length})
          </summary>
          <div className="mt-3 space-y-2">
            {revokedConnections.slice(0, 10).map((conn) => (
              <div
                key={conn.id}
                className="p-3 rounded-xl bg-gray-50 border border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500"
              >
                <span className="font-semibold text-gray-700">
                  {conn.name} ({conn.kind})
                </span>
                <span>أُلغي في: {conn.revokedAtEgypt}</span>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
