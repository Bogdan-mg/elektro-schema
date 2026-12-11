// Het project: het bord met differentiëlen, kringen en onderdelen, plus de plannen van het situatieschema.
import { TOESTELLEN, NETTEN, SOORTEN } from './catalogus.js';

export const VERSIE = 1;
export const EXTENSIE = 'eschema';

export const nieuwId = () => Math.random().toString(36).slice(2, 10);
const vandaag = () => new Date().toISOString().slice(0, 10);

export function nieuwPlan(naam = 'Gelijkvloers') {
  return {
    id: nieuwId(),
    naam,
    achtergrond: null, // id in project.afbeeldingen
    zichtbaarheid: 0.6, // hoe sterk de achtergrond te zien is
    breedte: 1600,
    hoogte: 1000,
    symbool: 1.5, // grootte van de symbolen op dit plan
    schaal: 100, // tekeneenheden per meter; null = nog niet ingesteld
    kleefMuur: true, // symbolen tegen de dichtstbijzijnde muur zetten en muren aan elkaar laten kleven
    hoekStap: 90, // muren en lijnen in stappen van deze hoek (90 = recht, 45, 15); 0 = vrij. Alt tekent even vrij
    verbindingen: [], // { id, van, naar }: een schakelaar met de lamp(en) die hij bedient
    kleefGrid: true, // alles op de kruispunten van het raster zetten
    toonGrid: true,
    alleMaten: false, // alle lengtes tonen; anders enkel tijdens het tekenen of van het gekozen lijnstuk
    beletteren: true, // de kringletter bij de symbolen
    nummeren: true, // het nummer bij de symbolen
    compact: false, // een kleinere titelbalk bij het afdrukken
    titel: '',
    subtitel: '',
    afdrukSchaal: 0, // 0 = automatisch; anders de noemer van de schaal (100 = 1:100)
    muren: [], // elementen van het grondplan, zie ELEMENTEN in plan.js
    teksten: [],
    plaatsingen: {}, // item-id (of een los symbool) -> { x, y, rot, kleur, tekstPlaats, adresPlaats, [los, item] }
  };
}

/** Een element van het grondplan (muur, deur, raam, trap, vlak, …) met een eigen id. */
export const nieuwElement = (soort, waarden = {}) => ({ id: nieuwId(), soort, ...waarden });

const leegAdres = () => ({ naam: '', btw: '', straat: '', nummer: '', bus: '', postcode: '', gemeente: '', land: 'België', tel: '', gsm: '', email: '' });

/** De gegevens van het tabblad Document: klant, plaats van de installatie, installateur en controleorganisme. */
export function nieuwDocument() {
  return {
    klant: leegAdres(),
    plaats: { ean: '', gelijk: true, straat: '', nummer: '', bus: '', postcode: '', gemeente: '', land: 'België' },
    installateur: { ...leegAdres(), logo: '', logoModus: 'geen' },
    controle: leegAdres(),
  };
}

/** Een adres op één regel: "Kerkstraat 1 bus 2, 2000 Antwerpen". */
export const adresTekst = (a) => [[a.straat, a.nummer].filter(Boolean).join(' ') + (a.bus ? ` bus ${a.bus}` : ''), [a.postcode, a.gemeente].filter(Boolean).join(' ')].map((x) => x.trim()).filter(Boolean).join(', ');

export function nieuwProject() {
  return {
    versie: VERSIE,
    info: {
      titel: 'Nieuw project', klant: '', adres: '', installateur: '', datum: vandaag(), opmerking: '',
      werfAdres: '', installateurEigen: true, uitvoerder: '', controle: '',
    },
    opties: { losseSymbolen: true, brandklasse: 'Cca' },
    document: nieuwDocument(),
    aansluiting: { net: '1F230', hoofdzekering: 40, aardingsweerstand: 0, kabelNet: '', kabelBord: '' },
    hoofd: { beveiliging: 'differentieel', gevoeligheid: 300, type: 'A', stroom: 40, polen: 2, curve: 'C', onderbreking: 0, teller: true },
    kinderen: [],
    plannen: [nieuwPlan()],
    afbeeldingen: {},
    materiaal: { marge: 10 },
  };
}

