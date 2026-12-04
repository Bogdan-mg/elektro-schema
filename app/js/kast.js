// Het tabblad Verdeelkast: de kast met zijn rijen, waarop differentiëlen en automaten vrij naast elkaar staan, met
// gekleurde kabels van elk differentieel naar wat het voedt. Alles staat meteen in het ééndraadschema: een
// differentieel is een groep, een automaat een kring; de kabel bepaalt in welke groep een kring zit.
import { staat, wijzig, opWijziging } from './staat.js';
import { nieuwDifferentieel, nieuweKring, nieuwItem, codes, zoek, verwijder, verplaatsNaar } from './model.js';
import { controleer, meldingenVoor } from './regels.js';
import { itemNaam } from './catalogus.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const KLEUREN = ['#2563eb', '#16a34a', '#d97706', '#9333ea', '#dc2626', '#0891b2', '#be185d', '#4d7c0f'];

/** Wat je met één klik op een zekering zet. */
const SNEL = [
  { sleutel: 'stopcontact', ic: '🔌', naam: 'Stopcontact', maak: () => nieuwItem('stopcontact') },
  { sleutel: 'lichtpunt', ic: '💡', naam: 'Lichtpunt', maak: () => nieuwItem('lichtpunt') },
  { sleutel: 'schakelaar', ic: '🎚️', naam: 'Schakelaar', maak: () => nieuwItem('schakelaar') },
  ...[
    ['kookplaat', '🍳', 'Kookplaat'], ['oven', '♨️', 'Oven'], ['microgolf', '📦', 'Microgolf'], ['vaatwasser', '🍽️', 'Vaatwasser'],
    ['koelkast', '🧊', 'Koelkast'], ['dampkap', '🌬️', 'Dampkap'], ['wasmachine', '🧺', 'Wasmachine'], ['droogkast', '🌀', 'Droogkast'],
    ['boiler', '🚿', 'Boiler'], ['warmtepomp', '♻️', 'Warmtepomp'], ['airco', '❄️', 'Airco'], ['laadpaal', '🚗', 'Laadpaal'],
    ['rolluikmotor', '🪟', 'Rolluik'], ['ventilatie', '💨', 'Ventilatie'],
  ].map(([variant, ic, naam]) => ({ sleutel: `toestel:${variant}`, ic, naam, maak: () => nieuwItem('toestel', { variant }) })),
];
const sleutelVan = (item) => (item.soort === 'toestel' ? `toestel:${item.variant}` : item.soort);
const icoonVan = (item) => SNEL.find((s) => s.sleutel === sleutelVan(item))?.ic || '•';

let gekozen = null;
let naarTab = () => {};
let kabelModus = false; // "Kabel trekken": eerst een differentieel, dan de automaten die het voedt
let kabelVan = null;

const isGroep = (n) => n.soort !== 'kring';

/**
 * Alle modules van de kast (differentiëlen en automaten, ook diep in de boom), met hun rij en plaats.
 * Elke module staat vrij in de kast (zoals op een echte rail); welke differentieel ze voedt, volgt uit de boom.
 * Zonder eigen plaats komt een module na zijn differentieel, op dezelfde rij (zoals vroeger).
 */
function alleModules(p) {
  const uit = [];
  let volg = 0;
  const loop = (lijst, ouder, ouderRij) => {
    for (const n of lijst) {
      const rij = n.kast?.rij ?? n.kastRij ?? ouderRij ?? 1;
      uit.push({ n, ouder, rij, plek: n.kast?.plek ?? Infinity, volg: volg++ });
      if (isGroep(n)) loop(n.kinderen, n, rij);
    }
  };
  loop(p.kinderen, null, null);
  return uit;
}
const opVolgorde = (a, b) => (a.plek - b.plek) || (a.volg - b.volg);
const aantalRijen = (p) => Math.max(p.kastRijen || 1, ...alleModules(p).map((m) => m.rij));
const driefasig = (p) => String(p.aansluiting?.net || '').startsWith('3') || alleModules(p).some((m) => isGroep(m.n) && Number(m.n.polen) >= 3);

