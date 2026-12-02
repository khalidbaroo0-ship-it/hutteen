// Cairo + Tajawal (Google Fonts) self-hosted from public/fonts so renders never depend on the network.
import {continueRender, delayRender, staticFile} from 'remotion';
import faces from './data/fonts.json';

const handle = delayRender('Loading Cairo / Tajawal');
const seen = new Set<string>();
Promise.all(
  (faces as [string, string, string, string][]).flatMap(([family, weight, file, range]) => {
    // Cairo ships as one variable file per subset: register it once with a weight range.
    const variable = family === 'Cairo';
    const key = variable ? `${family}-${file.split('-').pop()}` : file;
    if (seen.has(key)) return [];
    seen.add(key);
    const face = new FontFace(family, `url(${staticFile('fonts/' + file)}) format('woff2')`, {
      weight: variable ? '200 1000' : weight,
      unicodeRange: range,
      display: 'block',
    });
    return [face.load().then((f) => document.fonts.add(f))];
  }),
)
  .then(() => continueRender(handle))
  .catch((e) => {
    console.error(e);
    continueRender(handle);
  });
