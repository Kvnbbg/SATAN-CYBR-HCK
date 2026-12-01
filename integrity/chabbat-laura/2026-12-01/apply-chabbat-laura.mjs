#!/usr/bin/env node
// Apply only to the exact reviewed source blobs. No credentials, network or deployment.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const root = resolve(process.argv.slice(2).find(arg => !arg.startsWith('--')) || '.');
const hash = text => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest('hex');
const candidates = new Map();
function edit(path, sha, pairs) {
  const filename = resolve(root, path);
  let value = readFileSync(filename, 'utf8');
  if (hash(value) !== sha) throw Error(`Source changed: ${path}. Rebase/review before applying.`);
  for (const [from,to] of pairs) {
    if (value.split(from).length !== 2) throw Error(`Non-unique anchor: ${path}: ${from.slice(0,100)}`);
    value = value.replace(from, to);
  }
  candidates.set(path, value);
}
const audio = 'shared/lectureAudio.mjs';
const copy = 'devPromptReader/techandstream-reader-extension/core/audio.mjs';
const audioSHA = 'a57a116dc835db48c123ef261cead8771f6efb2b';
edit(audio, audioSHA, [
  ['const proprietaires = new WeakMap();', `const proprietaires = new WeakMap();

// SpeechSynthesis.getVoices can fail transiently on some platforms.
function voixDuMoteur(engine) {
  try { return engine?.getVoices?.() ?? []; }
  catch { return []; }
}`],
  ['(this.engine?.getVoices?.() ?? []).find(v => v.voiceURI === this.voice)', 'voixDuMoteur(this.engine).find(v => v.voiceURI === this.voice)'],
  ['    if (!interrompre && ancien && ancien !== this) return false;', '    if (!interrompre && ((ancien && ancien !== this) || (!ancien && (this.engine.speaking || this.engine.pending)))) return false;'],
  ['(this.engine.getVoices?.() ?? []).find(v => v.voiceURI === this.voice)', 'voixDuMoteur(this.engine).find(v => v.voiceURI === this.voice)'],
  ['    const u = new this.Utterance(this.parts[chunkIndex]);', `    let u;
    try {
      u = new this.Utterance(this.parts[chunkIndex]);
    } catch {
      this.active = false;
      if (proprietaires.get(this.engine) === this) proprietaires.delete(this.engine);
      this.onStatus("Audio interrompu. Le moteur vocal est indisponible ; réessayez.");
      return;
    }`],
  ['const voices = this.engine.getVoices?.() ?? [];', 'const voices = voixDuMoteur(this.engine);'],
  ['(this.engine.getVoices?.() ?? []).some(v => voixCorrespondLangue(v.lang, language) && !attempted.has(v.voiceURI))','voixDuMoteur(this.engine).some(v => voixCorrespondLangue(v.lang, language) && !attempted.has(v.voiceURI))'],
  ['languesDisponibles(this.engine?.getVoices?.() ?? [], this.langue)', 'languesDisponibles(voixDuMoteur(this.engine), this.langue)'],
  ['const available = this.engine?.getVoices?.() ?? [];', 'const available = voixDuMoteur(this.engine);'],
]);
if (hash(readFileSync(resolve(root,copy),'utf8')) !== audioSHA) throw Error('Extension audio copy differs; stop.');
candidates.set(copy, candidates.get(audio));
edit('src/components/lecteur/LecteurTraduction.tsx','4296a264846a5f381a11da100d471a18ff31da4b',[
  ['import { useEffect, useMemo, useRef, useState } from "react";', 'import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";\nimport { AudioController, syntheseDisponible } from "../../../shared/lectureAudio.mjs";'],
  ['  const cache = useRef(new Map<string, string>());', `  const cache = useRef(new Map<string, string>());
  const audio = useRef<AudioController | null>(null);
  const [statutAudio, setStatutAudio] = useState("");
  const [lecture, setLecture] = useState(false);
  const audioDisponible = typeof window !== "undefined" && syntheseDisponible(window);`],
  ['  const prose = parties.some(p => !p.proteger && p.texte.trim());', `  const prose = parties.some(p => !p.proteger && p.texte.trim());
  // Stop only this translation's controller when the page/target changes.
  useLayoutEffect(() => {
    setLecture(false);
    setStatutAudio("");
    return () => { audio.current?.stop(); };
  }, [cle, actif]);

  function lireTraduction() {
    if (!audioDisponible || !visible?.texte) return;
    audio.current ??= new AudioController(
      message => { setStatutAudio(message); setLecture(Boolean(audio.current?.active)); },
      () => { setLecture(false); setStatutAudio("Lecture terminée."); },
      { continuite: true },
    );
    audio.current.setLanguage(cible);
    setStatutAudio("");
    const ok = audio.current.start(visible.texte, 0, { interrompre: false });
    setLecture(audio.current.active);
    if (!ok) setStatutAudio("Arrêtez l'autre lecture avant d'écouter la traduction.");
  }`],
  ['          <button type="button" className={bouton} onClick={() => {\n            const url = URL.createObjectURL', `          {audioDisponible && <div className="flex flex-wrap gap-2">
            <button type="button" className={bouton} onClick={lireTraduction}>Écouter la traduction</button>
            {lecture && <button type="button" className={bouton} onClick={() => { audio.current?.stop(); setLecture(false); setStatutAudio("Lecture arrêtée."); }}>Arrêter la traduction audio</button>}
          </div>}
          {statutAudio && <p role="status" className="text-xs">{statutAudio}</p>}
          <button type="button" className={bouton} onClick={() => {
            const url = URL.createObjectURL`],
]);
edit('src/components/laura/LauraChoix.tsx','9ee4f9cbbe07ab991eab83a6265455fd4a8c3f3e',[
  ['import { searchIndex } from "@/navigation/pageIndex";', 'import { searchIndex } from "@/navigation/pageIndex";\nimport { estRoutePubliquePro } from "../../../shared/proAccessPolicy";'],
  ['type Choix = "en-ligne" | "terminal" | "instagram";', 'type Choix = "en-ligne" | "local" | "terminal" | "instagram";'],
  ['  { id: "en-ligne", libelle: "En ligne", Icone: Globe },', '  { id: "en-ligne", libelle: "En ligne", Icone: Globe },\n  { id: "local", libelle: "Aide locale", Icone: TerminalSquare },'],
  ['Choisissez comment : dans le navigateur, dans votre terminal ou sur Instagram.', 'Assistant IA identifié : chat en ligne, recherche locale sans IA, terminal ou Instagram.'],
  [' : choix === "terminal" ? <LauraTerminal /> : <LauraInstagram />}', ' : choix === "local" ? <LauraLocale key={location.key} brouillon={brouillon} /> : choix === "terminal" ? <LauraTerminal /> : <LauraInstagram />}'],
  ['      </div>\n    </section>\n  );\n}\n\nfunction InvitationLaura()', '      </div>\n      <p className="mt-3 text-xs"><Link to="/support" className="inline-flex min-h-11 items-center underline">Ressources d’aide et de soutien, sans IA ni abonnement</Link></p>\n    </section>\n  );\n}\n\nfunction InvitationLaura()'],
  ['pour parler à Laura en ligne, ou choisissez le terminal ou Instagram sans compte.', 'pour parler à Laura en ligne, ou utilisez l’aide locale, le terminal ou Instagram sans compte TechAndStream.'],
  ['function LauraEnLigne({ brouillon, navigation }:', `function suggestionsLaura(question: string | undefined, publiques = false) {
  if (!question?.trim()) return [];
  return searchIndex(question).filter(page =>
    page.category !== "Admin" && page.category !== "Compte" &&
    page.path.startsWith("/") && !page.path.startsWith("//") &&
    (!publiques || estRoutePubliquePro(page.path.split(/[?#]/)[0]))
  ).slice(0, 3);
}

function LauraSuggestions({ suggestions }: { suggestions: ReturnType<typeof suggestionsLaura> }) {
  if (!suggestions.length) return null;
  return <nav aria-label="Pages liées à votre question" className="text-sm">
    <p className="font-semibold">Pages liées à votre question</p>
    <ul className="flex flex-wrap gap-x-3">{suggestions.map(page => <li key={page.id}>
      {page.external ? <a href={page.path} className="inline-flex min-h-11 items-center underline">{page.title}</a> : <Link to={page.path} className="inline-flex min-h-11 items-center underline">{page.title}</Link>}
    </li>)}</ul>
  </nav>;
}

function LauraLocale({ brouillon }: { brouillon: string }) {
  const [saisie, setSaisie] = useState(brouillon);
  const [question, setQuestion] = useState("");
  const suggestions = useMemo(() => suggestionsLaura(question, true), [question]);
  return <div className="space-y-2 text-sm">
    <p>Recherche dans l’index déjà chargé sur cet appareil. Aucun appel IA, aucun compte, aucun envoi de la question. Les pages de destination peuvent nécessiter une connexion.</p>
    <form onSubmit={e => { e.preventDefault(); e.stopPropagation(); setQuestion(saisie.trim()); }} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex-1">Rechercher une page
        <input value={saisie} onChange={e => setSaisie(e.target.value.slice(0, MAX_CARACTERES))} maxLength={MAX_CARACTERES} className="block min-h-11 w-full rounded border border-border bg-background px-2" />
      </label>
      <button type="submit" disabled={!saisie.trim()} className="min-h-11 rounded border border-border px-3">Rechercher localement</button>
    </form>
    <div aria-live="polite">{question && (suggestions.length ? <LauraSuggestions suggestions={suggestions} /> : <p>Aucune page publique correspondante.</p>)}</div>
    <nav aria-label="Aide et contribution" className="flex flex-wrap gap-3">
      <Link to="/lecteur" className="underline">Lecteur</Link>
      <Link to="/support" className="underline">Support</Link>
      <a href={LIEN_DEPOT_LAURA} className="underline" rel="noopener noreferrer" target="_blank">Code source GitHub</a>
      <a href="https://www.reddit.com/search/?q=TechAndStream" className="underline" rel="noopener noreferrer" target="_blank">Recherche Reddit</a>
    </nav>
  </div>;
}

function LauraEnLigne({ brouillon, navigation }:`],
  ['  const suggestions = useMemo(() => question ? searchIndex(question)\n    .filter((page) => page.category !== "Admin" && page.category !== "Compte" && page.path.startsWith("/") && !page.path.startsWith("//"))\n    .slice(0, 3) : [], [question]);', '  const suggestions = useMemo(() => suggestionsLaura(question), [question]);'],
  [`      {suggestions.length > 0 && (
        <nav aria-label="Pages liées à votre question" className="text-sm">
          <p className="font-semibold">Pages liées à votre question</p>
          <ul className="flex flex-wrap gap-x-3">
            {suggestions.map((page) => (
              <li key={page.id}>
                {page.external
                  ? <a href={page.path} className="inline-flex min-h-11 items-center underline">{page.title}</a>
                  : <Link to={page.path} className="inline-flex min-h-11 items-center underline">{page.title}</Link>
                }
              </li>
            ))}
          </ul>
        </nav>
      )}`, '      <LauraSuggestions suggestions={suggestions} />'],
]);
edit('src/data/murProVagues.ts','f032cd097a6196f9e7e7a72258cca9c69ad2f8c5',[
  ['  ...PRO_PAGES.map((p) => ({', `  {
    id: "page-chabbat-guide",
    titre: "Chabbat et Havdala · guide libre",
    texte: "Calendrier, textes en hébreu et traduction, préparation à votre rythme. Accessible sans abonnement ni chrono.",
    href: "/chabbat",
    externe: false,
    badge: "Guide libre",
  },
  ...PRO_PAGES.map((p) => ({`],
]);
edit('src/pages/ChabbatHavdalaPage.tsx','08881299c2a0bdaea35a889710b076dbdd7a3bc3',[
  ['      <ChabbatGuide />', `      <ChabbatGuide />
      <aside className="rounded-lg border border-border p-3 text-sm" aria-label="Avantages facultatifs du site">
        <p>Le guide, ses textes et son calendrier restent libres. L'abonnement Pro est facultatif et concerne les outils et avantages du site.</p>
        <Link to="/pro" className="inline-flex min-h-11 items-center underline">Découvrir les avantages Pro</Link>
      </aside>`],
]);
const testsPath = 'scripts/test-tts-resilience-next-gain.test.mjs';
if (existsSync(resolve(root, testsPath))) throw Error('Regression file already exists.');
const tests = `import test from "node:test";
import assert from "node:assert/strict";
import { AudioController, detecterLangueTexte } from "../shared/lectureAudio.mjs";
function setup(Utterance=class{constructor(t){this.text=t;}}){
  const spoken=[],statuses=[];let cancels=0;
  const voices=[{voiceURI:"he",lang:"he-IL",localService:true},{voiceURI:"la",lang:"la",localService:true},{voiceURI:"fr",lang:"fr-FR",localService:true}];
  const engine={getVoices:()=>voices,speak:u=>spoken.push(u),cancel:()=>{cancels++;}};
  const audio=new AudioController(s=>statuses.push(s),()=>{},{engine,Utterance,continuite:true});
  return {audio,spoken,statuses,engine,voices,cancels:()=>cancels};
}
test("constructor recovery releases ownership and allows retry",()=>{
  let fail=true;const x=setup(class{constructor(t){if(fail)throw Error("unavailable");this.text=t;}});
  x.audio.start("שלום עולם");assert.equal(x.audio.active,false);assert.match(x.statuses.at(-1),/^Audio interrompu/);
  fail=false;const b=new AudioController(null,null,{engine:x.engine,Utterance:class{constructor(t){this.text=t;}}});
  assert.equal(b.start("שלום עולם",0,{interrompre:false}),true);assert.equal(x.spoken[0].lang,"he-IL");
});
test("enumeration failure keeps explicit language and can recover",()=>{
  const x=setup();x.engine.getVoices=()=>{throw Error("unavailable");};assert.deepEqual(x.audio.voix(),[]);
  x.audio.setLanguage("la");x.audio.start("Pater noster");assert.equal(x.spoken[0].lang,"la");
  x.audio.stop();x.engine.getVoices=()=>x.voices;x.audio.start("Pater noster");assert.equal(x.spoken[1].voice.voiceURI,"la");
});
test("automatic reply leaves an external speaking or pending queue intact",()=>{
  const x=setup();x.engine.speaking=true;assert.equal(x.audio.start("Bonjour.",0,{interrompre:false}),false);
  x.engine.speaking=false;x.engine.pending=true;assert.equal(x.audio.start("Bonjour.",0,{interrompre:false}),false);
  assert.equal(x.cancels(),0);assert.equal(x.spoken.length,0);
});
test("Hebrew and Latin locale fixtures",()=>{
  assert.equal(detecterLangueTexte("שלום עולם!"),"he-IL");assert.equal(detecterLangueTexte("Pater noster, gratia plena."),"la");
  const x=setup();x.audio.setLanguage("la");x.audio.start("Pater noster, gratia plena.");assert.equal(x.spoken[0].voice.voiceURI,"la");
});
test("existing reader ownership and stale callback",()=>{
  const x=setup();x.audio.start("Bonjour.");const previous=x.spoken[0];
  const b=new AudioController(null,null,{engine:x.engine,Utterance:class{constructor(t){this.text=t;}}});
  assert.equal(b.start("שלום עולם",0,{interrompre:false}),false);x.audio.stop();
  assert.equal(b.start("שלום עולם",0,{interrompre:false}),true);previous.onend();assert.equal(x.spoken.length,2);
});
`;
candidates.set(testsPath, tests);
// Chabbat: extend the same candidate in memory, never patch it twice on disk.
const nouvelles = new Set([testsPath]);
function modifierCandidat(path, pairs) {
  let value = candidates.get(path);
  if (value === undefined) throw Error(`Missing candidate: ${path}`);
  for (const [from,to] of pairs) {
    if (value.split(from).length !== 2) throw Error(`Non-unique candidate anchor: ${path}: ${from.slice(0,100)}`);
    value = value.replace(from,to);
  }
  candidates.set(path,value);
}
function ajouter(path, value) {
  if (existsSync(resolve(root,path))) throw Error(`New file already exists: ${path}`);
  nouvelles.add(path);
  candidates.set(path,value);
}
modifierCandidat('src/components/laura/LauraChoix.tsx', [
  ['export function LauraChoix() {', 'export function LauraChoix({ brouillonInitial, dansDialogue = false }: { brouillonInitial?: string; dansDialogue?: boolean } = {}) {'],
  ['  const brouillon = location.hash === "#laura" && typeof location.state?.brouillonLaura === "string"\n    ? location.state.brouillonLaura.slice(0, MAX_CARACTERES)\n    : "";','  const brouillon = (brouillonInitial ?? (location.hash === "#laura" && typeof location.state?.brouillonLaura === "string"\n    ? location.state.brouillonLaura : "")).slice(0, MAX_CARACTERES);'],
  ['  const [choix, setChoix] = useState<Choix>("en-ligne");','  const [choix, setChoix] = useState<Choix>(dansDialogue ? "local" : "en-ligne");'],
  ['    if (location.hash !== "#laura") return;', '    if (dansDialogue || location.hash !== "#laura") return;'],
  ['  }, [location.key, location.hash]);', '  }, [dansDialogue, location.key, location.hash]);'],
]);
edit('src/components/laura/LauraLecteur.tsx','5ed6b2a08113b7c28bcff3fceaeb61ef792e1fd2',[
  ['import { lazy, Suspense, useState } from "react";', 'import { lazy, Suspense, useEffect, useState } from "react";\nimport { useLocation } from "react-router-dom";\nimport { MAX_CARACTERES } from "@/lib/lauraEnLigne";'],
  ['export function LauraLecteur() {\n  const [ouvert, setOuvert] = useState(false);', `/** Canonical public reader entry used by the browser extension, without query or document. */
export const LAURA_READER_HASH = "#laura";
export function LauraLecteur({ query = "", ouvrirDepuisLien = false, libelle = false }: { query?: string; ouvrirDepuisLien?: boolean; libelle?: boolean } = {}) {
  const location = useLocation();
  const [ouvert, setOuvert] = useState(false);
  const [brouillon, setBrouillon] = useState("");
  useEffect(() => {
    if (ouvrirDepuisLien && location.hash === LAURA_READER_HASH) {
      setBrouillon("");
      setOuvert(true);
    }
  }, [ouvrirDepuisLien, location.key, location.hash]);
  function changerOuverture(next: boolean) {
    if (next) setBrouillon(query.trim().slice(0, MAX_CARACTERES));
    else setBrouillon("");
    setOuvert(next);
  }`],
  ['<Dialog open={ouvert} onOpenChange={setOuvert}>', '<Dialog open={ouvert} onOpenChange={changerOuverture}>'],
  ['          <LauraAvatar />', '          <LauraAvatar />{libelle && <span className="px-1 text-xs font-medium">LAURA.exe</span>}'],
  ['<DialogContent className="max-w-2xl">', '<DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto overscroll-contain">'],
  ['<DialogDescription>Votre document reste ouvert. Seuls les messages que vous envoyez sont transmis à Laura.</DialogDescription>', '<DialogDescription>Recherche locale gratuite. La page reste ouverte. Aucun document ni message n’est envoyé sans votre action.</DialogDescription>'],
  ['            <LauraChoix />', '            <LauraChoix brouillonInitial={brouillon} dansDialogue />'],
]);
edit('src/pages/LecteurDocumentPage.tsx','e8f6c47afe9ca5f0836aa711a90eb5ab5f8b191c',[
  ['          <LauraLecteur />', '          <LauraLecteur ouvrirDepuisLien />'],
  ['<form className="lecteur-import-form flex w-full min-w-0 gap-2" onSubmit={(e) => { e.preventDefault(); const u = urlRechercheWeb(saisieRecherche);', '<div className="flex w-full min-w-0 flex-wrap items-center gap-2">\n          <form className="lecteur-import-form flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); const u = urlRechercheWeb(saisieRecherche);'],
  ['            <button type="button" onClick={() => setSaisieRecherche(null)} className="min-h-11 rounded-full border border-border px-3 text-sm">Annuler</button>\n          </form>\n        )}', '            <button type="button" onClick={() => setSaisieRecherche(null)} className="min-h-11 rounded-full border border-border px-3 text-sm">Annuler</button>\n          </form>\n          <LauraLecteur query={saisieRecherche} libelle />\n          </div>\n        )}'],
]);
modifierCandidat('src/pages/ChabbatHavdalaPage.tsx',[
  ['import { ChabbatGuide } from "@/components/donation/ChabbatGuide";', 'import { ChabbatGuide } from "@/components/donation/ChabbatGuide";\nimport { ChabbatRessources } from "@/components/donation/ChabbatRessources";'],
  ['      <ChabbatGuide />', '      <ChabbatGuide />\n      <ChabbatRessources />'],
]);
const ressources = `import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getEntryById, searchIndex } from "@/navigation/pageIndex";
import { LauraLecteur } from "@/components/laura/LauraLecteur";

// Only references to the existing index; never import the museum, library or game payloads.
const SECTIONS = [
  { id: "lecteur", titre: "Lecteur gratuit", texte: "Lire et écouter ses documents, avec traduction facultative." },
  { id: "reader-extension", titre: "Extension Chrome", texte: "Lire depuis le panneau latéral du navigateur." },
  { id: "reader-museum", titre: "Musée informatique", texte: "Explorer l’histoire de l’informatique et les ateliers." },
  { id: "library", titre: "Bibliothèque · Libraría", texte: "Consulter le catalogue documentaire du site." },
  { id: "money-quest-lectures", titre: "Les Lectures", texte: "Découvrir les leçons et exercices du parcours Money Quest." },
] as const;

export function ChabbatRessources() {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const ids = useMemo(() => query.trim() ? new Set(searchIndex(query).map(page => page.id)) : null, [query]);
  const sections = SECTIONS.flatMap(section => {
    if (ids && !ids.has(section.id)) return [];
    const page = getEntryById(section.id);
    return page && page.path.startsWith("/") && !page.path.startsWith("//") ? [{ section, page }] : [];
  });
  return <section id="chabbat-ressources" aria-labelledby={inputId + "-titre"} className="space-y-3 rounded-xl border border-border p-3 sm:p-4">
    <h2 id={inputId + "-titre"} className="text-lg font-semibold">Lire, découvrir et apprendre</h2>
    <p className="text-sm text-muted-foreground">Le guide et le lecteur restent libres. Les autres destinations conservent leurs conditions d’accès. Aucun point ou avantage n’est attribué pour une visite.</p>
    <label htmlFor={inputId} className="text-sm font-medium">Rechercher dans les ressources</label>
    <div className="flex flex-wrap items-center gap-2">
      <input id={inputId} type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3" placeholder="Musée, bibliothèque, lecture…" />
      <LauraLecteur query={query} libelle />
    </div>
    <p role="status" className="text-xs text-muted-foreground">{sections.length} ressource(s)</p>
    <div className="grid gap-2 sm:grid-cols-2">
      {sections.map(({ section, page }) => <section key={section.id} id={"chabbat-" + section.id} className="min-w-0 rounded-lg border border-border p-3">
        <h3 className="font-medium">{section.titre}</h3>
        <p className="text-sm text-muted-foreground">{section.texte}</p>
        {page.external ? <a href={page.path} className="inline-flex min-h-11 items-center underline" aria-label={"Ouvrir " + section.titre}>Ouvrir</a> : <Link to={page.path} className="inline-flex min-h-11 items-center underline" aria-label={"Ouvrir " + section.titre}>Ouvrir</Link>}
      </section>)}
    </div>
    <details className="rounded-lg border border-border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Références : lecture et bien-être</summary>
      <p className="my-2">Des travaux étudient les liens entre lecture, bien-être et sommeil. Ils ne démontrent pas un effet thérapeutique de cette interface. Lire à son rythme et faire des pauses reste un choix personnel.</p>
      <ul className="space-y-2">
        <li><a href="https://pubmed.ncbi.nlm.nih.gov/41321266/" target="_blank" rel="noopener noreferrer" className="underline">Lecture plaisir et bien-être — revue réaliste</a></li>
        <li><a href="https://pubmed.ncbi.nlm.nih.gov/40226498/" target="_blank" rel="noopener noreferrer" className="underline">Lecture partagée et bien-être adulte — revue de portée</a></li>
        <li><a href="https://pubmed.ncbi.nlm.nih.gov/38533835/" target="_blank" rel="noopener noreferrer" className="underline">Médias électroniques et sommeil — revue systématique et méta-analyse</a></li>
      </ul>
      <Link to="/support" className="inline-flex min-h-11 items-center underline">Ressources de soutien sans IA</Link>
    </details>
  </section>;
}
`;
ajouter('src/components/donation/ChabbatRessources.tsx',ressources);
const extension='devPromptReader/techandstream-reader-extension/';
edit(extension+'sidepanel.html','bbcddc3db3038ff960f3e8042f1b6fa7a6fff1ab',[
  ['      <div class="quick-actions" aria-label="Import rapide">', `      <nav class="reader-help-links" aria-label="Aide gratuite du lecteur">
        <a href="https://techandstream.com/lecteur#laura" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">LAURA.exe · aide locale</a>
        <a href="https://techandstream.com/chabbat#chabbat-ressources" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Ressources</a>
      </nav>
      <div class="quick-actions" aria-label="Import rapide">`],
]);
edit(extension+'sidepanel.css','765ebdfb55ce2c0a9d4a16e270c639f6a4989646',[
  ['.player{display:flex;', '.reader-help-links{display:flex;flex-wrap:wrap;gap:4px 12px}.reader-help-links a{display:inline-flex;min-height:44px;align-items:center;color:inherit;font-size:12px;overflow-wrap:anywhere}.reader-help-links a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n.player{display:flex;'],
]);
edit('src/test/lauraEnLigne.test.tsx','b68defd571f289a3edb8d809aefdef03e745fdfe',[
  ['import { LauraSearchAction } from "@/components/laura/LauraSearchAction";', 'import { LauraSearchAction } from "@/components/laura/LauraSearchAction";\nimport { ChabbatRessources } from "@/components/donation/ChabbatRessources";\nimport { estLectureLibre } from "../../shared/proAccessPolicy";'],
  ['type Appel = { url: string; init?: RequestInit };', `describe("Chabbat et lecteur : navigation locale Laura", () => {
  beforeEach(() => { connecte = false; });
  it("conserve les cinq destinations existantes et l’accès libre du lecteur", () => {
    render(<MemoryRouter><ChabbatRessources /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Ouvrir Lecteur gratuit" })).toHaveAttribute("href", "/lecteur");
    expect(screen.getByRole("link", { name: "Ouvrir Extension Chrome" })).toHaveAttribute("href", "/extensions/reader/");
    expect(screen.getByRole("link", { name: "Ouvrir Musée informatique" })).toHaveAttribute("href", "/dev#musee-informatique");
    expect(screen.getByRole("link", { name: "Ouvrir Bibliothèque · Libraría" })).toHaveAttribute("href", "/Library.html");
    expect(screen.getByRole("link", { name: "Ouvrir Les Lectures" })).toHaveAttribute("href", "/money-quest/lectures");
    for (const route of ["/lecteur", "/chabbat", "/chabbath", "/support"]) expect(estLectureLibre(route)).toBe(true);
  });
  it("une recherche devient un brouillon local, sans requête réseau", async () => {
    const reseau = vi.spyOn(globalThis, "fetch");
    try {
      render(<MemoryRouter><ChabbatRessources /></MemoryRouter>);
      fireEvent.change(screen.getByLabelText("Rechercher dans les ressources"), { target: { value: "musée" } });
      expect(screen.getByRole("link", { name: "Ouvrir Musée informatique" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "Ouvrir l’aide Laura" }));
      expect(await screen.findByLabelText("Rechercher une page")).toHaveValue("musée");
      fireEvent.click(screen.getByRole("button", { name: "Rechercher localement" }));
      expect(reseau).not.toHaveBeenCalled();
    } finally { reseau.mockRestore(); }
  });
  it("le lien de l’extension ouvre l’aide locale sans document ni requête", async () => {
    const reseau = vi.spyOn(globalThis, "fetch");
    try {
      render(<MemoryRouter initialEntries={["/lecteur#laura"]}><LauraLecteur ouvrirDepuisLien /></MemoryRouter>);
      expect(await screen.findByLabelText("Rechercher une page")).toHaveValue("");
      expect(screen.getByRole("dialog", { name: "Assistance du lecteur" })).toBeVisible();
      expect(reseau).not.toHaveBeenCalled();
    } finally { reseau.mockRestore(); }
  });
});

type Appel = { url: string; init?: RequestInit };`],
]);

// Stage all edits in memory; refuse a dirty working tree for affected paths.
const dirty = execFileSync('git',['status','--porcelain','--',...candidates.keys()],{cwd:root,encoding:'utf8'}).trim();
if(dirty)throw Error('Affected files have local changes: '+dirty);
if(!process.argv.includes('--apply')) {console.log('Verified source hashes; would edit:\n'+[...candidates.keys()].join('\n'));process.exit(0);}
for(const [path,value] of candidates)writeFileSync(resolve(root,path),value,{encoding:'utf8',flag:nouvelles.has(path)?'wx':'w'});
console.log('Applied candidate. No commit/push performed. Run the required tests and review git diff before a draft PR.');
execFileSync('git',['diff','--check'],{cwd:root,stdio:'inherit'});
execFileSync(process.execPath,['--test',testsPath,'scripts/test-lecture-audio-dry.test.mjs','scripts/test-tts-natural.test.mjs','scripts/test-tts-continuity.test.mjs'],{cwd:root,stdio:'inherit'});
