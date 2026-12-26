"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

interface AuthorizeRequestData {
  clientId: string;
  clientName: string;
  redirectUri: string;
  redirectHost: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: "S256";
  state: string | null;
  resource: string | null;
  scope: string;
}

interface McpAuthorizeClientProps {
  adminName: string | null;
  adminEmail: string | null;
  errorMessage?: string;
  requestData?: AuthorizeRequestData;
}

const CAPABILITIES = [
  "قراءة وتنظيم المراحل والوحدات والدروس",
  "إنشاء وتعديل الاختبارات وإجابات الدروس (تُحفظ كمسودات أولاً)",
  "نشر أو جدولة المحتوى عند طلبك الصريح فقط",
  "إدارة لوحة الشرف والحصص المباشرة وتوليد أكواد الحضور",
  "عرض إحصائيات الاختبارات (مع إخفاء أرقام هواتف الطلاب تلقائياً)",
];

const SAFETY_GUARDS = [
  "الحذف النهائي (Delete) ممنوع تماماً عبر الذكاء الاصطناعي",
  "تعديل أسئلة أي اختبار عليه محاولات طلاب محمي وممنوع",
  "يمكنك إلغاء الاتصال فوراً في أي وقت من صفحة الربط في لوحة التحكم",
];

export default function McpAuthorizeClient({
  adminName,
  adminEmail,
  errorMessage,
  requestData,
}: McpAuthorizeClientProps) {
  const [submitting, setSubmitting] = useState<"approve" | "deny" | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleDecision = async (decision: "approve" | "deny") => {
    if (!requestData || submitting) return;
    setSubmitting(decision);
    setSubmitError(null);
    try {
      const response = await fetch("/api/admin/mcp/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          clientId: requestData.clientId,
          redirectUri: requestData.redirectUri,
          responseType: requestData.responseType,
          codeChallenge: requestData.codeChallenge,
          codeChallengeMethod: requestData.codeChallengeMethod,
          state: requestData.state,
          resource: requestData.resource,
          scope: requestData.scope,
        }),
      });
      const json = (await response.json()) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!response.ok || !json.redirectUrl) {
        setSubmitError(json.error || "تعذر إكمال عملية التفويض");
        setSubmitting(null);
        return;
      }
      window.location.assign(json.redirectUrl);
    } catch {
      setSubmitError("حدث خطأ في الاتصال بالخادم. حاول مرة أخرى.");
      setSubmitting(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-teal-50/40 to-emerald-50/40 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border border-gray-200/80 overflow-hidden">
        <div className="bg-gradient-to-l from-[#1B9AAA] to-[#06D6A0] p-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center flex-shrink-0">
              <Image
                src="/images/logo.png"
                alt="مستر خالد مرسي"
                width={34}
                height={34}
                className="object-contain"
              />
            </div>
            <div>
              <h1 className="text-lg font-extrabold">
                طلب ربط بالذكاء الاصطناعي (MCP)
              </h1>
              <p className="text-xs text-white/90">
                منصة مستر خالد مرسي التعليمية — لوحة التحكم
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {errorMessage || !requestData ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 text-[#EF476F] flex items-center justify-center">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h2 className="text-base font-bold text-gray-900">
                طلب الربط غير صالح
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                {errorMessage || "تعذر التحقق من معاملات OAuth."}
              </p>
              <Link
                href="/admin/mcp"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-gray-800 transition-colors"
              >
                العودة لإعدادات الربط
              </Link>
            </div>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-gray-500">
                    التطبيق الطالب للربط
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B9AAA]/10 text-[#1B9AAA] text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    {requestData.clientName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-500 font-semibold">
                    نطاق العودة الموثّق
                  </span>
                  <code
                    dir="ltr"
                    className="px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-700 font-mono text-[11px]"
                  >
                    {requestData.redirectHost}
                  </code>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-500 font-semibold">
                    حساب الأدمن المرتبط
                  </span>
                  <span className="text-gray-800 font-bold">
                    {adminName || adminEmail || "الأدمن"}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#06D6A0]" />
                  الصلاحيات الممنوحة لهذا الاتصال
                </h2>
                <ul className="space-y-1.5 text-xs text-gray-700 pr-1">
                  {CAPABILITIES.map((cap) => (
                    <li key={cap} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1B9AAA] mt-1.5 flex-shrink-0" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 space-y-1.5">
                <h3 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  ضمانات الحماية المفعّلة تلقائياً
                </h3>
                <ul className="space-y-1 text-[11px] text-emerald-900/90">
                  {SAFETY_GUARDS.map((guard) => (
                    <li key={guard}>• {guard}</li>
                  ))}
                </ul>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {submitError}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleDecision("approve")}
                  disabled={submitting !== null}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-gradient-to-l from-[#1B9AAA] to-[#06D6A0] text-white font-bold text-sm shadow-md hover:opacity-95 transition-opacity disabled:opacity-60"
                >
                  {submitting === "approve" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      جاري الربط...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      الموافقة والربط
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision("deny")}
                  disabled={submitting !== null}
                  className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-2xl bg-gray-100 hover:bg-red-50 text-gray-700 hover:text-red-600 font-bold text-sm transition-colors disabled:opacity-60"
                >
                  {submitting === "deny" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <XCircle className="w-4 h-4" />
                  )}
                  رفض
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
