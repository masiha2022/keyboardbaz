# کیبوردباز — نسخه بهینه‌شده (فقط Portable)

این پکیج شامل آخرین اصلاحات برای ساخت نسخه **قابل حمل (Portable)** با کمترین حجم ممکن است.

## تغییرات این نسخه

- فقط هدف **Portable** ساخته می‌شود (نصاب NSIS و ZIP وب حذف شدند)
- `electronLanguages: ["en-US"]` برای حذف زبان‌های اضافی Electron
- حذف کامل `node_modules` از بسته نهایی
- پکیج‌های build-time به `devDependencies` منتقل شدند
- `compression: maximum` فعال است
- نام‌ها به **Keyboardbaz / کیبوردباز** یکدست شده‌اند

## نحوه استفاده

1. فایل‌های داخل این زیپ را روی ریشه مخزن کپی کنید.
2. کامیت و پوش:

```bash
git add package.json electron-builder.yml electron/main.cjs .github/workflows/build-windows.yml README.md
git commit -m "feat: portable-only build + max size optimization"
git push
```

3. workflow را از تب Actions اجرا کنید یا تگ بزنید:

```bash
git tag v1.0.0
git push origin v1.0.0
```

خروجی نهایی:
- `Keyboardbaz-Portable-1.0.0.exe`
