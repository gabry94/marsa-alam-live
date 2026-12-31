'use strict';
const $ = q => document.querySelector(q), N = window.Native || null;
/* prima apertura dopo l'aggiornamento dell'app: riprende nome, preferenze e partite salvate */
if (N && N.old) try { const o = JSON.parse(N.old() || '{}'); for (const k in o) if (localStorage.getItem(k) === null) localStorage.setItem(k, o[k]); } catch (e) { }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const GAMES = {
  uno: { n: '1', d: '2-4 giocatori', ns: [2, 3, 4], t: [[0, 'Mano secca'], [200, '200 punti'], [500, '500 punti']], td: 200 },
  scopa: { n: 'Scopa', d: '2-4 giocatori', ns: [2, 3, 4], t: [[11, '11 punti'], [21, '21 punti']], td: 11 },
  sette: { n: 'Sette e mezzo', d: '2-6 giocatori', ns: [2, 3, 4, 5, 6], t: [[10, '10 mani'], [20, '20 mani'], [0, 'A oltranza']], td: 10 },
  burraco: { n: 'Burraco', d: '2 o a coppie', ns: [2, 4], t: [[1005, '1005'], [2005, '2005']], td: 1005 },
  scala: { n: 'Scala 40', d: '2-4 giocatori', ns: [2, 3, 4], t: [[101, '101 punti'], [201, '201 punti']], td: 101 },
  poker: { n: 'Texas Hold’em', d: '2-6 giocatori', ns: [2, 3, 4, 5, 6], t: null, td: 0 }
};
const RULES = {
  uno: ['Gioca una carta dello stesso colore, numero o simbolo di quella sul tavolo.', 'Se non puoi, pesca: se la carta pescata va bene puoi giocarla subito, altrimenti il turno passa.', '+2 e +4 fanno pescare il prossimo, che salta il turno. Non si sommano.', 'Il +4 vale solo se non hai carte del colore in gioco.', 'In due, "Cambio giro" fa giocare di nuovo te.', 'Chi chiude prende i punti delle carte altrui: numeri a valore, speciali 20, jolly 50. L’ultima carta viene annunciata da sola.'],
  scopa: ['Prendi con una carta di pari valore, o con più carte che sommate danno quel valore. Fante 8, cavallo 9, re 10.', 'Se c’è la carta singola uguale devi prendere quella. Se puoi prendere, devi farlo.', 'Svuotare il tavolo è scopa: 1 punto, tranne all’ultima giocata.', 'Un punto ciascuno per carte, denari, settebello e primiera. In parità non va a nessuno.', 'In quattro si gioca a coppie.'],
  burraco: ['Pesca una carta o raccogli tutti gli scarti, cala se vuoi, poi scarta.', 'Combinazioni di almeno 3 carte: scale dello stesso seme o carte uguali. Al massimo una matta (jolly o 2) ciascuna.', 'Finita la prima mano prendi il pozzetto.', 'Burraco è una combinazione di almeno 7 carte: pulito 200, con matta 100.', 'Per chiudere servono pozzetto, un burraco e uno scarto che non sia una matta: +100.', 'Il pozzetto non preso costa 100. La mano finisce anche quando restano 2 carte nel mazzo.'],
  scala: ['Pesca, cala se puoi, poi scarta. Chiudi scartando l’ultima carta.', 'La prima calata deve valere almeno 40 punti: seleziona insieme tutte le carte e tocca Cala.', 'Combinazioni: 3 o 4 carte uguali di semi diversi, oppure scale di almeno 3 carte dello stesso seme. Un solo jolly ciascuna.', 'Figure 10, asso 11 (1 nella scala A-2-3). Il jolly vale la carta che sostituisce.', 'Dopo l’apertura puoi prendere lo scarto, attaccare carte e recuperare un jolly mettendo la carta vera.', 'Chi resta con carte in mano paga: jolly 25, asso 11, figure 10. Quando qualcuno raggiunge il limite vince chi ha meno punti.'],
  sette: ['Carte napoletane: dall’asso al sette valgono i loro punti, le figure mezzo. Vince chi si avvicina di più a sette e mezzo senza superarlo.', 'Ricevi una carta coperta, punti da 10 a 100 e poi chiedi carta quante volte vuoi, oppure stai. Se superi sette e mezzo sballi e paghi subito.', 'Il banco gioca per ultimo e scopre la sua carta. A pari punti vince il banco.', 'Il re di denari è la matta: vale quello che ti serve, da uno a sette oppure mezzo.', 'Sette e mezzo con due carte è reale: batte quello normale e il banco ti paga il doppio.', 'Il banco passa a chi fa reale contro di lui, altrimenti gira ogni 3 mani. Se resta senza fiches paga quello che ha.', 'Si parte con 500 fiches a testa, finte. Vince chi ne ha di più alla fine.'],
  poker: ['Due carte a testa e cinque comuni: vale la miglior mano da cinque.', 'Si punta prima del flop, al flop, al turn e al river.', 'I bui partono da 10/20 e raddoppiano ogni 8 mani.', 'Chi finisce le fiches è fuori. Le fiches sono finte.']
};
const BOTS = ['Ciro', 'Nunzia', 'Peppe', 'Carmela', 'Totò'];
let name = store.get('name', ''), role = 'solo', mode = 'bt', link = false, peer = '', peers = {}, subs = {}, wantAddr = '', trying = '', S = null, V = null, sel = new Set(), prevHand = [], fresh = new Set(), sortBy = store.get('sort', 'seme'), botT = 0, pend = false, hideOver = false, shownAt = 0, foldAsk = false, allAsk = false, lastAng = 180, raiseOn = false, raiseTo = 0, guestHome = false, wasMine = false;

