"use client";

import showToast from "@/lib/toast";
import {
  Check,
  Copy,
  FileCheck2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

interface McpSetupCardProps {
  mcpUrl: string;
}

const GEMINI_STEPS = [
  "افتح Gemini من المتصفح ثم اذهب إلى تبويب Connectors واضغط على زر + Custom.",
  "في نافذة Connect to an MCP server، الصق رابط خادم الـ MCP الموضح بالأعلى واضغط Next (اترك Additional settings مغلقة).",
  "سيحوّلك Gemini تلقائياً لشاشة تسجيل الدخول والموافقة الخاصة بموقعك — سجّل دخولك بحساب الأدمن واضغط «الموافقة والربط».",
  "بعد إتمام الربط، يمكنك التحدث مع Gemini مباشرة بالعربي مثل: «اعرض لي المراحل والوحدات» أو رفع صورة امتحان وطلب «اعمله مسودة اختبار في أولى ثانوي».",
];

export default function McpSetupCard({ mcpUrl }: McpSetupCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!mcpUrl) return;
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setCopied(true);
      showToast.success("تم نسخ رابط خادم MCP");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast.error("تعذر النسخ التلقائي، يمكنك تحديد الرابط ونسخه يدوياً");
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-l from-[#1B9AAA] to-[#06D6A0] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">
                ربط Google Gemini بالمنصة (Remote MCP)
              </h2>
              <p className="text-xs sm:text-sm text-white/90">
                أضف الاختبارات، نظّم المراحل والوحدات، وتابع الإحصائيات مباشرة من شات Gemini
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold">
            <Lock className="w-3.5 h-3.5" />
            OAuth 2.1 + PKCE
          </span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Copyable MCP URL */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-gray-600">
            رابط خادم MCP (MCP Server URL)
          </label>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div
              dir="ltr"
              className="flex-1 px-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 font-mono text-sm text-gray-800 select-all break-all"
            >
              {mcpUrl || "جاري التحميل..."}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!mcpUrl}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-l from-[#1B9AAA] to-[#06D6A0] text-white font-bold text-sm shadow-sm hover:opacity-95 transition-opacity disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  تم النسخ
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  نسخ الرابط
                </>
              )}
            </button>
          </div>
        </div>

        {/* Step-by-step guide */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-gray-900">
            خطوات الربط في Gemini
          </h3>
          <ol className="space-y-2.5">
            {GEMINI_STEPS.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-3 text-sm text-gray-700 leading-relaxed"
              >
                <span className="w-6 h-6 rounded-full bg-[#1B9AAA]/12 text-[#1B9AAA] font-extrabold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Safety guarantees */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gray-100">
          <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200/60 flex items-start gap-2.5">
            <FileCheck2 className="w-4 h-4 text-[#1B9AAA] flex-shrink-0 mt-0.5" />
            <div className="text-xs text-gray-700">
              <p className="font-bold text-gray-900 mb-0.5">مسودات أولاً</p>
              <p>الاختبارات والإجابات الجديدة تُحفظ كـ DRAFT حتى تطلب نشرها.</p>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-gray-700">
              <p className="font-bold text-gray-900 mb-0.5">بلا حذف تدميري</p>
              <p>لا توجد أدوات Delete في الـ MCP لحماية المنهج ودرجات الطلاب.</p>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/60 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-700 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-gray-700">
              <p className="font-bold text-gray-900 mb-0.5">خصوصية الطلاب</p>
              <p>تحليلات الاختبارات تخفي أرقام هواتف الطلاب وأولياء الأمور تلقائياً.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
