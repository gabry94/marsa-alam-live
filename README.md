# Marsa Alam 2026 · in diretta

Pagina per amici e famiglia: posizione dei viaggiatori, foto, video, commenti e chat.
Si apre da https://gabry94.github.io/marsa-alam-live/ (accesso con Google, solo email autorizzate).

- `index.html` — la pagina (Firebase Auth + Firestore, mappa Leaflet/OpenStreetMap)
- `firebase-messaging-sw.js` — notifiche push
- `notify/notify.js` + `.github/workflows/notifiche.yml` — job ogni 5 minuti che manda le notifiche.
  Si autentica con Workload Identity Federation: nessuna chiave salvata nel repository.