/**
 * Een groep op een verdeellijn, met zijn beveiliging: differentieel, automaat (bv. generaal zekering),
 * differentieelautomaat, of geen (een "rij"). Zoals in Trikker krijgt ook een groep een letter en een naam.
 */
export function nieuwDifferentieel(waarden = {}) {
  return {
    id: nieuwId(), soort: 'differentieel', beveiliging: 'differentieel', naam: '', letter: '',
    gevoeligheid: 30, type: 'A', stroom: 40, polen: 2, curve: 'C', onderbreking: 3000, opmerking: '', kinderen: [], ...waarden,
  };
}

export function nieuweKring(waarden = {}) {
  const { automaat, kabel, ...rest } = waarden;
  return {
    id: nieuwId(),
    soort: 'kring',
    naam: '',
    letter: '', // vaste kringletter; leeg = automatisch (A, B, C, …)
    automaat: { stroom: 20, curve: 'C', polen: 2, onderbreking: 3000, gevoeligheid: 0, type: 'A', ...automaat },
    kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 0, plaatsing: 'inWand', ...kabel },
    badkamer: false,
    opmerking: '', // eigen opmerking, komt op de bladzijde "Opmerkingen"
    items: [],
    ...rest,
  };
}

export function nieuwItem(soort, waarden = {}) {
  const def = SOORTEN[soort];
  const basis = { id: nieuwId(), soort, tekst: '', adres: '', aantal: 1, ...structuredClone(def?.standaard || {}) };
  if (soort === 'toestel') {
    const variant = waarden.variant || 'ander';
    const t = TOESTELLEN[variant] || TOESTELLEN.ander;
    return { ...basis, variant, aansluiting: t.aansluiting, vermogen: t.vermogen, ...waarden };
  }
  return { ...basis, ...waarden };
}

/** Onderdelen uit oudere versies omzetten naar de soorten en eigenschappen van nu. */
function zetOm(item) {
  const it = { ...item };
  if (it.soort === 'lichtpunt') {
    if (it.variant === 'wand') Object.assign(it, { variant: 'plafond', wand: true });
    if (it.variant === 'buiten') Object.assign(it, { variant: 'plafond', waterdicht: true });
    if (it.variant === 'nood') Object.assign(it, { variant: 'plafond', nood: 'decentraal' });
  }
  if (it.soort === 'schakelaar') {
    if (it.variant === 'dimmer') Object.assign(it, { variant: 'enkelpolig', dimmer: true });
    if (it.variant === 'rolluik') Object.assign(it, { variant: 'enkelpolig', rolluik: true });
    if (it.variant === 'drukknop') { it.soort = 'drukknop'; delete it.variant; }
    if (it.variant === 'bewegingsmelder') { it.soort = 'bewegingsdetector'; it.variant = 'basis'; it.infrarood = true; }
  }
  return it;
}

// ---------- Zoeken in de boom ----------

/** Alle differentiëlen en kringen, in tekenvolgorde, met hun ouders. */
export function alleKnopen(project) {
  const lijst = [];
  const loop = (kinderen, ouders) => {
    for (const k of kinderen) {
      lijst.push({ knoop: k, ouders });
      if (k.soort === 'differentieel') loop(k.kinderen, [...ouders, k]);
    }
  };
  loop(project.kinderen, []);
  return lijst;
}

export const alleKringen = (project) => alleKnopen(project).filter((k) => k.knoop.soort === 'kring');

export function alleItems(project) {
  return alleKringen(project).flatMap(({ knoop, ouders }) => knoop.items.map((item) => ({ item, kring: knoop, ouders })));
}

/** Waar staat dit id: de lijst waarin het staat, de plaats daarin en het ding zelf. */
export function zoek(project, id) {
  const loop = (kinderen, ouder) => {
    for (let i = 0; i < kinderen.length; i++) {
      const k = kinderen[i];
      if (k.id === id) return { ding: k, lijst: kinderen, index: i, ouder };
      if (k.soort === 'differentieel') {
        const r = loop(k.kinderen, k);
        if (r) return r;
      } else if (k.soort === 'kring') {
        const j = k.items.findIndex((it) => it.id === id);
        if (j >= 0) return { ding: k.items[j], lijst: k.items, index: j, ouder: k };
      }
    }
    return null;
  };
  return loop(project.kinderen, null);
}