/** Een module naar een andere rij of een plaats opschuiven; de rij krijgt daarna vaste plaatsen 0, 1, 2, … */
function verplaats(p, id, { rij, stap = 0, naar = null }) {
  const mods = alleModules(p);
  const m = mods.find((x) => x.n.id === id);
  if (!m) return;
  const naarRij = rij ?? m.rij;
  const huidig = mods.filter((x) => x.rij === m.rij).sort(opVolgorde);
  const lijst = mods.filter((x) => x.rij === naarRij && x.n.id !== id).sort(opVolgorde);
  const index = naar != null ? Math.max(0, Math.min(lijst.length, naar))
    : naarRij === m.rij ? Math.max(0, Math.min(lijst.length, huidig.indexOf(m) + stap)) : lijst.length;
  // Wat nog op de oude rij staat, krijgt ook een vaste plaats (anders zou het met zijn differentieel mee verhuizen).
  if (naarRij !== m.rij) huidig.filter((x) => x !== m).forEach((x, i) => { x.n.kast = { rij: m.rij, plek: i }; });
  lijst.splice(index, 0, m);
  lijst.forEach((x, i) => { x.n.kast = { rij: naarRij, plek: i }; });
}
/**
 * De volgorde in het ééndraadschema gelijk zetten met de kast: binnen elk differentieel (en op het hoofdbord) staan de
 * kringen en differentiëlen in de volgorde van de kast, rij per rij, van links naar rechts. Zo volgen ook de letters.
 */
export function volgordeNaarKast(p) {
  const plaats = new Map(alleModules(p).map((m) => [m.n.id, m]));
  const sleutel = (n) => plaats.get(n.id);
  const sorteer = (lijst) => {
    lijst.sort((a, b) => { const x = sleutel(a); const y = sleutel(b); return (x.rij - y.rij) || (x.plek - y.plek) || (x.volg - y.volg); });
    for (const n of lijst) if (isGroep(n)) sorteer(n.kinderen);
  };
  sorteer(p.kinderen);
}
/** Een wijziging aan de opstelling of de kabels, waarna het ééndraadschema de volgorde van de kast volgt. */
const kastWijzig = (fn) => wijzig((p) => { fn(p); volgordeNaarKast(p); });

/** Een module een vaste plaats geven, zodat ze niet verschuift als haar kabel naar een ander differentieel gaat. */
function vast(p, id) {
  const m = alleModules(p).find((x) => x.n.id === id);
  if (m && !Number.isFinite(m.plek)) verplaats(p, id, { rij: m.rij, stap: 0 });
}
const laatstePlek = (p, rij) => Math.max(-1, ...alleModules(p).filter((m) => m.rij === rij && Number.isFinite(m.plek)).map((m) => m.plek)) + 1;

function kleuren(p) {
  const m = new Map();
  let i = 0;
  for (const x of alleModules(p).sort((a, b) => (a.rij - b.rij) || opVolgorde(a, b))) if (isGroep(x.n)) m.set(x.n.id, KLEUREN[i++ % KLEUREN.length]);
  return m;
}

function groepTekst(g) {
  if (g.beveiliging === 'differentieel') return `Δ${g.gevoeligheid} mA`;
  if (g.beveiliging === 'automaat') return `${g.curve}${g.stroom}`;
  if (g.beveiliging === 'diffautomaat') return `Δ${g.gevoeligheid} ${g.curve}${g.stroom}`;
  return 'rij';
}

