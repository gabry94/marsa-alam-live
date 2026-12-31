/* Motore di gioco: stato JSON puro, eseguito solo sul telefono che ospita */
(function (root) {
'use strict';
/* generatore crittografico del sistema, con scarto dei valori che creerebbero squilibri */
const CR = globalThis.crypto, buf = new Uint32Array(1024); let bi = buf.length;
const rnd = n => { const lim = 4294967296 - 4294967296 % n; let x; do { if (bi >= buf.length) { CR.getRandomValues(buf); bi = 0; } x = buf[bi]; buf[bi++] = 0; } while (x >= lim); return x % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = n => Array.from({ length: n }, (_, i) => i);
const clone = o => JSON.parse(JSON.stringify(o));
const sum = a => a.reduce((x, y) => x + y, 0);
const rm = (h, cs) => { for (const c of [].concat(cs)) { const i = h.indexOf(c); if (i >= 0) h.splice(i, 1); } };
const has = (h, cs) => Array.isArray(cs) && cs.length > 0 && new Set(cs).size === cs.length && cs.every(c => h.includes(c));
/* §n = nome del giocatore, ¤c = carta. say[p] = cosa ha fatto nell'ultimo turno */
const log = (s, t) => {
  const m = /^§(\d) (.*)/.exec(t); if (m) { const p = +m[1]; if (s.sayP !== p) s.say[p] = []; s.sayP = p; s.say[p].push(m[2]); }
  s.log.push(t); if (s.log.length > 30) s.log.shift(); s.lastMsg = t; };
/* carte francesi 0..107: due mazzi + 4 jolly */
const isJ = c => c >= 104;
const R = c => isJ(c) ? 0 : (c % 52) % 13 + 1;
const S = c => isJ(c) ? -1 : Math.floor((c % 52) / 13);
const team = (s, p) => s.pairs ? p % 2 : p;
const nTeams = s => s.pairs ? 2 : s.n;
const games = {};

/* ---------------------------------------------------------------- 1 */
const U = [];
for (let c = 0; c < 4; c++) { U.push([c, 0]); for (let k = 1; k <= 12; k++) { U.push([c, k]); U.push([c, k]); } }
for (let i = 0; i < 4; i++) U.push([4, 13]);
for (let i = 0; i < 4; i++) U.push([4, 14]);
const COL = ['rosso', 'giallo', 'verde', 'blu'];
const unoOk = (s, p, c) => {
  const [col, k] = U[c];
  if (k === 13) return true;
  if (k === 14) return !s.hands[p].some(x => U[x][0] === s.color);
  return col === s.color || k === U[s.pile[s.pile.length - 1]][1];
};
const unoDraw = (s, p, n) => {
  let last = null;
  while (n-- > 0) {
    if (!s.deck.length) { const top = s.pile.pop(); s.deck = shuffle(s.pile); s.pile = [top]; }
    if (!s.deck.length) break;
    last = s.deck.pop(); s.hands[p].push(last);
  }
  return last;
};
const unoStep = (s, k) => { s.turn = (s.turn + s.dir * k + s.n * 4) % s.n; s.drew = null; };
games.uno = {
  init(s) { s.scores = Array(s.n).fill(0); },
  deal(s) {
    s.deck = shuffle(range(108)); s.dir = 1; s.drew = null;
    s.hands = range(s.n).map(() => s.deck.splice(-7));
    let i = s.deck.findIndex(c => U[c][1] < 10); s.pile = s.deck.splice(i, 1); s.color = U[s.pile[0]][0];
    s.turn = s.first % s.n;
  },
  act(s, p, a) {
    const h = s.hands[p];
    if (a.t === 'draw') {
      if (s.drew !== null) return 'Hai già pescato';
      const c = unoDraw(s, p, 1); log(s, `§${p} pesca`);
      if (c !== null && unoOk(s, p, c)) s.drew = c; else unoStep(s, 1);
      return;
    }
    if (a.t === 'pass') { if (s.drew === null) return 'Prima devi pescare'; log(s, `§${p} passa`); unoStep(s, 1); return; }
    if (a.t !== 'play' || !h.includes(a.c)) return 'Mossa non valida';
    if (s.drew !== null && a.c !== s.drew) return 'Puoi giocare solo la carta pescata';
    if (!unoOk(s, p, a.c)) return U[a.c][1] === 14 ? `Il +4 vale solo se non hai carte di colore ${COL[s.color]}` : 'Questa carta non si può giocare';
    const [col, k] = U[a.c];
    if (col === 4 && !(a.color >= 0 && a.color < 4)) return 'Scegli un colore';
    rm(h, a.c); s.pile.push(a.c); s.color = col === 4 ? a.color : col;
    let msg = `§${p} gioca ` + (k < 10 ? `${k} ${COL[col]}` : ['Salta', 'Cambio giro', '+2', 'Cambia colore', '+4'][k - 10] + ' ' + COL[s.color]);
    if (h.length === 1) msg += ', ultima carta!';
    let st = 1;
    if (k === 11) { if (s.n === 2) st = 2; else s.dir *= -1; }
    if (k === 10) st = 2;
    if (k === 12 || k === 14) { const q = (s.turn + s.dir + s.n) % s.n; unoDraw(s, q, k === 12 ? 2 : 4); st = 2; }
    log(s, msg);
    if (!h.length) {
      const val = c => { const k = U[c][1]; return k < 10 ? k : k < 13 ? 20 : 50; };
      const pts = sum(s.hands.map(x => sum(x.map(val)))); s.scores[p] += pts;
      s.over = { title: `§${p} chiude`, rows: range(s.n).map(q => ({ p: [q], cells: [['Carte rimaste', s.hands[q].length]], d: q === p ? pts : 0, tot: s.scores[q] })) };
      if (s.scores[p] >= s.target) s.winner = [p];
      return;
    }
    unoStep(s, st);
  },
  bot(s, p) {
    const h = s.hands[p], ok = (s.drew !== null ? [s.drew] : h).filter(c => unoOk(s, p, c));
    if (!ok.length) return { t: 'draw' };
    const cnt = [0, 1, 2, 3].map(c => h.filter(x => U[x][0] === c).length);
    const nx = s.hands[(p + s.dir + s.n) % s.n].length;
    const v = c => { const [col, k] = U[c]; return (k >= 13 ? (nx <= 2 || h.length <= 2 ? 6 : -8) : cnt[col]) + (k >= 10 && k < 13 ? (nx <= 3 ? 8 : 1) : 0) + (k < 10 ? k / 10 : 0) + Math.random(); };
    ok.sort((a, b) => v(b) - v(a));
    return { t: 'play', c: ok[0], color: cnt.indexOf(Math.max(...cnt)) };
  },
  view(s, v, p) { v.ok = s.turn === p && !s.over ? s.hands[p].filter(c => (s.drew === null || s.drew === c) && unoOk(s, p, c)) : []; v.pile = s.pile.slice(-3); }
};

/* ------------------------------------------------------------- Scopa */
const cR = c => c % 10 + 1, cS = c => Math.floor(c / 10); // semi: 0 denari 1 coppe 2 spade 3 bastoni
const PRIM = [0, 16, 12, 13, 14, 15, 18, 21, 10, 10, 10];
const caps = (c, tab) => {
  const r = cR(c), one = tab.filter(x => cR(x) === r);
  if (one.length) return one.map(x => [x]);
  const out = [];
  const go = (i, left, acc) => { if (!left) { out.push(acc); return; } for (let j = i; j < tab.length; j++) if (cR(tab[j]) <= left) go(j + 1, left - cR(tab[j]), acc.concat(tab[j])); };
  go(0, r, []); return out;
};
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
const scNm = c => ['', 'asso', '2', '3', '4', '5', '6', '7', 'fante', 'cavallo', 're'][cR(c)] + ' di ' + ['denari', 'coppe', 'spade', 'bastoni'][cS(c)];
games.scopa = {
  init(s) { s.pairs = s.n === 4; s.scores = Array(nTeams(s)).fill(0); },
  deal(s) {
    do { s.deck = shuffle(range(40)); s.table = s.deck.splice(-4); } while (s.table.filter(c => cR(c) === 10).length > 2);
    s.hands = range(s.n).map(() => s.deck.splice(-3)); s.capt = range(nTeams(s)).map(() => []); s.scope = Array(nTeams(s)).fill(0);
    s.turn = s.first % s.n; s.lastCap = -1; s.lastPlay = null;
  },
  act(s, p, a) {
    if (a.t !== 'play' || !s.hands[p].includes(a.c)) return 'Mossa non valida';
    const o = caps(a.c, s.table), t = team(s, p); let take = null;
    if (o.length === 1) take = o[0];
    else if (o.length) { take = o.find(x => same(x, a.take || [])); if (!take) return 'Scegli quali carte prendere'; }
    rm(s.hands[p], a.c); s.lastPlay = { p, c: a.c, take: take || [] };
    const end = !s.deck.length && s.hands.every(h => !h.length);
    if (take) {
      rm(s.table, take); s.capt[t].push(a.c, ...take); s.lastCap = t;
      if (!s.table.length && !end) { s.scope[t]++; log(s, `§${p} fa SCOPA con ${scNm(a.c)}!`); }
      else log(s, `§${p} prende con ${scNm(a.c)}`);
    } else { s.table.push(a.c); log(s, `§${p} cala ${scNm(a.c)}`); }
    s.turn = (p + 1) % s.n;
    if (end) return this.score(s);
    if (s.hands.every(h => !h.length)) { s.hands = range(s.n).map(() => s.deck.splice(-3)); }
  },
  score(s) {
    if (s.lastCap >= 0) { s.capt[s.lastCap].push(...s.table); s.table = []; }
    const T = range(nTeams(s)), best = f => { const v = T.map(f), m = Math.max(...v); return m > 0 && v.filter(x => x === m).length === 1 ? v.indexOf(m) : -1; };
    const den = t => s.capt[t].filter(c => cS(c) === 0).length;
    const prim = t => { const b = [0, 0, 0, 0]; s.capt[t].forEach(c => b[cS(c)] = Math.max(b[cS(c)], PRIM[cR(c)])); return b.every(x => x) ? sum(b) : 0; };
    const bc = best(t => s.capt[t].length), bd = best(den), bp = best(prim), st = T.findIndex(t => s.capt[t].includes(6));
    s.over = { title: 'Fine smazzata', rows: T.map(t => {
      const d = (bc === t) + (bd === t) + (bp === t) + (st === t) + s.scope[t]; s.scores[t] += d;
      return { p: range(s.n).filter(q => team(s, q) === t), d, tot: s.scores[t], cells: [['Carte', s.capt[t].length + (bc === t ? ' ✓' : '')], ['Denari', den(t) + (bd === t ? ' ✓' : '')], ['Settebello', st === t ? '✓' : '–'], ['Primiera', prim(t) + (bp === t ? ' ✓' : '')], ['Scope', s.scope[t]]] };
    }) };
    const m = Math.max(...s.scores);
    if (m >= s.target && s.scores.filter(x => x === m).length === 1) { const w = s.scores.indexOf(m); s.winner = range(s.n).filter(q => team(s, q) === w); }
  },
  bot(s, p) {
    const seen = new Set([...s.hands[p], ...s.table, ...s.capt.flat()]);
    const left = r => [0, 1, 2, 3].filter(x => !seen.has(x * 10 + r - 1)).length;
    const val = c => 1 + (c === 6 ? 9 : 0) + (cS(c) === 0 ? 1.3 : 0) + (cR(c) === 7 ? 2.5 : cR(c) === 6 ? 1 : cR(c) === 1 ? .6 : 0);
    let best = null, bv = -1e9;
    for (const c of s.hands[p]) for (const tk of (caps(c, s.table).length ? caps(c, s.table) : [null])) {
      const tab = s.table.filter(x => !(tk || []).includes(x)); let v = Math.random() * .3;
      if (tk) { v += val(c) + sum(tk.map(val)); if (!tab.length) v += 12; } else { tab.push(c); v -= val(c) * .9; }
      const sm = sum(tab.map(cR)); if (tab.length && sm <= 10) v -= 3.2 * left(sm);
      if (tab.includes(6)) v -= 3 * left(7);
      if (v > bv) { bv = v; best = { t: 'play', c, take: tk || [] }; }
    }
    return best;
  },
  view(s, v) { v.capt = s.capt.map(c => c.length); }
};

/* ---------------------------------------------------------- Scala 40 */
/* una combinazione è una lista di slot {c, r, s}: r/s sono il valore rappresentato */
const pt40 = r => r === 1 ? 1 : r >= 10 && r < 14 ? 10 : r === 14 ? 11 : r;
const val40 = m => m.set ? m.v.length * (m.v[0].r === 1 ? 11 : pt40(m.v[0].r)) : sum(m.v.map(x => pt40(x.r)));
function arr40(cs) {
  const j = cs.filter(isJ), n = cs.filter(c => !isJ(c));
  if (cs.length < 3 || j.length > 1 || n.length < 2) return null;
  if (n.every(c => R(c) === R(n[0]))) {
    if (cs.length > 4 || new Set(n.map(S)).size !== n.length) return null;
    return { set: true, v: n.map(c => ({ c, r: R(c), s: S(c) })).concat(j.map(c => ({ c, r: R(n[0]), s: -1 }))) };
  }
  if (!n.every(c => S(c) === S(n[0]))) return null;
  for (const hi of [true, false]) {
    const v = n.map(c => ({ c, r: R(c) === 1 && hi ? 14 : R(c), s: S(c) })).sort((a, b) => a.r - b.r);
    if (v.some((x, i) => i && x.r === v[i - 1].r)) return null;
    const lo = v[0].r, up = v[v.length - 1].r, gaps = up - lo + 1 - v.length;
    if (gaps > j.length) continue;
    if (j.length) {
      let r;
      if (gaps) { r = lo; while (v.some(x => x.r === r)) r++; } else if (up < 14) r = up + 1; else if (lo > 1) r = lo - 1; else continue;
      if (r === 14 && lo === 1) continue;
      v.push({ c: j[0], r, s: v[0].s }); v.sort((a, b) => a.r - b.r);
    }
    return { set: false, v };
  }
  return null;
}
/* divide le carte scelte in combinazioni valide */
function split40(cs) {
  const one = arr40(cs);
  if (cs.length < 6 || cs.length > 13) return one && [one];
  let best = one && [one], bv = one ? val40(one) : -1, nodes = 0;
  const go = (left, acc) => {
    if (++nodes > 20000) return;
    if (!left.length) { const v = sum(acc.map(val40)); if (v > bv) { bv = v; best = acc; } return; }
    const f = left[0], rest = left.slice(1);
    const pick = (i, cur) => {
      if (cur.length >= 3) { const m = arr40(cur); if (m) go(left.filter(c => !cur.includes(c)), acc.concat(m)); }
      for (let k = i; k < rest.length && nodes < 20000; k++) {
        const nx = cur.concat(rest[k]), n = nx.filter(c => !isJ(c));
        if (nx.length - n.length > 1) continue;
        if (n.length > 1 && !n.every(c => S(c) === S(n[0])) && !n.every(c => R(c) === R(n[0]))) continue;
        nodes++; pick(k + 1, nx);
      }
    };
    pick(0, [f]);
  };
  go(cs.slice().sort((a, b) => isJ(a) - isJ(b)), []); return best;
}
/* attacca una carta: {m, back} con back = jolly recuperato */
function add40(m, c) {
  const v = m.v, ji = v.findIndex(x => isJ(x.c));
  if (m.set) {
    if (isJ(c)) return ji < 0 && v.length === 3 ? { m: { set: true, v: v.concat({ c, r: v[0].r, s: -1 }) } } : null;
    if (R(c) !== v[0].r || v.some(x => x.s === S(c))) return null;
    const nv = v.filter((_, i) => i !== ji).concat({ c, r: v[0].r, s: S(c) });
    return ji >= 0 ? { m: { set: true, v: nv }, back: v[ji].c } : v.length < 4 ? { m: { set: true, v: nv } } : null;
  }
  const lo = v[0].r, up = v[v.length - 1].r, st = v[0].s;
  if (isJ(c)) { if (ji >= 0) return null; if (up < 14 && !(up === 13 && lo === 1)) return { m: { set: false, v: v.concat({ c, r: up + 1, s: st }) } }; if (lo > 1 && !(lo === 2 && up === 14)) return { m: { set: false, v: [{ c, r: lo - 1, s: st }].concat(v) } }; return null; }
  if (S(c) !== st) return null;
  for (const r of R(c) === 1 ? [14, 1] : [R(c)]) {
    if (ji >= 0 && v[ji].r === r) { const nv = v.slice(); nv[ji] = { c, r, s: st }; return { m: { set: false, v: nv }, back: v[ji].c }; }
    if (r === up + 1 && !(r === 14 && lo === 1)) return { m: { set: false, v: v.concat({ c, r, s: st }) } };
    if (r === lo - 1 && !(r === 1 && up === 14)) return { m: { set: false, v: [{ c, r, s: st }].concat(v) } };
  }
  return null;
}
/* combinazioni possibili in una mano: arr = funzione di verifica, wilds = matte utilizzabili */
function cands(h, arr, wilds, sameSuitSet) {
  const nat = h.filter(c => !wilds.includes(c)), out = [], seen = new Set();
  const push = cs => { const k = cs.slice().sort((a, b) => a - b).join(); if (seen.has(k)) return; seen.add(k); const m = arr(cs); if (m) out.push({ cs, m }); };
  const w = wilds.length ? [wilds[0]] : [];
  for (let r = 1; r <= 13; r++) {
    let g = nat.filter(c => R(c) === r); if (!sameSuitSet) g = g.filter((c, i) => g.findIndex(x => S(x) === S(c)) === i);
    if (g.length >= 3) { push(g); if (g.length === 4 && !sameSuitSet) for (const x of g) push(g.filter(y => y !== x)); }
    if (w.length && g.length >= 2) push(g.slice(0, 3).concat(w)), push(g.slice(0, 2).concat(w));
  }
  for (let s = 0; s < 4; s++) {
    const at = {}; nat.filter(c => S(c) === s).forEach(c => { if (!(R(c) in at)) at[R(c)] = c; }); if (at[1] !== undefined) at[14] = at[1];
    for (let a = 1; a <= 12; a++) for (let b = a + 2; b <= 14; b++) {
      const cs = []; let gap = 0; for (let r = a; r <= b; r++) at[r] !== undefined ? cs.push(at[r]) : gap++;
      if (gap > 1) break; if (new Set(cs).size !== cs.length) continue;
      if (!gap) push(cs); else if (w.length && cs.length >= 2) push(cs.concat(w));
    }
  }
  return out;
}
function bestCover(cd, val) {
  cd = cd.slice().sort((a, b) => val(b) - val(a)).slice(0, 40); let best = [], bv = 0, nodes = 0;
  const go = (i, used, acc, v) => {
    if (v > bv) { bv = v; best = acc; }
    for (let k = i; k < cd.length; k++) { if (++nodes > 6000) return; if (cd[k].cs.some(c => used.has(c))) continue; go(k + 1, new Set([...used, ...cd[k].cs]), acc.concat(cd[k]), v + val(cd[k])); }
  };
  go(0, new Set(), [], 0); return { list: best, v: bv };
}
const useful = (h, c, sets) => sum(h.filter(x => x !== c && !isJ(x)).map(x => {
  if (R(x) === R(c)) return S(x) !== S(c) || sets ? 2 : 0;
  if (S(x) !== S(c)) return 0;
  const d = Math.min(Math.abs(R(x) - R(c)), R(x) === 1 ? 14 - R(c) : 99, R(c) === 1 ? 14 - R(x) : 99); return d === 1 ? 2 : d === 2 ? 1.2 : 0;
}));
const h40 = c => isJ(c) ? 25 : R(c) === 1 ? 11 : Math.min(R(c), 10);
const refill = s => { if (!s.deck.length && s.pile.length > 1) { const t = s.pile.pop(); s.deck = shuffle(s.pile); s.pile = [t]; } };
games.scala = {
  init(s) { s.scores = Array(s.n).fill(0); },
  deal(s) {
    s.deck = shuffle(range(108)); s.hands = range(s.n).map(() => s.deck.splice(-13)); s.pile = [s.deck.pop()];
    s.melds = []; s.open = Array(s.n).fill(false); s.turn = s.first % s.n; s.phase = 'draw'; s.took = null; s.turns = 0;
  },
  act(s, p, a) {
    const h = s.hands[p];
    if (s.phase === 'draw') {
      if (a.t !== 'draw') return 'Prima pesca una carta';
      if (a.from === 'pile') {
        if (!s.open[p]) return 'Puoi prendere lo scarto solo dopo aver aperto';
        if (!s.pile.length) return 'Non ci sono scarti';
        const c = s.pile.pop(); h.push(c); s.took = c; log(s, `§${p} prende ¤${c}`);
      } else { refill(s); if (!s.deck.length) return 'Mazzo finito'; h.push(s.deck.pop()); s.took = null; log(s, `§${p} pesca`); refill(s); }
      s.phase = 'play'; return;
    }
    if (a.t === 'meld') {
      if (!has(h, a.cs)) return 'Seleziona le carte da calare';
      const ms = split40(a.cs); if (!ms) return 'Queste carte non formano combinazioni valide';
      if (h.length - a.cs.length < 1) return 'Devi tenere una carta da scartare';
      const v = sum(ms.map(val40)); if (!s.open[p] && v < 40) return `Per aprire servono 40 punti: qui ne hai ${v}`;
      rm(h, a.cs); ms.forEach(m => { m.o = p; s.melds.push(m); });
      log(s, s.open[p] ? `§${p} cala ${a.cs.map(c => '¤' + c).join(' ')}` : `§${p} apre con ${v} punti`); s.open[p] = true; return;
    }
    if (a.t === 'add') {
      if (!s.open[p]) return 'Prima devi aprire con almeno 40 punti';
      if (!has(h, a.cs) || !s.melds[a.m]) return 'Mossa non valida';
      let m = s.melds[a.m], left = a.cs.slice(), back = [];
      while (left.length) { let ok = false; for (const c of left) { const r = add40(m, c); if (r) { m = r.m; if (r.back !== undefined) back.push(r.back); left = left.filter(x => x !== c); ok = true; break; } } if (!ok) return 'Questa carta non si attacca qui'; }
      if (h.length - a.cs.length + back.length < 1) return 'Devi tenere una carta da scartare';
      m.o = s.melds[a.m].o; s.melds[a.m] = m; rm(h, a.cs); h.push(...back); log(s, back.length ? `§${p} recupera il jolly` : `§${p} attacca ${a.cs.map(c => '¤' + c).join(' ')}`); return;
    }
    if (a.t === 'discard') {
      if (!h.includes(a.c)) return 'Scegli la carta da scartare';
      if (a.c === s.took && h.length > 1) return 'Non puoi scartare la carta appena presa';
      rm(h, a.c); s.pile.push(a.c); log(s, `§${p} scarta ¤${a.c}`); s.phase = 'draw'; s.took = null; s.turns++;
      if (!h.length || s.turns > 400) {
        s.over = { title: h.length ? 'Mano patta' : `§${p} chiude`, rows: range(s.n).map(q => { const d = h.length ? 0 : sum(s.hands[q].map(h40)); s.scores[q] += d; return { p: [q], cells: [['Carte in mano', s.hands[q].length]], d, tot: s.scores[q] }; }) };
        if (Math.max(...s.scores) >= s.target) { const m = Math.min(...s.scores); s.winner = range(s.n).filter(q => s.scores[q] === m); }
        return;
      }
      s.turn = (p + 1) % s.n; return;
    }
    return 'Mossa non valida';
  },
  bot(s, p) {
    const h = s.hands[p], find = hh => { const js = hh.filter(isJ); return cands(hh, arr40, js, false); };
    if (s.phase === 'draw') {
      if (s.open[p] && s.pile.length) { const c = s.pile[s.pile.length - 1]; if (isJ(c) || s.melds.some(m => add40(m, c)) || (h.length > 2 && find(h.concat(c)).some(x => x.cs.includes(c) && x.cs.length < h.length + 1 && !x.cs.some(isJ)))) return { t: 'draw', from: 'pile' }; }
      return { t: 'draw', from: 'deck' };
    }
    const bc = bestCover(find(h), x => val40(x.m));
    if (!s.open[p]) {
      const cs = bc.list.flatMap(x => x.cs);
      if (bc.v >= 40 && cs.length < h.length) return { t: 'meld', cs };
    } else {
      for (const x of bc.list) if (x.cs.length < h.length) return { t: 'meld', cs: x.cs };
      if (h.length > 1) for (const c of h) for (let m = 0; m < s.melds.length; m++) { if (isJ(c) && h.length > 3) continue; const r = add40(s.melds[m], c); if (r) return { t: 'add', cs: [c], m }; }
    }
    const keep = new Set(bc.list.flatMap(x => x.cs));
    const cost = c => (isJ(c) ? 100 : 0) + (c === s.took ? 1000 : 0) + (keep.has(c) ? 20 : 0) + useful(h, c, false) * 2 - h40(c) * (s.open.some(Boolean) ? .25 : .05) + (s.open.some((o, q) => o && q !== p) && s.melds.some(m => add40(m, c)) ? 2 : 0) + Math.random() * .4;
    return { t: 'discard', c: h.slice().sort((a, b) => cost(a) - cost(b))[0] };
  },
  view(s, v) { v.pile = s.pile.slice(-1); v.pileN = s.pile.length; }
};

/* ----------------------------------------------------------- Burraco */
const isW = c => isJ(c) || R(c) === 2;
const ptB = c => isJ(c) ? 30 : R(c) === 2 ? 20 : R(c) === 1 ? 15 : R(c) >= 8 ? 10 : 5;
function arrB(cs) {
  if (cs.length < 3) return null;
  const n = cs.filter(c => !isW(c)), w = cs.filter(isW);
  if (!n.length) return null;
  if (n.length >= 2 && n.every(c => R(c) === R(n[0])) && w.length <= 1) return { set: true, w: w.length, v: n.concat(w) };
  if (!n.every(c => S(c) === S(n[0]))) return null;
  const st = S(n[0]), twos = w.filter(c => !isJ(c) && S(c) === st), opts = [];
  if (twos.length) opts.push([twos[0], w.filter(c => c !== twos[0])]);
  opts.push([null, w]);
  let best = null;
  for (const [nt, wl] of opts) {
    if (wl.length > 1) continue;
    const ac = n.filter(c => R(c) === 1), oth = n.filter(c => R(c) !== 1).map(c => [R(c), c]); if (nt !== null) oth.push([2, nt]);
    if (ac.length > 2) continue;
    const as = ac.length === 0 ? [[]] : ac.length === 1 ? [[[14, ac[0]]], [[1, ac[0]]]] : [[[1, ac[0]], [14, ac[1]]]];
    for (const x of as) {
      const v = oth.concat(x).sort((a, b) => a[0] - b[0]);
      if (v.length < 2 || v.some((y, i) => i && y[0] === v[i - 1][0])) continue;
      const lo = v[0][0], up = v[v.length - 1][0], gaps = up - lo + 1 - v.length;
      if (gaps > wl.length) continue;
      if (wl.length) { let r; if (gaps) { r = lo; while (v.some(y => y[0] === r)) r++; } else if (lo > 1 && up === 14) r = lo - 1; else if (up < 14) r = up + 1; else continue; v.push([r, wl[0]]); v.sort((a, b) => a[0] - b[0]); }
      const m = { set: false, w: wl.length, v: v.map(y => y[1]) }; if (!best || m.w < best.w) best = m;
    }
  }
  return best;
}
const hasBur = (s, t) => s.melds[t].some(m => m.v.length >= 7);
/* controlla che la mano rimasta sia legale dopo una calata */
const leftOk = (s, p, left) => {
  const t = team(s, p); if (!s.potTaken[t]) return null;
  if (!left.length) return 'Devi tenere una carta da scartare per chiudere';
  if (left.length === 1 && !hasBur(s, t)) return 'Non puoi restare con una carta: vi manca un burraco';
  if (left.length === 1 && isW(left[0])) return 'Non puoi chiudere scartando una matta';
  return null;
};
const pot = (s, p, how) => { const t = team(s, p); s.hands[p] = s.pots.pop(); s.potTaken[t] = true; log(s, `§${p} prende il pozzetto${how}`); };
games.burraco = {
  init(s) { s.pairs = s.n === 4; s.scores = Array(nTeams(s)).fill(0); },
  deal(s) {
    s.deck = shuffle(range(108)); s.hands = range(s.n).map(() => s.deck.splice(-11)); s.pots = [s.deck.splice(-11), s.deck.splice(-11)]; s.pile = [s.deck.pop()];
    s.melds = range(nTeams(s)).map(() => []); s.potTaken = Array(nTeams(s)).fill(false); s.turn = s.first % s.n; s.phase = 'draw'; s.took = null;
  },
  act(s, p, a) {
    const h = s.hands[p], t = team(s, p);
    if (s.phase === 'draw') {
      if (a.t !== 'draw') return 'Prima pesca o raccogli gli scarti';
      if (a.from === 'pile') { if (!s.pile.length) return 'Non ci sono scarti'; s.took = s.pile.length === 1 ? s.pile[0] : null; log(s, `§${p} raccoglie ${s.pile.length === 1 ? '1 scarto' : s.pile.length + ' scarti'}`); h.push(...s.pile); s.pile = []; }
      else { h.push(s.deck.pop()); s.took = null; log(s, `§${p} pesca`); }
      s.phase = 'play'; return;
    }
    if (a.t === 'meld' || a.t === 'add') {
      if (!has(h, a.cs)) return 'Seleziona le carte da calare';
      const old = a.t === 'add' ? s.melds[t][a.m] : null; if (a.t === 'add' && !old) return 'Mossa non valida';
      const m = arrB((old ? old.v : []).concat(a.cs));
      if (!m || (old && m.set !== old.set)) return old ? 'Queste carte non si attaccano qui' : 'Queste carte non formano una combinazione valida';
      const left = h.filter(c => !a.cs.includes(c)), was = s.melds[t].slice();
      if (old) s.melds[t][a.m] = m; else s.melds[t].push(m);
      const e = leftOk(s, p, left); if (e) { s.melds[t] = was; return e; }
      s.hands[p] = left;
      log(s, m.v.length >= 7 && (!old || old.v.length < 7) ? `§${p} fa BURRACO${m.w ? '' : ' pulito'}!` : `§${p} ${old ? 'attacca' : 'cala'} ${a.cs.map(c => '¤' + c).join(' ')}`);
      if (!left.length) pot(s, p, ' al volo'); return;
    }
    if (a.t === 'discard') {
      if (!h.includes(a.c)) return 'Scegli la carta da scartare';
      if (a.c === s.took && h.length > 1) return 'Non puoi scartare la carta appena presa';
      if (h.length === 1 && s.potTaken[t]) {
        if (!hasBur(s, t)) return 'Per chiudere serve almeno un burraco';
        if (isW(a.c)) return 'Non puoi chiudere scartando una matta';
      }
      rm(h, a.c); s.pile.push(a.c); log(s, `§${p} scarta ¤${a.c}`); s.took = null; s.phase = 'draw';
      if (!h.length) { if (s.potTaken[t]) return this.score(s, p); pot(s, p, ''); }
      if (s.deck.length <= 2) return this.score(s, -1);
      s.turn = (p + 1) % s.n; return;
    }
    return 'Mossa non valida';
  },
  score(s, p) {
    const rows = range(nTeams(s)).map(t => {
      const ps = range(s.n).filter(q => team(s, q) === t), tab = sum(s.melds[t].map(m => sum(m.v.map(ptB)))), bur = s.melds[t].filter(m => m.v.length >= 7), cl = bur.filter(m => !m.w).length;
      const bp = cl * 200 + (bur.length - cl) * 100, neg = sum(ps.map(q => sum(s.hands[q].map(ptB)))), ch = p >= 0 && team(s, p) === t ? 100 : 0, pz = s.potTaken[t] ? 0 : -100, d = tab + bp - neg + ch + pz;
      s.scores[t] += d; return { p: ps, d, tot: s.scores[t], cells: [['Carte calate', tab], ['Burraco', bp], ['In mano', -neg], ['Chiusura', ch], ['Pozzetto', pz]] };
    });
    s.over = { title: p >= 0 ? `§${p} chiude` : 'Mazzo finito', rows };
    const m = Math.max(...s.scores); if (m >= s.target && s.scores.filter(x => x === m).length === 1) { const w = s.scores.indexOf(m); s.winner = range(s.n).filter(q => team(s, q) === w); }
  },
  bot(s, p) {
    const h = s.hands[p], t = team(s, p), ms = s.melds[t];
    const fits = c => !isW(c) && ms.some(m => { const x = arrB(m.v.concat(c)); return x && x.set === m.set; });
    if (s.phase === 'draw') {
      if (s.pile.length) {
        const all = h.concat(s.pile), nw = all.filter(c => !isW(c)), cd = cands(nw, arrB, [], true);
        const g = s.pile.filter(c => isW(c) || fits(c) || cd.some(x => x.cs.includes(c))).length;
        if (g && (s.pile.length > 1 || h.length > 1) && !(s.deck.length < 12 && s.pile.length > 8 && g < s.pile.length / 2)) return { t: 'draw', from: 'pile' };
      }
      return { t: 'draw', from: 'deck' };
    }
    const tryA = a => { const c = clone(s); return !games.burraco.act(c, p, a); }, opts = [];
    for (const c of h) if (!isW(c)) ms.forEach((m, i) => { const x = arrB(m.v.concat(c)); if (x && x.set === m.set) opts.push({ v: 5 + (x.v.length === 7 ? 30 : m.v.length) + (x.w < m.w ? 3 : 0), a: { t: 'add', cs: [c], m: i } }); });
    const nat = h.filter(c => !isW(c));
    bestCover(cands(nat, arrB, [], true), x => x.cs.length * 10 + (x.m.set ? 0 : 3)).list.forEach(x => opts.push({ v: 4 + x.cs.length, a: { t: 'meld', cs: x.cs } }));
    const ws = h.filter(isW), late = h.length <= 7 || s.potTaken[t] || s.deck.length < 20;
    for (const w of ws) ms.forEach((m, i) => { if (m.w) return; const x = arrB(m.v.concat(w)); if (x && x.set === m.set && (x.v.length === 7 || !x.w || (late && h.length <= 4 && m.v.length < 6))) opts.push({ v: x.v.length === 7 ? 20 : 2, a: { t: 'add', cs: [w], m: i } }); });
    if (ws.length && late) cands(nat, arrB, [], true).length || cands(nat.concat(ws[0]), arrB, [ws[0]], true).forEach(x => opts.push({ v: 1 + x.cs.length * .1, a: { t: 'meld', cs: x.cs } }));
    opts.sort((a, b) => b.v - a.v);
    for (const o of opts.slice(0, 25)) if (tryA(o.a)) return o.a;
    const cost = c => (isJ(c) ? 60 : isW(c) ? 40 : 0) + useful(h, c, true) * 2 + (s.pairs || s.n === 2 ? sum(s.melds.map((m, k) => k !== t && m.some(q => arrB(q.v.concat(c))) ? 5 : 0)) : 0) - (s.deck.length < 20 ? ptB(c) * .2 : 0) + Math.random() * .4;
    for (const c of h.slice().sort((a, b) => cost(a) - cost(b))) if (tryA({ t: 'discard', c })) return { t: 'discard', c };
    return { t: 'discard', c: h[0] };
  },
  view(s, v) { v.pots = s.pots.length; }
};

/* ------------------------------------------------------------- Poker */
const pr = c => c % 13 === 0 ? 14 : c % 13 + 1, ps = c => Math.floor(c / 13);
const HN = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore'];
const strt = set => { for (let h = 14; h >= 5; h--) { let ok = true; for (let i = 0; i < 5; i++) { const r = h - i === 1 ? 14 : h - i; if (!set.has(r)) { ok = false; break; } } if (ok) return h; } return 0; };
function ev(cs) {
  const cn = Array(15).fill(0), su = [[], [], [], []]; cs.forEach(c => { cn[pr(c)]++; su[ps(c)].push(pr(c)); });
  const code = (k, a) => a.concat(0, 0, 0, 0, 0).slice(0, 5).reduce((x, y) => x * 15 + y, k);
  const fl = su.find(x => x.length >= 5), rs = [];
  if (fl) { const h = strt(new Set(fl)); if (h) return code(8, [h]); }
  for (let r = 14; r > 1; r--) if (cn[r]) rs.push(r);
  const of = k => rs.filter(r => cn[r] === k), q = of(4), t = of(3), d = of(2), ex = (u, n) => rs.filter(r => !u.includes(r)).slice(0, n);
  if (q.length) return code(7, [q[0], ...ex([q[0]], 1)]);
  if (t.length && (t.length > 1 || d.length)) return code(6, [t[0], Math.max(t[1] || 0, d[0] || 0)]);
  if (fl) return code(5, fl.sort((a, b) => b - a).slice(0, 5));
  const h = strt(new Set(rs)); if (h) return code(4, [h]);
  if (t.length) return code(3, [t[0], ...ex([t[0]], 2)]);
  if (d.length > 1) return code(2, [d[0], d[1], ...ex([d[0], d[1]], 1)]);
  if (d.length) return code(1, [d[0], ...ex([d[0]], 3)]);
  return code(0, rs.slice(0, 5));
}
const evName = v => HN[Math.floor(v / 759375)];
const nxt = (s, p, f) => { for (let i = 1; i <= s.n; i++) { const q = (p + i) % s.n; if (f(q)) return q; } return -1; };
const pay = (s, p, x) => { x = Math.min(x, s.stacks[p]); s.stacks[p] -= x; s.bets[p] += x; s.tot[p] += x; };
const canAct = (s, q) => !s.fold[q] && s.stacks[q] > 0;
games.poker = {
  init(s) { s.stacks = Array(s.n).fill(1000); s.scores = s.stacks; s.btn = s.first % s.n; s.btn0 = true; },
  deal(s) {
    const live = q => s.stacks[q] > 0;
    if (s.btn0) s.btn0 = false; else s.btn = nxt(s, s.btn, live);
    s.sb = 10 * Math.pow(2, Math.min(7, Math.floor((s.round - 1) / 8))); s.bb = s.sb * 2;
    s.deck = shuffle(range(52)); s.board = []; s.bets = Array(s.n).fill(0); s.tot = Array(s.n).fill(0); s.fold = range(s.n).map(q => !live(q)); s.out = s.fold.slice();
    s.hands = range(s.n).map(q => live(q) ? s.deck.splice(-2) : []); s.acted = Array(s.n).fill(false); s.last = Array(s.n).fill(''); s.show = false;
    const two = s.fold.filter(x => !x).length === 2, a = two ? s.btn : nxt(s, s.btn, live), b = nxt(s, a, live);
    pay(s, a, s.sb); pay(s, b, s.bb); s.last[a] = 'Piccolo buio'; s.last[b] = 'Grande buio'; s.cur = s.bb; s.minR = s.bb; s.turn = b; this.go(s);
  },
  go(s) {
    const inn = range(s.n).filter(q => !s.fold[q]);
    if (inn.length === 1) return this.end(s, inn);
    const need = q => canAct(s, q) && (!s.acted[q] || s.bets[q] < s.cur);
    const act = inn.filter(q => canAct(s, q));
    const q = nxt(s, s.turn, need);
    if (q >= 0 && !(act.length === 1 && s.bets[q] >= s.cur)) { s.turn = q; return; }
    for (;;) {
      s.bets.fill(0); s.acted.fill(false); s.cur = 0; s.minR = s.bb; range(s.n).forEach(q => { if (canAct(s, q)) s.last[q] = ''; });
      if (s.board.length === 5) return this.end(s, inn);
      s.board.push(...s.deck.splice(-(s.board.length ? 1 : 3)));
      if (act.length > 1) { s.turn = nxt(s, s.btn, q => canAct(s, q)); log(s, ['', '', '', 'Flop', 'Turn', 'River'][s.board.length]); return; }
    }
  },
  act(s, p, a) {
    if (a.t === 'fold') { s.fold[p] = true; s.last[p] = 'Passa'; log(s, `§${p} lascia`); }
    else if (a.t === 'call') { const x = Math.min(s.cur - s.bets[p], s.stacks[p]); pay(s, p, x); s.last[p] = !x ? 'Check' : s.stacks[p] ? 'Vede' : 'All-in'; log(s, x ? `§${p} vede ${x}` : `§${p} fa check`); }
    else if (a.t === 'raise') {
      const max = s.bets[p] + s.stacks[p], to = Math.min(Math.floor(+a.to || 0), max);
      if (to <= s.cur) return 'Rilancio troppo basso';
      if (to < s.cur + s.minR && to < max) return `Il rilancio minimo è ${s.cur + s.minR}`;
      s.minR = Math.max(s.minR, to - s.cur); pay(s, p, to - s.bets[p]); s.cur = to; s.acted.fill(false);
      s.last[p] = s.stacks[p] ? `Punta ${to}` : 'All-in'; log(s, s.stacks[p] ? `§${p} punta ${to}` : `§${p} va all-in!`);
    } else return 'Mossa non valida';
    s.acted[p] = true; this.go(s);
  },
  end(s, inn) {
    const win = Array(s.n).fill(0), sc = {}; s.show = inn.length > 1; if (s.show) inn.forEach(q => sc[q] = ev(s.hands[q].concat(s.board)));
    const tot = s.tot.slice(), paid = s.tot.slice();
    while (tot.some(x => x > 0)) {
      const lv = Math.min(...tot.filter(x => x > 0)), el = range(s.n).filter(q => tot[q] > 0); let potv = 0; el.forEach(q => { tot[q] -= lv; potv += lv; });
      let e = el.filter(q => !s.fold[q]); if (!e.length) e = inn; const m = s.show ? Math.max(...e.map(q => sc[q])) : 0, w = s.show ? e.filter(q => sc[q] === m) : e;
      w.forEach((q, i) => win[q] += Math.floor(potv / w.length) + (i < potv % w.length ? 1 : 0));
    }
    win.forEach((x, q) => s.stacks[q] += x); s.bets.fill(0); s.scores = s.stacks;
    const net = q => win[q] - paid[q], best = range(s.n).filter(q => !s.fold[q] && win[q] > 0 && (net(q) > 0 || s.show && sc[q] === Math.max(...inn.map(x => sc[x]))));
    s.over = { title: best.map(q => `§${q}`).join(' e ') + (best.length > 1 ? ' dividono il piatto' : ' vince il piatto') + (s.show ? ` · ${evName(Math.max(...best.map(q => sc[q])))}` : ''),
      rows: range(s.n).filter(q => !s.out[q]).map(q => ({ p: [q], cells: [['Mano', s.fold[q] ? 'Lasciata' : s.show ? evName(sc[q]) : '–']], cards: s.show && !s.fold[q] ? s.hands[q] : null, d: net(q), tot: s.stacks[q] })) };
    log(s, s.over.title);
    const al = range(s.n).filter(q => s.stacks[q] > 0), hum = al.filter(q => s.humans.includes(q));
    if (al.length === 1 || !hum.length) { const m = Math.max(...s.stacks); s.winner = [s.stacks.indexOf(m)]; }
  },
  bot(s, p) {
    const opp = range(s.n).filter(q => q !== p && !s.fold[q]).length, rest = range(52).filter(c => !s.hands[p].includes(c) && !s.board.includes(c)); let w = 0; const N = 140;
    for (let i = 0; i < N; i++) {
      const k = 5 - s.board.length, need = k + opp * 2; for (let j = 0; j < need; j++) { const x = j + rnd(rest.length - j); [rest[j], rest[x]] = [rest[x], rest[j]]; }
      const b = s.board.concat(rest.slice(0, k)), me = ev(s.hands[p].concat(b)); let r = 1; for (let o = 0; o < opp; o++) { const v = ev(b.concat(rest[k + o * 2], rest[k + o * 2 + 1])); if (v > me) { r = 0; break; } if (v === me) r = .5; } w += r;
    }
    const eq = w / N, need = s.cur - s.bets[p], potv = sum(s.tot), fair = 1 / (opp + 1), odds = need / (potv + need || 1), z = Math.random();
    const to = f => ({ t: 'raise', to: Math.min(s.bets[p] + s.stacks[p], Math.max(s.cur + s.minR, Math.round((s.cur + potv * f) / 10) * 10)) });
    const can = s.stacks[p] > need;
    if (can && eq > fair * 1.55 + .08 && z < .75 && s.minR < s.stacks[p] * (eq > .8 ? 9 : .6)) return to(eq > .8 ? .9 : .55);
    if (!need) return can && z < .1 ? to(.5) : { t: 'call' };
    if (can && z < .03 && need < s.stacks[p] * .1) return to(.7);
    const press = need >= s.stacks[p] * .5 ? .12 : .03;
    return eq > odds + press ? { t: 'call' } : { t: 'fold' };
  },
  view(s, v, p) {
    v.pot = sum(s.tot); v.name = !s.fold[p] && s.hands[p].length ? (s.board.length ? evName(ev(s.hands[p].concat(s.board))) : '') : '';
    if (s.show) s.hands.forEach((h, q) => { if (!s.fold[q]) v.hands[q] = h; });
  }
};

/* ----------------------------------------------------- Sette e mezzo */
/* punti contati in mezzi: figure 1, asso 2 … sette 14, traguardo 15. La matta è il re di denari */
const MATTA = 9, v7 = c => cR(c) > 7 ? 1 : cR(c) * 2;
const pt7 = h => { const t = sum(h.filter(c => c !== MATTA).map(v7)); if (!h.includes(MATTA)) return t; const r = 15 - t; return t + (r >= 2 ? Math.min(14, r - r % 2) : 1); };
const f7 = x => (x >> 1 || !x ? String(x >> 1) : '') + (x & 1 ? '½' : '');
const real7 = h => h.length === 2 && pt7(h) === 15;
games.sette = {
  init(s) { s.stacks = Array(s.n).fill(500); s.scores = s.stacks; s.banker = s.first % s.n; s.turns = 0; },
  deal(s) {
    const live = q => s.stacks[q] > 0;
    if (!live(s.banker)) { s.banker = nxt(s, s.banker, live); s.turns = 0; }
    s.deck = shuffle(range(40)); s.out = range(s.n).map(q => !live(q)); s.hands = range(s.n).map(q => live(q) ? [s.deck.pop()] : []);
    s.bets = Array(s.n).fill(0); s.open = Array(s.n).fill(false); s.st = Array(s.n).fill(''); s.net = Array(s.n).fill(0); s.phase = 'bet'; s.turn = nxt(s, s.banker, live);
  },
  /* il prossimo a giocare; per ultimo il banco, che scopre la sua carta */
  go(s) {
    const q = nxt(s, s.turn, x => !s.out[x]);
    if (q !== s.banker) { s.turn = q; s.phase = 'bet'; return; }
    s.turn = q; if (!s.st.includes('sta')) return this.end(s);
    s.open[q] = true; s.phase = 'play'; log(s, `§${q} scopre ${scNm(s.hands[q][0])}`);
  },
  act(s, p, a) {
    const h = s.hands[p], bk = p === s.banker;
    if (s.phase === 'bet') {
      if (a.t !== 'bet') return 'Prima punta';
      const max = Math.min(100, s.stacks[p]), x = Math.floor(+a.x || 0); if (x < Math.min(10, max) || x > max) return `Puoi puntare da ${Math.min(10, max)} a ${max}`;
      s.bets[p] = x; s.phase = 'play'; log(s, `§${p} punta ${x} fiches`); return;
    }
    if (a.t === 'hit') {
      const c = s.deck.pop(); h.push(c); const x = pt7(h); log(s, `§${p} chiede carta: ${scNm(c)}`);
      if (x > 15) { s.open[p] = true; s.st[p] = 'sballa'; log(s, `§${p} sballa con ${f7(x)}`); if (bk) return this.end(s); this.pay(s, p, s.banker, s.bets[p]); return this.go(s); }
      if (x < 15) return;
      if (real7(h) || bk) s.open[p] = true; log(s, real7(h) ? `§${p} fa SETTE E MEZZO reale!` : bk ? `§${p} fa SETTE E MEZZO!` : `§${p} sta`);
    } else if (a.t === 'stay') log(s, `§${p} sta${bk ? ` a ${f7(pt7(h))}` : ''}`); else return 'Mossa non valida';
    s.st[p] = 'sta'; if (bk) return this.end(s); this.go(s);
  },
  pay(s, a, b, x) { x = Math.min(x, s.stacks[a]); s.stacks[a] -= x; s.stacks[b] += x; s.net[a] -= x; s.net[b] += x; },
  /* chi vince contro il banco: a pari punti vince il banco, il reale batte il sette e mezzo normale */
  wins(h, b) { const x = pt7(h), y = pt7(b); return y > 15 || x > y || (x === y && real7(h) && !real7(b)); },
  end(s) {
    const b = s.banker, B = s.hands[b], y = pt7(B), ord = range(s.n - 1).map(i => (b + 1 + i) % s.n).filter(q => s.st[q] === 'sta'), played = ord.length > 0, w = ord.filter(q => this.wins(s.hands[q], B));
    ord.filter(q => !w.includes(q)).forEach(q => this.pay(s, q, b, s.bets[q])); w.forEach(q => this.pay(s, b, q, s.bets[q] * (real7(s.hands[q]) ? 2 : 1)));
    ord.forEach(q => s.open[q] = true);
    const desc = q => q === b && !played ? 'Non ha giocato' : pt7(s.hands[q]) > 15 ? `Sballa con ${f7(pt7(s.hands[q]))}` : f7(pt7(s.hands[q])) + (real7(s.hands[q]) ? ' reale' : '');
    s.over = { title: !played ? 'Hanno sballato tutti: vince il banco' : y > 15 ? `Il banco sballa con ${f7(y)}` : `Il banco fa ${f7(y)}${real7(B) ? ' reale' : ''}`,
      rows: range(s.n).filter(q => !s.out[q]).map(q => ({ p: [q], cells: [[q === b ? 'Banco' : 'Mano', desc(q)]], cards: s.open[q] ? s.hands[q].slice() : null, d: s.net[q], tot: s.stacks[q] })) };
    log(s, s.over.title); s.was = b;
    const live = q => s.stacks[q] > 0, al = range(s.n).filter(live), re = w.find(q => real7(s.hands[q]));
    if (re !== undefined) { s.banker = re; s.turns = 0; } else if (++s.turns >= 3) { s.banker = nxt(s, b, live); s.turns = 0; }
    if (al.length === 1 || !al.some(q => s.humans.includes(q)) || (s.target && s.round >= s.target)) { const m = Math.max(...s.stacks); s.winner = range(s.n).filter(q => s.stacks[q] === m); }
  },
  /* usa solo la propria mano e le carte scoperte */
  bot(s, p) {
    const h = s.hands[p], x = pt7(h), b = s.banker, seen = new Set(h); s.hands.forEach((o, q) => { if (q !== p) (s.open[q] ? o : o.slice(1)).forEach(c => seen.add(c)); });
    const rest = range(40).filter(c => !seen.has(c));
    if (s.phase === 'bet') { const f = h[0] === MATTA ? 100 : x >= 13 ? 80 : x >= 11 ? 50 : x === 1 ? 50 : x >= 8 ? 20 : 30, m = Math.min(100, s.stacks[p]); return { t: 'bet', x: Math.min(m, Math.max(Math.min(10, m), Math.min(Math.round((f + rnd(3) * 10 - 10) / 10) * 10, Math.ceil(s.stacks[p] / 30) * 10))) }; }
    if (p !== b) { const bust = rest.filter(c => pt7(h.concat(c)) > 15).length / rest.length; return { t: bust < (x >= 10 ? .3 : .47) ? 'hit' : 'stay' }; }
    const opp = range(s.n).filter(q => q !== b && s.st[q] === 'sta'); let stay = 0, hit = 0;
    for (let i = 0; i < 160; i++) {
      const d = shuffle(rest.slice()), nx = h.concat(d.pop());
      for (const q of opp) { const up = s.open[q] ? s.hands[q] : s.hands[q].slice(1); let full = up; if (!s.open[q]) { const k = d.findIndex(c => { const z = pt7(up.concat(c)); return z <= 15 && (z >= 8 || up.length === 0); }); full = up.concat(k >= 0 ? d[k] : d[0]); } const m = s.bets[q] * (real7(full) ? 2 : 1); stay += this.wins(full, h) ? -m : s.bets[q]; hit += this.wins(full, nx) ? -m : s.bets[q]; }
    }
    return { t: hit > stay ? 'hit' : 'stay' };
  },
  view(s, v, p) { v.hands = s.hands.map((h, q) => q === p || s.open[q] ? h.slice() : h.length); v.up = s.hands.map((h, q) => s.open[q] || q === p ? h.slice() : h.slice(1)); v.maxH = s.target; v.target = 0; }
};

/* --------------------------------------------------------- comune */
const api = {
  create(o) { const s = { g: o.g, n: o.n, names: o.names, humans: o.humans, target: o.target || 0, round: 1, first: rnd(o.n), log: [], say: Array(o.n).fill(0).map(() => []), sayP: -1, over: null, winner: null, seq: 0 }; games[o.g].init(s); games[o.g].deal(s); return s; },
  act(s, p, a) { if (s.over) return 'La mano è finita'; if (s.turn !== p) return 'Non è il tuo turno'; const e = games[s.g].act(s, p, a || {}); if (!e) s.seq++; return e || null; },
  bot(s, p) { return games[s.g].bot(s, p); },
  next(s) { if (!s.over || s.winner) return; s.round++; s.first++; s.over = null; s.log = []; s.say = Array(s.n).fill(0).map(() => []); s.sayP = -1; s.lastMsg = ''; s.seq++; games[s.g].deal(s); },
  view(s, p) {
    const v = clone(s); v.me = p; v.hands = s.hands.map((h, q) => q === p ? h.slice() : h.length); v.deck = s.deck.length; delete v.pots; delete v.humans;
    games[s.g].view(s, v, p); return v;
  },
  shuffle, U, COL, R, S, isJ, isW, cR, cS, caps, pr, ps, arrB, arr40, split40, val40, add40, ev, evName, pt7, f7, real7, games, team
};
if (typeof module !== 'undefined') module.exports = api; else root.E = api;
})(this);