/** A, B, … Z, AA, AB, … */
export function letter(i) {
  let s = '';
  let n = i + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * De codes zoals op het schema: kringen krijgen een letter, onderdelen letter + nummer (A1, A2, …).
 * Een verdeelbord (het hoofdbord of een groep) met een "nummer" zet dat voor de letter van al zijn kringen,
 * en die kringen beginnen opnieuw bij A.
 */
export function codes(project) {
  const map = new Map();
  // Zoals in Trikker krijgt elke kring en elke groep een letter, in tekenvolgorde.
  // Een vaste letter (zoals "XYZ") telt niet mee voor de automatische letters.
  const tellers = new Map();
  const loop = (kinderen, voorvoegsel) => {
    for (const knoop of kinderen) {
      const eigen = knoop.letter?.trim();
      let l = eigen;
      if (!l) {
        const n = tellers.get(voorvoegsel) || 0;
        tellers.set(voorvoegsel, n + 1);
        l = letter(n);
      }
      l = `${voorvoegsel}${l}`;
      map.set(knoop.id, l);
      if (knoop.soort === 'kring') rijen(knoop).forEach((rij, j) => rij.forEach((item) => map.set(item.id, `${l}${j + 1}`)));
      if (knoop.soort === 'differentieel') loop(knoop.kinderen, knoop.nummer?.trim() || voorvoegsel);
    }
  };
  loop(project.kinderen, project.hoofd?.nummer?.trim() || '');
  return map;
}

/** Soorten die een schakelaar mee op zijn rij neemt (de lampen die hij bedient). */
const OP_RIJ = new Set(['lichtpunt']);
const BEDIENING = new Set(['schakelaar', 'drukknop']);

/**
 * De onderdelen van een kring per rij, zoals in Trikker: een schakelaar staat samen met de lampen erna op één rij
 * en heeft één nummer. Met "eigenRij" begint een lamp toch een nieuwe rij.
 */
export function rijen(kring) {
  const uit = [];
  for (const item of kring.items) {
    const rij = uit.at(-1);
    // "Zelfde punt": bv. de tweede wisselschakelaar of drukknop van een punt krijgt hetzelfde nummer (zoals in Tricity).
    if (rij && item.zelfdePunt) { rij.push(item); continue; }
    if (rij && OP_RIJ.has(item.soort) && !item.eigenRij && item.plaatsing !== 'eigenRij' && item.plaatsing !== 'evenwijdig' && BEDIENING.has(rij[0].soort)) rij.push(item);
    else uit.push([item]);
  }
  return uit;
}

// ---------- Wijzigen ----------

/** Voeg een differentieel of kring toe, na of in de huidige selectie. */
export function voegKnoopToe(project, selectieId, knoop) {
  const plek = selectieId && selectieId !== 'hoofd' ? zoek(project, selectieId) : null;
  if (!plek) {
    project.kinderen.push(knoop);
  } else if (plek.ding.soort === 'differentieel') {
    plek.ding.kinderen.push(knoop);
  } else if (plek.ding.soort === 'kring') {
    plek.lijst.splice(plek.index + 1, 0, knoop);
  } else {
    // Een onderdeel is gekozen: na zijn kring.
    const kring = zoek(project, plek.ouder.id);
    kring.lijst.splice(kring.index + 1, 0, knoop);
  }
  return knoop;
}

/** Voeg een onderdeel toe aan de gekozen kring, of na het gekozen onderdeel. */
export function voegItemToe(project, selectieId, item) {
  const plek = selectieId ? zoek(project, selectieId) : null;
  if (!plek) return null;
  if (plek.ding.soort === 'kring') plek.ding.items.push(item);
  else if (plek.ouder?.soort === 'kring') plek.lijst.splice(plek.index + 1, 0, item);
  else return null;
  return item;
}

/** Verwijder iets; ook van de plannen. Geeft het id terug dat daarna gekozen moet worden. */
export function verwijder(project, id) {
  const plek = zoek(project, id);
  if (!plek) return null;
  const weg = new Set([id]);
  const verzamel = (k) => {
    weg.add(k.id);
    if (k.soort === 'differentieel') k.kinderen.forEach(verzamel);
    if (k.soort === 'kring') k.items.forEach((it) => weg.add(it.id));
  };
  verzamel(plek.ding);
  plek.lijst.splice(plek.index, 1);
  for (const plan of project.plannen) for (const w of weg) delete plan.plaatsingen[w];
  const buur = plek.lijst[plek.index] || plek.lijst[plek.index - 1];
  return buur?.id || plek.ouder?.id || 'hoofd';
}

export function verschuif(project, id, richting) {
  const plek = zoek(project, id);
  if (!plek) return false;
  const doel = plek.index + richting;
  if (doel < 0 || doel >= plek.lijst.length) return false;
  [plek.lijst[plek.index], plek.lijst[doel]] = [plek.lijst[doel], plek.lijst[plek.index]];
  return true;
}

/** Kopie met nieuwe id's, net na het origineel. */
export function dupliceer(project, id) {
  const plek = zoek(project, id);
  if (!plek) return null;
  const kopie = structuredClone(plek.ding);
  const herid = (k) => {
    k.id = nieuwId();
    k.kinderen?.forEach(herid);
    k.items?.forEach(herid);
  };
  herid(kopie);
  plek.lijst.splice(plek.index + 1, 0, kopie);
  return kopie;
}

/**
 * Verplaats naar een andere plek: een kring of differentieel naar een differentieel ('hoofd' = het hoofdbord),
 * een onderdeel naar een andere kring.
 */
export function verplaatsNaar(project, id, doelId) {
  const plek = zoek(project, id);
  if (!plek || id === doelId) return false;
  const isItem = plek.ouder?.soort === 'kring' && plek.ding.soort !== 'kring' && plek.ding.soort !== 'differentieel';
  let doelLijst;
  if (isItem) {
    const doel = zoek(project, doelId);
    if (doel?.ding.soort !== 'kring') return false;
    doelLijst = doel.ding.items;
  } else if (doelId === 'hoofd') {
    doelLijst = project.kinderen;
  } else {
    const doel = zoek(project, doelId);
    if (doel?.ding.soort !== 'differentieel') return false;
    // Niet in zichzelf of in een eigen kind steken.
    if (plek.ding.soort === 'differentieel' && bevat(plek.ding, doelId)) return false;
    doelLijst = doel.ding.kinderen;
  }
  plek.lijst.splice(plek.index, 1);
  doelLijst.push(plek.ding);
  return true;
}

function bevat(diff, id) {
  return diff.kinderen.some((k) => k.id === id || (k.soort === 'differentieel' && bevat(k, id)));
}

const herid = (k) => {
  k.id = nieuwId();
  k.kinderen?.forEach(herid);
  k.items?.forEach(herid);
};

/** Een diepe kopie van een groep, kring of onderdeel, om later (opnieuw) in te voegen. */
export function kopieerNode(project, id) {
  const plek = zoek(project, id);
  return plek ? structuredClone(plek.ding) : null;
}

/** Een eerder gekopieerde groep, kring of onderdeel invoegen, met nieuwe id's. Geeft het nieuwe ding terug of null. */
export function plakNode(project, selectieId, node) {
  const kopie = structuredClone(node);
  herid(kopie);
  if (kopie.soort === 'kring' || kopie.soort === 'differentieel') return voegKnoopToe(project, selectieId, kopie);
  return voegItemToe(project, selectieId, kopie);
}

/** De losse symbolen op de plannen: symbolen die nog bij geen kring horen. */
export function losseSymbolen(project) {
  return project.plannen.flatMap((pl) => Object.entries(pl.plaatsingen)
    .filter(([, x]) => x.los)
    .map(([id, x]) => ({ planId: pl.id, planNaam: pl.naam, id, item: x.item })));
}

/**
 * Losse symbolen aan een kring toewijzen. Een schakelaar komt met zijn verbonden lampen als rij na elkaar in de kring,
 * zodat ze in het ééndraadschema op één rij staan. Geeft het aantal toegewezen onderdelen terug.
 */
export function wijsToe(project, ids, kringId) {
  const kring = zoek(project, kringId)?.ding;
  if (kring?.soort !== 'kring') return 0;
  const gevonden = [];
  for (const id of ids) {
    for (const pl of project.plannen) {
      const x = pl.plaatsingen[id];
      if (x?.los) gevonden.push({ id, pl, x });
    }
  }
  const verbonden = (id) => project.plannen.flatMap((pl) => pl.verbindingen || []).filter((v) => v.van === id).map((v) => v.naar);
  const set = new Set(gevonden.map((g) => g.id));
  const volgorde = [];
  const voeg = (id) => { if (set.has(id) && !volgorde.includes(id)) volgorde.push(id); };
  for (const g of gevonden) {
    if (g.x.item.soort === 'schakelaar' || g.x.item.soort === 'drukknop') {
      voeg(g.id);
      verbonden(g.id).forEach(voeg);
    }
  }
  gevonden.forEach((g) => voeg(g.id));
  for (const id of volgorde) {
    const g = gevonden.find((x) => x.id === id);
    kring.items.push(g.x.item);
    delete g.x.los;
    delete g.x.item;
  }
  return volgorde.length;
}

/** Een los symbool aan een kring koppelen: het wordt een gewoon onderdeel van die kring, op dezelfde plaats op het plan. */
export function koppelLos(project, itemId, kringId) {
  const kring = zoek(project, kringId)?.ding;
  if (kring?.soort !== 'kring') return false;
  for (const pl of project.plannen) {
    const x = pl.plaatsingen[itemId];
    if (x?.los) {
      kring.items.push(x.item);
      delete x.los;
      delete x.item;
      return true;
    }
  }
  return false;
}

/** Het document van een geopend project; oudere projecten nemen hun gegevens uit de losse velden over. */
function leesDocument(data) {
  const basis = nieuwDocument();
  const d = data.document || {};
  const doc = {
    klant: { ...basis.klant, ...d.klant },
    plaats: { ...basis.plaats, ...d.plaats },
    installateur: { ...basis.installateur, ...d.installateur },
    controle: { ...basis.controle, ...d.controle },
  };
  if (!data.document && data.info) {
    doc.klant.naam = data.info.klant || '';
    doc.klant.straat = data.info.adres || '';
    if (data.info.werfAdres) { doc.plaats.gelijk = false; doc.plaats.straat = data.info.werfAdres; }
    doc.installateur.naam = data.info.uitvoerder || data.info.installateur || '';
    doc.controle.naam = data.info.controle || '';
  }
  return doc;
}

/** Een geopend bestand nakijken en aanvullen, zodat oudere of onvolledige bestanden ook werken. */
export function leesProject(tekst) {
  let data;
  try {
    data = JSON.parse(tekst);
  } catch {
    throw new Error('Dit bestand is geen geldig Elektro Schema-project.');
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.kinderen)) {
    throw new Error('Dit bestand is geen geldig Elektro Schema-project.');
  }
  if (data.versie > VERSIE) throw new Error('Dit project is gemaakt met een nieuwere versie van Elektro Schema.');
  const basis = nieuwProject();
  const project = {
    ...basis,
    ...data,
    info: { ...basis.info, ...data.info },
    aansluiting: { ...basis.aansluiting, ...data.aansluiting },
    hoofd: { ...basis.hoofd, ...data.hoofd },
    materiaal: { ...basis.materiaal, ...data.materiaal },
    opties: { ...basis.opties, ...data.opties },
    document: leesDocument(data),
    afbeeldingen: data.afbeeldingen || {},
    versie: VERSIE,
  };
  if (!NETTEN[project.aansluiting.net]) project.aansluiting.net = '1F230';
  project.plannen = (Array.isArray(data.plannen) && data.plannen.length ? data.plannen : [nieuwPlan()])
    .map(({ afmetingen: _oud, ...p }) => ({
      ...nieuwPlan(),
      ...p,
      // Een plan uit een oudere versie met een achtergrond heeft geen gekende schaal.
      schaal: p.schaal === undefined ? (p.achtergrond ? null : 100) : p.schaal,
      plaatsingen: p.plaatsingen || {},
      muren: (p.muren || []).map((m) => ({ soort: 'muur', id: nieuwId(), ...m })),
      teksten: p.teksten || [],
    }));
  const vul = (k) => {
    if (k.soort === 'differentieel') {
      Object.assign(k, { ...nieuwDifferentieel(), onderbreking: 0, ...k, kinderen: k.kinderen || [] });
      k.kinderen.forEach(vul);
    } else if (k.soort === 'kring') {
      const n = nieuweKring();
      Object.assign(k, { ...n, ...k, automaat: { ...n.automaat, ...k.automaat }, kabel: { ...n.kabel, ...k.kabel }, items: k.items || [] });
      k.items = k.items.map(zetOm).map((it) => ({ ...nieuwItem(it.soort, it.variant ? { variant: it.variant } : {}), ...it }));
    }
  };
  project.kinderen.forEach(vul);
  return project;
}

