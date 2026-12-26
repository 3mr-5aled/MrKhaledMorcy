"use client";

import McpAdvancedSection from "@/components/admin/mcp/McpAdvancedSection";
import McpConnectionsList from "@/components/admin/mcp/McpConnectionsList";
import McpSetupCard from "@/components/admin/mcp/McpSetupCard";
import { useMcpConnections } from "@/hooks/useMcpConnections";
import { Loader2, RefreshCw } from "lucide-react";

export default function AdminMcpPage() {
  const {
    mcpUrl,
    connections,
    manualClients,
    loading,
    busyId,
    creating,
    generatedSecret,
    refresh,
    createPat,
    createManualClient,
    revokeConnection,
    deleteManualClient,
    clearGeneratedSecret,
  } = useMcpConnections();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            ربط الذكاء الاصطناعي (MCP)
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            إدارة اتصال Google Gemini وأدوات الذكاء الاصطناعي بلوحة التحكم بأمان
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#1B9AAA]/50 text-gray-700 text-xs font-bold shadow-sm transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          تحديث
        </button>
      </div>

      <McpSetupCard mcpUrl={mcpUrl} />

      {loading ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 flex items-center justify-center gap-2 text-gray-500 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-[#1B9AAA]" />
          جاري تحميل الاتصالات...
        </div>
      ) : (
        <>
          <McpConnectionsList
            connections={connections}
            busyId={busyId}
            onRevoke={revokeConnection}
          />
          <McpAdvancedSection
            manualClients={manualClients}
            creating={creating}
            busyId={busyId}
            generatedSecret={generatedSecret}
            onCreatePat={createPat}
            onCreateManualClient={createManualClient}
            onDeleteManualClient={deleteManualClient}
            onClearSecret={clearGeneratedSecret}
          />
        </>
      )}
    </div>
  );
}
