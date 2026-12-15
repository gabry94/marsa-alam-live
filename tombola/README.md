# Tombola · Xmas Day (17/12)

- `index.html` — pagina dei giocatori: si apre dal QR (link con `?k=`), si scelgono le cartelle libere e si gioca dal telefono.
- `tabellone.html` — slide e tabellone da proiettare (link con `?h=` e `?k=`): le estrazioni arrivano in diretta sui telefoni.
- Le regole sono in `../firestore.rules` (raccolte `tombola_*`); nel repository ci sono solo le impronte SHA-256 delle parole d'accesso.
- `admin/admin.js` + `.github/workflows/tombola.yml` — pubblica le regole, collauda con chiavi usa-e-getta e cancella i dati (azione `wipe`, da lanciare dopo la festa).
