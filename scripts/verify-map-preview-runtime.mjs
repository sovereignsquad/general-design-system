// On a phone, the map's selected-pin preview card is fully visible (#1037): after tapping a pin
// in the Map Surface entry at 390px, no ancestor that clips its overflow cuts the card off.

import { createCdpClient, launchBrowser, startPreviewServer, wait, waitForReady, evaluate } from './lib/browser-runtime.mjs';

const baseUrl = (process.env.GDS_A11Y_BASE_URL ?? 'http://127.0.0.1:4173/general-design-system').replace(/\/$/, '');
const ownsPreviewServer = !process.env.GDS_A11Y_BASE_URL;
const failures = [];
let measured = null;

const server = await startPreviewServer({ ownsPreviewServer, baseUrl, verificationLabel: 'map-preview' });
const session = await launchBrowser({ tmpPrefix: 'gds-map-preview-', portBase: 9800, portRange: 100, windowSize: '390,844', verificationLabel: 'map-preview', unrefBrowser: true });

try {
  const client = await createCdpClient(session.webSocketDebuggerUrl);
  await client.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await client.send('Page.navigate', { url: `${baseUrl}/patterns/public#entry-gds-map` });
  if (!(await waitForReady(client))) failures.push('/patterns/public did not render.');
  let tapped = false;
  for (let i = 0; i < 50 && !tapped; i += 1) {
    tapped = await evaluate(client, `(() => {
      const pin = document.querySelector('#entry-gds-map .leaflet-marker-icon');
      if (!pin) return false;
      pin.scrollIntoView({ block: 'center' });
      pin.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return true;
    })()`);
    if (!tapped) await wait(200);
  }
  if (!tapped) failures.push('No map pin rendered in the Map Surface entry.');
  let card = null;
  for (let i = 0; i < 30 && tapped && !card; i += 1) {
    await wait(100);
    card = await evaluate(client, `(() => {
      const card = document.querySelector('#entry-gds-map [data-gds-map-pin-preview-card]');
      if (!card) return null;
      const r = card.getBoundingClientRect();
      const clips = [];
      for (let el = card.parentElement; el && el !== document.body; el = el.parentElement) {
        const cs = getComputedStyle(el);
        if (!/(hidden|clip|auto|scroll)/.test(cs.overflowX + cs.overflowY)) continue;
        const p = el.getBoundingClientRect();
        if (r.top < p.top - 1 || r.bottom > p.bottom + 1 || r.left < p.left - 1 || r.right > p.right + 1) {
          clips.push({ attrs: [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-')).join(',') || el.className.toString().slice(0, 40), hidden: Math.round(Math.max(0, r.bottom - p.bottom) + Math.max(0, p.top - r.top)) });
        }
      }
      return { height: Math.round(r.height), clips };
    })()`);
  }
  if (tapped && !card) failures.push('Tapping a pin showed no preview card.');
  if (card) {
    measured = card;
    for (const clip of card.clips) failures.push(`The preview card (${card.height}px) is cut off by ${clip.attrs}: ${clip.hidden}px hidden.`);
  }
  await client.close();
} finally {
  await session.close();
  await server?.kill('SIGTERM');
}

if (failures.length) {
  console.error(`Map preview failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`Map preview passed: at 390px the selected-pin card (${measured.height}px) is fully visible.`);
process.exit(0);
