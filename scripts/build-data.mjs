#!/usr/bin/env node
/*
 * In Memoriam – Datenaufbereitung
 *
 * Holt die Daten (UCDP-API, ACLED-API oder eine lokale Datei), filtert die zivilen Opfer,
 * berechnet die komplette Anordnung der Punkte und schreibt kompakte Dateien nach <out>:
 *   meta.json   Ereignisse, Wolken, Kennzahlen
 *   pos.bin     Positionen (Int16, mit Maßstab aus meta.json)
 *   time.bin    Zeitwert je Punkt (0–65535)
 *   idx.bin     Ereignis-Index je Punkt
 *
 * Aufrufe:
 *   UCDP_TOKEN=… node scripts/build-data.mjs                 # UCDP-API (Standard)
 *   node scripts/build-data.mjs --csv ged.csv                # lokale UCDP- oder ACLED-CSV
 *   node scripts/build-data.mjs --json ged.json              # lokale UCDP-API-JSON
 *   ACLED_EMAIL=… ACLED_PASSWORD=… node scripts/build-data.mjs --source acled   (experimentell)
 *
 * Optionen (Argument oder Umgebungsvariable):
 *   --out <dir>            OUT_DIR            Zielordner (Standard: data)
 *   --from <jahr>          FROM_YEAR          erstes Jahr (Standard: 2020, alle: 1989)
 *   --to <jahr>            TO_YEAR            letztes Jahr
 *   --mode victim|event    MODE               1 Punkt = 1 Opfer (Standard) oder 1 Ereignis
 *   --cap <zahl>           CAP                Höchstzahl Punkte (Standard 2 000 000, älteste fallen weg)
 *   --label <text>         LABEL              Quellenbezeichnung überschreiben
 *                          UCDP_GED_VERSION   z. B. 25.1 (sonst automatisch erkannt)
 *                          UCDP_CANDIDATE_VERSIONS  z. B. 26.0.1,26.0.2 (sonst automatisch erkannt)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const core = require(path.join(here, '..', 'src', 'layout-core.js'));
globalThis.__report = (m) => { if (m.type === 'phase') log(m.text); };

const args = process.argv.slice(2);
const arg = (k, env, def) => { const i = args.indexOf('--' + k); if (i >= 0) return args[i + 1]; return process.env[env] ?? def; };
const OUT = arg('out', 'OUT_DIR', 'data');
// Standard ab 2020 (zeitgenössische Konflikte); für alle Jahre FROM_YEAR=1989 setzen
const FROM = +arg('from', 'FROM_YEAR', 0) || 2020;
const TO = +arg('to', 'TO_YEAR', 0) || 0;
const MODE = arg('mode', 'MODE', 'victim');
const CAP = +arg('cap', 'CAP', 2000000) || 2000000;
const LABEL = arg('label', 'LABEL', '');
const CSV = arg('csv', 'INPUT_CSV', '');
const JSONF = arg('json', 'INPUT_JSON', '');
const SOURCE = arg('source', 'SOURCE', 'ucdp');
const UCDP = process.env.UCDP_API_BASE || 'https://ucdpapi.pcr.uu.se/api';
const PAR = Math.max(1, +(process.env.UCDP_PARALLEL || 2));
const DL = process.env.UCDP_DOWNLOAD_BASE || 'https://ucdp.uu.se/downloads/ged';

function log(...a) { console.log('[in-memoriam]', ...a); }
function fail(msg) { console.error('\n[in-memoriam] FEHLER: ' + msg + '\n'); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, headers = {}, tries = 4) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(90000) });
      if (r.status === 404) return { notFound: true };
      if (r.status === 401 || r.status === 403) fail(`Zugriff verweigert (${r.status}) bei ${url.split('?')[0]}. Ist das Token korrekt?`);
      if (r.status === 429) { const ra = +(r.headers.get('retry-after') || 0); const w = Math.max(ra * 1000, 15000 * t); log(`UCDP bremst (HTTP 429), warte ${Math.round(w / 1000)} s …`); await sleep(w); if (t >= tries + 4) throw new Error('HTTP 429'); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (t >= tries) throw e;
      log(`Anfrage fehlgeschlagen (${e.message}), neuer Versuch in ${t * 3}s …`);
      await sleep(t * 3000);
    }
  }
}

/* ---------- UCDP ---------- */
async function ucdpProbe(version, token) {
  const j = await getJSON(`${UCDP}/gedevents/${version}?pagesize=1`, { 'x-ucdp-access-token': token });
  return !j.notFound && (j.TotalCount || 0) > 0 ? j.TotalCount : 0;
}
async function ucdpAll(version, token) {
  // erste Seite holen, dann die restlichen Seiten parallel (UCDP liefert spätere Seiten langsam)
  let url = `${UCDP}/gedevents/${version}?pagesize=1000`;
  if (FROM) url += `&StartDate=${FROM}-01-01`;
  if (TO) url += `&EndDate=${TO}-12-31`;
  const H = { 'x-ucdp-access-token': token };
  const first = await getJSON(url, H);
  if (first.notFound) return [];
  const pages = first.TotalPages || 1, out = new Array(pages);
  out[0] = first.Result || [];
  if (pages > 1 && first.NextPageUrl) {
    const tpl = new URL(first.NextPageUrl);
    const startPage = +(tpl.searchParams.get('page') ?? 1);
    const todo = []; for (let i = 1; i < pages; i++) todo.push(i);
    let done = 1;
    const worker = async () => {
      while (todo.length) {
        const i = todo.shift(), u = new URL(tpl);
        u.searchParams.set('page', String(startPage - 1 + i));
        const j = await getJSON(u.toString(), H, 6);
        out[i] = j.Result || [];
        done++;
        if (done % 25 === 0 || done === pages) log(`  ${version}: ${done}/${pages} Seiten`);
      }
    };
    await Promise.all(Array.from({ length: Math.min(PAR, pages - 1) }, worker));
  }
  const rows = out.flat();
  log(`  ${version}: ${rows.length} Ereignisse (gemeldet: ${first.TotalCount ?? '?'})`);
  return rows;
}
async function gedFromDownload(version) {
  // ganzer Jahresdatensatz als eine ZIP-Datei mit CSV (viel schneller als hunderte API-Seiten)
  const url = `${DL}/ged${version.replace('.', '')}-csv.zip`;
  log(`Lade ${url} …`);
  const r = await fetch(url, { signal: AbortSignal.timeout(600000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ged-'));
  const zip = path.join(dir, 'ged.zip');
  fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
  execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? find(path.join(d, e.name)) : (/\.csv$/i.test(e.name) ? [path.join(d, e.name)] : []));
  const csv = find(dir)[0];
  if (!csv) throw new Error('keine CSV in der ZIP-Datei');
  const { header, list } = await fromCSV(csv);
  log(`GED ${version} aus CSV: ${list.length} Ereignisse`);
  return { header, list };
}

async function fromUCDP() {
  const token = process.env.UCDP_TOKEN;
  if (!token) { log('UCDP_TOKEN fehlt (noch). Es werden keine Daten erzeugt, die Seite läuft im Testmodus. Token als Secret anlegen, siehe README.'); process.exit(0); }
  const yy = new Date().getUTCFullYear() % 100;
  let ged = process.env.UCDP_GED_VERSION;
  if (!ged) {
    for (let y = yy; y >= yy - 4 && !ged; y--) { const v = `${y}.1`; if (await ucdpProbe(v, token)) ged = v; }
    if (!ged) fail('Keine UCDP-GED-Version gefunden. Setze UCDP_GED_VERSION, z. B. 25.1.');
  }
  let header, list;
  try { ({ header, list } = await gedFromDownload(ged)); }
  catch (e) {
    log(`Download nicht möglich (${e.message}), lade stattdessen über die API …`);
    const rows = await ucdpAll(ged, token);
    header = Object.keys(rows[0] || {}); list = rows.map((o) => header.map((k) => o[k]));
  }
  const H = header.map((h) => String(h).replace(/^\uFEFF/, '').trim().toLowerCase());
  const iId = H.indexOf('id'), iDate = H.indexOf('date_start');
  if (FROM || TO) list = list.filter((r) => { const y = +String(r[iDate]).slice(0, 4); return !((FROM && y < FROM) || (TO && y > TO)); });
  let maxDate = '';
  for (const r of list) if (String(r[iDate]) > maxDate) maxDate = String(r[iDate]);
  log(`GED: ${list.length} Ereignisse bis ${maxDate.slice(0, 10)}`);

  // Candidate-Datensätze (monatlich, vorläufig) für die Zeit nach dem letzten GED-Stand
  let cands = (process.env.UCDP_CANDIDATE_VERSIONS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!cands.length) {
    const gy = +maxDate.slice(2, 4) || yy - 1;
    for (let y = gy + 1; y <= yy; y++) for (let m = 1; m <= 12; m++) { const v = `${y}.0.${m}`; if (await ucdpProbe(v, token)) cands.push(v); }
  }
  const seen = new Set(list.map((r) => String(r[iId])));
  let added = 0;
  for (const v of cands) {
    for (const o of await ucdpAll(v, token)) {
      const lo = Object.fromEntries(Object.entries(o).map(([k, val]) => [k.toLowerCase(), val]));
      if (seen.has(String(lo.id)) || String(lo.date_start) <= maxDate) continue;
      seen.add(String(lo.id)); list.push(H.map((k) => lo[k] ?? '')); added++;
    }
  }
  if (cands.length) log(`Candidate: ${added} zusätzliche Ereignisse aus ${cands.join(', ')}`);
  return { header, list, label: 'UCDP GED ' + ged + (cands.length ? ' + Candidate' : ''), version: ged, candidates: cands };
}

/* ---------- ACLED (experimentell) ---------- */
async function fromACLED() {
  const email = process.env.ACLED_EMAIL, pw = process.env.ACLED_PASSWORD;
  if (!email || !pw) fail('ACLED_EMAIL und ACLED_PASSWORD fehlen.');
  const tr = await fetch('https://acleddata.com/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: email, password: pw, grant_type: 'password', client_id: 'acled' }),
  });
  if (!tr.ok) fail('ACLED-Anmeldung fehlgeschlagen (HTTP ' + tr.status + ').');
  const token = (await tr.json()).access_token;
  const rows = [], limit = 5000;
  for (let page = 1; ; page++) {
    let url = `https://acleddata.com/api/acled/read?_format=json&limit=${limit}&page=${page}&event_type=${encodeURIComponent('Violence against civilians')}`;
    if (FROM || TO) url += `&year=${FROM || 1997}|${TO || new Date().getUTCFullYear()}&year_where=BETWEEN`;
    const j = await getJSON(url, { authorization: 'Bearer ' + token });
    const d = j.data || [];
    rows.push(...d);
    log(`  ACLED Seite ${page}: ${rows.length} Ereignisse`);
    if (d.length < limit) break;
  }
  return { rows, label: 'ACLED' };
}

/* ---------- lokale Dateien ---------- */
async function fromCSV(file) {
  const blob = await fs.openAsBlob(file);
  const out = [];
  let header = null;
  await core.readCSV(blob, (r) => { if (!header) header = r; else out.push(r); });
  return { header, list: out, label: '' };
}

/* ---------- Ablauf ---------- */
async function main() {
  let header, list, label = '', extra = {};
  if (CSV) { log('Lese CSV', CSV); ({ header, list } = await fromCSV(CSV)); }
  else {
    let rows;
    if (JSONF) { log('Lese JSON', JSONF); const j = JSON.parse(fs.readFileSync(JSONF, 'utf8')); rows = Array.isArray(j) ? j : (j.Result || j.data || []); }
    else if (SOURCE === 'acled') ({ rows, label } = await fromACLED());
    else { const u = await fromUCDP(); header = u.header; list = u.list; label = u.label; extra = { version: u.version, candidates: u.candidates }; }
    if (!header) { if (!rows || !rows.length) fail('Keine Einträge erhalten.'); header = Object.keys(rows[0]); list = rows.map((o) => header.map((k) => o[k])); }
  }
  const map = core.mapper(header);
  if (!map) fail('Unbekanntes Format. Erwartet werden Spalten von UCDP GED oder ACLED.');
  const ev = [];
  for (const r of list) { const e = map.map(r); if (e) ev.push(e); }
  const evs = core.filterYears(ev, FROM, TO);
  log(`${list.length} Zeilen, ${evs.length} Ereignisse mit zivilen Opfern`);
  const t0 = Date.now();
  const { msg: m } = core.buildFromEvents(evs, { mode: MODE, cap: CAP, label: LABEL || label || map.label, rows: list.length });
  log(`${m.total} Punkte in ${m.cl.names.length} Wolken angeordnet (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  writeOut(m, extra);
}

function intern(arr) { const dict = [], ix = new Map(), out = new Array(arr.length); arr.forEach((v, i) => { v = v ?? ''; let k = ix.get(v); if (k === undefined) { k = dict.length; dict.push(v); ix.set(v, k); } out[i] = k; }); return { dict, ix: out }; }

function writeOut(m, extra) {
  fs.mkdirSync(OUT, { recursive: true });
  let mx = 0; for (const v of m.P) { const a = Math.abs(v); if (a > mx) mx = a; }
  const scale = (mx || 1) / 32000;
  const pos = new Int16Array(m.P.length); for (let i = 0; i < m.P.length; i++) pos[i] = Math.round(m.P[i] / scale);
  const tim = new Uint16Array(m.T.length); for (let i = 0; i < m.T.length; i++) tim[i] = Math.round(Math.min(1, Math.max(0, m.T[i])) * 65535);
  fs.writeFileSync(path.join(OUT, 'pos.bin'), Buffer.from(pos.buffer));
  fs.writeFileSync(path.join(OUT, 'time.bin'), Buffer.from(tim.buffer));
  fs.writeFileSync(path.join(OUT, 'idx.bin'), Buffer.from(m.idx.buffer));
  const co = intern(m.cos), cf = intern(m.cfs), sr = intern(m.srcs);
  const meta = {
    format: 1, updated: new Date().toISOString(), label: m.label, per: m.per, total: m.total, events: m.events, cut: m.cut, rows: m.rows,
    y0: m.y0, y1: m.y1, R: m.R, scale, ...extra,
    cl: { names: m.cl.names, counts: Array.from(m.cl.counts), cen: Array.from(m.cl.cen, (v) => +v.toFixed(2)), rs: Array.from(m.cl.rs, (v) => +v.toFixed(2)) },
    ev: { starts: Array.from(m.starts), counts: Array.from(m.counts), ids: m.ids.map((v) => String(v ?? '')), dates: m.dates, pls: m.pls.map((v) => v ?? ''),
          co: co.ix, coDict: co.dict, cf: cf.ix, cfDict: cf.dict, src: sr.ix, srcDict: sr.dict },
  };
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));
  const size = (f) => (fs.statSync(path.join(OUT, f)).size / 1048576).toFixed(1) + ' MB';
  log(`Geschrieben nach ${OUT}: meta.json ${size('meta.json')}, pos.bin ${size('pos.bin')}, time.bin ${size('time.bin')}, idx.bin ${size('idx.bin')}`);
}

main().catch((e) => fail(e.stack || e.message));
