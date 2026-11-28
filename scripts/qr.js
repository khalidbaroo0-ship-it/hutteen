#!/usr/bin/env node
// يسوي باركود QR لرابط الموقع (PNG + SVG) بتصحيح أخطاء عالي H، وملف طباعة A5
// التشغيل:  npm run qr

const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');

const ROOT = path.join(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'shop.config.json'), 'utf8'));
const url = config.siteUrl;
const QR_DIR = path.join(ROOT, 'qr');
const PRINT_DIR = path.join(ROOT, 'print');

const opts = {
  errorCorrectionLevel: 'H', // يتحمّل تلف لحد ~30% من الباركود
  margin: 4,                 // الهامش الأبيض القياسي حول الباركود
  color: { dark: '#000000', light: '#ffffff' },
};

function phoneDisplay(p) {
  return p.replace(/^(\d{4})(\d{3})(\d{4})$/, '$1 $2 $3');
}

async function main() {
  fs.mkdirSync(QR_DIR, { recursive: true });
  fs.mkdirSync(PRINT_DIR, { recursive: true });

  // PNG بدقة 3000×3000 بكسل — يكفي للطباعة لحد ~25 سم بجودة 300 DPI
  await QRCode.toFile(path.join(QR_DIR, 'qr.png'), url, { ...opts, type: 'png', width: 3000 });
  const svg = await QRCode.toString(url, { ...opts, type: 'svg' });
  fs.writeFileSync(path.join(QR_DIR, 'qr.svg'), svg);
  console.log('✔ qr/qr.png  و  qr/qr.svg  →  ' + url);

  // ===== صفحة الطباعة A5 =====
  const inlineSvg = svg.replace('<svg ', '<svg class="qr" role="img" aria-label="باركود الموقع" ');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>${config.name} — ملصق الباركود A5</title>
<style>
  @font-face { font-family: Cairo; font-weight: 400; src: url(../site/fonts/cairo-arabic-400-normal.woff2) format("woff2"); unicode-range: U+0600-06FF, U+FB50-FDFF, U+FE70-FEFF; }
  @font-face { font-family: Cairo; font-weight: 800; src: url(../site/fonts/cairo-arabic-800-normal.woff2) format("woff2"); unicode-range: U+0600-06FF, U+FB50-FDFF, U+FE70-FEFF; }
  @font-face { font-family: Cairo; font-weight: 400; src: url(../site/fonts/cairo-latin-400-normal.woff2) format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }
  @font-face { font-family: Cairo; font-weight: 800; src: url(../site/fonts/cairo-latin-800-normal.woff2) format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }
  @page { size: A5 portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #e9e5df; }
  body { font-family: Cairo, Tahoma, sans-serif; color: #16130f; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page {
    width: 148mm; height: 210mm;
    margin: 10mm auto;
    background: #fff;
    position: relative;
    overflow: hidden;
    display: flex; flex-direction: column; align-items: center;
    padding: 12mm 12mm 10mm;
    box-shadow: 0 4px 30px rgba(0,0,0,.15);
  }
  .band { position: absolute; inset: 0 0 auto 0; height: 7mm; background: #f2a33a; }
  .brand { display: flex; align-items: center; gap: 4mm; margin-top: 4mm; }
  .mark { width: 15mm; height: 15mm; border-radius: 3.5mm; background: #16130f; color: #f2a33a; display: grid; place-items: center; font-weight: 800; font-size: 10mm; line-height: 1; }
  h1 { margin: 0; font-size: 13mm; font-weight: 800; line-height: 1.1; }
  .tag { margin: 2mm 0 0; font-size: 5mm; color: #5d554a; letter-spacing: .3mm; }
  .qr-wrap { margin-top: 7mm; padding: 3mm; border: 1.2mm solid #16130f; border-radius: 6mm; }
  .qr { display: block; width: 92mm; height: 92mm; }
  .cta { margin: 7mm 0 0; font-size: 9mm; font-weight: 800; text-align: center; line-height: 1.25; }
  .cta span { background: linear-gradient(transparent 50%, #f6c27a 50%, #f6c27a 88%, transparent 88%); padding: 0 1.5mm; }
  .foot { margin-top: auto; width: 100%; display: flex; justify-content: center; gap: 6mm; font-size: 5mm; border-top: .4mm solid #ddd6cc; padding-top: 4mm; }
  .foot b { direction: ltr; unicode-bidi: isolate; font-weight: 800; }
  @media print {
    html, body { background: #fff; }
    .page { margin: 0; box-shadow: none; }
  }
</style>
</head>
<body>
  <div class="page">
    <div class="band"></div>
    <div class="brand">
      <div class="mark">ح</div>
      <h1>${config.name}</h1>
    </div>
    <p class="tag">${config.tagline}</p>
    <div class="qr-wrap">${inlineSvg}</div>
    <p class="cta"><span>امسح الباركود وشوف شغلنا</span></p>
    <div class="foot">
      <div>اتصال / واتساب: <b>${phoneDisplay(config.phone)}</b></div>
    </div>
  </div>
</body>
</html>
`;
  const htmlPath = path.join(PRINT_DIR, 'a5.html');
  fs.writeFileSync(htmlPath, html);
  console.log('✔ print/a5.html');

  // نطلّع PDF جاهز للطباعة إذا Playwright موجود (اختياري)
  let playwright;
  try { playwright = require('playwright'); } catch (e) {
    console.log('  (لإخراج PDF: افتح print/a5.html بالمتصفح واطبع على ورق A5، أو "حفظ كـ PDF")');
    return;
  }
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + htmlPath);
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(PRINT_DIR, 'a5.pdf'), format: 'A5', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log('✔ print/a5.pdf');
}

main().catch((e) => { console.error('✖', e); process.exit(1); });