/** Om op te slaan: enkel de afbeeldingen die nog gebruikt worden. */
export function teBewaren(project) {
  const gebruikt = new Set(project.plannen.map((p) => p.achtergrond).filter(Boolean));
  const afbeeldingen = Object.fromEntries(Object.entries(project.afbeeldingen).filter(([id]) => gebruikt.has(id)));
  return JSON.stringify({ ...project, afbeeldingen });
}

/** Een ingevuld voorbeeld van een woning, om het programma te leren kennen. */
export function voorbeeldProject() {
  const p = nieuwProject();
  p.info = { ...p.info, titel: 'Voorbeeld woning', klant: 'Familie Peeters', adres: 'Kerkstraat 1, 2000 Antwerpen', installateur: '' };
  p.aansluiting.aardingsweerstand = 18;
  const s = (waarden) => nieuwItem('stopcontact', waarden);
  const l = (variant, waarden) => nieuwItem('lichtpunt', { variant, ...waarden });
  const sch = (variant, waarden) => nieuwItem('schakelaar', { variant, ...waarden });
  const t = (variant, waarden) => nieuwItem('toestel', { variant, ...waarden });

  const dertig = nieuwDifferentieel({ gevoeligheid: 30, stroom: 40 });
  dertig.kinderen.push(
    nieuweKring({ naam: 'Badkamer', badkamer: true, kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 14 }, items: [
      sch('enkelpolig'), l('plafond'), l('plafond', { wand: true, tekst: 'spiegel' }), s({ aantal: 2 }), s(),
    ] }),
    nieuweKring({ naam: 'Wasmachine', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 9 }, items: [t('wasmachine')] }),
    nieuweKring({ naam: 'Droogkast', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 9 }, items: [t('droogkast')] }),
    nieuweKring({ naam: 'Vaatwasser', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 7 }, items: [t('vaatwasser')] }),
  );
  p.kinderen.push(
    dertig,
    nieuweKring({ naam: 'Keuken', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 18 }, items: [
      s({ aantal: 2 }), s({ aantal: 2 }), s(), t('koelkast'), t('dampkap'), t('microgolf'),
    ] }),
    nieuweKring({ naam: 'Kookplaat', automaat: { stroom: 32, curve: 'C', polen: 2 }, kabel: { type: 'XVB', aders: 3, sectie: 6, lengte: 8 }, items: [t('kookplaat')] }),
    nieuweKring({ naam: 'Oven', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 8 }, items: [t('oven')] }),
    nieuweKring({ naam: 'Verlichting gelijkvloers', automaat: { stroom: 16, curve: 'C', polen: 2 }, kabel: { type: 'XVB', aders: 3, sectie: 1.5, lengte: 32 }, items: [
      sch('wissel'), sch('wissel'), l('plafond', { tekst: 'hal' }), sch('serie'), l('plafond', { tekst: 'living' }), l('spot', { aantal: 4, tekst: 'living' }),
      sch('enkelpolig'), l('plafond', { tekst: 'keuken' }), l('plafond', { waterdicht: true, tekst: 'voordeur' }),
    ] }),
    nieuweKring({ naam: 'Living', kabel: { type: 'XVB', aders: 3, sectie: 2.5, lengte: 22 }, items: [
      s({ aantal: 2 }), s(), s(), s({ aantal: 3, tekst: 'tv' }), s(),
    ] }),
  );
  return p;
}