/* ---------- carte e tavoli ---------- */
const cash = g => g === 'poker' || g === 'sette'; // giochi a fiches
const BG = {
  uno: c => `<svg  viewBox="0 0 360 640" preserveAspectRatio="xMidYMax slice"><g transform="translate(0 -10)"><g fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"><path d="M46 440L43 378M43 378L22 337M22 337L-4 316M-4 316L-29 309M-29 309L-47 312M-29 309L-43 298M-4 316L-17 294M-17 294L-31 283M-17 294L-19 275M22 337L19 303M19 303L7 281M7 281L-8 270M7 281L4 263M19 303L26 279M26 279L24 261M26 279L38 265M43 378L58 335M58 335L55 301M55 301L42 279M42 279L28 268M42 279L40 260M55 301L62 277M62 277L59 258M62 277L73 262M58 335L80 309M80 309L87 285M87 285L85 266M87 285L99 270M80 309L102 297M102 297L114 283M102 297L121 295M322 440L326 366M326 366L306 315M306 315L277 287M277 287L249 276M249 276L227 277M249 276L233 261M277 287L265 259M265 259L249 244M265 259L264 237M306 315L306 275M306 275L294 247M294 247L278 232M294 247L294 225M306 275L318 247M318 247L317 225M318 247L333 231M326 366L349 316M349 316L349 276M349 276L337 248M337 248L321 233M337 248L336 226M349 276L360 248M360 248L360 226M360 248L376 232M349 316L378 288M378 288L389 261M389 261L389 238M389 261L405 245M378 288L406 277M406 277L421 261M406 277L428 277"/></g><g fill="${c}"><circle cx="110" cy="440" r="40"/><circle cx="250" cy="446" r="34"/><circle cx="170" cy="452" r="30"/></g></g></svg>`,
  scopa: () => `<svg><defs><pattern id="lem" width="72" height="72" patternUnits="userSpaceOnUse"><path d="M0 0h72v72H0z" fill="#1B47A8"/><path d="M36 0L72 36 36 72 0 36z" fill="#1A43A0"/><path d="M36 25c7 0 12 5 12 11s-5 11-12 11-12-5-12-11 5-11 12-11z" fill="#2B59BE"/><path d="M0-9L9 0 0 9-9 0zM72-9l9 9-9 9-9-9zM0 63l9 9-9 9-9-9zM72 63l9 9-9 9-9-9z" fill="#2B59BE"/></pattern></defs><rect width="100%" height="100%" fill="url(#lem)"/></svg>`,
  burraco: () => `<svg  viewBox="0 0 360 440" preserveAspectRatio="none"><path d="M0 0h360v440H0z" fill="#8C2C17"/><path d="M0 130C90 80 170 170 360 90v350H0z" fill="#94311A"/><path d="M0 260C120 190 200 300 360 220v220H0z" fill="#9C351C"/><path d="M0 380c100-50 220 40 360-30v90H0z" fill="#A93A1E"/></svg>`,
  scala: () => `<svg ><defs><pattern id="mar" width="80" height="40" patternUnits="userSpaceOnUse"><path d="M0 0h80v40H0z" fill="#095A5C"/><path d="M0 12q10-10 20 0t20 0 20 0 20 0M-10 32q10-10 20 0t20 0 20 0 20 0 20 0" fill="none" stroke="#0B6E6E" stroke-width="5"/></pattern></defs><rect width="100%" height="100%" fill="url(#mar)"/></svg>`,
  /* fuochi di fine anno */
  sette: () => `<svg viewBox="0 0 360 430" preserveAspectRatio="xMidYMin slice">${[[60, 150, 46], [300, 120, 58], [180, 300, 74], [40, 360, 40], [330, 340, 44]].map(([x, y, r]) => [...Array(12)].map((_, i) => `<path d="M0-${r * .35}V-${r}" stroke="#93304F" stroke-width="5" stroke-linecap="round" transform="translate(${x} ${y}) rotate(${i * 30})"/>`).join('')).join('')}</svg>`,
  poker: () => `<svg viewBox="0 0 360 430" preserveAspectRatio="xMidYMin slice">${[...Array(40)].map((_, i) => `<circle cx="${(i * 97) % 360}" cy="${(i * 61) % 420}" r="${i % 5 ? 1 : 1.8}" fill="#FFF6E3" opacity=".45"/>`).join('')}<circle cx="180" cy="205" r="150" fill="#262A5C"/></svg>`
};
const UBG = [['#8E1F2B', '#A93040'], ['#7A4A00', '#8F5A08'], ['#0F5B3E', '#1A6E4D'], ['#17408F', '#2A55A6']], GBG = { scopa: '#1B47A8', sette: '#7A1F3D', burraco: '#8C2C17', scala: '#095A5C', poker: '#1B1D42' };
const av = p => `<span class="av a${p % 6}"><svg><use href="#av${p % 6}"/></svg></span>`;
/* carte tradizionali: un'immagine unica per mazzo, ogni carta è una casella */
const face = (g, c) => { if (g === 'uno') return `<svg><use href="#${ART.id(g, c)}"/></svg>`; const nap = (g === 'scopa' || g === 'sette') && c !== null, [x, y] = nap ? [c % 10, Math.floor(c / 10)] : c === null ? [13, g === 'scopa' || g === 'sette' ? 3 : 2] : c >= 104 ? [13, c % 2] : [c % 13, Math.floor(c % 52 / 13)]; return `<i class="im ${nap ? 'nap' : 'fra'}" style="background-position:${x * 100 / (nap ? 9 : 13)}% ${y * 100 / 3}%"></i>`; };
/* carta: k aggiunge data-c, usato dalle animazioni per seguirla da un posto all'altro */
const card = (g, c, w = 56, cls = '', st = '', k = true) => `<div class="card ${cls}" style="--w:${w}px;${st}" ${c !== null && k ? `data-c="${c}"` : ''}>${face(g, c)}</div>`;
/* carte a terra: sempre intere. Quelle coperte dalla vicina mostrano numero e seme grandi */
const lay = (g, c, i, step, last, w = 36) => `<div class="lay" data-c="${c}" style="${i ? `margin-left:${step - w}px` : ''}">${last || E.isJ(c) ? card(g, c, w, '', '', false) : `<div class="card ix" style="--w:${w}px;color:${ART.SUIT[E.S(c)]}"><b${E.R(c) === 10 ? ' class="t"' : ''}>${RK[E.R(c)]}</b><svg fill="currentColor"><use href="#s${E.S(c)}"/></svg></div>`}</div>`;
const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], mc = c => E.isJ(c) ? '<span class="mc">jolly</span>' : `<span class="mc" style="color:${ART.SUIT[E.S(c)]}">${RK[E.R(c)]}<svg fill="currentColor"><use href="#s${E.S(c)}"/></svg></span>`;
function sortHand(g, h) {
  h = h.slice();
  if (g === 'uno') return h.sort((a, b) => a - b);
  if (g === 'scopa' || g === 'sette' || g === 'poker') return h;
  const key = c => E.isJ(c) ? 9999 : sortBy === 'seme' ? E.S(c) * 100 + E.R(c) : E.R(c) * 100 + E.S(c);
  return h.sort((a, b) => key(a) - key(b) || a - b);
}
/* ---------- pannelli ---------- */
let sheetX = null;
function sheet(html, onx, full) { sheetX = onx === undefined ? closeSheet : onx; $('#sheet').innerHTML = full ? html : `<div class="sh">${html}</div>`; $('#sheet').className = 'on' + (full ? ' full' : ''); }
function closeSheet() { $('#sheet').className = ''; $('#sheet').innerHTML = ''; sheetX = null; }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && sheetX) sheetX(); });
/* segnaposto finché non si carica il modulo online */
let Net = { code: '', fail: false, actions: {}, home() { return `<div class="link"><b>${this.fail ? 'Sei offline' : 'Un attimo…'}</b><p>${this.fail ? 'Puoi giocare da solo contro i bot.' : 'Preparo il gioco online.'}</p></div>`; } };
let toT; function toast(m, c = '') { const t = $('#toast'); t.textContent = m; t.className = 'on ' + c; clearTimeout(toT); toT = setTimeout(() => t.className = c, 2600); }
const nm = p => p === V.me && !V.over ? 'Tu' : V.names[p] || '?', pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
/* le mosse arrivano in terza persona: per chi legge diventano "Tu peschi" */
const TU = { pesca: 'peschi', gioca: 'giochi', scarta: 'scarti', cala: 'cali', attacca: 'attacchi', prende: 'prendi', raccoglie: 'raccogli', passa: 'passi', apre: 'apri', recupera: 'recuperi', fa: 'fai', vede: 'vedi', punta: 'punti', lascia: 'lasci', va: 'vai', chiede: 'chiedi', sballa: 'sballi', sta: 'stai', scopre: 'scopri' };
const cards$ = t => esc(t).replace(/¤(\d+)/g, (_, c) => mc(+c)), verb = (p, t) => p === V.me ? t.replace(/^\S+/, w => TU[w] || w) : t;
const txt = m => { const x = /^§(\d) (.*)/.exec(m || ''); return x ? `<b>${esc(nm(+x[1]))}</b> ${cards$(verb(+x[1], x[2]))}` : cards$(String(m || '').replace(/§(\d)/g, (_, i) => nm(+i))); };
const lastMove = () => { const p = V.sayP; if (V.g === 'poker' || p === undefined || p < 0 || !V.say || !V.say[p].length) return txt(V.lastMsg); return `<b>${esc(nm(p))}</b> ${V.say[p].slice(-3).map(t => cards$(verb(p, t))).join(', ')}`; };

