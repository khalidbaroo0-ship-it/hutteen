// usage: node scripts/wstills.mjs outDir frame1 frame2 ...   (renders WinterAdPreview stills with one bundle)
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'path';
const [outDir, ...frames] = process.argv.slice(2);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browser = await openBrowser('chrome', {browserExecutable: '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell', chromiumOptions: {gl: 'swangle'}});
const comp = await selectComposition({serveUrl, id: 'WinterAdPreview', puppeteerInstance: browser, chromiumOptions: {gl: 'swangle'}});
for (const fr of frames) {
  const t = Date.now();
  await renderStill({composition: comp, serveUrl, frame: Number(fr), output: `${outDir}/f${String(fr).padStart(4, '0')}.jpg`, imageFormat: 'jpeg', jpegQuality: 85, puppeteerInstance: browser, chromiumOptions: {gl: 'swangle'}});
  console.log(fr, ((Date.now() - t) / 1000).toFixed(1) + 's');
}
await browser.close({silent: true});
