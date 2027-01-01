// Pubblica su Firebase Hosting i file della cartella diving/ (pagina degli inviti di Diving Tycoon)
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const P = 'travel-with-family-and-friends', U = 'https://firebasehosting.googleapis.com/v1beta1/', DIR = path.join(__dirname, '../diving');
const H = { Authorization: 'Bearer ' + process.env.ACCESS_TOKEN, 'content-type': 'application/json', 'x-goog-user-project': P };
const api = async (m, u, b) => { const r = await fetch(u.startsWith('http') ? u : U + u, { method: m, headers: H, body: b && JSON.stringify(b) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(m + ' ' + u.split('?')[0] + ' ' + r.status + ' ' + ((j.error && j.error.message) || '')); return j; };
const elenca = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? elenca(path.join(d, e.name)) : [path.join(d, e.name)]);
(async () => {
  const s = `sites/${P}`; const rel = await api('GET', s + '/releases?pageSize=1'); console.log('SPAZIO: leggibile, pubblicazioni precedenti:', (rel.releases || []).length, ((rel.releases || [])[0] || {}).message || '');
  if (process.env.AZIONE !== 'pagina') return;
  if ((rel.releases || []).length && !/^Diving Tycoon/.test(rel.releases[0].message || '')) throw Error('Lo spazio web contiene già altro: non lo sovrascrivo');
  const v = await api('POST', s + '/versions', { config: JSON.parse(fs.readFileSync(path.join(__dirname, 'pagina.json'), 'utf8')) }), files = {}, dati = {};
  for (const f of elenca(DIR)) { const z = zlib.gzipSync(fs.readFileSync(f), { level: 9 }), h = crypto.createHash('sha256').update(z).digest('hex'); files['/' + path.relative(DIR, f)] = h; dati[h] = z; }
  const q = await api('POST', v.name + ':populateFiles', { files });
  for (const h of q.uploadRequiredHashes || []) { const r = await fetch(q.uploadUrl + '/' + h, { method: 'POST', headers: { Authorization: H.Authorization, 'content-type': 'application/octet-stream' }, body: dati[h] }); if (!r.ok) throw Error('invio file ' + r.status); }
  await api('PATCH', v.name + '?updateMask=status', { status: 'FINALIZED' }); await api('POST', `${s}/releases?versionName=${v.name}`, { message: 'Diving Tycoon inviti' }); console.log('PUBBLICATA:', Object.keys(files).join(' '));
})().catch(e => { console.error('ERRORE', e.message); process.exit(1); });
