#!/usr/bin/env node
/**
 * Genera los .FIT de prueba de `lib/actividades/fit/__fixtures__/` con el
 * codificador de `fit-file-parser` (MIT). Son ficheros FIT reales (cabecera,
 * definiciones, CRC), con los mensajes que escribe un reloj: file_id, event,
 * record (1 por segundo), lap, session y activity.
 *
 *   node scripts/generar-fixtures-fit.mjs
 *
 * Los datos son inventados pero creíbles (un rodaje en bici con series, una
 * carrera solo con pulso y ritmo, una natación en piscina y una carrera sin
 * mensaje de sesión, como dejan algunas exportaciones).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FitBaseType as T, FitEncoder } from "fit-file-parser/encoder";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "lib", "actividades", "fit", "__fixtures__");
mkdirSync(OUT, { recursive: true });

const ts = (d) => FitEncoder.toFitTimestamp(d);
const semi = (deg) => Math.round((deg * 2 ** 31) / 180);
const f = (number, size, baseType, value) => ({ number, size, baseType, value });

/** Mensajes FIT por número global. */
const M = { file_id: 0, session: 18, lap: 19, record: 20, event: 21, activity: 34 };
const SPORT = { running: 1, cycling: 2, swimming: 5 };

function fileId(enc, start) {
  enc.writeMessage(M.file_id, [
    f(0, 1, T.Enum, 4), // type = activity
    f(1, 2, T.Uint16, 1), // manufacturer = garmin
    f(2, 2, T.Uint16, 3122), // product
    f(3, 4, T.Uint32z, 123456789), // serial
    f(4, 4, T.Uint32, ts(start)), // time_created
  ], 0);
}

function event(enc, at, type) {
  // event = timer (0), event_type start (0) / stop_all (4)
  enc.writeMessage(M.event, [f(253, 4, T.Uint32, ts(at)), f(0, 1, T.Enum, 0), f(1, 1, T.Enum, type)], 1);
}

/** record: cada muestra es { t (s desde el inicio), hr?, power?, speed?, dist?, alt?, lat?, lon?, cad? } */
function records(enc, start, samples) {
  for (const s of samples) {
    const fields = [f(253, 4, T.Uint32, ts(new Date(start.getTime() + s.t * 1000)))];
    if (s.lat != null) fields.push(f(0, 4, T.Sint32, semi(s.lat)), f(1, 4, T.Sint32, semi(s.lon)));
    if (s.alt != null) fields.push(f(2, 2, T.Uint16, Math.round((s.alt + 500) * 5)));
    if (s.hr != null) fields.push(f(3, 1, T.Uint8, s.hr));
    if (s.cad != null) fields.push(f(4, 1, T.Uint8, s.cad));
    if (s.dist != null) fields.push(f(5, 4, T.Uint32, Math.round(s.dist * 100)));
    if (s.speed != null) fields.push(f(6, 2, T.Uint16, Math.round(s.speed * 1000)));
    if (s.power != null) fields.push(f(7, 2, T.Uint16, s.power));
    // Una definición local por combinación de campos (como hacen los relojes).
    enc.writeMessage(M.record, fields, 2 + (fields.length % 10));
  }
}

function summary(samples) {
  const hr = samples.map((s) => s.hr).filter((v) => v != null);
  const pw = samples.map((s) => s.power).filter((v) => v != null);
  const sp = samples.map((s) => s.speed).filter((v) => v != null);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return {
    avgHr: hr.length ? Math.round(avg(hr)) : null,
    maxHr: hr.length ? Math.max(...hr) : null,
    avgPw: pw.length ? Math.round(avg(pw)) : null,
    maxPw: pw.length ? Math.max(...pw) : null,
    avgSp: sp.length ? avg(sp) : null,
    maxSp: sp.length ? Math.max(...sp) : null,
  };
}

