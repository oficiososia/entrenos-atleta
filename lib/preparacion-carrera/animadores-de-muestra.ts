/**
 * LA PÁGINA PARA QUIEN TE ANIMA, DE MUESTRA: lo que devolvería
 * `informe_carrera_animadores_ver` para un atleta INVENTADO (Valencia 2026, oleada 8,
 * unas 4 h; y un 70.3 sin ritmo), para mirar la página en local sin base ni ficha
 * (`/animar/muestra`, `/animar/muestra-triatlon`). La logística es la oficial del
 * catálogo (la de su ficha); los mapas los lee la página del catálogo como siempre.
 *
 * Solo con `ANIMAR_DE_MUESTRA=1` y NUNCA en producción de Vercel
 * (`VERCEL_ENV=production`): si no, `null` y la página da 404. Puro.
 */
import { horaMas } from "./reglas";

const URL_GUIA = "https://www.valenciaciudaddelrunning.com/en/marathon/race-guide/";

function pasos(salida: string, km: number, rapido: number, lento: number) {
  const puntos: Array<[number, "km" | "media" | "meta"]> = [];
  for (let k = 5; k < km - 0.05; k += 5) puntos.push([k, "km"]);
  puntos.push([Math.round((km / 2) * 10) / 10, "media"], [Math.round(km * 10) / 10, "meta"]);
  return puntos
    .sort(([a], [b]) => a - b)
    .map(([k, tipo]) => {
      const f = tipo === "meta" ? 1 : k / km;
      const t = { rapido: Math.round(rapido * f), lento: Math.round(lento * f) };
      const desde = horaMas(salida, t.rapido);
      const hasta = horaMas(salida, t.lento);
      return { km: k, tipo, tiempo_s: t, hora: desde && hasta ? { desde, hasta } : null };
    });
}

const caduca = (fecha: string) => new Date(`${fecha}T00:00:00+01:00`).getTime() + 3 * 86_400_000;

const MARATON = {
  carrera: {
    clave: "maraton-valencia",
    edicion: 2026,
    nombre: "Valencia Trinidad Alfonso Maratón",
    fecha: "2026-12-06",
    ciudad: "Valencia",
    distancia_oficial: "Maratón",
    web_oficial: "https://www.valenciaciudaddelrunning.com",
    hora_salida: "08:15",
    recorrido: { bici: { distancia_m: null }, carrera: { distancia_m: 42195 } },
  },
  logistica: {
    salida: { lat: 39.4566277, lon: -0.3557615, lugar: "Plaça de la Marató, Valencia" },
    meta: { lat: 39.4557563, lon: -0.352552, lugar: "Ciutat de les Arts i les Ciències, sobre el lago del Hemisfèric, Valencia" },
    encuentro: {
      url: URL_GUIA,
      puntos: [
        { lat: 39.456598, lon: -0.3459145, lugar: "Jardines junto a la rotonda del Centro Comercial Aqua", nombre: "A" },
        { lat: 39.4528062, lon: -0.3557425, lugar: "Junto al Centro Comercial El Saler", nombre: "B" },
        { lat: 39.458032, lon: -0.3559094, lugar: "Rotonda del Palau de les Arts", nombre: "C" },
      ],
    },
    llegada: [
      { url: URL_GUIA, tema: "transporte", texto: "Metrovalencia línea 10 hasta Amado Granell-Montolivet, la parada más cercana a los cajones; el domingo funciona desde las 06:00." },
      { url: URL_GUIA, tema: "cortes", texto: "La zona de la salida está cerrada al coche particular." },
    ],
    tras_la_meta: [],
  },
  triatlon: false,
  salida: { hora: "09:25", oficial: "08:15", oleada: { n: 8, hora: "09:25" } },
  pasos: pasos("09:25", 42.195, 14_100, 14_700),
  fecha_carrera: "2026-12-06",
};

const TRIATLON = {
  carrera: {
    clave: "im703-valencia",
    edicion: 2027,
    nombre: "IRONMAN 70.3 Valencia",
    fecha: "2027-04-18",
    ciudad: "Valencia",
    distancia_oficial: "Media distancia",
    web_oficial: "https://www.ironman.com/races/im703-valencia",
    hora_salida: null,
    recorrido: { bici: { distancia_m: 90000 }, carrera: { distancia_m: 21097 } },
  },
  logistica: { salida: null, meta: null, encuentro: null, llegada: [], tras_la_meta: [] },
  triatlon: true,
  salida: { hora: null, oficial: null, oleada: null },
  pasos: [],
  fecha_carrera: "2027-04-18",
};

export function animadorDeMuestra(ficha: string, env: Record<string, string | undefined> = process.env): Record<string, unknown> | null {
  if (env.ANIMAR_DE_MUESTRA !== "1" || env.VERCEL_ENV === "production") return null;
  const base = ficha === "muestra" ? MARATON : ficha === "muestra-triatlon" ? TRIATLON : null;
  // La de muestra no caduca mientras se mira: siempre una semana por delante.
  return base ? { ...base, caduca_at: new Date(Math.max(caduca(base.fecha_carrera), Date.now() + 7 * 86_400_000)).toISOString() } : null;
}
