# طريق المعرفة — مستودع البناء التلقائي للأندرويد (APK + AAB + ملف اللعبة)

هذا المشروع جاهز للرفع مباشرة إلى **GitHub**، ويحتوي على ملف **GitHub Actions** مبرمج تلقائيًا لإنتاج 3 ملفات قابلة للتنزيل بعد كل رفع أو تشغيل يدوي:
1. **`tariq-al-maarifa.apk`** — للتثبيت المباشر على هواتف Android.
2. **`tariq-al-maarifa.aab`** — حزمة النشر الرسمية لمتجر Google Play.
3. **`tariq-al-maarifa-web-source.zip`** — ملفات اللعبة الكاملة القابلة للتعديل.

---

## خطوات التشغيل على GitHub (دقيقتان فقط)

1. أنشئ مستودعًا جديدًا (Repository) على حسابك في GitHub.
2. فك ضغط هذا الأرشيف وارفع جميع الملفات والمجلدات (تأكد من وجود مجلد `.github/workflows/` ومجلد `www/` ومجلد `resources/`).
3. ادخل إلى تبويب **Actions** في مستودعك على GitHub:
   - سيبدأ البناء تلقائيًا فور الرفع على فرع `main` أو `master` (أو اضغط **Run workflow** يدويًا).
4. بعد انتهاء البناء (حوالي 3–5 دقائق)، ستجد في أسفل صفحة الـ Workflow ثلاثة ملفات في قسم **Artifacts** جاهزة للتنزيل:
   - `tariq-al-maarifa-apk`
   - `tariq-al-maarifa-aab`
   - `tariq-al-maarifa-web-source`

---

## تعديل اللعبة بسهولة
جميع ملفات اللعبة موجودة داخل مجلد **`www/`**:
- `www/js/data/generalQuestions.js` — لتعديل أو إضافة الأسئلة العامة.
- `www/js/engine/gameEngine.js` و `www/js/engine/mini3d.js` — لتعديل منطق الجري والسرعة والرسوميات.
- `www/css/style.css` و `www/index.html` — لتعديل الألوان والواجهة.
- `resources/icon.png` — أيقونة التطبيق الرسمية (1024×1024).

*(ملاحظة لنشر متجر Google Play: إذا أردت التوقيع بمفتاحك الرسمي الخاص بدل المفتاح التلقائي، أضف في GitHub Secrets القيم: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`).*
