// Job eseguito da GitHub Actions ogni 5 minuti.
// - manda le notifiche push agli amici (nuove foto/video, commenti, chat)
// - dopo il viaggio cancella le posizioni
// I registri di Actions sono pubblici: qui si stampano solo conteggi e codici di errore,
// mai nomi, testi, codici utente o dei dispositivi.
// Credenziali: token temporaneo del service account "notifier" (nessuna chiave salvata).

const PROJECT = 'travel-with-family-and-friends';
const TOKEN = process.env.ACCESS_TOKEN;
const DRY = process.env.DRY_RUN === '1';
const SITE = 'https://gabry94.github.io/marsa-alam-live/';
const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const LOC_DELETE_AFTER = Date.parse('2026-12-30T00:00:00+01:00');

if (!TOKEN) { console.error('ACCESS_TOKEN mancante'); process.exit(1); }

async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const txt = await r.text();
  let body; try { body = txt ? JSON.parse(txt) : {}; } catch { body = { raw: txt }; }
  if (!r.ok) { const e = new Error(`HTTP ${r.status} ${(body.error && body.error.status) || ''}`.trim()); e.status = r.status; e.body = body; throw e; }
  return body;
}

// --- conversione valori Firestore REST ---
function val(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('nullValue' in v) return null;
  if ('mapValue' in v) return obj(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  return undefined;
}
function obj(fields) { const o = {}; for (const k in fields) o[k] = val(fields[k]); return o; }
function doc(d) { return { _name: d.name, _id: d.name.split('/').pop(), _path: d.name.split('/documents/')[1], ...obj(d.fields || {}) }; }

async function list(col) {
  const out = []; let page = '';
  do {
    const r = await api(`${DB}/${col}?pageSize=300${page ? '&pageToken=' + encodeURIComponent(page) : ''}`);
    (r.documents || []).forEach(d => out.push(doc(d)));
    page = r.nextPageToken;
  } while (page);
  return out;
}

async function since(col, t, group = false) {
  const q = {
    structuredQuery: {
      from: [{ collectionId: col, allDescendants: group }],
      where: { fieldFilter: { field: { fieldPath: 't' }, op: 'GREATER_THAN', value: { integerValue: String(t) } } },
      orderBy: [{ field: { fieldPath: 't' }, direction: 'ASCENDING' }],
      limit: 200,
    },
  };
  const r = await api(`${DB}:runQuery`, { method: 'POST', body: JSON.stringify(q) });
  return r.filter(x => x.document).map(x => doc(x.document));
}

async function getDoc(path) {
  try { return doc(await api(`${DB}/${path}`)); } catch (e) { if (e.status === 404) return null; throw e; }
}
async function setDoc(path, fields) {
  const f = {};
  for (const [k, v] of Object.entries(fields)) f[k] = typeof v === 'number' ? { integerValue: String(Math.round(v)) } : { stringValue: String(v) };
  return api(`${DB}/${path}`, { method: 'PATCH', body: JSON.stringify({ fields: f }) });
}
async function delDoc(name) { return api(`https://firestore.googleapis.com/v1/${name}`, { method: 'DELETE' }); }

// --- invio FCM ---
async function send(token, title, body, tag) {
  if (DRY) { console.log('[dry] notifica di tipo', tag); return true; }
  try {
    await api(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
      method: 'POST',
      body: JSON.stringify({ message: {
        token,
        data: { title, body, tag, link: SITE },
        webpush: { headers: { Urgency: 'normal', TTL: '86400' }, fcm_options: { link: SITE } },
      } }),
    });
    return true;
  } catch (e) {
    const code = JSON.stringify(e.body || '');
    if (e.status === 404 || /UNREGISTERED|INVALID_ARGUMENT|registration-token-not-registered/.test(code)) return 'gone';
    console.error('FCM', e.message); return false;
  }
}

function short(s, n = 90) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

async function main() {
  const now = Date.now();
  const meta = await getDoc('meta/notify');
  if (!meta || !meta.t) {
    await setDoc('meta/notify', { t: now, started: now });
    console.log('Checkpoint creato, nessuna notifica al primo giro.');
    return;
  }
  const cp = meta.t;

  const [posts, comments, chat] = await Promise.all([since('posts', cp), since('comments', cp, true), since('chat', cp)]);
  console.log(`Dal checkpoint: ${posts.length} post, ${comments.length} commenti, ${chat.length} chat`);

  let maxT = cp;
  [...posts, ...comments, ...chat].forEach(x => { if (x.t > maxT) maxT = x.t; });

  if (posts.length + comments.length + chat.length) {
    const travelers = new Set((await list('travelers')).map(t => t._id));
    const recipients = (await list('tokens')).filter(r => !travelers.has(r._id) && r.list && Object.keys(r.list).length);

    for (const r of recipients) {
      const pref = r.pref || 'all';
      if (pref === 'none') continue;
      const mine = x => x.uid === r._id || x.by === r._id;
      const p = posts.filter(x => !mine(x));
      const c = pref === 'all' ? comments.filter(x => !mine(x)) : [];
      const m = pref === 'all' ? chat.filter(x => !mine(x)) : [];
      const n = p.length + c.length + m.length;
      if (!n) continue;

      let title, body, tag;
      if (n === 1 && p.length) {
        const x = p[0];
        title = `${x.name || 'Nuovo'} ha caricato ${x.type === 'photo' ? 'una foto' : 'un video'}`;
        body = short(x.caption) || 'Tocca per vederla'; tag = 'post';
      } else if (n === 1 && c.length) {
        title = `${c[0].name} ha commentato`; body = short(c[0].text); tag = 'comment';
      } else if (n === 1 && m.length) {
        title = `${m[0].name} in chat`; body = short(m[0].text); tag = 'chat';
      } else {
        const parts = [];
        if (p.length) parts.push(`${p.length} ${p.length === 1 ? 'nuovo contenuto' : 'nuovi contenuti'}`);
        if (c.length) parts.push(`${c.length} ${c.length === 1 ? 'commento' : 'commenti'}`);
        if (m.length) parts.push(`${m.length} ${m.length === 1 ? 'messaggio' : 'messaggi'}`);
        title = 'Marsa Alam 2026'; body = parts.join(', '); tag = 'digest';
      }

      const gone = [];
      for (const tk of Object.keys(r.list)) {
        const ok = await send(tk, title, body, tag);
        if (ok === 'gone') gone.push(tk);
      }
      console.log(`→ 1 destinatario, tipo ${tag} (${Object.keys(r.list).length} disp.)`);
      if (gone.length && !DRY) {
        const mask = gone.map(g => `updateMask.fieldPaths=${encodeURIComponent('list.`' + g.replace(/`/g, '\\`') + '`')}`).join('&');
        await api(`${DB}/tokens/${r._id}?${mask}`, { method: 'PATCH', body: JSON.stringify({ fields: {} }) }).catch(e => console.error('pulizia token', e.message));
      }
    }
  }

  if (!DRY) await setDoc('meta/notify', { t: maxT, started: meta.started || now, ran: now });

  // Posizioni: cancellate dopo il rientro
  if (now >= LOC_DELETE_AFTER) {
    const locs = await list('loc');
    for (const l of locs) { if (!DRY) await delDoc(l._name); }
    if (locs.length) console.log('Posizioni cancellate:', locs.length);
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
