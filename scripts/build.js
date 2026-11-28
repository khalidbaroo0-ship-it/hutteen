#!/usr/bin/env node
// يضغط الصور من مجلد images/ ويسوي المصغّرات ويحدّث المعرض (site/data.json)
// التشغيل:  npm run build

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');

const ROOT = path.join(__dirname, '..');
const IMAGES_DIR = path.join(ROOT, 'images');
const SITE_DIR = path.join(ROOT, 'site');
const OUT_DIR = path.join(SITE_DIR, 'gallery');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'shop.config.json'), 'utf8'));

const FULL_MAX = 1920;  // أطول ضلع للصورة الكبيرة
const THUMB_MAX = 600;  // عرض المصغّرة
const SUPPORTED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.tif', '.tiff', '.gif']);

sharp.cache(false);

const collator = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });

async function processImage(src, outDir, relDir) {
  const buf = fs.readFileSync(src);
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12);
  const fullName = `${hash}.webp`;
  const thumbName = `${hash}_t.webp`;
  const metaName = `${hash}.json`;
  const fullPath = path.join(outDir, fullName);
  const thumbPath = path.join(outDir, thumbName);
  const metaPath = path.join(outDir, metaName);

  let meta;
  if (fs.existsSync(fullPath) && fs.existsSync(thumbPath) && fs.existsSync(metaPath)) {
    meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } else {
    // .rotate() يعدّل اتجاه صور الموبايل حسب بيانات EXIF
    const base = () => sharp(buf, { failOn: 'none' }).rotate();

    const full = await base()
      .resize({ width: FULL_MAX, height: FULL_MAX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    fs.writeFileSync(fullPath, full.data);

    await base()
      .resize({ width: THUMB_MAX, withoutEnlargement: true })
      .webp({ quality: 72, effort: 5 })
      .toFile(thumbPath);

    // صورة صغيرة جداً ومضبّبة تظهر لحظياً قبل ما تتحمّل المصغّرة
    const lq = await base().resize({ width: 16 }).webp({ quality: 40 }).toBuffer();

    meta = {
      w: full.info.width,
      h: full.info.height,
      lq: `data:image/webp;base64,${lq.toString('base64')}`,
    };
    fs.writeFileSync(metaPath, JSON.stringify(meta));
  }

  return {
    keep: [fullName, thumbName, metaName],
    item: {
      src: `${relDir}/${fullName}`,
      thumb: `${relDir}/${thumbName}`,
      w: meta.w,
      h: meta.h,
      lq: meta.lq,
    },
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const categories = [];
  let total = 0;
  let skipped = [];

  for (const cat of config.categories) {
    const srcDir = path.join(IMAGES_DIR, cat.folder);
    const outDir = path.join(OUT_DIR, cat.id);
    fs.mkdirSync(srcDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });

    // الأحدث أولاً (أسماء صور الموبايل تحتوي التاريخ)
    const files = fs.readdirSync(srcDir)
      .filter((f) => !f.startsWith('.'))
      .sort((a, b) => collator.compare(b, a));

    const items = [];
    const keep = new Set();
    for (const f of files) {
      const ext = path.extname(f).toLowerCase();
      const full = path.join(srcDir, f);
      if (!fs.statSync(full).isFile()) continue;
      if (!SUPPORTED.has(ext)) {
        if (!['.md', '.txt'].includes(ext) && f !== '.gitkeep') skipped.push(`${cat.folder}/${f}`);
        continue;
      }
      try {
        const r = await processImage(full, outDir, `gallery/${cat.id}`);
        if (keep.has(r.keep[0])) continue; // نفس الصورة مكررة
        r.keep.forEach((k) => keep.add(k));
        items.push(r.item);
        process.stdout.write('.');
      } catch (e) {
        skipped.push(`${cat.folder}/${f} (${e.message})`);
      }
    }

    // نمسح الملفات القديمة للصور اللي انحذفت
    for (const f of fs.readdirSync(outDir)) {
      if (!keep.has(f)) fs.rmSync(path.join(outDir, f));
    }

    categories.push({ id: cat.id, label: cat.label, items });
    total += items.length;
  }

  const data = {
    shop: {
      name: config.name,
      tagline: config.tagline,
      phone: config.phone,
      whatsapp: config.whatsapp,
      whatsappMessage: config.whatsappMessage,
      mapUrl: config.mapUrl,
    },
    categories,
    builtAt: new Date().toISOString(),
  };
  // data.json يتحمّل دائماً جديد من الموقع (بدون كاش)، فالصور الجديدة تطلع فوراً
  fs.writeFileSync(path.join(SITE_DIR, 'data.json'), JSON.stringify(data));
  const oldJs = path.join(SITE_DIR, 'data.js');
  if (fs.existsSync(oldJs)) fs.rmSync(oldJs);

  console.log('\n');
  for (const c of categories) console.log(`  ${c.label}: ${c.items.length} صورة`);
  console.log(`\n✔ تم تحديث المعرض — المجموع ${total} صورة`);
  if (skipped.length) {
    console.log('\n⚠ ملفات ما انضافت (الصيغة غير مدعومة، حوّلها لـ JPG):');
    skipped.forEach((s) => console.log('   - ' + s));
  }
}

main().catch((e) => {
  console.error('✖ صار خطأ:', e);
  process.exit(1);
});