/* ---------- home ---------- */
let tab = store.get('tab', 'solo');
const talk = () => Net.bar ? `<div class="talk">${Net.bar()}</div>` : '';
const saved = g => store.get('save_' + g, null), seated = () => role === 'guest' ? tablePl.map(esc).join(', ') : ['Tu', ...Object.values(peers).map(x => x.name + (x.on ? '' : ' (assente)'))].map(esc).join(', ');
{ const o = store.get('save', null); if (o && o.g) { store.set('save_' + o.g, o); store.set('last', o.g); store.set('save', null); } }
function home() {
  V = null; sel.clear(); fresh.clear(); raiseOn = false; closeSheet(); const busyT = role !== 'solo' ? (mode === 'net' ? 'lontani' : 'vicini') : tab;
  let l; const p = (b, t, btn = '') => `<div class="link"><b>${b}</b><p>${t}</p>${btn}</div>`, bt = (a, t, c = '') => `<button class="btn ${c}" data-a="${a}">${t}</button>`;
  if (busyT === 'solo') { const g = store.get('last', ''), s = g && saved(g); l = `<p class="hint">${N ? 'Contro i bot, anche senza internet.' : 'Contro i bot.'} Scegli un gioco e parti.</p>${s ? `<button class="btn p wide" data-a="resume" data-g="${g}">Riprendi ${GAMES[g].n}</button>` : ''}`; }
  else if (busyT === 'vicini') {
    if (role === 'guest' && link) l = p(`Sei al tavolo di ${esc(peer)}`, 'Il gioco lo sceglie chi ha aperto il tavolo. Si apre qui da solo.', bt('unlink', 'Scollega'));
    else if (role === 'host' && link) l = p(`${esc(peer)} è al tavolo`, 'Scegli un gioco: si apre su entrambi i telefoni.', bt('unlink', 'Scollega'));
    else if (role === 'host') l = p('Aspetto l’altro telefono…', 'Lì apri Tavolino, tocca Vicini, poi Unisciti e scegli questo telefono.', `<div class="row">${bt('btset', 'Associa telefoni')}${bt('unlink', 'Annulla')}</div>`);
    else if (role === 'guest') l = p(trying ? 'Mi collego…' : 'Non collegato', trying ? 'Ci può volere qualche secondo.' : 'L’altro telefono deve aver toccato Apri il tavolo.', `<div class="row">${trying ? '' : bt('retry', 'Riprova', 'p')}${bt('unlink', 'Annulla')}</div>`);
    else l = p('Due telefoni, via Bluetooth', 'Funziona anche in aereo. Uno apre il tavolo, l’altro si unisce.', `<div class="row">${bt('host', 'Apri il tavolo', 'p')}${bt('join', 'Unisciti')}</div>`);
  } else if (mode === 'net' && role === 'host') l = `<div class="link"><b>Il tuo tavolo: <span class="code">${esc(Net.code)}</span></b><p>${Object.keys(peers).length ? `${seated()}. Scegli un gioco.` : 'Manda l’invito agli altri. Quando entrano li vedi qui.'}</p><div class="row">${bt('invite', 'Invita', 'p')}${bt('unlink', 'Chiudi tavolo')}</div>${talk()}</div>`;
  else if (mode === 'net' && role === 'guest') l = p(`Tavolo di ${esc(peer)}`, link ? `${seated()}. Il gioco lo sceglie ${esc(peer)} e si apre qui da solo.` : `${esc(peer)} si è allontanato. Appena torna, riprendete da qui.`, bt('unlink', 'Lascia il tavolo') + talk());
  else l = Net.home();
  const art = { uno: [7, 100, 60], scopa: [6, 19, 28], burraco: [104, 11, 40], sette: [9, 16, 37], scala: [10, 11, 12], poker: [39, 38, 13] }, seg = [['solo', 'Da solo', 'contro i bot'], ...(N ? [['vicini', 'Vicini', 'Bluetooth']] : []), ['lontani', N ? 'Lontani' : 'Con amici', 'internet']];
  $('#app').className = 'home';
  $('#app').innerHTML = `<svg class="sky" viewBox="0 0 360 170" preserveAspectRatio="xMidYMin slice"><circle cx="276" cy="78" r="58" fill="#FFC531"/><path d="M0 108q30-16 60 0t60 0 60 0 60 0 60 0 60 0v34H0z" fill="#E8432B"/><path d="M0 126q30-16 60 0t60 0 60 0 60 0 60 0 60 0v80H0z" fill="#FF7A55"/></svg>
  <div class="ports"><div class="hd"><h1>Tavolino</h1><button class="who" data-a="name">${av(0)}${esc(name || 'Il tuo nome')}</button></div>
  ${role === 'guest' ? `<div class="wait">${tablePl.length ? tablePl.map((_, i) => av(i)).join('') : av(0) + av(1)}<b>${link ? 'In attesa del gioco' : 'In attesa del collegamento'}</b></div>` : `<div class="tiles">${Object.keys(GAMES).map(g => `<button class="tile ${g}" data-a="setup" data-g="${g}"><span class="port" style="background:${GBG[g] || UBG[0][0]}">${art[g].map(c => card(g, c, 58, '', '', false)).join('')}${saved(g) ? '<i>In corso</i>' : ''}</span><strong>${GAMES[g].n}</strong><small>${GAMES[g].d}</small></button>`).join('')}</div>`}</div>
  <div class="ledge"><div class="tabs" role="tablist">${seg.map(([k, t, d]) => `<button role="tab" aria-selected="${busyT === k}" class="${busyT === k ? 'on' : ''}" data-a="tab" data-v="${k}" ${role !== 'solo' && busyT !== k ? 'disabled' : ''}>${t}<small>${d}</small></button>`).join('')}</div>${l}</div>`;
  if (Net.chat) Net.chat.badge();
}
function askName(then) {
  sheet(`<h2>Come ti chiami?</h2><input type="text" id="nm" maxlength="12" value="${esc(name)}" placeholder="Nome"><div class="row"><button class="btn p" id="nmok">Salva</button></div>`);
  $('#nmok').onclick = () => { const v = $('#nm').value.trim(); if (!v) return toast('Scrivi un nome'); name = v; store.set('name', name); closeSheet(); if (mode === 'net') Net.rename(); else if (link) send({ t: 'hello', name }); (then || home)(); };
}
/* giocatori umani collegati a chi ospita: peers[id] = {name, on}; S.rem = {posto: id} */
const online = () => Object.entries(peers).filter(([, x]) => x.on), seatOf = id => S && S.rem ? +(Object.keys(S.rem).find(k => S.rem[k] === id) || -1) : -1;
const seatOn = p => { const x = S.rem && peers[S.rem[p]]; return !!(x && x.on); }, isRem = p => !!(S.rem && S.rem[p] !== undefined);
const toPeer = (id, o) => mode === 'bt' ? link && N.send(JSON.stringify(o)) : Net.to(id, o), toAll = o => Object.keys(peers).forEach(id => toPeer(id, o));
let cfg = {}, pendT = 0, tablePl = [];
function setup(g) {
  const G = GAMES[g], o = store.get('cfg_' + g, {}), h = 1 + online().length; if (h > Math.max(...G.ns)) return toast(`Siete in ${h}: a ${G.n} si gioca al massimo in ${Math.max(...G.ns)}`);
  let n = o.n || (cash(g) ? 4 : 2); if (n < h) n = G.ns.find(x => x >= h); cfg = { g, n, t: o.t ?? G.td, mate: online().some(([id]) => id === o.mate) ? o.mate : (online()[0] || [''])[0] }; drawSetup();
}
const two$ = () => online().length > 0;
const isPairs = () => cfg.n === 4 && (cfg.g === 'burraco' || cfg.g === 'scopa');
function drawSetup() {
  const on = online(), h = 1 + on.length; if (!on.some(([id]) => id === cfg.mate)) cfg.mate = on.length === 3 ? on[0][0] : cfg.mate && on.length ? on[0][0] : '';
  const G = GAMES[cfg.g], bots = Math.max(0, cfg.n - h), who = ['Tu', ...on.map(([, x]) => esc(x.name))].join(', ');
  sheet(`<h2>${G.n}</h2>${!two$() && tab === 'vicini' && N ? '<p class="note">Nessuno è ancora al tavolo: giochi contro i bot.</p>' : ''}<div class="l">Giocatori al tavolo</div><div class="seg">${G.ns.map(n => `<button data-a="cf" data-k="n" data-v="${n}" class="${cfg.n === n ? 'on' : ''}" ${n < h ? 'disabled' : ''}>${n}</button>`).join('')}</div>
  <p style="margin-top:8px">${who}${bots ? ` e ${bots} bot` : ''}${isPairs() ? '. Si gioca a coppie.' : '.'}</p>
  ${on.length && isPairs() ? `<div class="l">Il tuo compagno</div><div class="seg">${on.map(([id, x]) => `<button data-a="cf" data-k="mate" data-v="${esc(id)}" class="${cfg.mate === id ? 'on' : ''}">${esc(x.name)}</button>`).join('')}${on.length < 3 ? `<button data-a="cf" data-k="mate" data-v="" class="${cfg.mate ? '' : 'on'}">Un bot</button>` : ''}</div>` : ''}
  ${G.t ? `<div class="l">Si gioca</div><div class="seg">${G.t.map(([v, l]) => `<button data-a="cf" data-k="t" data-v="${v}" class="${cfg.t === v ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
  <div class="row"><button class="btn" data-a="rules" data-g="${cfg.g}">Regole</button><button class="btn p" data-a="start" ${cfg.n < h ? 'disabled' : ''}>Gioca</button></div>`);
}
function start() {
  store.set('cfg_' + cfg.g, cfg); const on = online().map(x => x[0]), rem = {}, seats = [...Array(cfg.n).keys()].slice(1);
  if (on.length >= cfg.n) return toast('Troppi giocatori per questo tavolo');
  if (isPairs()) { let l = on; if (cfg.mate) { rem[2] = cfg.mate; l = on.filter(x => x !== cfg.mate); } l.forEach((id, i) => rem[[1, 3][i]] = id); } else on.forEach((id, i) => rem[seats[i]] = id);
  let b = 0; const names = [...Array(cfg.n).keys()].map(i => i === 0 ? name || 'Tu' : rem[i] !== undefined ? peers[rem[i]].name : BOTS[b++]);
  S = E.create({ g: cfg.g, n: cfg.n, names, target: cfg.t, humans: [0, ...Object.keys(rem).map(Number)] }); S.rem = rem; S.mode = mode; subs = {}; closeSheet(); changed();
}
const rules = (g, back) => { sheet(`<h2>${GAMES[g].n}: regole</h2><ul>${RULES[g].map(r => `<li>${r}</li>`).join('')}</ul><div class="row"><button class="btn p" id="rk">Ho capito</button></div>`, back); $('#rk').onclick = back; };

/* ---------- host: motore ---------- */
function changed() {
  store.set('save_' + S.g, S.winner ? null : S); store.set('last', S.g); pushView(); show(E.view(S, 0)); tick();
}
function pushView(only) { if (!S || !S.rem) return; for (const p in S.rem) if ((only === undefined || S.rem[p] === only) && peers[S.rem[p]]) toPeer(S.rem[p], { t: 'state', v: E.view(S, +p) }); }
function tick() {
  clearTimeout(botT); if (!S || S.over || role === 'guest') return;
  const p = S.turn, human = p === 0 || (isRem(p) && !subs[p]); if (human) return;
  const q = S.seq, d = S.g === 'scopa' ? 1500 : S.g === 'sette' ? 1250 : S.phase === 'play' ? 750 : 1050;
  botT = setTimeout(() => { if (!S || S.seq !== q) return; const e = E.act(S, p, E.bot(S, p)); if (e) { console.error('bot', e); return; } changed(); }, d);
}
function act(a) {
  if (!V || pend) return;
  if (role === 'guest') { if (!link) return toast('Collegamento perso'); pend = true; send({ t: 'act', a, q: V.seq }); clearTimeout(pendT); pendT = setTimeout(() => pend = false, mode === 'net' ? 7000 : 2500); return; }
  const e = E.act(S, 0, a); if (e) return toast(e); sel.clear(); raiseOn = false; changed();
}
function rematch() { const o = S; S = E.create({ g: o.g, n: o.n, names: o.names, target: o.target, humans: o.humans }); S.rem = o.rem; S.mode = o.mode; closeSheet(); changed(); }
function nextHand() {
  if (role === 'guest') return send({ t: 'next', q: V.seq });
  if (S.winner) { S = null; toAll({ t: 'home' }); return home(); }
  E.next(S); changed();
}
/* ---------- bluetooth ---------- */
const send = o => mode === 'net' ? Net.host(o) : N && N.send(JSON.stringify(o));
window.onBt = (ev, d) => {
  if (ev === 'link') { if (Net.link) Net.link(); return; }
  if (ev === 'back') { if ($('#zoom')) return $('#zoom').remove(); if (Net.chat && Net.chat.isOpen()) return Net.chat.close(); if ($('#sheet').classList.contains('on')) { if (sheetX) sheetX(); return; } if (V) return menu(); N.exit(); return; }
  if (ev === 'bt') { if (d === 'on') { const f = after; after = null; if (f) f(); } else if (d === 'denied') sheet(`<h2>Serve il permesso Bluetooth</h2><p>Si chiama "Dispositivi nelle vicinanze". Attivalo nelle impostazioni dell’app per giocare in due.</p><div class="row"><button class="btn p" data-a="appset">Apri impostazioni</button></div>`); else toast('Bluetooth spento'); return; }
  if (ev === 'resume') { if ($('#devs')) join(); return; }
  if (ev === 'up') { link = true; trying = ''; peer = d || 'Altro telefono'; send({ t: 'hello', name }); if (role === 'host') { peers = { bt: { name: peer, on: true } }; subs = {}; } if (N.buzz) N.buzz(); if (!V) home(); else show(V); return; }
  if (ev === 'down') { link = false; if (peers.bt) peers.bt.on = false; pend = false; toast('Collegamento interrotto'); if (V) show(V); else home(); if (role === 'guest' && wantAddr) conn(wantAddr); return; }
  if (ev === 'err') { trying = ''; if (d === 'host') { role = 'solo'; toast('Bluetooth non disponibile: riprova'); } else toast('Non riesco a collegarmi'); if (V) show(V); else home(); return; }
  if (ev === 'msg') { let m; try { m = JSON.parse(d); } catch (e) { return; } onMsg(m); }
};
/* arriva a chi ospita da un giocatore */
function fromPeer(id, m) {
  if (m.t === 'hello') { peers[id] = { name: String(m.name || 'Altro').slice(0, 12), on: true }; const p = seatOf(id); if (p > 0) { delete subs[p]; S.names[p] = peers[id].name; if (V) changed(); } else refreshHome(); return; }
  const p = seatOf(id); if (!S || p < 1 || !V) return;
  if (m.t === 'act') { if (m.q !== S.seq) return pushView(id); const e = E.act(S, p, m.a); if (e) toPeer(id, { t: 'err', m: e }); else changed(); }
  if (m.t === 'next' && m.q === S.seq && S.over && !S.winner) nextHand();
}
const refreshHome = () => { if (V) return; if (!$('#sheet').classList.contains('on')) home(); else if ($('#sheet [data-a=start]')) drawSetup(); };
function onMsg(m) {
  if (role === 'host') { if (m.t === 'hello') peer = String(m.name || 'Altro').slice(0, 12); return fromPeer('bt', m); }
  if (role !== 'guest') return;
  if (m.t === 'hello') { peer = String(m.name || 'Altro').slice(0, 12); refreshHome(); }
  if (m.t === 'state' && !GAMES[m.v.g]) return toast('Questo gioco è nuovo: aggiorna Tavolino');
  if (m.t === 'state') { if (V && (m.v.seq !== V.seq || m.v.g !== V.g)) { if (pend) { sel.clear(); raiseOn = false; } } pend = false; if (!V) closeSheet(); show(m.v); }
  if (m.t === 'err') { pend = false; toast(m.m); }
  if (m.t === 'home') home();
}
let after = null;
function needBt(f) { if (!N) return toast('Il Bluetooth funziona solo nell’app installata'); if (!name) return askName(() => needBt(f)); if (N.state() === 'on') return f(); if (N.state() === 'none') return toast('Questo telefono non ha il Bluetooth'); after = f; N.ask(); }
function host() { mode = 'bt'; peers = {}; role = 'host'; link = false; N.host(); home(); }
function join() {
  const l = JSON.parse(N.paired()).sort((a, b) => (b.a === store.get('addr', '')) - (a.a === store.get('addr', '')) || b.p - a.p);
  sheet(`<h2>Quale telefono ospita?</h2><div id="devs">${(l.some(d => d.p) ? l.filter(d => d.p) : l).map(d => `<button class="dev" data-a="dev" data-d="${esc(d.a)}">${esc(d.n)}</button>`).join('') || '<p>Nessun telefono associato.</p>'}</div><p>Se non lo vedi, associate prima i due telefoni nelle impostazioni Bluetooth. Basta farlo una volta.</p><div class="row"><button class="btn" data-a="btset">Associa telefoni</button></div>`);
}
function conn(a) { mode = 'bt'; role = 'guest'; wantAddr = a; trying = a; store.set('addr', a); N.connect(a); if (!V) home(); else show(V); }
function unlink() { if (mode === 'net') Net.leave(); wantAddr = ''; trying = ''; role = 'solo'; link = false; mode = 'bt'; peers = {}; if (N) N.stop(); clearTimeout(botT); S = null; home(); }

/* ---------- tavolo ---------- */
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wide = () => Math.min(innerWidth, 560), short = () => innerHeight < 700;
const POS = { 1: [[50, 0]], 2: [[20, 3], [80, 3]], 3: [[14, 12], [50, 0], [86, 12]], 4: [[12, 68], [25, 2], [75, 2], [88, 68]], 5: [[12, 70], [14, 12], [50, 0], [86, 12], [88, 70]] };
function show(v) {
  const newRound = !V || V.g !== v.g || V.round !== v.round || V.seq > v.seq, old = V, moved = !V || V.seq !== v.seq; if (newRound) { sel.clear(); fresh.clear(); prevHand = []; raiseOn = false; }
  if (moved) { shownAt = performance.now(); foldAsk = allAsk = false; }
  if (!v.over) hideOver = false; const rects = !newRound && moved && !calm() ? grab() : null, st = !newRound && $('.tbl') ? $('.tbl').scrollTop : 0; V = v; const me = v.me, g = v.g, hand = v.hands[me]; for (const c of [...sel]) if (!hand.includes(c)) sel.delete(c);
  const mine = v.turn === me && !v.over; if (mine && !wasMine && N && N.buzz) N.buzz(); wasMine = mine;
  if (mine && prevHand.length) hand.forEach(c => { if (!prevHand.includes(c)) fresh.add(c); }); if (!mine) fresh.clear();
  const ot = [...Array(v.n - 1)].map((_, i) => (me + i + 1) % v.n), tm = p => v.pairs ? p % 2 : p, rummy = g === 'burraco' || g === 'scala', compact = g === 'poker' && raiseOn && mine;
  const pos = rummy ? ot.map((_, i) => [g === 'scala' && v.n === 4 ? 11 + i * 21 : 13 + i * 24, 0]) : compact || g === 'sette' ? ot.map((_, i) => [ot.length === 1 ? 50 : 11 + i * 78 / (ot.length - 1), 0]) : g === 'scopa' && ot.length === 3 && short() ? [[14, 2], [50, 0], [86, 2]] : POS[ot.length];
  const seat = (p, i) => {
    const n = typeof v.hands[p] === 'number' ? v.hands[p] : v.hands[p].length, pk = g === 'poker', sm = g === 'sette';
    let sub = pk || sm ? v.stacks[p] : pl(n, 'carta', 'carte'); if (sm) sub += `<span class="up">${Array.isArray(v.hands[p]) ? '' : n ? card(g, null, 24) : ''}${v.up[p].map(c => card(g, c, 24)).join('')}${v.up[p].length ? `<strong>${E.f7(E.pt7(v.up[p]))}</strong>` : ''}</span>`;
    if (!pk && v.pairs && tm(p) === tm(me)) sub += '<br>con te'; else if (!pk && !v.pairs && v.target) sub += `<br>${pl(v.scores[p], 'punto', 'punti')}`;
    if (pk && v.show && Array.isArray(v.hands[p]) && !v.fold[p]) sub = `<span class="two">${v.hands[p].map(c => card(g, c, 30)).join('')}</span>`;
    const tag = sm ? (v.out[p] ? 'Fuori' : p === (v.over ? v.was : v.banker) ? 'Banco' : v.st[p] === 'sballa' ? 'Sballa' : v.bets[p] ? `${v.st[p] ? 'Sta · ' : ''}${v.bets[p]}` : '') : pk ? (v.out[p] ? 'Fuori' : v.fold[p] ? 'Lascia' : (v.last[p] || '') + (v.bets[p] && !/\d/.test(v.last[p]) ? ' ' + v.bets[p] : '')) : g === 'uno' && n === 1 ? 'Ultima!' : g === 'scala' && v.open[p] ? 'Aperto' : '';
    return `<div class="seat ${v.turn === p && !v.over ? 't' : ''} ${pk && v.fold[p] || sm && (v.out[p] || v.st[p] === 'sballa') ? 'f' : ''} ${v.pairs && tm(p) === tm(me) ? 'm' : ''}" data-p="${p}" style="left:${pos[i][0]}%;top:${pos[i][1]}%">${av(p)}${pk && v.btn === p ? '<i class="d">D</i>' : ''}${tag ? `<em>${tag}</em>` : ''}<b>${esc(nm(p))}</b>${sub}</div>`;
  };
  let ban = '';
  if (role !== 'guest' && S && S.rem) for (const p of Object.keys(S.rem)) if (!seatOn(p)) ban += `<div class="banner"><span>${esc(nm(p))} non è collegato${subs[p] ? ': gioca un bot' : ''}</span>${subs[p] ? '' : `<button data-a="sub" data-p="${p}">Fai giocare un bot</button>`}</div>`;
  if (role === 'guest' && !link) ban = mode === 'net' ? `<div class="banner"><span>${esc(peer)}, che ospita, non è collegato: aspettate che torni</span></div>` : `<div class="banner"><span>${trying ? 'Mi ricollego…' : 'Collegamento perso'}</span>${trying ? '' : '<button data-a="retry">Ricollega</button>'}</div>`;
  const score = g === 'sette' ? `Mano ${v.round}${v.maxH ? ' di ' + v.maxH : ''}` : g === 'poker' ? `Bui ${v.sb}/${v.bb} · Mano ${v.round}` : v.pairs ? `Noi ${v.scores[tm(me)]} · Loro ${v.scores[1 - tm(me)]}` : v.target ? `${GAMES[g].n} · Tu ${v.scores[me]}` : GAMES[g].n, bgc = g === 'uno' ? UBG[v.color][0] : GBG[g];
  const [ins, H, B] = [mine ? instr(v, me, hand) : v.over ? 'Mano finita' : `Gioca ${esc(nm(v.turn))}…`, handHtml(v, hand, mine, compact), actsHtml(v, me, mine, hand)];
  $('#app').className = 'game g-' + g; $('#app').style.background = bgc;
  $('#app').innerHTML = `<div class="bg">${BG[g](g === 'uno' ? UBG[v.color][1] : '')}</div><div class="bar"><button data-a="menu" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><span>${score}${v.target ? `<small> a ${v.target}</small>` : ''}</span>${mode === 'net' && Net.bar ? Net.bar() : '<button data-a="help" aria-label="Regole"><svg viewBox="0 0 24 24"><path d="M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .6-1.500 1.200-1.500 2.800M12 19v.5"/></svg></button>'}</div>${ban}
  <div class="tbl ${compact ? 'cp' : ''}">${rummy ? `<div class="srow">${ot.map(seat).join('')}${PILE[g](v, me, mine)}</div>` : ot.map(seat).join('')}${TAB[g](v, me, mine, compact)}</div>
  <div class="ledge ${mine ? 'on' : ''}"><div class="lev"><i></i></div><div class="st"><button class="say" data-a="log"><span class="lm">${lastMove()}</span><span class="in">${ins}</span></button>${rummy ? `<div class="srt"><button data-a="sort" data-v="seme" class="${sortBy === 'seme' ? 'on' : ''}" aria-label="Ordina per seme"><svg fill="currentColor"><use href="#s3"/></svg></button><button data-a="sort" data-v="numero" class="${sortBy === 'numero' ? 'on' : ''}" aria-label="Ordina per numero">123</button></div>` : ''}</div>${H}${B}</div>`;
  if (Net.chat) { Net.chat.badge(); Net.chat.turn(); }
  $('.tbl').scrollTop = st; prevHand = hand.slice(); lever(v, me); if (rects) fly(rects, v, old, me); else if (newRound && !calm() && !v.over) dealIn();
  if (moved && !newRound) shout(v);
  if (v.over && !hideOver) { if ($('#sheet .over')) return; moved && !newRound && !calm() ? (clearTimeout(overT), overT = setTimeout(() => { if (V === v && v.over && !hideOver) overSheet(v); }, 900)) : overSheet(v); } else if (!v.over && $('#sheet .over')) closeSheet();
}
let overT = 0;
/* ---------- animazioni ---------- */
const grab = () => { const m = new Map(); document.querySelectorAll('#app [data-c]').forEach(e => { const r = e.getBoundingClientRect(); if (!m.has(e.dataset.c)) m.set(e.dataset.c, [r.left, r.top, r.width]); }); return m; };
function fly(old, v, ov, me) {
  const deck = $('#app [data-deck]'), dr = deck && deck.getBoundingClientRect(), from = v.sayP >= 0 && v.sayP !== me && $(`.seat[data-p="${v.sayP}"] .av`), sr = from && from.getBoundingClientRect(), done = new Set(); let k = 0;
  document.querySelectorAll('#app [data-c]').forEach(e => {
    const id = e.dataset.c; if (done.has(id)) return; done.add(id); const r = e.getBoundingClientRect(); let o = old.get(id);
    if (!o) { const src = e.closest('.hand') || e.closest('.board') ? dr : sr || dr; if (!src) return; o = [src.left, src.top, src.width]; }
    const dx = o[0] - r.left, dy = o[1] - r.top; if (Math.abs(dx) + Math.abs(dy) < 6) return;
    const own = getComputedStyle(e).transform, base = own === 'none' ? '' : own;
    e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${o[2] / r.width || 1}) ${base}`, transformOrigin: '0 0' }, { transform: base || 'none', transformOrigin: '0 0' }], { duration: 280, delay: Math.min(k++, 5) * 20, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  });
}
function dealIn() { const h = document.querySelectorAll('.hand .card'), d = Math.min(45, 420 / (h.length || 1)); h.forEach((e, i) => e.animate([{ transform: 'translate(0,-260px) rotate(-20deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, delay: i * d, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' })); }
/* la levetta del tavolino indica di chi è il turno */
function lever(v, me) {
  const i = $('.lev i'), b = $('.lev').getBoundingClientRect(); let a = 180; if (!v.over && v.turn !== me) { const s = $(`.seat[data-p="${v.turn}"] .av`); if (s) { const r = s.getBoundingClientRect(); a = Math.atan2(r.left + r.width / 2 - b.left - 20, b.top + 20 - r.top - r.height / 2) * 180 / Math.PI; } }
  const from = lastAng, d = ((a - from) % 360 + 540) % 360 - 180, to = from + d; i.style.transform = `rotate(${to}deg)`; lastAng = to;
  if (Math.abs(d) > 1 && !calm()) i.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
}
function shout(v) {
  const m = v.lastMsg || '', t = /SCOPA/.test(m) ? 'Scopa!' : /BURRACO pulito/.test(m) ? 'Burraco pulito!' : /BURRACO/.test(m) ? 'Burraco!' : /ultima carta/.test(m) ? 'Ultima carta!' : /MEZZO reale/.test(m) ? 'Reale!' : /MEZZO/.test(m) ? 'Sette e mezzo!' : /^§.*sballa con/.test(m) ? 'Sballato!' : /all-in/.test(m) ? 'All-in!' : /pozzetto/.test(m) ? 'Pozzetto!' : ''; if (!t || shout.q === v.seq) return; shout.q = v.seq;
  const e = document.createElement('div'); e.className = 'shout'; e.textContent = t; document.body.append(e); const a = e.animate(calm() ? [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }] : [{ transform: 'translate(-50%,-50%) scale(.6) rotate(-6deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-6deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-6deg)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(-6deg)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.8,.2,1)' }); a.onfinish = () => e.remove();
}
/* ---------- cosa posso fare ---------- */
const opts = v => { const c = [...sel][0]; return c === undefined ? [] : E.caps(c, v.table); };
const fits = v => { if (!sel.size) return []; const cs = [...sel], t = v.pairs ? v.me % 2 : v.me; if (v.g === 'burraco') return v.melds[t].map((m, i) => { const x = E.arrB(m.v.concat(cs)); return x && x.set === m.set ? i : -1; }).filter(i => i >= 0); return v.open[v.me] && cs.length === 1 ? v.melds.map((m, i) => E.add40(m, cs[0]) ? i : -1).filter(i => i >= 0) : []; };
function instr(v, me, hand) {
  const g = v.g;
  if (g === 'uno') return v.drew !== null ? 'Giochi la carta pescata o passi?' : v.ok.length ? 'Tocca a te: gioca una carta' : 'Non hai carte adatte: pesca';
  if (g === 'scopa') return !sel.size ? 'Tocca a te: scegli una carta' : opts(v).length > 1 ? 'Tocca sul tavolo cosa prendere' : 'Conferma qui sotto';
  if (g === 'sette') return v.phase === 'bet' ? 'Tocca a te: scegli la puntata' : me === v.banker ? 'Sei il banco: carta o stai?' : 'Tocca a te: carta o stai?';
  if (g === 'poker') { const need = Math.min(v.cur - v.bets[me], v.stacks[me]); return need > 0 ? `Tocca a te: ${need} per vedere` : 'Tocca a te: puoi fare check'; }
  if (v.phase === 'draw') return g === 'burraco' ? 'Tocca a te: pesca o raccogli' : v.open[me] ? 'Tocca a te: pesca o prendi lo scarto' : 'Tocca a te: pesca';
  if (fits(v).length > 1) return 'Tocca la combinazione dove attaccare'; return sel.size > 1 ? `${sel.size} carte scelte` : g === 'scala' && !v.open[me] ? 'Apri con 40 punti o scarta' : 'Cala, attacca o scarta';
}
function handHtml(v, hand, mine, compact) {
  const g = v.g, h = sortHand(g, hand), n = h.length, W = wide() - 20, rows = g === 'scopa' || cash(g) ? 1 : Math.min(3, Math.ceil(n / 8)) || 1, w = rows > 1 && n / rows <= 6 ? Math.min(58, (W - 20) / 6) : compact ? 48 : g === 'scopa' ? Math.min(92, W / 3 - 8) : g === 'poker' ? 66 : g === 'sette' ? (short() ? 70 : 84) : short() ? 54 : 58, per = Math.ceil(n / rows) || 1, H = w * 1.46, dy = rows === 2 && innerHeight >= 715 ? Math.round(H) + 6 : Math.round(w * .8);
  const gap = g === 'scopa' ? 8 : 5, step = per > 1 ? Math.min(w + gap, (W - w) / (per - 1)) : 0, off = v.drew !== undefined ? c => !v.ok.includes(c) : () => false;
  const cs = h.map((c, i) => { const r = Math.floor(i / per), k = Math.min(per, n - r * per), l0 = rows > 1 ? (W - (step * (per - 1) + w)) / 2 : (W - (step * (k - 1) + w)) / 2; return card(g, c, w, [sel.has(c) ? 'sel' : '', fresh.has(c) ? 'fr' : '', g === 'uno' && mine && off(c) ? 'no' : ''].join(' '), `left:${l0 + (i % per) * step}px;top:${r * dy}px`); }).join('');
  if (compact) return `<div class="rz"><div class="hand" style="width:101px;height:${H}px">${h.map((c, i) => card(g, c, w, '', `left:${i * 52}px;top:0`)).join('')}</div><div class="amt"><b id="amt">${raiseTo}</b><span>su ${v.bets[v.me] + v.stacks[v.me]}${v.name ? ' · ' + v.name : ''}</span></div></div>`;
  if (g === 'sette') { const x = E.pt7(h), st2 = n > 1 ? Math.min(w * .62, (W - 176 - w) / (n - 1)) : 0; return `<div class="pk s7"><div><b>${v.stacks[v.me]}</b><small>${v.me === v.banker && !v.over ? '<em class="bk7">Banco</em> fiches' : v.bets[v.me] ? `puntata ${v.bets[v.me]}` : 'fiches'}</small></div><div class="hand ${v.st[v.me] === 'sballa' ? 'off' : ''}" style="width:${w + st2 * Math.max(0, n - 1)}px;height:${H}px">${h.map((c, i) => card(g, c, w, c === 9 ? 'mat' : '', `left:${i * st2}px;top:0`)).join('')}</div><div>${n ? `<b>${E.f7(x)}</b><small>${x > 15 ? 'sballato' : E.real7(h) ? 'reale!' : h.includes(9) ? `matta vale ${E.f7(x - E.pt7(h.filter(c => c !== 9)))}` : 'in mano'}</small>` : 'Sei fuori'}</div></div>`; }
  if (g === 'poker') return `<div class="pk"><div><b>${v.stacks[v.me]}</b>${v.btn === v.me ? '<i class="d">D</i>' : ''}<small>fiches</small></div><div class="hand ${v.fold[v.me] ? 'off' : ''}" style="width:${w * 2 + 6}px;height:${H}px">${h.map((c, i) => card(g, c, w, '', `left:${i * (w + 6)}px;top:0`)).join('')}</div><div>${v.fold[v.me] ? 'Hai lasciato' : v.name || '<small>due carte</small>'}</div></div>`;
  return `<div class="hand" style="height:${n ? H + dy * (rows - 1) : 40}px">${cs}</div>`;
}
const meld = (g, m, cs, i, w, can, own) => { const n = cs.length, cw = V.melds.flat().length > (short() ? 5 : 9) ? 36 : g === 'scala' ? 48 : 42, st = Math.min(cw / 2, (w - cw) / (n - 1)); return `<div class="meld ${can ? 'can' : ''}" ${own ? `data-a="add" data-m="${i}"` : ''}>${cs.map((c, k) => lay(g, c, k, st, k === n - 1, cw)).join('')}${g === 'burraco' && n > 6 ? `<em class="${m.w ? 's' : ''}">${m.w ? 'Sporco' : 'Pulito'}</em>` : ''}</div>`; };
const PILE = {
  scala: (v, me, mine) => `<div class="pl"><button data-a="deck" data-deck class="${mine && v.phase === 'draw' ? 'go' : ''}" aria-label="Mazzo">${card('scala', null, 52)}<small>${v.deck}</small></button><button data-a="pile" class="${mine && v.phase === 'draw' && v.open[me] ? 'go' : ''}" aria-label="Scarti">${v.pile.length ? card('scala', v.pile[0], 52) : '<span class="hole" style="--w:52px"></span>'}<small>scarti</small></button></div>`,
  burraco: (v, me, mine) => `<div class="pl"><button data-a="deck" data-deck class="${mine && v.phase === 'draw' ? 'go' : ''}" aria-label="Mazzo">${card('burraco', null, 46)}<small>${v.deck}</small></button></div>`
};
const TAB = {
  uno: (v, me, mine) => { const w = short() ? 88 : 108, last = v.pile.slice(-3), wild = E.U[last[last.length - 1]][0] === 4; return `<div class="cen"><div class="piles"><button data-a="draw" data-deck class="${mine && v.drew === null && !v.ok.length ? 'go' : ''}" aria-label="Mazzo">${card('uno', null, w * .7)}<small>${v.deck}</small></button><div class="heap" style="--w:${w}px">${last.map((c, i) => card('uno', c, w, '', `transform:rotate(${i === last.length - 1 ? 0 : (c * 37) % 25 - 12}deg)`)).join('')}</div></div>${wild ? `<b class="col" style="background:${ART.UK[v.color]};color:${v.color === 1 ? ART.INK : '#fff'}">Colore ${E.COL[v.color]}</b>` : ''}${v.n > 2 ? `<svg class="dir ${v.dir > 0 ? '' : 'rv'}" viewBox="0 0 90 22"><path d="M4 16Q45-6 80 12M80 12l-3-9M80 12l-10 2"/></svg>` : ''}</div>`; },
  scopa: v => { const o = opts(v), hl = o.length ? o[Math.min(optI, o.length - 1)] : [], any = new Set(o.flat()), T = v.pairs ? v.me % 2 : v.me, lp = v.lastPlay, n = v.table.length, w = n > 8 ? 50 : n > 4 ? (short() ? 56 : 68) : short() ? 66 : 80;
    return `<div class="cen"><div class="onto">${v.table.map(x => card('scopa', x, w, hl.includes(x) ? 'hl' : any.has(x) ? 'may' : '')).join('') || '<span class="void">Tavolo vuoto</span>'}</div></div><div class="foot"><div>${lp ? `${card('scopa', lp.c, 26, '', '', false)}<span>${esc(nm(lp.p))} ${lp.take.length ? verb(lp.p, 'prende') : verb(lp.p, 'cala')}</span>${lp.take.map(x => card('scopa', x, 26, '', '', false)).join('')}` : ''}</div><div class="r">Prese ${v.capt[T]} · Scope ${v.scope[T]}<br>Mazzo ${v.deck}</div></div>`; },
  scala: (v, me, mine) => { const ok = mine && v.phase === 'play' ? fits(v) : []; return `<div class="melds">${v.melds.map((m, i) => meld('scala', m, m.v.map(x => x.c), i, wide() - 40, ok.includes(i), true)).join('') || '<span class="void">Nessuno ha ancora aperto</span>'}</div>`; },
  burraco: (v, me, mine) => { const T = v.pairs ? me % 2 : me, ok = mine && v.phase === 'play' ? fits(v) : [], W = (wide() - 32) / 2, n = v.pile.length, stp = n > 1 ? Math.min(21, (wide() - 134) / (n - 1)) : 0;
    const col = (t, l) => `<div class="colm"><h3>${l}<small>${v.potTaken[t] ? 'pozzetto preso' : 'pozzetto da prendere'}</small></h3><div class="melds">${v.melds[t].map((m, i) => meld('burraco', m, m.v, i, W - 8, t === T && ok.includes(i), t === T)).join('')}</div></div>`;
    return `<button class="disc ${mine && v.phase === 'draw' && n ? 'go' : ''}" data-a="pile"><b>${n ? pl(n, 'scarto', 'scarti') : 'Scarti vuoti'}</b><span>${v.pile.map((c, i) => lay('burraco', c, i, stp, i === n - 1, 40)).join('')}</span></button><div class="two-c">${col(T, v.pairs ? 'Noi' : 'Tu')}${col(1 - T, v.pairs ? 'Loro' : esc(nm(1 - me)))}</div>`; },
  /* al centro, in grande, chi sta giocando (o il banco) */
  sette: (v, me) => {
    if (!v.over && v.turn === me && me === v.banker) { const q = [...Array(v.n).keys()].filter(p => p !== me && v.bets[p] && v.st[p] !== 'sballa'); return `<span data-deck class="dk"></span><div class="cen c7"><b class="who7">Sei il banco · in gioco ${q.reduce((a, p) => a + v.bets[p], 0)}</b><div class="ris">${q.map(p => `<div><b>${esc(nm(p))}</b><span>${v.open[p] ? 'ha ' + E.f7(E.pt7(v.up[p])) : v.up[p].length ? `mostra ${E.f7(E.pt7(v.up[p]))}` : 'solo coperta'}</span><i>${v.bets[p]}</i></div>`).join('')}</div></div>`; }
    const f = v.over ? v.was : v.turn !== me ? v.turn : v.banker, hid = !Array.isArray(v.hands[f]), up = v.up[f], n = up.length + (hid ? 1 : 0), w = short() ? 62 : 82, st = n > 1 ? Math.min(w * .7, (wide() - 60 - w) / (n - 1)) : 0, x = E.pt7(up); return `<span data-deck class="dk"></span><div class="cen c7"><b class="who7">${f === me ? 'Le tue carte' : esc(nm(f))}${f === (v.over ? v.was : v.banker) ? ' · banco' : ''}</b><div class="fan">${(hid ? [null] : []).concat(up).map((c, i) => card('sette', c, w, '', i ? `margin-left:${st - w}px` : '', f !== me)).join('')}</div><span class="void">${hid ? (up.length ? `${E.f7(x)} più la carta coperta` : v.turn === me && !v.over ? (v.phase === 'bet' ? 'Con un reale vinci il doppio' : `Vinci o perdi ${v.bets[me]}${v.hands[me].length === 1 && v.hands[me][0] % 10 > 5 ? ` · reale +${2 * v.bets[me]}` : ''}`) : 'Carta coperta') : x > 15 ? `Sballa con ${E.f7(x)}` : `${E.f7(x)}${E.real7(up) ? ' reale' : ''}`}</span></div>`; },
  poker: (v, me, mine, cp) => { const w = Math.min(cp ? 46 : 56, (wide() - 80) / 5), pot = v.over ? v.tot.reduce((a, b) => a + b, 0) : v.pot, C = [['#CF1F3C'], ['#2563D9'], ['#0B5D57'], [ART.INK, ART.SOL]], k = pot < 100 ? 1 : pot < 400 ? 2 : pot < 1200 ? 3 : 4; return `<span data-deck class="dk"></span><div class="cen pk5"><div class="pot"><span>${C.slice(0, k).map(c => ART.chip(c[0], 24, c[1])).join('')}</span><b>${pot}</b></div><div class="board">${[0, 1, 2, 3, 4].map(i => v.board[i] !== undefined ? card('poker', v.board[i], w) : `<span class="hole" style="--w:${w}px"></span>`).join('')}</div></div>`; }
};
let optI = 0;
function actsHtml(v, me, mine, hand) {
  const g = v.g, b = (a, l, c = '', why = '') => `<button class="btn ${c}" data-a="${a}" ${why ? `aria-disabled="true" data-why="${why}"` : ''}>${l}</button>`, w = !mine ? 'Aspetta il tuo turno' : '';
  if (v.over) return `<div class="acts">${b('results', 'Risultato', 'p')}</div>`;
  if (g === 'uno') return `<div class="acts">${v.drew !== null && mine ? b('pass', 'Passa', 'p') : b('draw', 'Pesca', mine && !v.ok.length ? 'p' : '', w)}</div>`;
  if (g === 'sette') { if (mine && v.phase === 'bet') { const m = Math.min(100, v.stacks[me]), l = [10, 20, 50, 100].filter(x => x < m).concat(m); return `<div class="acts">${l.map(x => `<button class="btn" data-a="bet" data-v="${x}" aria-label="Punta ${x}"><small>Punta</small>${x}</button>`).join('')}</div>`; } return `<div class="acts">${b('stay', 'Sto', '', w)}${b('hit', 'Carta', 'p', w)}</div>`; }
  if (g === 'scopa') { const c = [...sel][0], o = opts(v), nmc = x => ['', 'asso', '2', '3', '4', '5', '6', '7', 'fante', 'cavallo', 're'][E.cR(x)]; return `<div class="acts">${b('play', c === undefined ? 'Gioca' : o.length ? `Prendi ${o[Math.min(optI, o.length - 1)].map(nmc).join(' + ')}` : `Cala ${nmc(c)}`, 'p', w || (c === undefined ? 'Prima scegli una carta dalla tua mano' : ''))}</div>`; }
  if (g === 'scala' || g === 'burraco') {
    if (v.phase === 'draw' || !mine) return `<div class="acts">${b('pile', g === 'scala' ? 'Prendi lo scarto' : v.pile.length ? `Raccogli ${v.pile.length}` : 'Raccogli', '', w || (g === 'scala' && !v.open[me] ? 'Puoi prendere lo scarto dopo aver aperto con 40 punti' : !v.pile.length ? 'Non ci sono scarti' : ''))}${b('deck', 'Pesca', 'p', w)}</div>`;
    const n = sel.size, f = fits(v), one = [...sel][0]; let c, ok = false;
    if (f.length === 1 && n) { c = b('attach', 'Attacca', 'p'); ok = true; } else {
      let l = 'Cala', y = n < 3 ? 'Per calare servono almeno 3 carte' : '';
      if (n > 2) { if (g === 'burraco') y = E.arrB([...sel]) ? '' : 'Queste carte non formano una combinazione'; else { const m = E.split40([...sel]), p = m ? m.reduce((a, x) => a + E.val40(x), 0) : 0; if (!m) y = 'Queste carte non formano una combinazione'; else if (!v.open[me]) { l = `Cala ${p}/40`; if (p < 40) y = `Per aprire servono 40 punti: qui ne hai ${p}`; } } }
      ok = !y; c = b('meld', l, ok ? 'p' : '', y);
    }
    return `<div class="acts">${n > 1 ? b('clear', 'Annulla scelta') : ''}${c}${n > 1 ? '' : b('discard', n === 1 ? `Scarta ${mc(one)}` : 'Scarta', !ok && n === 1 ? 'p' : '', n !== 1 ? 'Scegli la carta da scartare' : '')}</div>`;
  }
  const need = Math.min(v.cur - v.bets[me], v.stacks[me]), max = v.bets[me] + v.stacks[me], min = Math.min(max, v.cur + v.minR), cr = mine && max > v.cur;
  if (raiseOn && cr) { raiseTo = Math.min(max, Math.max(min, raiseTo)); setTimeout(() => { const a = $('#amt'); if (a) a.textContent = raiseTo; }); const q = (l, x) => `<button class="btn q" data-a="rq" data-v="${x}">${l}</button>`; return `<div class="sl">${q('−', raiseTo - v.bb)}<input type="range" id="rs" aria-label="Quanto puntare" min="${min}" max="${max}" step="10" value="${raiseTo}">${q('+', raiseTo + v.bb)}</div><div class="acts pre">${q('½ piatto', Math.round((v.cur + v.pot / 2) / 10) * 10)}${q('Piatto', v.cur + v.pot)}${q('All-in', max)}</div><div class="acts">${b('rx', 'Indietro')}<button class="btn p" data-a="rok" id="rok">${rokT(max)}</button></div>`; }
  if (foldAsk) return `<div class="acts">${b('foldno', 'Resto', 'p')}${b('fold', need > 0 ? 'Lascio' : 'Lascio, anche se è gratis')}</div>`;
  return `<div class="acts">${b(need > 0 ? 'fold' : 'foldq', 'Lascia', '', w)}${b('raise', v.cur ? 'Rilancia' : 'Punta', '', w || (!cr ? 'Non hai abbastanza fiches per rilanciare' : ''))}${b('call', need > 0 ? `Vedi ${need}` : 'Check', 'p', w)}</div>`;
}
const rokT = max => raiseTo >= max ? (allAsk ? 'Conferma all-in' : `All-in ${raiseTo}`) : `Punta ${raiseTo}`;
/* ---------- fine mano ---------- */
function overSheet(v) {
  const g = v.g, w = v.winner, me = v.me, sg = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0', low = g === 'scala', best = r => low ? r.d : -r.d, rows = v.over.rows.slice().sort((a, b) => w && !cash(g) ? (low ? a.tot - b.tot : b.tot - a.tot) : best(a) - best(b)), mineR = r => r.p.includes(me), who = p => p.map(x => x === me ? 'Tu' : esc(v.names[x])).join(' e ');
  const top = w ? r => r.p.some(p => w.includes(p)) : g === 'sette' ? r => r.d > 0 : r => best(r) === best(rows[0]) && !(cash(g) && r.d <= 0), won = w && w.includes(me), cl = /^§(\d) chiude/.exec(v.over.title);
  let t, s = '';
  if (w) { t = won ? 'Hai vinto la partita!' : `${who(w)} ${w.length > 1 ? 'vincono' : 'vince'} la partita`; s = low ? 'Vince chi ha meno punti' : ''; }
  else if (g === 'poker') { const [a, b] = v.over.title.split(' · '); t = a.replace(/^§(\d) vince/, (_, p) => +p === me ? 'Vinci' : v.names[p] + ' vince').replace(/§(\d)/g, (_, p) => +p === me ? 'Tu' : v.names[p]); s = b ? 'con ' + { 'Carta alta': 'la carta più alta', Coppia: 'una coppia', 'Doppia coppia': 'una doppia coppia', Tris: 'un tris', Scala: 'una scala', Colore: 'un colore', Full: 'un full', Poker: 'un poker', 'Scala colore': 'una scala colore' }[b] : 'gli altri hanno lasciato'; t = esc(t); }
  else if (cl) { t = +cl[1] === me ? 'Hai chiuso tu!' : `Ha chiuso ${esc(v.names[cl[1]])}`; s = low ? 'I punti in mano sono penalità: vince chi ne ha meno' : ''; }
  else if (g === 'sette') { const r = v.over.rows.find(mineR); t = !r ? 'Sei fuori' : r.d > 0 ? `Vinci ${r.d}` : r.d < 0 ? `Perdi ${-r.d}` : 'Mano pari'; const mz = r && r.cards ? E.pt7(r.cards) : 0; s = mz > 15 ? `Hai sballato con ${E.f7(mz)}` : v.over.title; }
  else if (g === 'scopa') { const a = v.over.rows.find(mineR), o = v.over.rows.filter(r => r !== a); t = v.over.rows.length === 2 ? (a.d > o[0].d ? `Mano ${v.pairs ? 'vostra' : 'tua'}: ${a.d} a ${o[0].d}` : a.d < o[0].d ? `Persa ${o[0].d} a ${a.d}` : `Pari, ${a.d} a ${a.d}`) : 'Fine mano'; }
  else t = esc(v.over.title);
  const wr = rows[0], cs = g === 'sette' ? (w ? wr : rows.find(mineR) || wr).cards || wr.cards || [9] : g === 'poker' ? wr.cards || v.board.slice(-1) : g === 'scopa' ? [6] : v.pile.slice(-1), two = v.over.rows.length === 2 && (g === 'scopa' || g === 'burraco');
  const line = r => { const T = top(r); return `<div class="res ${T ? 'w' : ''} ${g === 'sette' ? 'r7' : ''} ${mineR(r) ? 'me' : ''}">${r.p.map(p => av(p)).join('')}<span><b>${two && v.pairs ? (mineR(r) ? 'Noi' : 'Loro') : who(r.p)}</b>${two ? (v.pairs ? `<small>${who(r.p)}</small>` : '') : `<small>${r.cells.map(([a, b]) => a === 'Mano' ? b : a === 'Banco' ? 'Banco · ' + b : `${a} ${b}`).join(' · ')}</small>`}</span>${(!T || g === 'sette') && r.cards ? `<span class="two">${r.cards.map(c => card(g, c, 28, '', '', false)).join('')}</span>` : ''}<i>${sg(r.d)}</i>${v.target || cash(g) ? `<u>${r.tot}</u>` : ''}</div>`; };
  const [A, B] = two ? [v.over.rows.find(mineR), v.over.rows.find(r => !mineR(r))] : [], cell = x => String(x).replace(' ✓', '<svg class="su"><use href="#u1"/></svg>').replace(/^✓$/, '<svg class="su"><use href="#u1"/></svg>').replace(/^-/, '−');
  const host = role !== 'guest', btn = w ? (host ? `<button class="btn" data-a="next">Torna ai giochi</button><button class="btn p" data-a="rematch">Rivincita</button>` : '<button class="btn" data-a="peek">Vedi tavolo</button>') : '<button class="btn" data-a="peek">Vedi tavolo</button><button class="btn p" data-a="next">Prossima mano</button>';
  const c = $('#app').style.background; sheet(`<div class="over" style="background:${c}"><div class="pr"><svg class="sun" viewBox="-200 -148 400 200"><g class="rays">${[...Array(12)].map((_, i) => `<path d="M-14 0L-90-900H90L14 0z" fill="#fff" opacity=".07" transform="rotate(${i * 30})"/>`).join('')}</g><circle r="104" fill="#FFC531"/></svg>${cs.map(x => card(g, x, short() ? 60 : 78, '', '', false)).join('')}</div>
  <div class="ledge"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}<div class="lst">${rows.map(line).join('')}${two ? `<table><tr><th></th><th>${v.pairs ? 'Noi' : 'Tu'}</th><th>${v.pairs ? 'Loro' : esc(v.names[B.p[0]])}</th></tr>${A.cells.map(([k, x], i) => `<tr><td>${k}</td><td>${cell(x)}</td><td>${cell(B.cells[i][1])}</td></tr>`).join('')}</table>` : ''}</div>${v.target && !w ? `<p class="goal">Si va a ${v.target}</p>` : ''}${g === 'sette' && !w && v.banker !== v.was ? `<p class="goal">${v.banker === me ? 'Dalla prossima mano il banco sei tu' : `Dalla prossima mano il banco è ${esc(v.names[v.banker])}`}</p>` : ''}<div class="acts">${btn}</div></div></div>`, () => { hideOver = true; closeSheet(); }, true);
}
function moves() { sheet(`<h2>Ultime mosse</h2><div class="mv">${V.log.slice(-12).reverse().map(m => `<div>${txt(m)}</div>`).join('') || '<p>Ancora nessuna mossa.</p>'}</div><div class="row"><button class="btn p" data-a="x">Chiudi</button></div>`); }
function menu() {
  const g = role === 'guest'; sheet(`<h2>${GAMES[V.g].n}</h2><div class="mn"><button class="btn p" data-a="x">Continua a giocare</button><button class="btn" data-a="help">Regole</button><button class="btn" data-a="log">Ultime mosse</button><button class="btn" data-a="${g ? 'leaveq' : 'quit'}">${g ? 'Lascia il tavolo' : 'Salva ed esci'}</button></div>`);
}

document.addEventListener('input', e => { if (e.target.id === 'rs') { raiseTo = +e.target.value; const m = +e.target.max; if (m - raiseTo < 10) raiseTo = m; allAsk = false; $('#rok').textContent = rokT(m); $('#amt').textContent = raiseTo; } });
document.addEventListener('click', e => {
  const hc = e.target.closest('.hand .card'); if (hc && V) return tapCard(+hc.dataset.c);
  const tc = e.target.closest('.onto .card'); if (tc && V && sel.size) { const o = opts(V), x = +tc.dataset.c; for (let k = 1; k <= o.length; k++) { const i = (optI + k) % o.length; if (o[i].includes(x)) { optI = i; return show(V); } } return; }
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return; if (el.dataset.why) return toast(el.dataset.why);
  const a = el.dataset.a, d = el.dataset, mine = V && V.turn === V.me && !V.over;
  /* un secondo tocco partito prima che il tavolo cambiasse non deve giocare da solo */
  if (el.closest('.acts, .tbl') && !$('#sheet').className && performance.now() - shownAt < 260 && !window.__fast) return;
  const A = {
    tab: () => { tab = d.v; store.set('tab', tab); home(); }, name: () => askName(), host: () => needBt(host), join: () => needBt(join), unlink, retry: () => conn(wantAddr || store.get('addr', '')), btset: () => needBt(() => N.settings()), appset: () => N.appSettings(), dev: () => { closeSheet(); conn(d.d); },
    setup: () => { const s = saved(d.g); if (!s) return setup(d.g); sheet(`<h2>${GAMES[d.g].n}: hai una partita in corso</h2><p>${esc(s.names.slice(1).join(', '))}${cash(s.g) ? `, mano ${s.round}` : ''}</p><div class="row"><button class="btn" data-a="fresh" data-g="${d.g}">Nuova partita</button><button class="btn p" data-a="resume" data-g="${d.g}">Riprendi</button></div>`); },
    fresh: () => setup(d.g), cf: () => { cfg[d.k] = d.k === 'mate' ? d.v : +d.v; drawSetup(); }, start, rules: () => rules(d.g, drawSetup), help: () => rules(V.g, closeSheet), log: moves,
    resume: () => { S = saved(d.g); if (!S) return home(); closeSheet(); S.rem = S.rem || {}; S.say = S.say || Array(S.n).fill(0).map(() => []); S.sayP = S.sayP ?? -1; subs = {}; for (const p in S.rem) { const x = peers[S.rem[p]]; if (x) S.names[p] = x.name; else if (role !== 'host') subs[p] = true; } changed(); },
    menu, x: closeSheet, leaveq: () => sheet(`<h2>Lasci il tavolo di ${esc(peer)}?</h2><p>Al tuo posto può giocare un bot.</p><div class="row"><button class="btn" data-a="quit">Lascia</button><button class="btn p" data-a="x">Resto</button></div>`),
    quit: () => { clearTimeout(overT); if (role === 'guest') { V = null; return unlink(); } clearTimeout(botT); toAll({ t: 'home' }); S = null; home(); },
    sub: () => { subs[d.p] = true; show(V); tick(); }, invite: () => Net.invite(), peek: () => { hideOver = true; closeSheet(); }, results: () => { hideOver = false; overSheet(V); }, next: () => { closeSheet(); nextHand(); }, rematch,
    draw: () => mine && act({ t: 'draw' }), pass: () => act({ t: 'pass' }), col: () => { closeSheet(); act({ t: 'play', c: +d.c, color: +d.v }); },
    play: () => { const c = [...sel][0], o = E.caps(c, V.table); act({ t: 'play', c, take: o[optI] || [] }); }, sort: () => { sortBy = d.v; store.set('sort', sortBy); show(V); }, clear: () => { sel.clear(); show(V); },
    deck: () => mine && V.phase === 'draw' && act({ t: 'draw', from: 'deck' }), pile: () => { if (!mine || V.phase !== 'draw') return; act({ t: 'draw', from: 'pile' }); },
    meld: () => act({ t: 'meld', cs: [...sel] }), attach: () => act({ t: 'add', cs: [...sel], m: fits(V)[0] }), add: () => { if (mine && V.phase === 'play' && sel.size) act({ t: 'add', cs: [...sel], m: +d.m }); }, discard: () => act({ t: 'discard', c: [...sel][0] }),
    foldq: () => { foldAsk = true; show(V); }, foldno: () => { foldAsk = false; show(V); }, bet: () => act({ t: 'bet', x: +d.v }), hit: () => act({ t: 'hit' }), stay: () => act({ t: 'stay' }), fold: () => act({ t: 'fold' }), call: () => act({ t: 'call' }), raise: () => { raiseOn = true; raiseTo = 0; show(V); }, rx: () => { raiseOn = allAsk = false; show(V); }, rq: () => { raiseTo = +d.v; allAsk = false; show(V); },
    rok: () => { if (raiseTo >= V.bets[V.me] + V.stacks[V.me] && !allAsk && !window.__fast) { allAsk = true; $('#rok').textContent = 'Conferma all-in'; return; } act({ t: 'raise', to: raiseTo }); }
  }; if (A[a]) A[a](); else if (Net.actions[a]) Net.actions[a](d);
});
function tapCard(c) {
  const v = V, g = v.g, mine = v.turn === v.me && !v.over; if (v.over || cash(g)) return;
  if (g === 'uno') {
    if (!mine) return toast('Aspetta il tuo turno'); if (performance.now() - shownAt < 260 && !window.__fast) return; if (!v.ok.includes(c)) return act({ t: 'play', c, color: 0 });
    if (E.U[c][0] === 4) return sheet(`<h2>Scegli il colore</h2><div class="cols">${E.COL.map((n, i) => `<button data-a="col" data-c="${c}" data-v="${i}" style="background:${ART.UK[i]};color:${i === 1 ? ART.INK : '#fff'}"><svg fill="currentColor"><use href="#u${i}"/></svg>${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>`);
    return act({ t: 'play', c });
  }
  if (g === 'scopa') { optI = 0; const was = sel.has(c); sel.clear(); if (!was) sel.add(c); return show(v); }
  sel.has(c) ? sel.delete(c) : sel.add(c); show(v);
}
addEventListener('resize', () => { if (V) show(V); });
{ home(); const x = document.createElement('script'); x.src = 'online.bundle.js'; x.onerror = () => { Net.fail = true; home(); }; document.body.append(x); }