function teken() {
  const p = staat.project;
  const code = codes(p);
  const kleur = kleuren(p);
  const meldingen = controleer(p);
  const fouten = (id) => meldingenVoor(meldingen, id).filter((m) => m.niveau !== 'info');
  if (gekozen && !zoek(p, gekozen)?.ding?.kinderen && !zoek(p, gekozen)?.ding?.automaat) gekozen = null;
  const h = p.hoofd;
  const mods = alleModules(p);
  const rijen = [];
  for (let r = 1; r <= aantalRijen(p); r++) {
    const opRij = mods.filter((m) => m.rij === r).sort(opVolgorde);
    const inhoud = opRij.map(({ n, ouder }) => {
      const k = ouder ? kleur.get(ouder.id) : '#9aa4b1';
      const klasse = `${gekozen === n.id ? ' km-aan' : ''}${kabelVan === n.id ? ' km-bron' : ''}`;
      if (isGroep(n)) {
        return `<button class="km-mod km-diff${klasse}" data-id="${n.id}" style="--k:${k};--eigen:${kleur.get(n.id)}"><span class="km-test"></span><i class="km-hendel"></i><b>${esc(groepTekst(n))}</b><small>${n.polen}P ${n.stroom}A${n.type ? `<br>type ${esc(n.type)}` : ''}</small><span class="km-kleur"></span><span class="km-letter">${esc(code.get(n.id) || '')}</span></button>`;
      }
      const fase = n.automaat.fase ? `<em class="km-fase">${esc(n.automaat.fase)}</em>` : '';
      return `<button class="km-mod${klasse}${fouten(n.id).length ? ' km-let' : ''}" data-id="${n.id}" style="--k:${k}" title="${esc(n.naam || '')}">${fase}<i class="km-hendel"></i><b>${esc(n.automaat.curve)}${n.automaat.stroom}</b><small>${n.automaat.polen}P</small><span class="km-kleur"></span><span class="km-letter">${esc(code.get(n.id) || '')}</span></button>`;
    }).join('');
    rijen.push(`<div class="km-rij"><div class="km-rijkop"><b>Rij ${r}</b>
      <span class="km-rechts"><button data-diff="${r}">+ Differentieel</button><button data-auto="${r}">+ Automaat</button>${r === aantalRijen(p) && r > 1 && !opRij.length ? `<button data-rijweg="${r}">Rij weg</button>` : ''}</span></div>
      <div class="km-rail" data-rij="${r}">${inhoud || '<span class="km-leeg">Lege rij: tik op <b>+ Differentieel</b> of <b>+ Automaat</b>.</span>'}</div></div>`);
  }
  const kringen = mods.filter((m) => !isGroep(m.n)).sort((a, b) => (a.rij - b.rij) || opVolgorde(a, b));
  const fasen = driefasig(p) ? ['L1', 'L2', 'L3'].map((f) => `${f}: ${kringen.filter((m) => m.n.automaat.fase === f).length}`).join(' · ') + ` · zonder fase: ${kringen.filter((m) => !m.n.automaat.fase).length}` : '';
  $('#tab-kast').innerHTML = `<div class="km">
    <div class="km-links">
      <div class="km-kop"><h2>Verdeelkast</h2><span class="km-info">Hoofdschakelaar ${esc(h.polen)}P ${esc(h.stroom)} A${h.beveiliging === 'differentieel' ? ` · Δ${esc(h.gevoeligheid)} mA` : ''}</span>
        <span class="km-rechts"><button id="km-kabel" class="${kabelModus ? 'km-hoofd' : ''}">🔌 Kabel trekken</button><button id="km-rij">+ Rij</button><button class="km-hoofd" id="km-schema">Naar ééndraadschema</button></span></div>
      <p class="km-uitleg">${kabelModus
        ? (kabelVan ? `Tik nu op de automaten of differentiëlen die <b>${esc(code.get(kabelVan) || '')}</b> voedt. Tik een differentieel dat al aan deze kabel hangt nog eens aan om vanaf dat differentieel verder te gaan. Tik op <b>🔌 Kabel trekken</b> als je klaar bent.` : 'Tik op het <b>differentieel</b> waar de kabel vertrekt.')
        : 'Zet differentiëlen en automaten waar je wil, zoals in de echte kast: sleep ze met je vinger naar hun plaats. De gekleurde kabels tonen welke differentieel welke automaat voedt: tik op <b>🔌 Kabel trekken</b> om ze te verbinden, of kies het bij een automaat. Alles staat meteen in het ééndraadschema.'}</p>
      <div class="km-kast">${rijen.join('')}<svg class="km-kabels" aria-hidden="true"></svg></div>
      <div class="km-overzicht"><b>Overzicht</b>${fasen ? `<span class="km-info"> · ${fasen}</span>` : ''}<table><tr><th>Kring</th><th>Zekering</th><th>Gevoed door</th>${driefasig(p) ? '<th>Fase</th>' : ''}<th>Wat staat erop</th><th></th></tr>
        ${kringen.map(({ n: kr, ouder }) => `<tr data-id="${kr.id}"><td><b>${esc(code.get(kr.id) || '')}</b> ${esc(kr.naam || '')}</td><td>${kr.automaat.polen}P ${esc(kr.automaat.curve)}${kr.automaat.stroom}A</td>
          <td>${ouder ? `<span style="color:${kleur.get(ouder.id)};font-weight:600">${esc(code.get(ouder.id) || '')} ${esc(groepTekst(ouder))}</span>` : 'hoofdschakelaar'}</td>
          ${driefasig(p) ? `<td>${esc(kr.automaat.fase || '—')}</td>` : ''}<td>${samenvatting(kr) || '—'}</td><td>${fouten(kr.id).length ? '⚠️' : '✓'}</td></tr>`).join('') || '<tr><td colspan="6" class="km-leeg">Nog geen kringen.</td></tr>'}</table></div>
    </div>
    <aside class="km-paneel">${paneel(p, code, kleur, fouten)}</aside></div>`;
  requestAnimationFrame(() => tekenKabels(mods, kleur));
}

