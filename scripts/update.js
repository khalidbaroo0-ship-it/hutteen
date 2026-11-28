#!/usr/bin/env node
// أمر واحد: يضغط الصور، يحدّث المعرض، وينشر التغييرات على GitHub
// التشغيل:  npm run update

const { execSync } = require('child_process');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const run = (cmd, opts = {}) => execSync(cmd, { cwd: ROOT, stdio: 'inherit', ...opts });
const out = (cmd) => execSync(cmd, { cwd: ROOT, encoding: 'utf8' }).trim();

run('node scripts/build.js');

try {
  out('git --version');
} catch (e) {
  console.log('\nℹ git مو منصّب، فالصور ما انرفعت. ارفعها من موقع GitHub (شوف README).');
  process.exit(0);
}

run('git add -A images shop.config.json');
if (!out('git status --porcelain images shop.config.json')) {
  console.log('\nℹ ماكو صور جديدة للنشر.');
  process.exit(0);
}
const date = new Date().toISOString().slice(0, 10);
run(`git commit -m "إضافة صور جديدة ${date}"`);
console.log('\n⏫ جاري الرفع على GitHub...');
run('git push');
console.log('\n✔ تم! الموقع يتحدّث خلال دقيقتين تقريباً.');