// ---------- Woning-werkwijze: symbolen op het plan aan kringen hangen ----------

/** De kasten (verdeelborden) van het project; de eerste is het hoofdbord. */
export const kastNamen = (project) => (project.kasten?.length ? project.kasten : ['Verdeelbord']);

/** De kring waarin dit onderdeel zit, of null. */
export function kringVanItem(project, itemId) {
  for (const { knoop } of alleKringen(project)) if (knoop.items.some((i) => i.id === itemId)) return knoop;
  return null;
}

const plaatsingVan = (project, id) => project.plannen.map((pl) => pl.plaatsingen[id]).find(Boolean) || null;

/** Een onderdeel uit zijn kring halen: het blijft als los symbool op het plan staan. */
export function maakLos(project, itemId) {
  const kring = kringVanItem(project, itemId);
  const x = plaatsingVan(project, itemId);
  if (!kring || !x) return false;
  const [item] = kring.items.splice(kring.items.findIndex((i) => i.id === itemId), 1);
  x.los = true;
  x.item = item;
  return true;
}

/** Alle onderdelen van een kring worden weer los (bv. als de kring verwijderd wordt). */
export function maakKringLeeg(project, kring) {
  for (const item of [...kring.items]) maakLos(project, item.id);
}

/**
 * Eén symbool uit het plan aan een kring hangen (of van de ene kring naar de andere). Een schakelaar neemt de lampen mee die hij
 * bedient; een lamp komt achter zijn schakelaar te staan als die al in de kring zit, zodat ze samen één rij vormen.
 * Geeft het aantal verplaatste onderdelen terug.
 */