/** De kabels: van elk differentieel naar de modules die het voedt (boogje boven de rail, of naar een andere rij). */
function tekenKabels(mods, kleur) {
  const kast = $('#tab-kast .km-kast');
  const svg = kast?.querySelector('.km-kabels');
  if (!svg) return;
  const basis = kast.getBoundingClientRect();
  svg.setAttribute('width', kast.scrollWidth);
  svg.setAttribute('height', kast.scrollHeight);
  const vak = (id) => {
    const el = kast.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left - basis.left + r.width / 2, boven: r.top - basis.top, onder: r.bottom - basis.top + 24 }; // onder de letter
  };
  const paden = [];
  for (const { n, ouder } of mods) {
    if (!ouder) continue;
    const a = vak(ouder.id);
    const b = vak(n.id);
    if (!a || !b) continue;
    const k = kleur.get(ouder.id);
    let d;
    if (Math.abs(a.boven - b.boven) < 5) {
      const hoog = 18 + Math.min(40, Math.abs(b.x - a.x) / 8);
      d = `M${a.x} ${a.boven} C${a.x} ${a.boven - hoog} ${b.x} ${b.boven - hoog} ${b.x} ${b.boven}`;
    } else if (b.boven > a.boven) {
      d = `M${a.x} ${a.onder} C${a.x} ${a.onder + 50} ${b.x} ${b.boven - 50} ${b.x} ${b.boven}`;
    } else {
      d = `M${a.x} ${a.boven} C${a.x} ${a.boven - 50} ${b.x} ${b.onder + 50} ${b.x} ${b.onder}`;
    }
    paden.push(`<path d="${d}" stroke="${k}"/><circle cx="${b.x}" cy="${Math.abs(a.boven - b.boven) < 5 || b.boven > a.boven ? b.boven : b.onder}" r="3.5" fill="${k}"/>`);
  }
  svg.innerHTML = paden.join('');
}

export function samenvatting(kr) {
  const tel = new Map();
  for (const it of kr.items) {
    // Per naam tellen: een dubbel en een enkel stopcontact zijn niet "2× dubbel stopcontact".
    const s = itemNaam(it);
    const t = tel.get(s) || { item: it, n: 0 };
    t.n += 1;
    tel.set(s, t);
  }
  return [...tel.values()].map(({ item, n }) => `${icoonVan(item)} ${n}× ${esc(itemNaam(item).toLowerCase())}`).join(', ');
}

const veld = (label, html) => `<label class="km-veld"><span>${label}</span>${html}</label>`;
const keuze = (pad, opties, waarde, achter = '') => `<select data-pad="${pad}">${opties.map((o) => `<option value="${o}"${String(o) === String(waarde) ? ' selected' : ''}>${o}${achter}</option>`).join('')}</select>`;