function lapAndSession(enc, start, seconds, distance, sport, subSport, samples, extra = {}) {
  const end = new Date(start.getTime() + seconds * 1000);
  const s = summary(samples);
  const common = [
    f(253, 4, T.Uint32, ts(end)),
    f(2, 4, T.Uint32, ts(start)),
    f(7, 4, T.Uint32, (seconds + (extra.pausa ?? 0)) * 1000), // total_elapsed_time
    f(8, 4, T.Uint32, seconds * 1000), // total_timer_time
    f(9, 4, T.Uint32, Math.round(distance * 100)), // total_distance
  ];
  enc.writeMessage(M.lap, [...common, f(25, 1, T.Enum, sport)], 12);
  const ses = [
    ...common,
    f(5, 1, T.Enum, sport),
    f(6, 1, T.Enum, subSport),
    f(11, 2, T.Uint16, extra.kcal ?? 600),
  ];
  if (s.avgHr != null) ses.push(f(16, 1, T.Uint8, s.avgHr), f(17, 1, T.Uint8, s.maxHr));
  if (s.avgPw != null) ses.push(f(20, 2, T.Uint16, s.avgPw), f(21, 2, T.Uint16, s.maxPw));
  if (s.avgSp != null) ses.push(f(14, 2, T.Uint16, Math.round(s.avgSp * 1000)), f(15, 2, T.Uint16, Math.round(s.maxSp * 1000)));
  else ses.push(f(14, 2, T.Uint16, Math.round((distance / seconds) * 1000)));
  if (extra.ascent != null) ses.push(f(22, 2, T.Uint16, extra.ascent));
  enc.writeMessage(M.session, ses, 13);
  enc.writeMessage(M.activity, [
    f(253, 4, T.Uint32, ts(end)),
    f(0, 4, T.Uint32, seconds * 1000),
    f(1, 2, T.Uint16, 1),
    f(2, 1, T.Enum, 0),
    f(3, 1, T.Enum, 26),
    f(4, 1, T.Enum, 1),
    // local_timestamp: hora de Madrid en invierno (UTC+1)
    f(5, 4, T.Uint32, ts(end) + 3600),
  ], 14);
}

// ── 1. Bici con potencia: 1 h, calentamiento, 4×5 min a 280 W, vuelta a la calma.
function bici() {
  const start = new Date("2026-12-20T09:00:00Z");
  const seconds = 3600;
  const samples = [];
  let dist = 0;
  for (let t = 0; t < seconds; t++) {
    const enSerie = t >= 900 && t < 2700 && Math.floor((t - 900) / 300) % 2 === 0;
    const power = enSerie ? 280 + ((t * 7) % 11) - 5 : 150 + ((t * 5) % 9) - 4;
    const hr = Math.round(enSerie ? 160 + ((t - 900) % 300) / 30 : 125 + Math.min(t, 600) / 60);
    const speed = enSerie ? 10.2 : 8.1;
    dist += speed;
    samples.push({
      t, power, hr, speed, dist, cad: 88,
      alt: 380 + 20 * Math.sin(t / 400),
      lat: 42.4627 + (t / seconds) * 0.05, lon: -2.4449 + Math.sin(t / 500) * 0.02,
    });
  }
  const enc = new FitEncoder();
  fileId(enc, start);
  event(enc, start, 0);
  records(enc, start, samples);
  event(enc, new Date(start.getTime() + seconds * 1000), 4);
  lapAndSession(enc, start, seconds, dist, SPORT.cycling, 0, samples, { kcal: 820, ascent: 240, pausa: 120 });
  return enc.close();
}

// ── 2. Carrera solo con pulso y ritmo: 45 min a ~5:00/km.
function carrera(conSesion = true) {
  const start = new Date("2026-12-19T17:30:00Z");
  const seconds = 2700;
  const samples = [];
  let dist = 0;
  for (let t = 0; t < seconds; t++) {
    const speed = 3.33 + Math.sin(t / 120) * 0.15;
    dist += speed;
    const hr = Math.round(135 + Math.min(t, 900) / 60 + Math.sin(t / 90) * 3);
    samples.push({ t, hr, speed, dist, cad: 86, alt: 400 + 5 * Math.sin(t / 300) });
  }
  const enc = new FitEncoder();
  fileId(enc, start);
  event(enc, start, 0);
  records(enc, start, samples);
  event(enc, new Date(start.getTime() + seconds * 1000), 4);
  if (conSesion) lapAndSession(enc, start, seconds, dist, SPORT.running, 0, samples, { kcal: 560, ascent: 30 });
  return enc.close();
}

// ── 3. Natación en piscina: 30 min, 1500 m, sin pulso (el reloj en la muñeca no lo leía).
function natacion() {
  const start = new Date("2026-12-18T07:00:00Z");
  const seconds = 1800;
  const samples = [];
  for (let t = 0; t < seconds; t += 30) samples.push({ t, dist: (t / seconds) * 1500 });
  const enc = new FitEncoder();
  fileId(enc, start);
  records(enc, start, samples);
  lapAndSession(enc, start, seconds, 1500, SPORT.swimming, 17, samples, { kcal: 380 });
  return enc.close();
}

const files = {
  "bici-potencia.fit": bici(),
  "carrera-pulso.fit": carrera(true),
  "carrera-sin-sesion.fit": carrera(false),
  "natacion-piscina.fit": natacion(),
};
for (const [name, bytes] of Object.entries(files)) {
  writeFileSync(join(OUT, name), bytes);
  console.log(name, bytes.byteLength, "bytes");
}
