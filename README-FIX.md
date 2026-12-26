# کلیدبان — اصلاحات برای ساخت نرم‌افزار آفلاین ویندوز

این پکیج شامل فایل‌های اصلاح‌شده برای رفع خطای `ERESOLVE` (تضاد esbuild) و آماده‌سازی کامل ساخت نسخه دسکتاپ آفلاین ویندوز است.

## تغییرات اصلی

### 1. `package.json`
- نام پروژه به `kelidban` و نسخه به `1.0.0` تغییر کرد.
- `esbuild` از `^0.25.0` به `^0.28.0` ارتقا یافت (سازگار با Vite 8).
- فیلد `main` برای Electron اضافه شد.
- اسکریپت `dist:win` برای ساخت محلی ویندوز اضافه شد.

### 2. `.github/workflows/build-windows.yml`
- نصب وابستگی‌ها با `--legacy-peer-deps` انجام می‌شود (ایمنی بیشتر).
- کش npm اضافه شد.
- نصب electron و electron-builder نیز با `--legacy-peer-deps` انجام می‌شود.

### 3. `electron-builder.yml`
- پشتیبانی زبان فارسی در نصاب NSIS اضافه شد.
- تنظیمات shortcut و نام فایل‌ها حفظ شد.

### 4. `electron/main.cjs`
- بدون تغییر اساسی (نسخه پایدار فعلی نگه داشته شد).

## نحوه استفاده

1. فایل‌های داخل این زیپ را روی ریشه مخزن خود کپی کنید (جایگزین فایل‌های قبلی).
2. تغییرات را کامیت و پوش کنید:

```bash
git add package.json .github/workflows/build-windows.yml electron-builder.yml electron/main.cjs
git commit -m "fix: resolve esbuild peer dependency for Vite 8 + improve Windows offline build"
git push
```

3. سپس یکی از روش‌های زیر را انجام دهید:

### روش A — ساخت دستی از GitHub Actions
- به تب **Actions** بروید.
- workflow به نام **Build Windows App & Offline Bundle** را انتخاب کنید.
- روی **Run workflow** کلیک کنید و نسخه دلخواه را وارد کنید.

### روش B — انتشار خودکار با تگ
```bash
git tag v1.0.0
git push origin v1.0.0
```

پس از اتمام، فایل‌های زیر در Artifacts یا Releases در دسترس خواهند بود:

- `Kelidban-Setup-1.0.0.exe` (نصاب استاندارد)
- `Kelidban-Portable-1.0.0.exe` (نسخه قابل حمل)
- `Kelidban-Offline-Web-v1.0.0.zip` (بسته وب آفلاین)

## ساخت محلی (اختیاری)

```bash
npm install --legacy-peer-deps
npm run dist:win
```

فایل‌های خروجی در پوشه `release/` قرار می‌گیرند.
