// Tombola Xmas Day: regole Firestore, controllo accessi, collaudo e pulizia (dalla scheda Actions o al push). v4
const fs = require('fs');
const P = 'travel-with-family-and-friends';
const API_KEY = 'AIzaSyDADSLyWEKacqG9ZOBFhqSiLKVQNh4g3Iw';
const DB = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const T = process.env.ACCESS_TOKEN, ACT = process.env.ACT || 'deploy';
const log = [];
const say = (...a) => { const s = a.join(' '); console.log(s); log.push(s); };

async function call(url, opt = {}, token = T) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (token === T) h['x-goog-user-project'] = P;
  const r = await fetch(url, { ...opt, headers: h });
  const t = await r.text();
  let j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t.slice(0, 200) }; }
  return { ok: r.ok, status: r.status, j };
}
async function must(url, opt, token) { const r = await call(url, opt, token); if (!r.ok) throw new Error(`${r.status} ${JSON.stringify(r.j).slice(0, 400)}`); return r.j; }

async function deploy(content = fs.readFileSync('firestore.rules', 'utf8')) {
  const rs = await must(`https://firebaserules.googleapis.com/v1/projects/${P}/rulesets`, { method: 'POST', body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content }] } }) });
  say('Regole compilate:', rs.name);
  const name = `projects/${P}/releases/cloud.firestore`;
  await must(`https://firebaserules.googleapis.com/v1/${name}`, { method: 'PATCH', body: JSON.stringify({ release: { name, rulesetName: rs.name } }) });
  say('Regole pubblicate su Firestore');
}

async function anon() {
  const c = await call(`https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config`);
  if (!c.ok) { say('Config Auth non leggibile:', c.status, JSON.stringify(c.j).slice(0, 200)); return; }
  const on = !!(c.j.signIn && c.j.signIn.anonymous && c.j.signIn.anonymous.enabled);
  say('Accesso anonimo attivo:', on);
  if (!on) {
    const u = await call(`https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config?updateMask=signIn.anonymous.enabled`, { method: 'PATCH', body: JSON.stringify({ signIn: { anonymous: { enabled: true } } }) });
    say('Attivazione accesso anonimo:', u.ok ? 'fatta' : `${u.status} ${JSON.stringify(u.j).slice(0, 200)}`);
  }
  const d = (c.j.authorizedDomains || []);
  say('Domini autorizzati:', d.join(', '));
}

// ---- collaudo con utenti anonimi veri, attraverso le regole ----
const fv = v => Array.isArray(v) ? { arrayValue: { values: v.map(fv) } } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) };
const doc = o => JSON.stringify({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fv(v)])) });
async function user() { const r = await must(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, { method: 'POST', body: JSON.stringify({ returnSecureToken: true }) }, null); return { tok: r.idToken, uid: r.localId }; }
const create = (u, path, id, o) => call(`${DB}/${path}?documentId=${id}`, { method: 'POST', body: doc(o) }, u.tok);
const patch = (u, path, o, mask) => call(`${DB}/${path}?${mask.map(m => 'updateMask.fieldPaths=' + m).join('&')}`, { method: 'PATCH', body: doc(o) }, u.tok);
const get = (u, path) => call(`${DB}/${path}`, {}, u && u.tok);
let fails = 0;
const testUids = [];
function expect(label, r, ok) { const pass = r.ok === ok; if (!pass) fails++; say(pass ? 'OK ' : 'ERRORE', label, '->', r.status); }

