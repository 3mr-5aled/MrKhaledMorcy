# قائمة الإجراءات اليدوية قبل وأثناء النشر للإنتاج (Pre-Production Checklist)

> **تنبيه هام قبل البدء:**  
> جميع إصلاحات المراجعة الأمنية والبرمجية محفوظة **محلياً فقط** على فرع `main` ولم يتم رفعها بعد (`git push`) حتى لا تتأثر أي اختبارات طلابية جارية على الموقع المباشر.  
> نفّذ هذه القائمة بالترتيب **بعد انتهاء الاختبار المباشر الحالي**.

---

## 1. الأمان والحسابات ومتغيرات البيئة (إلزامي قبل/مع النشر)

### 1.1 تغيير كلمة مرور الأدمن في Supabase
كلمة المرور القديمة كانت مضمّنة سابقاً في `generate-hash.js` و`prisma/seed.ts` (تم حذفها من الكود). يجب استبدالها بكلمة مرور قوية (12 حرفاً على الأقل):

1. شغّل أمر PowerShell التالي محلياً لتوليد هاش `bcrypt` (تكلفة 12) **دون إظهار كلمة المرور على الشاشة أو في سجل الأوامر**:
   ```powershell
   $sec = Read-Host "Enter new admin password (min 12 chars)" -AsSecureString
   $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
   $env:NEW_ADMIN_PW = [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr)
   [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
   node -e "const b=require('bcrypt'); console.log(b.hashSync(process.env.NEW_ADMIN_PW, 12));"
   Remove-Item Env:NEW_ADMIN_PW
   ```
2. افتح **Supabase Dashboard → SQL Editor** ونفّذ الأمر التالي (استبدل `<HASH>` بالهاش الناتج والبريد الإلكتروني إن كان مختلفاً):
   ```sql
   UPDATE public.users
   SET password = '<HASH>'
   WHERE email = 'admin@khaledmorcy.com';
   ```
3. راجع جدول `public.users` للتأكد من عدم وجود أي حسابات أدمن تجريبية أو غير معروفة:
   ```sql
   SELECT id, email, name, role, "createdAt" FROM public.users;
   ```

- [ ] تم تحديث كلمة مرور الأدمن في Supabase ومراجعة جدول `public.users`.

---

### 1.2 تحديث ومراجعة متغيرات البيئة في Vercel (`Settings → Environment Variables`)
تأكد من ضبط المتغيرات التالية لبيئة **Production**:

1. **تدوير `NEXTAUTH_SECRET`** (يُنهي أي جلسات أدمن قديمة — يُفضّل تغييره مع خطوة النشر مباشرة):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
2. **التأكد من وجود `CRON_SECRET` قوي** (مطلوب لعمل Vercel Schedules في `vercel.json`):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. **التحقق من متغيرات Supabase والتطبيق**:
   - `DATABASE_URL` و`DIRECT_URL`: مضبوطان على قاعدة الإنتاج.
   - `NEXT_PUBLIC_SUPABASE_URL`: رابط مشروع Supabase الصحيح (تُقرأ منه `next.config.ts` تلقائياً للسماح بالصور).
   - `SUPABASE_SERVICE_ROLE_KEY`: مفتاح الخدمة للرفع وإدارة الملفات.
   - `NEXTAUTH_URL` و`NEXT_PUBLIC_SITE_URL`: مضبوطان على دومين الموقع الفعلي (مثلاً `https://mr-khaled-morcy.vercel.app`).
4. **التأكد من إغلاق التسجيل المفتوح**:
   - تأكد أن `ALLOW_REGISTRATION` **غير موجود** أو قيمته `"false"` حتى يبقى `/api/register` مغلقاً (`403`).
5. **عدم إضافة بيانات الـ Seed إلى Vercel**:
   - لا تضع `SEED_ADMIN_EMAIL` أو `SEED_ADMIN_PASSWORD` في Vercel (تُستخدم محلياً فقط مع `npx prisma db seed`).

