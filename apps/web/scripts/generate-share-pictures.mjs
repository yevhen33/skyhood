// Draws the pictures shown under shared links: `node scripts/generate-share-pictures.mjs` (from
// apps/web). public/og-image*.jpg are for pages without a city; api/share-picture.ts writes the
// city's name on share-picture/city.*.png. Only needed after a design change: they are committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const WEB = new URL('../', import.meta.url);
const ROOT = new URL('../../', WEB);
const read = (path, base = WEB) => readFileSync(new URL(path, base));
const dataUri = (type, file) => `data:${type};base64,${file.toString('base64')}`;

const TEXTS = {
  en: {
    any: ['Weather', 'in any city'],
    forecast: '14-day forecast',
    news: 'World news',
    topics: ['Earthquakes', 'Storms', 'Wildfires', 'Floods']
  },
  uk: {
    any: ['Погода', 'у будь-якому місті'],
    forecast: 'Погода на 14 днів',
    news: 'Новини планети',
    topics: ['Землетруси', 'Шторми', 'Пожежі', 'Повені']
  },
  ru: {
    any: ['Погода', 'в любом городе'],
    forecast: 'Погода на 14 дней',
    news: 'Новости планеты',
    topics: ['Землетрясения', 'Штормы', 'Пожары', 'Наводнения']
  }
};

const TOPIC_LOOKS = [
  ['#b42318', '#fdeceb', 'M2.5 12h3.5l2.5-7 4 14 3-10 2 3h4'],
  ['#1f5bff', '#eaf0ff', 'M12 9a3 3 0 1 1-3 3c0-5 4-8 9-8M12 15a3 3 0 1 1 3-3c0 5-4 8-9 8'],
  [
    '#b45a00',
    '#fff3dc',
    'M12 3c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.5-3.5 2-5.5 1.5 1 2 2 2 3.5 1.5-2 2-5 1.5-9Z'
  ],
  ['#1d7fb8', '#e4f3fb', 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0']
];

const letters = /'(M7\.2[^']+)'/.exec(
  read('packages/ui/src/components/wordmarkShapes.ts', ROOT).toString()
)[1];
const wordmark = `<svg width="169" height="54" viewBox="0 0 103 33"><path fill="#fff" d="${letters}"/><circle fill="#ffb300" cx="63.7" cy="19.3" r="6.7"/><circle fill="#7fa0ff" cx="78.3" cy="19.3" r="6.7"/><path fill="#fff" d="M82.6 14.2a6.7 6.7 0 1 0 0 10.3 6 6 0 0 1 0-10.3Z"/></svg>`;

const fonts = ['latin', 'latin-ext', 'cyrillic-ext', 'cyrillic']
  .map(subset => {
    const file = read(
      `node_modules/@fontsource-variable/onest/files/onest-${subset}-wght-normal.woff2`,
      ROOT
    );
    return `@font-face{font-family:"Onest ${subset}";src:url(${dataUri('font/woff2', file)});font-weight:100 900}`;
  })
  .join('');
const sky = dataUri('image/webp', read('public/sky/partly-day-wide.webp'));

function page(texts, withCity) {
  const topics = texts.topics.map((topic, index) => {
    const [color, background, path] = TOPIC_LOOKS[index];
    return `<li><i style="background:${background}"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></i>${topic}</li>`;
  });
  return `<!doctype html><meta charset="utf8"><style>${fonts}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:630px;position:relative;background:#e9eef9;color:#0b1b4d;font:600 44px/1.15 "Onest latin","Onest latin-ext","Onest cyrillic","Onest cyrillic-ext"}
section{position:absolute;top:36px;height:558px;border-radius:36px;overflow:hidden}
.city{left:36px;width:640px;padding:44px 48px;color:#fff;background:linear-gradient(100deg,rgb(14 26 66/62%),rgb(14 26 66/5%)),url(${sky}) center/cover}
.any{position:absolute;left:48px;bottom:128px;white-space:nowrap}
.forecast{position:absolute;left:48px;bottom:48px;font-size:34px;font-weight:500}
.news{left:700px;width:464px;padding:44px 36px;background:#fff}
ul{display:grid;gap:24px;margin-top:40px;list-style:none;font-size:34px;font-weight:500}
li{display:flex;align-items:center;gap:20px;white-space:nowrap}
i{width:72px;height:72px;border-radius:22px;display:grid;place-items:center}
h1{font-size:44px;line-height:1.15;white-space:nowrap}
</style><section class="city">${wordmark}${withCity ? '' : `<p class="any">${texts.any.join('<br>')}</p>`}<p class="forecast">${texts.forecast}</p></section>
<section class="news"><h1>${texts.news}</h1><ul>${topics.join('')}</ul></section>`;
}

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [language, texts] of Object.entries(TEXTS)) {
  for (const withCity of [false, true]) {
    await tab.setContent(page(texts, withCity));
    await tab.evaluate(async () => {
      await document.fonts.ready;
      // The largest size at which the longer line fits.
      const any = document.querySelector('.any');
      const title = document.querySelector('h1');
      title.style.fontSize = `${Math.min(44, Math.floor((44 * 392) / title.scrollWidth))}px`;
      for (let size = 90; any && size > 30; size -= 2) {
        any.style.fontSize = `${size}px`;
        if (any.offsetWidth <= 548) break;
      }
    });
    const picture = sharp(await tab.screenshot());
    const suffix = language === 'en' ? '' : `.${language}`;
    const [path, file] = withCity
      ? [`share-picture/city.${language}.png`, picture.png({ palette: false, compressionLevel: 9 })]
      : [`public/og-image${suffix}.jpg`, picture.jpeg({ quality: 88, mozjpeg: true })];
    writeFileSync(new URL(path, WEB), await file.toBuffer());
  }
}
await browser.close();
