// Confronta le regole attive con il repository; pubblica solo se quelle attive sono quelle attese
const fs = require('fs'), P = 'travel-with-family-and-friends', U = 'https://firebaserules.googleapis.com/v1/';
const api = async (m, p, b) => { const r = await fetch(U + p, { method: m, headers: { Authorization: 'Bearer ' + process.env.ACCESS_TOKEN, 'content-type': 'application/json', 'x-goog-user-project': P }, body: b && JSON.stringify(b) }); const j = await r.json(); if (!r.ok) throw Error(`${m} ${p}: ${r.status} ${j.error && j.error.message}`); return j; };
const nasc = x => x.replace(/[\w.+-]+@[\w.-]+/g, '<email>');
const file = f => fs.readFileSync(__dirname + '/../' + f, 'utf8').trim();
(async () => {
  const rel = await api('GET', `projects/${P}/releases/cloud.firestore`), live = (await api('GET', rel.rulesetName)).source.files[0].content.trim(), nuove = file('firestore.rules'), prima = file('firestore.rules.prima');
  console.log(live === nuove ? 'STATO: le regole del repository sono già attive' : live === prima ? 'STATO: attive le regole precedenti, come previsto' : 'STATO: le regole attive sono DIVERSE da quelle nel repository');
  if (live !== nuove && live !== prima) { const a = new Set(prima.split('\n')), l = new Set(live.split('\n')); live.split('\n').filter(x => !a.has(x)).forEach(x => console.log('+ ' + nasc(x))); prima.split('\n').filter(x => !l.has(x)).forEach(x => console.log('- ' + nasc(x))); }
  if (process.env.AZIONE !== 'pubblica' || live === nuove) return;
  if (live !== prima) throw Error('Non pubblico: prima vanno unite a mano le differenze');
  const s = await api('POST', `projects/${P}/rulesets`, { source: { files: [{ name: 'firestore.rules', content: nuove }] } });
  await api('PATCH', `projects/${P}/releases/cloud.firestore`, { release: { name: `projects/${P}/releases/cloud.firestore`, rulesetName: s.name } }); console.log('Pubblicate: ' + s.name);
})().catch(e => { console.error(e.message); process.exit(1); });
