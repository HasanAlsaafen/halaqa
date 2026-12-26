/* تنبيه تأخر الرفع: يرسل إشعارا إلى الهواتف المشتركة التي لم تتصل منذ انتهاء آخر درس.
   السر الوحيد المطلوب: HALAQA_KEY (رابط الحلقة أو مفتاحها). سجلات المستودع العام علنية، فلا يُطبع هنا اسم ولا مفتاح. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import webpush from 'web-push';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const API = html.match(/apiKey:"([^"]+)"/)[1], PID = html.match(/projectId:"([^"]+)"/)[1];
const ROOT = `${process.env.FS_BASE || 'https://firestore.googleapis.com'}/v1/projects/${PID}/databases/(default)/documents`;
const NOW = process.env.NOW ? Date.parse(process.env.NOW) : Date.now(), TEST = process.env.TEST === 'true';
const keys = (process.env.HALAQA_KEY || '').split(/[\s,]+/).filter(Boolean).map(x => { const m = x.match(/[?&]k=([^&#]+)/); return m ? decodeURIComponent(m[1]) : x; }).filter(x => x.length >= 20);
if (!keys.length) { console.log('HALAQA_KEY secret is not set; nothing to do.'); process.exit(0); }

const dec = v => 'integerValue' in v ? +v.integerValue : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'nullValue' in v ? null : Object.values(v)[0];
const enc = v => typeof v === 'number' ? { integerValue: String(Math.round(v)) } : typeof v === 'string' ? { stringValue: v } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
const doc = d => ({ id: d.name.split('/').pop(), ...dec({ mapValue: { fields: d.fields || {} } }) });
const get = async p => { const r = await fetch(`${ROOT}/${p}${p.includes('?') ? '&' : '?'}key=${API}`); if (r.status === 404) return null; if (!r.ok) throw new Error('read ' + r.status); return r.json(); };
const patch = async (p, o) => { const r = await fetch(`${ROOT}/${p}?${Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&')}&key=${API}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)])) }) }); if (!r.ok) throw new Error('write ' + r.status); };
const del = p => fetch(`${ROOT}/${p}?key=${API}`, { method: 'DELETE' });

/* وقت العشاء في الخليل، كما في التطبيق */
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI, fixA = a => ((a % 360) + 360) % 360, fixH = h => ((h % 24) + 24) % 24;
const julian = (y, m, d) => { if (m <= 2) { y--; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; };
const sun = jd => { const D = jd - 2451545, g = fixA(357.529 + 0.98560028 * D), q = fixA(280.459 + 0.98564736 * D), L = fixA(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g))), e = 23.439 - 0.00000036 * D; const RA = fixH(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15); return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - RA }; };
export const isha = (ds, adj = 1) => { const [y, m, d] = ds.split('-').map(Number), lat = 31.532, lng = 35.099, j0 = julian(y, m, d) - lng / 360; let t = 17; for (let k = 0; k < 3; k++) { const s = sun(j0 + t / 24), noon = 12 - lng / 15 - s.eqt, c = (Math.sin(rad(-18)) - Math.sin(rad(s.decl)) * Math.sin(rad(lat))) / (Math.cos(rad(s.decl)) * Math.cos(rad(lat))); t = noon + deg(Math.acos(Math.max(-1, Math.min(1, c)))) / 15; } return Date.UTC(y, m - 1, d) + t * 3600e3 + adj * 60e3; };
const localDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Hebron', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
const shift = (ds, n) => new Date(Date.parse(ds + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), wd = ds => new Date(ds + 'T12:00:00Z').getUTCDay();

let n = 0;
for (const K of keys) {
  n++;
  /* مفتاحا الإشعارات مشتقان من مفتاح الحلقة، فلا يلزم سر ثان */
  const ec = crypto.createECDH('prime256v1'); ec.setPrivateKey(crypto.createHash('sha256').update('halaqa-vapid:' + K).digest());
  const b64u = b => b.toString('base64url'), pub = b64u(ec.getPublicKey()), prv = b64u(crypto.createHash('sha256').update('halaqa-vapid:' + K).digest());
  webpush.setVapidDetails('https://hasanalsaafen.github.io/halaqa/', pub, prv);
  const list = []; let tok = '';
  do { const r = await get(`h/${K}/sheikhs?pageSize=200${tok ? '&pageToken=' + tok : ''}`); (r?.documents || []).forEach(d => list.push(doc(d))); tok = r?.nextPageToken || ''; } while (tok);
  if (!list.some(x => x.id[0] !== '_')) { console.log(`halaqa ${n}: no sheikhs found, skipped`); continue; }
  if ((list.find(x => x.id === '_push') || {}).pub !== pub) { await patch(`h/${K}/sheikhs/_push`, { pub }); console.log(`halaqa ${n}: public key saved`); }
  const cfg = list.find(x => x.id === '_cfg') || {}, adj = Number.isFinite(cfg.iadj) ? cfg.iadj : 1, subs = list.filter(x => x.id.startsWith('_sub_') && x.sub);
  let d = localDay(NOW), close = 0; for (let k = 0; k < 8; k++, d = shift(d, -1)) if ([3, 5].includes(wd(d)) && (close = isha(d, adj) + 600e3) <= NOW) break;
  const ses = await get(`h/${K}/sessions/${d}`), cancelled = ses && doc(ses).cancelled;
  let sent = 0, skip = 0, gone = 0, bad = 0;
  for (const x of subs) {
    const s = list.find(z => z.id === x.sid), pn = x.pn || {};
    const due = s && !cancelled && s['in' + wd(d)] !== false && NOW - close < 40 * 3600e3 && !((x.seen || 0) >= close) && x.fin !== d && (pn.d !== d || (pn.c < 2 && NOW - pn.at > 10 * 3600e3));
    if (!due && !TEST) { skip++; continue; }
    /* الوسم يجب أن يكون base64url صحيح الطول، وإلا رفضته خوادم Apple (400 BadWebPushTopic) */
    try { await webpush.sendNotification(JSON.parse(x.sub), JSON.stringify({ t: TEST ? 'test' : 'up' }), { TTL: 2 * 86400, urgency: 'high', topic: 'halaqaup' }); sent++; if (!TEST) await patch(`h/${K}/sheikhs/${x.id}`, { pn: { d, c: pn.d === d ? pn.c + 1 : 1, at: NOW } }); }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { gone++; await del(`h/${K}/sheikhs/${x.id}`); } else { bad++; console.log('push error', e.statusCode || e.message, (String(e.body || '').match(/"reason"\s*:\s*"([A-Za-z]{1,40})"/) || [])[1] || ''); } }
  }
  console.log(`halaqa ${n}: phones ${subs.length}, sent ${sent}, up to date ${skip}, removed ${gone}, failed ${bad}`);
}
