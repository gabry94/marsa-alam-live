/* Disegni di Tavolino: semi, carte di "1", dorso, avatar, fiches. Napoletane e francesi sono immagini. Ogni carta è un <symbol> richiamato con <use>. */
const ART = (() => {
// Libreria simboli: tutti i disegni nuovi. Carte in viewBox 0 0 100 146.
const INK='#14162E',CR='#FFF6E3',PAP='#FFFAF0',SOL='#FFC531',COR='#FF5A3C',LAG='#17B5A6',PEL='#E9A06B';
const SUIT=['#C8102E','#15151A','#C8102E','#15151A']; // cuori, fiori, quadri, picche
const SY={
s0:'<path d="M12 21.5C5 15.5 2 12 2 7.8 2 4.9 4.2 3 6.8 3 9 3 11 4.300 12 6.3 13 4.300 15 3 17.2 3 19.8 3 22 4.900 22 7.8 22 12 19 15.500 12 21.500z"/>',
s1:'<circle cx="12" cy="7" r="4.8"/><circle cx="6.6" cy="14" r="4.8"/><circle cx="17.4" cy="14" r="4.8"/><path d="M10 9h4v6h-4zM11 11h2c0 5 .8 8.5 3 11H8c2.200-2.500 3-6 3-11z"/>',
s2:'<path d="M12 1.500 20 12 12 22.500 4 12z"/>',
s3:'<path d="M12 1.500C17 7.500 21.500 10.500 21.500 14.500a4.500 4.500 0 0 1-8 2.700c.2 2 1 3.600 2.500 4.800H8c1.500-1.200 2.300-2.800 2.500-4.800a4.500 4.500 0 0 1-8-2.700C2.500 10.500 7 7.500 12 1.500z"/>',
// segni dei quattro colori di "1"
u0:'<path d="M10.700 24v-7.500L3.400 11l1.500-2.200 3 2.200L6 5.500l2.500-.9 2.800 8.200V1h2.700v10.800l3-7.300 2.500 1-1.800 4.500 2.200-1.300 1.400 2.300-6.900 5.500V24z"/>', // corallo
u1:'<circle cx="12" cy="12" r="5"/><path d="M10.800 0h2.400l-.4 5h-1.600zM10.800 24h2.400l-.4-5h-1.600zM0 10.800v2.400l5-.4v-1.600zM24 10.800v2.400l-5-.4v-1.600zM2.700 4.400l1.700-1.700 3.200 3.900-1 1zM21.300 4.400l-1.700-1.700-3.200 3.900 1 1zM2.700 19.600l1.700 1.700 3.200-3.900-1-1zM21.300 19.600l-1.700 1.700-3.200-3.900 1-1z"/>', // sole
u2:'<path d="M12 23C3 18 2 9 12 1c10 8 9 17 0 22zm-1-4V8l-1 0V8h4v0h-1v11z" fill-rule="evenodd"/>', // foglia
u3:'<path d="M1 9c3-5 6-5 9-1.500S16 11 23 5v5c-6 5-10 4.500-13 1.500S5 9 1 14zM1 17.500c3-5 6-5 9-1.500s6 3.500 13-2.500v5C17 23.500 13 23 10 20s-5-2.500-9 2.500z"/>', // onda
skip:'<path d="M2 15C4 4 20 4 21 13l2.500-1-3.500 7-6-5 3-.6C16 7.500 7 8 6 15.500z"/><circle cx="12" cy="17.500" r="3"/>',
rev:'<path d="M2 9l6-7v4h13v5H8v4zM22 15l-6 7v-4H3v-5h13V9z" />',
polpo:'<path d="M12 1C6.500 1 4 5 4 9c0 3 1 4 1 6 0 2-1.500 3-3.500 2.500C1.500 21 6 22 7.500 18.500c0 3-1 4-1 4.500h2.800c1-1.500 1.200-3 1.200-4.500h3c0 1.500.2 3 1.200 4.500h2.800c0-.5-1-1.500-1-4.500C18 22 22.500 21 22.500 17.500 20.500 18 19 17 19 15c0-2 1-3 1-6 0-4-2.500-8-8-8zM9 8a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" fill-rule="evenodd"/>',
// avatar, 48x48, sopra un cerchio colorato
av0:`<path d="M9 30c0-11 7-17 15-17s15 6 15 17z" fill="#0E8A56"/><path d="M18 18l6-3 6 3v6l-6 3-6-3zM11 27l5-3 4 3v3h-9zM37 27l-5-3-4 3v3h9z" fill="#0B5D57"/><path d="M8 30h32v3H8z" fill="${SOL}"/><circle cx="24" cy="36" r="8" fill="#8FD6A5"/><circle cx="21" cy="35" r="1.600"/><circle cx="27" cy="35" r="1.600"/><path d="M21 39q3 2 6 0" fill="none" stroke="${INK}" stroke-width="1.500"/>`,
av1:`<path d="M24 8l3 5 5-3 0 6 6-1-3 5 5 3-5 3 3 5-6 0 0 5-5-2-3 5-3-5-5 2 0-5-6 0 3-5-5-3 5-3-3-5 6 1 0-6 5 3z" fill="#7A4A00"/><circle cx="24" cy="24" r="12" fill="${SOL}"/><path d="M13 28a12 12 0 0 0 22 0q-11 5-22 0z" fill="${PAP}"/><circle cx="18.500" cy="21" r="3.500" fill="${PAP}"/><circle cx="29.500" cy="21" r="3.500" fill="${PAP}"/><circle cx="19" cy="21" r="1.700"/><circle cx="29" cy="21" r="1.700"/><circle cx="24" cy="27" r="2.200" fill="${COR}"/>`,
av2:`<path d="M10 22C3 17 5 8 12 8l-1 5 5-3c2 6-1 10-4 12zM38 22c7-5 5-14-2-14l1 5-5-3c-2 6 1 10 4 12z" fill="#B3261E"/><path d="M17 12v10M31 12v10" stroke="#B3261E" stroke-width="2.500"/><circle cx="17" cy="12" r="3.500" fill="${PAP}"/><circle cx="31" cy="12" r="3.500" fill="${PAP}"/><circle cx="17.500" cy="12" r="1.600"/><circle cx="30.500" cy="12" r="1.600"/><path d="M8 27c0-7 8-9 16-9s16 2 16 9-7 11-16 11S8 34 8 27z" fill="#E23A32"/><path d="M19 30q5 4 10 0" fill="none" stroke="${INK}" stroke-width="2"/>`,
av3:`<path d="M24 9c6 5 11 8 19 13-7 2-11 6-19 14C16 28 12 24 5 22c8-5 13-8 19-13z" fill="#2563D9"/><path d="M24 34q-3 6 3 10" fill="none" stroke="#2563D9" stroke-width="2.500"/><circle cx="20" cy="18" r="1.800" fill="${PAP}"/><circle cx="28" cy="18" r="1.800" fill="${PAP}"/><g fill="#8DB8FF"><circle cx="15" cy="23" r="1.600"/><circle cx="33" cy="23" r="1.600"/><circle cx="24" cy="26" r="1.800"/><circle cx="20" cy="29" r="1.200"/><circle cx="28" cy="29" r="1.200"/></g>`,
av4:`<path d="M12 44C8 34 20 32 18 24 16 17 20 9 29 9c7 0 11 4 11 8l-9 2 8 3c-1 4-5 5-9 5 1 7-6 9-5 17z" fill="#0B5D57"/><path d="M16 42c-1-7 9-9 7-18" fill="none" stroke="${SOL}" stroke-width="2.500" stroke-dasharray="1 4" stroke-linecap="round"/><circle cx="28" cy="14.500" r="3" fill="${PAP}"/><circle cx="28.700" cy="14.500" r="1.500"/>`,
av5:`<path d="M20 9l3-4 2 4 4-2v5c4 1 5 4 10 6l-1 4-9-1c-2 2-1 5 1 8 3 6-1 11-6 11-4 0-6-4-3-6 3-1 3 2 2 3 4-1 3-5 0-8-5-5-7-11-3-20z" fill="#D9480F"/><path d="M18 20l-5 3 4 4" fill="${SOL}"/><circle cx="26" cy="15" r="2.600" fill="${PAP}"/><circle cx="26.500" cy="15" r="1.300"/>`,
};
const defs=()=>'<svg width="0" height="0" style="position:absolute"><defs>'+Object.entries(SY).map(([k,v])=>`<symbol id="${k}" viewBox="0 0 ${k.startsWith('av')?'48 48':'24 24'}">${v}</symbol>`).join('')+'</defs></svg>';
const u=(id,x,y,w,o='')=>`<use href="#${id}" x="${x}" y="${y}" width="${w}" height="${w}" ${o}/>`;
const SVG=(b,o='')=>`<svg viewBox="0 0 100 146" ${o}>${b}</svg>`;
// ---- carte di "1"
const UK=['#E23A32',SOL,'#0E8A56','#2563D9',INK];
function uno(col,k){const f=UK[col],on=col===1?INK:CR,wave=`<path d="M0 50C16 34 32 34 50 46s34 12 50-4v104H0z" fill="${f}"/>`;
 let big='',idx='';
 const four=(x,y,w)=>[0,1,2,3].map(i=>u('u'+i,x+(i%2)*w*.52,y+(i>1)*w*.52,w*.48,`fill="${UK[i]}"`)).join('');
 if(col===4){const st=[0,1,2,3].map(i=>`<path d="M0 ${50+i*25}C16 ${34+i*25} 32 ${34+i*25} 50 ${46+i*25}s34 12 50-4V146H0z" fill="${UK[i]}"/>`).join('');
  return SVG(st+(k===14?`<circle cx="50" cy="96" r="31" fill="${INK}"/><text x="48" y="112" font-size="46" class="disp" text-anchor="middle" fill="${CR}">+4</text>`:`<circle cx="50" cy="96" r="31" fill="${INK}"/>`+four(29,75,42))+(k===14?`<text x="6" y="33" font-size="30" font-weight="800" fill="${INK}">+4</text>`:four(7,7,28)));}
 if(k<10){big=`<text x="56" y="132" font-size="104" class="disp" text-anchor="middle" fill="${on}">${k}</text>`+(k===6||k===9?`<path d="M36 137h40" stroke="${on}" stroke-width="5"/>`:'');idx=`<text x="7" y="33" font-size="34" font-weight="800" fill="${INK}">${k}</text>`;}
 else if(k===12){big=`<text x="52" y="122" font-size="66" class="disp" text-anchor="middle" fill="${on}">+2</text>`;idx=`<text x="6" y="33" font-size="30" font-weight="800" fill="${INK}">+2</text>`;}
 else{big=u(k===10?'skip':'rev',20,62,64,`fill="${on}"`);idx=u(k===10?'skip':'rev',6,8,28,`fill="${INK}"`);}
 return SVG(wave+big+idx+u('u'+col,70,8,22,`fill="${f}" stroke="${INK}" stroke-width="${col===1?1.2:0}"`));}
// ---- dorso
function back(a=COR){const half=`<path d="M26 73V48a24 24 0 0 1 48 0v25z" fill="${a}"/><circle cx="50" cy="60" r="13" fill="${SOL}"/><path d="M26 66q6-6 12 0t12 0 12 0 12 0v8H26z" fill="${LAG}"/>`;
 const fan=[...Array(9)].map((_,i)=>`<path d="M50 73L46 -40h8z" fill="${a}" opacity=".55" transform="rotate(${-80+i*20} 50 73)"/>`).join('');
 return SVG(`<path d="M0 0h100v146H0z" fill="${CR}"/><clipPath id="bk"><rect x="6" y="6" width="88" height="134" rx="7"/></clipPath><g clip-path="url(#bk)"><path d="M0 0h100v146H0z" fill="${INK}"/><g>${fan}</g><g transform="rotate(180 50 73)">${fan}</g></g><rect x="20" y="18" width="60" height="110" rx="30" fill="${CR}"/>${half}<g transform="rotate(180 50 73)">${half}</g>`);}
const chip=(c,w,on=CR)=>`<svg viewBox="0 0 40 40" width="${w}" height="${w}"><circle cx="20" cy="20" r="19" fill="${c}"/><circle cx="20" cy="20" r="16" fill="none" stroke="${on}" stroke-width="6" stroke-dasharray="8.380 8.380"/><circle cx="20" cy="20" r="12" fill="${c}" stroke="${on}" stroke-width="1.500"/><path d="M12 22q4-5 8 0t8 0" fill="none" stroke="${on}" stroke-width="2.500"/></svg>`;

const cs = [], add = (id, svg) => cs.push(`<symbol id="${id}" viewBox="0 0 100 146">${svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</symbol>`);
add('bk0', back());
for (let c = 0; c < 4; c++) for (let k = 0; k < 13; k++) add(`o${c}-${k}`, uno(c, k));
add('o4-13', uno(4, 13)); add('o4-14', uno(4, 14));
document.body.insertAdjacentHTML('afterbegin', defs() + `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${cs.join('')}</defs></svg>`);
return { SUIT, UK, chip, INK, SOL, CR,
  id: (g, c) => c === null ? 'bk0' : 'o' + E.U[c].join('-') };
})();