- [ ] تم تدوير `NEXTAUTH_SECRET`.
- [ ] تم ضبط/التحقق من `CRON_SECRET`.
- [ ] تم التحقق من `NEXT_PUBLIC_SUPABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY` و`ALLOW_REGISTRATION`.

---

## 2. تطبيق فهارس قاعدة البيانات الجديدة (`Prisma Indexes`)

تمت إضافة فهارس أداء غير كاسرة (`@@index` على `Lesson`, `Answer`, `Quiz`, `QuizAttempt`) في `prisma/schema.prisma` لتسريع استعلامات الكتالوج والاختبارات والمحاولات.

نفّذ محلياً (مع التأكد أن `.env.local` مضبوط على قاعدة الإنتاج — أو بعد تمرير متغيرات الإنتاج):
```powershell
npx prisma db push
```
> **ملاحظة:** هذه التعديلات إضافية بالكامل (فهارس فقط) ولا تحذف أي أعمدة أو بيانات.

- [ ] تم تنفيذ `npx prisma db push` بنجاح على قاعدة الإنتاج.

---

## 3. مراجعة الـ Commits والنشر إلى الإنتاج (`Publish`)

1. راجع قائمة الـ Commits المحلية قبل الرفع للتأكد من التسلسل (كل تعديل في Commit مستقل قابل للـ `git revert` بسهولة عند الحاجة):
   ```powershell
   git log origin/main..HEAD --oneline
   git status -sb
   ```
2. بعد انتهاء اختبار الطلاب الحالي، ارفع التحديثات إلى GitHub ليبدأ Vercel البناء والنشر التلقائي:
   ```powershell
   git push origin main
   ```
3. راقب سجل البناء في **Vercel Dashboard → Deployments** حتى تصبح الحالة `Ready`.

- [ ] تم رفع الـ Commits عبر `git push origin main`.
- [ ] اكتمل البناء على Vercel بنجاح (`Ready`).

---

## 4. التحقق من المهام المجدولة (`Vercel Schedules`)

يحتوي ملف `vercel.json` على جدولين يعملان بنظام **Vercel Schedules** (متوافق مع خطتي Hobby وPro، بمجموع ~3,007 تشغيل/شهر أي أقل بكثير من حد Hobby البالغ 5,000 تشغيل/شهر):

| المسار | التوقيت (UTC) | الوظيفة |
|--------|----------------|---------|
| `/api/cron/publish-content` | `*/15 * * * *` (كل 15 دقيقة) | نشر الإجابات والاختبارات المجدولة التي حان موعدها وتحديث الكاش فوراً |
| `/api/cron/cleanup-files` | `0 2 * * *` (يومياً 2:00 ص UTC) | فحص الملفات اليتيمة/غير النشطة وحذف الأقدم من 30 يوماً |

خطوات التحقق بعد النشر:
1. افتح **Vercel Dashboard → Project → Schedules** (أو **Settings → Cron Jobs**).
2. تأكد من ظهور الجدولين بالحالة النشطة.
3. جرّب تشغيل `/api/cron/publish-content` يدوياً (**Run**) وتأكد من نجاح الطلب (`200 OK`) وعدم ظهور `401 Unauthorized` (مما يؤكد تطابق `CRON_SECRET`).

- [ ] تم التحقق من ظهور وتفعيل جدولي `publish-content` و`cleanup-files` في Vercel.
- [ ] نجح الاختبار اليدوي لـ `/api/cron/publish-content` باستجابة `200 OK`.

---

## 5. تفعيل جدار الحماية (`Vercel WAF Rate Limiting`)

اتّبع الخطوات الكاملة في `docs/VERCEL_WAF_SETUP.md`:
1. أضف القواعد بوضع **Log** أولاً (للمراقبة دون حظر أي طلاب لمدة 24–48 ساعة):
   - `POST /api/quiz-public/attempts` (تقديم الاختبارات)
   - `/api/quiz-public` (واجهات الاختبارات العامة)
   - `POST /api/sessions/redeem` (تفعيل أكواد الحصص)
   - *(موصى به على Pro — أو كبديل على Hobby)*: `POST /api/auth/callback/credentials` (حد 10 طلبات / 60 ثانية لكل IP لحماية `/gatekeeper` من هجمات التخمين).
