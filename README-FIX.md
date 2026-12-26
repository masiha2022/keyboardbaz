# کیبوردباز — اصلاحات برای ساخت نرم‌افزار آفلاین ویندوز

این پکیج شامل فایل‌های اصلاح‌شده برای رفع خطاها و آماده‌سازی کامل ساخت نسخه دسکتاپ آفلاین ویندوز با نام **کیبوردباز (Keyboardbaz)** است.

## تغییرات اصلی

### 1. تغییر نام کامل
- تمام موارد «کلیدبان / Kelidban» به «کیبوردباز / Keyboardbaz» تغییر یافت.
- `appId` → `ir.keyboardbaz.typingtutor`
- پروتکل داخلی → `app://keyboardbaz`
- نام فایل‌های خروجی → `Keyboardbaz-Setup-*.exe` و `Keyboardbaz-Portable-*.exe`

### 2. `package.json`
- نام پروژه: `keyboardbaz`
- `esbuild` به `^0.28.0` ارتقا یافت (سازگار با Vite 8)
- اسکریپت `dist:win` اضافه شد

### 3. `electron-builder.yml`
- `compression: maximum` برای کمترین حجم ممکن
- حذف sourcemap و فایل‌های غیرضروری
- رفع خطای زبان فارسی NSIS (`warningsAsErrors: false`)

### 4. `.github/workflows/build-windows.yml`
- نصب با `--legacy-peer-deps`
- نام‌های جدید در Artifacts و Release

## نحوه استفاده

1. فایل‌های داخل این زیپ را روی ریشه مخزن خود کپی کنید.
2. تغییرات را کامیت و پوش کنید:

```bash
git add package.json .github/workflows/build-windows.yml electron-builder.yml electron/main.cjs README.md
git commit -m "feat: rename to Keyboardbaz + fix build + maximize compression"
git push
```

3. سپس workflow را از تب Actions اجرا کنید یا تگ بزنید:

```bash
git tag v1.0.0
git push origin v1.0.0
```

خروجی‌ها:
- `Keyboardbaz-Setup-1.0.0.exe`
- `Keyboardbaz-Portable-1.0.0.exe`
- `Keyboardbaz-Offline-Web-v1.0.0.zip`