export function wijsToeEen(project, itemId, kringId, { volgorde = true } = {}) {
  const doel = zoek(project, kringId)?.ding;
  const x = plaatsingVan(project, itemId);
  if (doel?.soort !== 'kring' || !x) return 0;
  const bronKring = x.los ? null : kringVanItem(project, itemId);
  if (!x.los && !bronKring) return 0;
  const item = x.los ? x.item : bronKring.items.find((i) => i.id === itemId);
  const verb = project.plannen.flatMap((pl) => pl.verbindingen || []);
  const neem = (id) => {
    const p = plaatsingVan(project, id);
    if (!p) return null;
    if (p.los) {
      const it = p.item;
      delete p.los;
      delete p.item;
      return it;
    }
    const k = kringVanItem(project, id);
    return k ? k.items.splice(k.items.findIndex((i) => i.id === id), 1)[0] : null;
  };
  const mee = [];
  if (item.soort === 'schakelaar' || item.soort === 'drukknop') {
    let lampen = verb.filter((v) => v.van === itemId).map((v) => v.naar);
    if (!volgorde) {
      lampen = [...lampen].sort((a, b) => (plaatsingVan(project, a)?.x ?? 0) - (plaatsingVan(project, b)?.x ?? 0));
    }
    for (const id of lampen) {
      const p = plaatsingVan(project, id);
      if (!p) continue;
      const k = p.los ? null : kringVanItem(project, id);
      const it = p.los ? p.item : k?.items.find((i) => i.id === id);
      if (it?.soort === 'lichtpunt' && (p.los || k === bronKring) && k !== doel) mee.push(id);
    }
  }
  const lijst = [itemId, ...mee];
  const verplaatst = lijst.map(neem).filter(Boolean);
  // Een lamp achter zijn schakelaar in deze kring zetten.
  let plek = doel.items.length;
  if (item.soort === 'lichtpunt') {
    const bedient = verb.find((v) => v.naar === itemId);
    const i = bedient ? doel.items.findIndex((it) => it.id === bedient.van) : -1;
    if (i >= 0) {
      plek = i + 1;
      while (doel.items[plek]?.soort === 'lichtpunt') plek += 1;
    }
  }
  doel.items.splice(plek, 0, ...verplaatst);
  return verplaatst.length;
}