function paneel(p, code, kleur, fouten) {
  const z = gekozen && zoek(p, gekozen);
  if (!z) return '<h3>Niets gekozen</h3><p class="km-info">Tik op een zekering of differentieel in de kast.</p>';
  const knoop = z.ding;
  if (isGroep(knoop)) {
    const kr = knoop.kinderen.filter((k) => k.soort === 'kring');
    return `<h3>Differentieel ${esc(code.get(knoop.id) || '')}</h3>
      <p class="km-info">Beschermt ${kr.length} kring${kr.length === 1 ? '' : 'en'}: ${kr.map((k) => esc(code.get(k.id))).join(', ') || 'nog geen'}</p>
      ${veld('Naam', `<input data-pad="naam" value="${esc(knoop.naam)}" placeholder="bv. badkamer">`)}
      ${veld('Soort', `<select data-pad="beveiliging">${[['differentieel', 'Differentieel'], ['automaat', 'Automaat (generaal)'], ['diffautomaat', 'Differentieelautomaat'], ['geen', 'Geen (enkel een rij)']].map(([w, t]) => `<option value="${w}"${knoop.beveiliging === w ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${veld('Gevoeligheid', keuze('gevoeligheid', [30, 100, 300, 500], knoop.gevoeligheid, ' mA'))}
      ${veld('Type', keuze('type', ['A', 'AC', 'B', 'F'], knoop.type))}
      ${veld('Stroom', keuze('stroom', [25, 40, 63, 80], knoop.stroom, ' A'))}
      ${veld('Polen', keuze('polen', [2, 4], knoop.polen, 'P'))}
      ${plaatsVelden(p, knoop, code)}
      <div class="km-knoppen2"><button data-onder="${knoop.id}">+ Automaat eronder</button><button data-schema="${knoop.id}">Toon in schema</button><button class="km-gevaar" data-wis="${knoop.id}">Verwijderen</button></div>`;
  }
  const a = knoop.automaat;
  const w = fouten(knoop.id);
  const tel = new Map();
  for (const it of knoop.items) { const s = sleutelVan(it); tel.set(s, [...(tel.get(s) || []), it]); }
  return `<h3>Kring ${esc(code.get(knoop.id) || '')}</h3>
    ${veld('Naam', `<input data-pad="naam" value="${esc(knoop.naam)}" placeholder="bv. stopcontacten keuken">`)}
    ${veld('Zekering', keuze('automaat.stroom', [6, 10, 16, 20, 25, 32, 40], a.stroom, ' A'))}
    ${veld('Curve', keuze('automaat.curve', ['B', 'C', 'D'], a.curve))}
    ${veld('Polen', keuze('automaat.polen', [1, 2, 3, 4], a.polen, 'P'))}
    ${veld('Kabel', keuze('kabel.sectie', [1.5, 2.5, 4, 6, 10, 16], knoop.kabel.sectie, ' mm²'))}
    ${driefasig(p) && Number(a.polen) < 3 ? veld('Fase', `<select data-pad="automaat.fase">${['', 'L1', 'L2', 'L3'].map((f) => `<option value="${f}"${(a.fase || '') === f ? ' selected' : ''}>${f || '—'}</option>`).join('')}</select>`) : ''}
    ${plaatsVelden(p, knoop, code)}
    <h4>Wat staat op deze zekering</h4>
    <ul class="km-items">${[...tel.entries()].map(([s, its]) => `<li><span>${icoonVan(its[0])}</span>${its.length}× ${esc(new Set(its.map(itemNaam)).size > 1 ? SNEL.find((x) => x.sleutel === s)?.naam || itemNaam(its[0]) : itemNaam(its[0]))}
      <button data-min="${esc(s)}" title="Eén minder">−</button><button data-meer="${esc(s)}" title="Eén meer">+</button></li>`).join('') || '<li class="km-leeg">Nog niets: tik hieronder wat erop komt.</li>'}</ul>
    <div class="km-snel">${SNEL.map((s) => `<button data-voeg="${esc(s.sleutel)}">${s.ic} ${esc(s.naam)}</button>`).join('')}</div>
    ${w.length ? w.map((m) => `<div class="km-waarsch">⚠️ ${esc(m.tekst)}</div>`).join('') : '<div class="km-ok">✓ Geen problemen gevonden</div>'}
    <div class="km-knoppen2"><button data-schema="${knoop.id}">Toon in schema</button><button class="km-gevaar" data-wis="${knoop.id}">Verwijderen</button></div>`;
}

/** "Gevoed door" (de kabel naar dit differentieel), de rij en links/rechts schuiven. */
function plaatsVelden(p, knoop, code) {
  const mods = alleModules(p);
  const m = mods.find((x) => x.n.id === knoop.id);
  const binnen = (g) => g.id === knoop.id || (isGroep(knoop) && JSON.stringify(knoop.kinderen).includes(`"${g.id}"`));
  const bronnen = mods.filter((x) => isGroep(x.n) && !binnen(x.n));
  return `${veld('Gevoed door', `<select data-ouder>${[`<option value="hoofd"${!m?.ouder ? ' selected' : ''}>Hoofdschakelaar</option>`,
    ...bronnen.map((x) => `<option value="${x.n.id}"${m?.ouder?.id === x.n.id ? ' selected' : ''}>${esc(code.get(x.n.id) || '')} ${esc(groepTekst(x.n))}${x.n.naam ? ` – ${esc(x.n.naam)}` : ''}</option>`)].join('')}</select>`)}
    ${veld('Op rij', `<select data-rij>${Array.from({ length: aantalRijen(p) + 1 }, (_, i) => `<option value="${i + 1}"${m?.rij === i + 1 ? ' selected' : ''}>Rij ${i + 1}</option>`).join('')}</select>`)}
    <div class="km-schuif"><button data-schuif="-1" title="Naar links">◀ Links</button><button data-schuif="1" title="Naar rechts">Rechts ▶</button></div>`;
}

/** De ouder van een knoop (of het project zelf). */
function ouderVan(p, id) {
  const zoekIn = (lijst, ouder) => {
    for (const n of lijst) {
      if (n.id === id) return ouder;
      if (n.kinderen) { const r = zoekIn(n.kinderen, n); if (r) return r; }
    }
    return null;
  };
  return zoekIn(p.kinderen, p);
}
const knoopMet = (p, id) => { const o = ouderVan(p, id); return o && (o.kinderen || []).find((n) => n.id === id); };

function klik(e) {
  const b = e.target.closest('button, tr[data-id]');
  if (!b) return;
  const d = b.dataset;
  if (d.id && kabelModus) {
    const z = zoek(staat.project, d.id);
    const groep = z?.ding && isGroep(z.ding);
    // Een differentieel dat al aan de kabel hangt, nog eens aantikken: de kabel loopt verder vanaf dat differentieel
    // (differentieel → differentieel → automaten).
    const hangtAan = kabelVan && zoek(staat.project, kabelVan)?.ding?.kinderen?.some((k) => k.id === d.id);
    if (!kabelVan || d.id === kabelVan || (groep && hangtAan)) { kabelVan = groep && kabelVan !== d.id ? d.id : null; teken(); return; }
    kastWijzig((p) => { vast(p, d.id); verplaatsNaar(p, d.id, kabelVan); });
    return;
  }
  if (d.id) { gekozen = d.id; teken(); return; }
  if (b.id === 'km-kabel') { kabelModus = !kabelModus; kabelVan = kabelModus && gekozen && isGroep(zoek(staat.project, gekozen)?.ding || {}) ? gekozen : null; teken(); return; }
  if (d.schuif) { kastWijzig((p) => verplaats(p, gekozen, { stap: Number(d.schuif) })); return; }
  if (b.id === 'km-rij') { wijzig((p) => { p.kastRijen = aantalRijen(p) + 1; }); return; }
  if (b.id === 'km-schema') { naarTab('eendraad'); return; }
  if (d.rijweg) { wijzig((p) => { p.kastRijen = Math.max(1, aantalRijen(p) - 1); }); return; }
  if (d.diff) {
    const rij = Number(d.diff);
    const g = nieuwDifferentieel({ kast: { rij, plek: laatstePlek(staat.project, rij) } });
    kastWijzig((p) => { p.kinderen.push(g); });
    gekozen = g.id; teken(); return;
  }
  if (d.auto || d.onder) {
    kastWijzig((p) => {
      // Gevoed door: het gekozen differentieel, of hetzelfde als de gekozen automaat, of het eerste differentieel.
      const mods = alleModules(p);
      const keuze = mods.find((m) => m.n.id === (d.onder || gekozen));
      const ouder = keuze ? (isGroep(keuze.n) ? keuze.n : keuze.ouder) : mods.find((m) => isGroep(m.n))?.n || null;
      const rij = d.auto ? Number(d.auto) : (keuze?.rij || 1);
      const k = nieuweKring({ kast: { rij, plek: laatstePlek(p, rij) } });
      if (ouder) ouder.kinderen.push(k); else p.kinderen.push(k);
      gekozen = k.id;
    });
    return;
  }
  if (d.voeg || d.meer) {
    const s = SNEL.find((x) => x.sleutel === (d.voeg || d.meer));
    if (!s) return;
    wijzig((p) => { const k = knoopMet(p, gekozen); k.items.push(s.maak()); if (!k.naam) k.naam = s.naam; });
    return;
  }
  if (d.min) {
    // Via verwijder, zodat het onderdeel ook van de plannen verdwijnt.
    wijzig((p) => { const k = knoopMet(p, gekozen); const i = k.items.map(sleutelVan).lastIndexOf(d.min); if (i >= 0) verwijder(p, k.items[i].id); });
    return;
  }
  if (d.schema) { staat.selectie = d.schema; naarTab('eendraad'); return; }
  if (d.wis) {
    // Via verwijder: ook de geplaatste symbolen van de kringen gaan van de plannen.
    wijzig((p) => { verwijder(p, d.wis); });
    gekozen = null; teken();
  }
}

function wijzigVeld(e) {
  if (e.target.matches('[data-ouder]') && gekozen) { const doel = e.target.value; kastWijzig((p) => { vast(p, gekozen); verplaatsNaar(p, gekozen, doel); }); return; }
  if (e.target.matches('[data-rij]') && gekozen) { const rij = Number(e.target.value); kastWijzig((p) => verplaats(p, gekozen, { rij })); return; }
  const pad = e.target.dataset.pad;
  if (!pad || !gekozen) return;
  const ruw = e.target.value;
  const waarde = pad === 'naam' || pad === 'beveiliging' || pad.endsWith('curve') || pad.endsWith('fase') || pad === 'type' ? ruw : Number(ruw);
  wijzig((p) => {
    const k = knoopMet(p, gekozen);
    const delen = pad.split('.');
    let doel = k;
    for (const d of delen.slice(0, -1)) doel = doel[d];
    doel[delen.at(-1)] = waarde;
  }, { sleutel: `kast:${gekozen}:${pad}` });
}

/** Een differentieel of automaat met de vinger (of muis) naar een andere plaats of rij slepen. */
function sleepModules(el) {
  let net = false; // na het slepen geen klik
  el.addEventListener('pointerdown', (e) => {
    const mod = e.target.closest('.km-kast .km-mod');
    if (!mod || kabelModus || e.button > 0) return;
    const id = mod.dataset.id;
    const start = { x: e.clientX, y: e.clientY };
    let spook = null;
    const beweeg = (ev) => {
      if (!spook) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 8) return;
        spook = mod.cloneNode(true);
        spook.classList.add('km-spook');
        document.body.append(spook);
        mod.classList.add('km-weg');
      }
      ev.preventDefault();
      spook.style.left = `${ev.clientX - spook.offsetWidth / 2}px`;
      spook.style.top = `${ev.clientY - spook.offsetHeight / 2}px`;
    };
    const los = (ev) => {
      window.removeEventListener('pointermove', beweeg);
      window.removeEventListener('pointerup', los);
      window.removeEventListener('pointercancel', los);
      if (!spook) return;
      spook.remove();
      mod.classList.remove('km-weg');
      net = true;
      setTimeout(() => { net = false; }, 0);
      const onder = document.elementFromPoint(ev.clientX, ev.clientY);
      const rail = onder?.closest('.km-rail') || onder?.closest('.km-rij')?.querySelector('.km-rail');
      if (!rail) return;
      const rij = Number(rail.dataset.rij);
      const andere = [...rail.querySelectorAll('.km-mod')].filter((m) => m.dataset.id !== id);
      let naar = andere.length;
      for (let i = 0; i < andere.length; i++) {
        const r = andere[i].getBoundingClientRect();
        if (ev.clientY < r.bottom + 30 && ev.clientX < r.left + r.width / 2) { naar = i; break; }
      }
      gekozen = id;
      kastWijzig((p) => verplaats(p, id, { rij, naar }));
    };
    window.addEventListener('pointermove', beweeg, { passive: false });
    window.addEventListener('pointerup', los);
    window.addEventListener('pointercancel', los);
  });
  el.addEventListener('click', (e) => { if (net) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

export function startKast({ tab }) {
  naarTab = tab;
  const el = $('#tab-kast');
  sleepModules(el);
  el.addEventListener('click', klik);
  el.addEventListener('change', wijzigVeld);
  opWijziging(() => { if (staat.tab === 'kast') teken(); });
  window.addEventListener('resize', () => { if (staat.tab === 'kast') teken(); });
}
