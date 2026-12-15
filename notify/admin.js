// Operazioni manuali (dalla scheda Actions): abilita/disabilita un viaggiatore, cancella i dati di prova.
const PROJECT = 'travel-with-family-and-friends';
const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const T = process.env.ACCESS_TOKEN, ACT = process.env.ACT, UID = (process.env.UID || '').trim(), NAME = process.env.NAME || '', WHO = process.env.WHO || '';
async function api(url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${T}`, 'Content-Type': 'application/json' } });
  const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 300)}`); return t ? JSON.parse(t) : {};
}
async function delTree(name) {
  for (const sub of ['parts', 'comments']) {
    const r = await api(`https://firestore.googleapis.com/v1/${name}/${sub}?pageSize=300`);
    for (const d of r.documents || []) await api(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE' });
  }
  await api(`https://firestore.googleapis.com/v1/${name}`, { method: 'DELETE' });
}
(async () => {
  if (!/^[A-Za-z0-9]{20,40}$/.test(UID) && !['purge-test','clear-trip'].includes(ACT)) throw new Error('codice utente non valido');
  if (ACT === 'add-traveler') {
    await api(`${DB}/travelers/${UID}`, { method: 'PATCH', body: JSON.stringify({ fields: { name: { stringValue: NAME }, who: { stringValue: WHO }, t: { integerValue: String(Date.now()) } } }) });
    console.log('Viaggiatore abilitato:', NAME, UID);
  } else if (ACT === 'remove-traveler') {
    await api(`${DB}/travelers/${UID}`, { method: 'DELETE' });
    await api(`${DB}/loc/${UID}`, { method: 'DELETE' }).catch(() => {});
    console.log('Viaggiatore disabilitato:', UID);
  } else if (ACT === 'purge-test') {
    // cancella tutto ciò che è stato creato dall'utente di prova UID
    const q = async (col, field, group) => (await api(`${DB}:runQuery`, { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col, allDescendants: !!group }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: UID } } } } }) })).filter(x => x.document).map(x => x.document.name);
    for (const n of await q('posts', 'by')) { await delTree(n); console.log('post cancellato', n.split('/').pop()); }
    try { for (const n of await q('comments', 'uid', true)) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' }).catch(() => {}); } catch (e) { console.log('commenti sparsi non cercati:', e.message.slice(0, 120)); }
    for (const n of await q('chat', 'uid')) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' });
    for (const n of await q('viewers', 'addedBy')) await api(`https://firestore.googleapis.com/v1/${n}`, { method: 'DELETE' });
    await api(`${DB}/loc/${UID}`, { method: 'DELETE' }).catch(() => {});
    await api(`${DB}/travelers/${UID}`, { method: 'DELETE' }).catch(() => {});
    console.log('Dati di prova cancellati per', UID);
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
  } else throw new Error('azione sconosciuta');
})().catch(e => { console.error(e.message); process.exit(1); });