2. بعد مراجعة الترافيك الفعلي في **Firewall → Traffic** (خاصةً في أوقات الاختبارات أو شبكات Wi-Fi المشتركة)، حوّل القواعد من `Log` إلى `Rate Limit (429)`.

- [ ] تم تفعيل قواعد Vercel WAF بوضع `Log` أولاً.
- [ ] تم تحويلها إلى `Rate Limit (429)` بعد مراجعة حركة المرور الفعلية.

---

## 6. اختبارات ما بعد النشر (`Post-Deploy Smoke Test`)

نفّذ هذه الفحوصات السريعة فور اكتمال النشر:

- [ ] **تسجيل دخول الأدمن (`/gatekeeper`)**: الدخول بكلمة المرور الجديدة يعمل، وكلمة المرور القديمة تفشل.
- [ ] **صلاحيات الواجهات (في نافذة تصفح خفي بدون تسجيل دخول)**:
  - زيارة `/api/sessions` تعيد `401`.
  - زيارة `/api/students` تعيد `401`.
  - زيارة `/api/answers/<معرف_إجابة_مسودة>` تعيد `401`.
- [ ] **تجربة الطالب**:
  - فتح `/answers` واختيار مرحلة ووحدة (بدون وميض أو طلبات مكررة).
  - فتح `/quizzes` وبدء اختبار وتحديث الصفحة للتأكد من حفظ الإجابات والمؤقت محلياً.
- [ ] **تصدير Excel (بعد استبدال `xlsx` بـ `write-excel-file`)**:
  - تصدير نتائج اختبار من لوحة تحليلات الاختبار والتأكد من فتح الملف بصيغة `.xlsx` بشكل سليم (RTL وعربي صحيح).
  - تصدير أكواد/حضور حصة مباشرة من `/admin/sessions` والتأكد من فتح الملف بشكل سليم.
- [ ] **الروابط وصفحات الخطأ**:
  - التحقق من عدم وجود أخطاء في Console عند تصفح `/`, `/answers`, `/quizzes`, `/admin`.

---

## 7. ترقية سياسة أمان المحتوى (`CSP`) — لاحقاً بعد 48 ساعة

ملف `next.config.ts` يرسل حالياً ترويسة `Content-Security-Policy-Report-Only` (للمراقبة فقط دون كسر أي ميزة).

بعد مرور 48 ساعة من الاستخدام الطبيعي والتأكد من عدم ظهور أي مخالفات CSP في Console (خصوصاً مع Google Forms وYouTube وصور Supabase وTiptap):
1. افتح `next.config.ts`.
2. غيّر مفتاح الترويسة من `Content-Security-Policy-Report-Only` إلى `Content-Security-Policy`.
3. اختبر الموقع ثم ادفع التعديل.

- [ ] تم فحص Console بدون مخالفات CSP وترقية السياسة إلى وضع الإلزام (`Content-Security-Policy`).

---

## 8. تنظيف سجل Git (فقط إذا كان المستودع العام `Public` سابقاً)

في Commit `dba53ab` تم حذف `generate-hash.js` وإلغاء تتبع 36 ملف رفع/نسخ احتياطية محلية (من بينها ملف PDF شخصي) من آخر نسخة للفرع.

- **إذا كان مستودع GitHub خاصاً (`Private`) دائماً**: تغيير كلمة المرور في الخطوة 1.1 كافٍ.
- **إذا كان المستودع عاماً (`Public`) في أي وقت سابق**: يُنصح بإزالة الملفات الحساسة من كامل سجل Git باستخدام `git filter-repo` ثم `git push --force` وتدوير مفاتيح `DATABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY`.

- [ ] تم التحقق من خصوصية مستودع GitHub (أو تنظيف التاريخ وتدوير المفاتيح إن كان عاماً سابقاً).
