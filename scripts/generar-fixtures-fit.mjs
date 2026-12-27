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
 * mensaje de sesión, como dejan algunas exportaciones; una piscina con sus
 * largos y un triatlón corto con sus transiciones, 27-dic-2026).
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
const M = { file_id: 0, session: 18, lap: 19, record: 20, event: 21, activity: 34, length: 101 };
const SPORT = { running: 1, cycling: 2, transition: 3, swimming: 5 };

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

/** El mensaje final del fichero, con la hora local (Madrid en invierno). */
function actividad(enc, end, seconds, sesiones, tipo) {
  enc.writeMessage(M.activity, [
    f(253, 4, T.Uint32, ts(end)),
    f(0, 4, T.Uint32, seconds * 1000),
    f(1, 2, T.Uint16, sesiones),
    f(2, 1, T.Enum, tipo), // 1 = auto_multi_sport
    f(3, 1, T.Enum, 26),
    f(4, 1, T.Enum, 1),
    f(5, 4, T.Uint32, ts(end) + 3600),
  ], 14);
}

// ── 4. Piscina de 25 m con sus largos: 200 libres, descanso, 100 espalda, descanso, 100 braza.
function piscinaConLargos() {
  const start = new Date("2026-12-22T07:00:00Z");
  const en = (t) => new Date(start.getTime() + t * 1000);
  const enc = new FitEncoder();
  fileId(enc, start);
  const vueltas = [
    { largos: 8, tiempo: 25, estilo: 0, brazadas: 18 },
    { descanso: 30 },
    { largos: 4, tiempo: 30, estilo: 1, brazadas: 20 },
    { descanso: 20 },
    { largos: 4, tiempo: 32, estilo: 2, brazadas: 12 },
  ];
  let t = 0;
  let indice = 0;
  let dist = 0;
  const samples = [];
  const lapsMensajes = [];
  for (const v of vueltas) {
    const desde = t;
    const cuantos = v.descanso ? 1 : v.largos;
    for (let k = 0; k < cuantos; k++) {
      const dura = v.descanso ?? v.tiempo;
      const campos = [
        f(253, 4, T.Uint32, ts(en(t + dura))),
        f(254, 2, T.Uint16, indice++),
        f(2, 4, T.Uint32, ts(en(t))),
        f(3, 4, T.Uint32, dura * 1000),
        f(4, 4, T.Uint32, dura * 1000),
        f(12, 1, T.Enum, v.descanso ? 0 : 1),
      ];
      if (!v.descanso) campos.push(f(5, 2, T.Uint16, v.brazadas + (k % 2)), f(7, 1, T.Enum, v.estilo));
      enc.writeMessage(M.length, campos, v.descanso ? 10 : 11);
      t += dura;
      if (!v.descanso) dist += 25;
      samples.push({ t, dist, hr: 120 + (indice % 12) });
    }
    lapsMensajes.push([
      f(253, 4, T.Uint32, ts(en(t))),
      f(2, 4, T.Uint32, ts(en(desde))),
      f(7, 4, T.Uint32, (t - desde) * 1000),
      f(8, 4, T.Uint32, (t - desde) * 1000),
      f(9, 4, T.Uint32, (v.descanso ? 0 : v.largos * 25) * 100),
      f(25, 1, T.Enum, SPORT.swimming),
    ]);
  }
  records(enc, start, samples);
  for (const l of lapsMensajes) enc.writeMessage(M.lap, l, 12);
  enc.writeMessage(M.session, [
    f(253, 4, T.Uint32, ts(en(t))),
    f(2, 4, T.Uint32, ts(start)),
    f(5, 1, T.Enum, SPORT.swimming),
    f(6, 1, T.Enum, 17), // lap_swimming
    f(7, 4, T.Uint32, t * 1000),
    f(8, 4, T.Uint32, t * 1000),
    f(9, 4, T.Uint32, dist * 100),
    f(11, 2, T.Uint16, 95),
    f(44, 2, T.Uint16, 2500), // pool_length = 25 m
  ], 13);
  actividad(enc, en(t), t, 1, 0);
  return enc.close();
}

// ── 5. Triatlón corto en UN fichero: 5 min de aguas abiertas, T1, 12 min de bici, T2, 8 min a pie.
function triatlon() {
  const start = new Date("2026-12-13T09:00:00Z");
  const en = (t) => new Date(start.getTime() + t * 1000);
  const tramos = [
    { sport: SPORT.swimming, sub: 18, dura: 300, v: 1.2, hr: 140 },
    { sport: SPORT.transition, sub: 0, dura: 95, v: 1.5, hr: 145 },
    { sport: SPORT.cycling, sub: 0, dura: 720, v: 9.5, hr: 152, w: 215 },
    { sport: SPORT.transition, sub: 0, dura: 60, v: 1.4, hr: 150 },
    { sport: SPORT.running, sub: 0, dura: 480, v: 3.9, hr: 164 },
  ];
  const enc = new FitEncoder();
  fileId(enc, start);
  event(enc, start, 0);
  let t = 0;
  let total = 0; // la distancia sigue contando de un deporte al siguiente
  let lat = 42.45;
  let lon = -2.45;
  const finales = [];
  for (const x of tramos) {
    const samples = [];
    const desde = total;
    for (let k = 0; k < x.dura; k++) {
      total += x.v;
      lat += (x.v / 111320) * Math.cos(k / 200);
      lon += (x.v / 82000) * Math.sin(k / 200);
      samples.push({ t: t + k, hr: x.hr + (k % 5), speed: x.v, dist: total, alt: 380 + 4 * Math.sin(k / 80), lat, lon, ...(x.w ? { power: x.w + (k % 7), cad: 90 } : {}) });
    }
    records(enc, start, samples);
    finales.push({ x, desde: t, dist: total - desde, s: summary(samples) });
    t += x.dura;
  }
  event(enc, en(t), 4);
  for (const { x, desde, dist, s } of finales) {
    const comunes = [
      f(253, 4, T.Uint32, ts(en(desde + x.dura))),
      f(2, 4, T.Uint32, ts(en(desde))),
      f(7, 4, T.Uint32, x.dura * 1000),
      f(8, 4, T.Uint32, x.dura * 1000),
      f(9, 4, T.Uint32, Math.round(dist * 100)),
    ];
    enc.writeMessage(M.lap, [...comunes, f(25, 1, T.Enum, x.sport)], 12);
    const ses = [...comunes, f(5, 1, T.Enum, x.sport), f(6, 1, T.Enum, x.sub), f(16, 1, T.Uint8, s.avgHr), f(17, 1, T.Uint8, s.maxHr)];
    if (s.avgPw != null) ses.push(f(20, 2, T.Uint16, s.avgPw), f(21, 2, T.Uint16, s.maxPw));
    enc.writeMessage(M.session, ses, s.avgPw != null ? 13 : 15);
  }
  actividad(enc, en(t), t, tramos.length, 1);
  return enc.close();
}

const files = {
  "bici-potencia.fit": bici(),
  "carrera-pulso.fit": carrera(true),
  "carrera-sin-sesion.fit": carrera(false),
  "natacion-piscina.fit": natacion(),
  "piscina-largos.fit": piscinaConLargos(),
  "triatlon.fit": triatlon(),
};
for (const [name, bytes] of Object.entries(files)) {
  writeFileSync(join(OUT, name), bytes);
  console.log(name, bytes.byteLength, "bytes");
}