async function test(K) {
  const A = await user(), B = await user(), H = await user(), X = await user();
  testUids.push(A.uid, B.uid, H.uid, X.uid);
  say('Utenti di prova creati');
  expect('parola sbagliata rifiutata', await create(X, 'tombola_players', X.uid, { k: 'x'.repeat(30), name: 'Intruso', t: 1 }), false);
  expect('senza parola niente lettura cartelle', await call(`${DB}/tombola_cards/1`, {}, X.tok), false);
  expect('giocatore A entra', await create(A, 'tombola_players', A.uid, { k: K.player, name: 'Prova A', t: 1 }), true);
  expect('giocatore B entra', await create(B, 'tombola_players', B.uid, { k: K.player, name: 'Prova B', t: 1 }), true);
  expect('A non può entrare al posto di B', await create(A, 'tombola_players', 'altro' + B.uid, { k: K.player, name: 'Finto', t: 1 }), false);
  expect('parola giocatore non vale per il tabellone', await create(A, 'tombola_hosts', A.uid, { k: K.player, t: 1 }), false);
  expect('tabellone entra', await create(H, 'tombola_hosts', H.uid, { k: K.host, t: 1 }), true);
  expect('il tabellone apre la partita', await patch(H, 'tombola_game/state', { drawn: [] }, ['drawn']), true);
  expect('A prende la cartella 59', await create(A, 'tombola_cards', '59', { uid: A.uid, name: 'Prova A', marks: [], t: 1 }), true);
  expect('B non può prendere la 59', await create(B, 'tombola_cards', '59', { uid: B.uid, name: 'Prova B', marks: [], t: 1 }), false);
  expect('B non può segnare sulla 59', await patch(B, 'tombola_cards/59', { marks: [9] }, ['marks']), false);
  expect('A segna sulla 59', await patch(A, 'tombola_cards/59', { marks: [9, 18] }, ['marks']), true);
  expect('A non può cambiare proprietario', await patch(A, 'tombola_cards/59', { uid: B.uid }, ['uid']), false);
  expect('cartella 61 non esiste', await create(B, 'tombola_cards', '61', { uid: B.uid, name: 'Prova B', marks: [], t: 1 }), false);
  expect('B legge le cartelle', await get(B, 'tombola_cards/59'), true);
  expect('B non scrive i numeri estratti', await patch(B, 'tombola_game/state', { drawn: [1] }, ['drawn']), false);
  expect('il tabellone scrive i numeri estratti', await patch(H, 'tombola_game/state', { drawn: [5, 25] }, ['drawn']), true);
  expect('A legge i numeri estratti', await get(A, 'tombola_game/state'), true);
  expect('a partita iniziata B non prende cartelle', await create(B, 'tombola_cards', '10', { uid: B.uid, name: 'Prova B', marks: [], t: 1 }), false);
  expect('a partita iniziata A non lascia la sua', await call(`${DB}/tombola_cards/59`, { method: 'DELETE' }, A.tok), false);
  expect('a partita iniziata A segna ancora', await patch(A, 'tombola_cards/59', { marks: [9, 18, 29] }, ['marks']), true);
  expect('il tabellone segna una cartella di carta', await create(H, 'tombola_cards', '60', { uid: H.uid, name: 'Carta', marks: [], t: 1, paper: true }), true);
  expect('il tabellone libera la 59', await call(`${DB}/tombola_cards/59`, { method: 'DELETE' }, H.tok), true);
  expect('il tabellone azzera la partita', await patch(H, 'tombola_game/state', { drawn: [] }, ['drawn']), true);
  expect('a partita azzerata B prende una cartella', await create(B, 'tombola_cards', '10', { uid: B.uid, name: 'Prova B', marks: [], t: 1 }), true);
  expect('a partita azzerata B lascia la sua', await call(`${DB}/tombola_cards/10`, { method: 'DELETE' }, B.tok), true);
  expect('estraneo non legge la partita', await get(X, 'tombola_game/state'), false);
  expect('le altre raccolte restano chiuse', await get(A, 'chat'), false);
  say(fails ? `COLLAUDO FALLITO: ${fails} errori` : 'COLLAUDO SUPERATO');
}

async function snapshot() {
  const keep = {};
  for (const p of ['tombola_game/state', 'tombola_cards/10', 'tombola_cards/59', 'tombola_cards/60']) { const r = await call(`${DB}/${p}`); if (r.ok) keep[p] = r.j.fields; }
  return keep;
}
async function restore(keep, uids) {
  for (const p of ['tombola_game/state', 'tombola_cards/10', 'tombola_cards/59', 'tombola_cards/60']) {
    if (keep[p]) await must(`${DB}/${p}`, { method: 'PATCH', body: JSON.stringify({ fields: keep[p] }) });
    else await call(`${DB}/${p}`, { method: 'DELETE' });
  }
  for (const u of uids) for (const c of ['tombola_players', 'tombola_hosts']) await call(`${DB}/${c}/${u}`, { method: 'DELETE' });
  say('Stato della partita ripristinato, dati di prova cancellati');
}
async function wipe() {
  let n = 0;
  for (const col of ['tombola_cards', 'tombola_game', 'tombola_players', 'tombola_hosts']) {
    for (;;) {
      const r = await must(`${DB}/${col}?pageSize=300`);
      const docs = r.documents || [];
      for (const d of docs) { await must(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE' }); n++; }
      if (docs.length < 300) break;
    }
  }
  say('Dati della tombola cancellati:', n);
}

(async () => {
  try {
    if (ACT === 'deploy' || ACT === 'all') { await anon(); await deploy(); }
    if (ACT === 'all' || ACT === 'test') {
      // chiavi di prova generate qui e mai salvate: valgono solo finché il collaudo è in corso
      const crypto = require('crypto');
      const rnd = () => crypto.randomBytes(30).toString('base64url').slice(0, 36);
      const K = { player: rnd(), host: rnd() };
      const h = k => crypto.createHash('sha256').update(k).digest('hex');
      const base = fs.readFileSync('firestore.rules', 'utf8');
      const tmp = base.replace(/(function tPlayerKey\(k\) \{ return tHash\(k\) in \[)/, `$1'${h(K.player)}', `)
                      .replace(/(function tHostKey\(k\) \{ return tHash\(k\) in \[)/, `$1'${h(K.host)}', `);
      if (tmp === base) throw new Error('regole di prova non generate');
      const keep = await snapshot();
      await deploy(tmp); say('Regole di prova attive');
      say('Attendo la propagazione delle regole…'); await new Promise(r => setTimeout(r, 75000));
      try { await test(K); } finally { await deploy(); say('Regole definitive ripristinate'); await restore(keep, testUids); if (testUids.length) { const d = await call(`https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:batchDelete`, { method: 'POST', body: JSON.stringify({ localIds: testUids, force: true }) }); say('Utenti di prova cancellati:', d.ok ? testUids.length : d.status); } }
    }
    if (ACT === 'wipe') { await wipe(); await deploy(); }
  } catch (e) { fails++; say('ERRORE:', e.message); }
  fs.writeFileSync('tombola-log.txt', new Date().toISOString() + ' ' + ACT + '\n' + log.join('\n') + '\n');
  if (fails) process.exit(1);
})();
