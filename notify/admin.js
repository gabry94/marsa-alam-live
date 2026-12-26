// Operazioni manuali (dalla scheda Actions): abilita/disabilita un viaggiatore, cancella i dati di prova.
const PROJECT = 'travel-with-family-and-friends';
const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const T = process.env.ACCESS_TOKEN, ACT = process.env.ACT;
// I registri di Actions sono pubblici: codice utente e nome si leggono dal file dell'evento, non da variabili
// d'ambiente (GitHub le stampa), e qui non si stampano mai.
const IN = JSON.parse(require('fs').readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs || {};
const UID = (IN.uid || '').trim(), NAME = IN.name || '', WHO = IN.who || '';
async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${T}`, 'Content-Type': 'application/json' } });
  const t = await r.text(); if (!r.ok) { let s = ''; try { s = JSON.parse(t).error.status || ''; } catch {} throw new Error(`HTTP ${r.status} ${s}`.trim()); } return t ? JSON.parse(t) : {};
}
async function delTree(name) {
  for (const sub of ['parts', 'comments']) {
    const r = await api(`https://firestore.googleapis.com/v1/${name}/${sub}?pageSize=300`);
    for (const d of r.documents || []) await api(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE' });
  }
  await api(`https://firestore.googleapis.com/v1/${name}`, { method: 'DELETE' });
}
(async () => {
  if (!/^[A-Za-z0-9]{20,40}$/.test(UID) && !['purge-test','clear-trip','valigia','clear-chat'].includes(ACT)) throw new Error('codice utente non valido');
  if (ACT === 'add-traveler') {
    await api(`${DB}/travelers/${UID}`, { method: 'PATCH', body: JSON.stringify({ fields: { name: { stringValue: NAME }, who: { stringValue: WHO }, t: { integerValue: String(Date.now()) } } }) });
    console.log('Viaggiatore abilitato');
  } else if (ACT === 'remove-traveler') {
    await api(`${DB}/travelers/${UID}`, { method: 'DELETE' });
    await api(`${DB}/loc/${UID}`, { method: 'DELETE' }).catch(() => {});
    console.log('Viaggiatore disabilitato');
  } else if (ACT === 'purge-test') {
    // cancella tutto ciò che è stato creato dall'utente di prova UID
    const q = async (col, field, group) => (await api(`${DB}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col, allDescendants: !!group }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: UID } } } } }) })).filter(x => x.document).map(x => x.document.name);
    for (const n of await q('posts', 'by')) { await delTree(n); console.log('post cancellato'); }
    try { for (const n of await q('comments', 'uid', true)) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' }).catch(() => {}); } catch (e) { console.log('commenti sparsi non cercati:', e.message.slice(0, 120)); }
    for (const n of await q('chat', 'uid')) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' });
    for (const n of await q('viewers', 'addedBy')) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' });
    await api(`${DB}/loc/${UID}`, { method: 'DELETE' }).catch(() => {});
    await api(`${DB}/travelers/${UID}`, { method: 'DELETE' }).catch(() => {});
    console.log('Dati di prova cancellati');
  } else if (ACT === 'clear-trip') {
    // svuota i dati sincronizzati (usato solo dopo i test, prima che i telefoni li usino)
    let n = 0;
    for (;;) {
      const r = await api(`${DB}/trip?pageSize=300`);
      const docs = r.documents || [];
      for (const d of docs) { await api(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE' }); n++; }
      if (docs.length < 300) break;
    }
    console.log('Documenti sincronizzati cancellati:', n);
  } else if (ACT === 'valigia') {
    // aggiunge alla lista Valigia le voci concordate in chat, saltando quelle già presenti
    const VOCI = ['Dollari in contanti: 30 $ a testa per il visto + tagli piccoli per le mance', 'Filtro rosso e scheda della GoPro svuotata', 'Auricolari', 'Cerotti', '2 costumi a testa', 'Magliette, shorts e pantaloni lunghi', 'Giacca leggera antivento', 'Vestito elegante per il cenone del 24', 'Infradito e scarpe comode', 'Cappello e occhiali da sole', 'Doposole', 'Telo mare', 'Sacca stagna per la barca'];
    const ex = new Set();
    let tok = '';
    for (;;) {
      const r = await api(`${DB}/trip?pageSize=300${tok ? '&pageToken=' + tok : ''}`);
      for (const d of r.documents || []) { const f = d.fields || {}; const k = f.k && f.k.stringValue || ''; if (k.startsWith('li/val/') && !(f.del && f.del.booleanValue)) { try { ex.add(JSON.parse(f.v.stringValue).t.trim().toLowerCase()); } catch (e) {} } }
      tok = r.nextPageToken; if (!tok) break;
    }
    const now = Date.now(), writes = [];
    VOCI.forEach((t, i) => {
      if (ex.has(t.toLowerCase())) return;
      const k = 'li/val/cv' + now.toString(36) + i;
      writes.push({ update: { name: `projects/${PROJECT}/databases/(default)/documents/trip/${k.replace(/\//g, '~')}`, fields: { k: { stringValue: k }, v: { stringValue: JSON.stringify({ t, d: false }) }, t: { integerValue: String(now + i) }, by: { stringValue: 'G' }, del: { booleanValue: false } } }, updateTransforms: [{ fieldPath: 'st', setToServerValue: 'REQUEST_TIME' }] });
    });
    if (writes.length) await api(`${DB}:commit`, { method: 'POST', body: JSON.stringify({ writes }) });
    console.log('Voci aggiunte alla Valigia:', writes.length, '- già presenti:', VOCI.length - writes.length);
  } else if (ACT === 'clear-chat') {
    // svuota la chat Amici (tutti i messaggi)
    let n = 0;
    for (;;) {
      const r = await api(`${DB}/chat?pageSize=300`);
      const docs = r.documents || [];
      for (const d of docs) { await delTree(d.name).catch(() => api(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE' })); n++; }
      if (docs.length < 300) break;
    }
    console.log('Messaggi della chat cancellati:', n);
  } else throw new Error('azione sconosciuta');
})().catch(e => { console.error(e.message); process.exit(1); });
