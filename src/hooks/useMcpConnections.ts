"use client";

import showToast from "@/lib/toast";
import { useCallback, useEffect, useState } from "react";

export interface McpConnectionItem {
  id: string;
  name: string;
  kind: "OAUTH" | "PAT";
  scope: string;
  isRevoked: boolean;
  revokedAt: string | null;
  revokedAtEgypt: string | null;
  lastUsedAt: string | null;
  lastUsedAtEgypt: string | null;
  accessTokenExpiresAt: string | null;
  accessTokenExpiresAtEgypt: string | null;
  createdAt: string;
  createdAtEgypt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
  };
  clientName: string | null;
}

export interface McpManualClientItem {
  id: string;
  clientId: string;
  clientName: string;
  redirectUris: string[];
  connectionsCount: number;
  createdAt: string;
  createdAtEgypt: string;
  createdBy: {
    id: string;
    name: string | null;
    email: string;
  } | null;
}

export type NewlyGeneratedSecret =
  | { kind: "PAT"; name: string; token: string }
  | {
      kind: "OAUTH_CLIENT";
      clientName: string;
      clientId: string;
      clientSecret: string;
    };

export function useMcpConnections() {
  const [mcpUrl, setMcpUrl] = useState("");
  const [connections, setConnections] = useState<McpConnectionItem[]>([]);
  const [manualClients, setManualClients] = useState<McpManualClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [generatedSecret, setGeneratedSecret] =
    useState<NewlyGeneratedSecret | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/mcp/connections", {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("فشل تحميل بيانات الربط");
      }
      const data = (await response.json()) as {
        mcpUrl: string;
        connections: McpConnectionItem[];
        manualClients: McpManualClientItem[];
      };
      setMcpUrl(data.mcpUrl);
      setConnections(data.connections);
      setManualClients(data.manualClients);
    } catch {
      showToast.error("حدث خطأ أثناء تحميل اتصالات الذكاء الاصطناعي");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/admin/mcp/connections", {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("فشل تحميل بيانات الربط");
        }
        const data = (await response.json()) as {
          mcpUrl: string;
          connections: McpConnectionItem[];
          manualClients: McpManualClientItem[];
        };
        if (!cancelled) {
          setMcpUrl(data.mcpUrl);
          setConnections(data.connections);
          setManualClients(data.manualClients);
        }
      } catch {
        if (!cancelled) {
          showToast.error("حدث خطأ أثناء تحميل اتصالات الذكاء الاصطناعي");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const createPat = useCallback(
    async (name: string, expiresInDays?: number | null) => {
      setCreating(true);
      try {
        const response = await fetch("/api/admin/mcp/connections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "PAT",
            name,
            expiresInDays: expiresInDays ?? null,
          }),
        });
        const json = (await response.json()) as {
          error?: string;
          name?: string;
          token?: string;
        };
        if (!response.ok || !json.token) {
          showToast.error(json.error || "تعذر إنشاء مفتاح الوصول");
          return false;
        }
        setGeneratedSecret({
          kind: "PAT",
          name: json.name || name,
          token: json.token,
        });
        showToast.success("تم إنشاء مفتاح الوصول بنجاح");
        await fetchData();
        return true;
      } catch {
        showToast.error("تعذر الاتصال بالخادم");
        return false;
      } finally {
        setCreating(false);
      }
    },
    [fetchData],
  );

  const createManualClient = useCallback(
    async (clientName: string, redirectUris: string[]) => {
      setCreating(true);
      try {
        const response = await fetch("/api/admin/mcp/connections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "OAUTH_CLIENT",
            clientName,
            redirectUris,
          }),
        });
        const json = (await response.json()) as {
          error?: string;
          clientName?: string;
          clientId?: string;
          clientSecret?: string;
        };
        if (!response.ok || !json.clientId || !json.clientSecret) {
          showToast.error(json.error || "تعذر إنشاء تطبيق OAuth اليدوي");
          return false;
        }
        setGeneratedSecret({
          kind: "OAUTH_CLIENT",
          clientName: json.clientName || clientName,
          clientId: json.clientId,
          clientSecret: json.clientSecret,
        });
        showToast.success("تم إنشاء بيانات تطبيق OAuth بنجاح");
        await fetchData();
        return true;
      } catch {
        showToast.error("تعذر الاتصال بالخادم");
        return false;
      } finally {
        setCreating(false);
      }
    },
    [fetchData],
  );

  const revokeConnection = useCallback(
    async (id: string) => {
      setBusyId(id);
      try {
        const response = await fetch(`/api/admin/mcp/connections/${id}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          const json = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          showToast.error(json.error || "تعذر إلغاء الاتصال");
          return;
        }
        showToast.success("تم إلغاء الاتصال فوراً");
        await fetchData();
      } catch {
        showToast.error("تعذر الاتصال بالخادم");
      } finally {
        setBusyId(null);
      }
    },
    [fetchData],
  );

  const deleteManualClient = useCallback(
    async (id: string) => {
      setBusyId(id);
      try {
        const response = await fetch(
          `/api/admin/mcp/connections/${id}?type=client`,
          { method: "DELETE" },
        );
        if (!response.ok) {
          const json = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          showToast.error(json.error || "تعذر حذف التطبيق");
          return;
        }
        showToast.success("تم حذف تطبيق OAuth وإلغاء اتصالاته");
        await fetchData();
      } catch {
        showToast.error("تعذر الاتصال بالخادم");
      } finally {
        setBusyId(null);
      }
    },
    [fetchData],
  );

  const clearGeneratedSecret = useCallback(() => {
    setGeneratedSecret(null);
  }, []);

  return {
    mcpUrl,
    connections,
    manualClients,
    loading,
    busyId,
    creating,
    generatedSecret,
    refresh: fetchData,
    createPat,
    createManualClient,
    revokeConnection,
    deleteManualClient,
    clearGeneratedSecret,
  };
}
