import { describe, expect, it } from "vitest";

import {
  MAX_BYTES_ADJUNTO,
  dimensionesReducidas,
  elegirMimeDeGrabacion,
  esMimeAdjuntoValido,
  esRutaDelAtleta,
  esquemaAdjunto,
  formatearDuracion,
  mimeBase,
  rutaDeAdjunto,
  tieneAdjunto,
} from "./chat-adjuntos";

const ATLETA = "11111111-2222-4333-8444-555555555555";
const OTRO = "99999999-2222-4333-8444-555555555555";
const UUID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("mimeBase / esMimeAdjuntoValido", () => {
  it("quita los parámetros y pasa a minúsculas", () => {
    expect(mimeBase("Audio/WebM;codecs=opus")).toBe("audio/webm");
  });

  it("acepta los tipos del bucket y rechaza el resto", () => {
    for (const m of ["image/jpeg", "image/png", "image/webp", "image/heic"]) {
      expect(esMimeAdjuntoValido(m, "image")).toBe(true);
    }
    for (const m of ["audio/webm", "audio/mp4", "audio/mpeg", "audio/ogg", "audio/aac"]) {
      expect(esMimeAdjuntoValido(m, "audio")).toBe(true);
    }
    expect(esMimeAdjuntoValido("audio/webm;codecs=opus", "audio")).toBe(true);
    expect(esMimeAdjuntoValido("image/gif")).toBe(false);
    expect(esMimeAdjuntoValido("video/mp4")).toBe(false);
    expect(esMimeAdjuntoValido("application/pdf")).toBe(false);
    // El tipo declarado tiene que ser el del mime.
    expect(esMimeAdjuntoValido("image/png", "audio")).toBe(false);
  });
});

describe("rutaDeAdjunto / esRutaDelAtleta", () => {
  it("construye {athlete}/{uuid}.{ext}", () => {
    expect(rutaDeAdjunto(ATLETA, UUID, "image/jpeg")).toBe(`${ATLETA}/${UUID}.jpg`);
    expect(rutaDeAdjunto(ATLETA, UUID, "audio/mp4;codecs=mp4a.40.2")).toBe(`${ATLETA}/${UUID}.m4a`);
    expect(rutaDeAdjunto(ATLETA, UUID, "image/gif")).toBeNull();
  });

  it("solo da por buena una ruta de la carpeta del atleta", () => {
    expect(esRutaDelAtleta(`${ATLETA}/${UUID}.jpg`, ATLETA)).toBe(true);
    expect(esRutaDelAtleta(`${OTRO}/${UUID}.jpg`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}/../${OTRO}/${UUID}.jpg`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}/sub/${UUID}.jpg`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}/no-es-uuid.jpg`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}/${UUID}`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}x/${UUID}.jpg`, ATLETA)).toBe(false);
    expect(esRutaDelAtleta(`${ATLETA}/${UUID}.jpg`, "")).toBe(false);
  });
});

describe("esquemaAdjunto (la validación de la action)", () => {
  const foto = {
    path: `${ATLETA}/${UUID}.jpg`,
    kind: "image",
    mime: "image/jpeg",
    bytes: 200_000,
    durationS: null,
  };
  const audio = {
    path: `${ATLETA}/${UUID}.m4a`,
    kind: "audio",
    mime: "audio/mp4;codecs=mp4a.40.2",
    bytes: 50_000,
    durationS: 42,
  };

  it("acepta una foto y un audio válidos (el mime queda sin parámetros)", () => {
    expect(esquemaAdjunto(ATLETA).safeParse(foto).success).toBe(true);
    const r = esquemaAdjunto(ATLETA).safeParse(audio);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.mime).toBe("audio/mp4");
  });

  it("rechaza una ruta de otro atleta", () => {
    expect(esquemaAdjunto(ATLETA).safeParse({ ...foto, path: `${OTRO}/${UUID}.jpg` }).success).toBe(false);
  });

  it("rechaza un mime fuera de lista, uno que no cuadra con el kind y una extensión que no cuadra", () => {
    const e = esquemaAdjunto(ATLETA);
    expect(e.safeParse({ ...foto, mime: "image/gif", path: `${ATLETA}/${UUID}.gif` }).success).toBe(false);
    expect(e.safeParse({ ...foto, kind: "audio" }).success).toBe(false);
    expect(e.safeParse({ ...foto, path: `${ATLETA}/${UUID}.png` }).success).toBe(false);
  });

  it("rechaza lo que pesa más de 10 MB, lo vacío y las duraciones imposibles", () => {
    const e = esquemaAdjunto(ATLETA);
    expect(e.safeParse({ ...foto, bytes: MAX_BYTES_ADJUNTO + 1 }).success).toBe(false);
    expect(e.safeParse({ ...foto, bytes: 0 }).success).toBe(false);
    expect(e.safeParse({ ...audio, durationS: 3600 }).success).toBe(false);
    expect(e.safeParse({ ...foto, durationS: 5 }).success).toBe(false);
  });
});

describe("dimensionesReducidas", () => {
  it("no amplía y respeta la proporción", () => {
    expect(dimensionesReducidas(800, 600)).toEqual({ ancho: 800, alto: 600 });
    expect(dimensionesReducidas(4000, 3000)).toEqual({ ancho: 1600, alto: 1200 });
    expect(dimensionesReducidas(3000, 4000)).toEqual({ ancho: 1200, alto: 1600 });
    expect(dimensionesReducidas(1600, 1600)).toEqual({ ancho: 1600, alto: 1600 });
  });
});

describe("elegirMimeDeGrabacion", () => {
  it("prefiere MP4 y cae a WebM y a Ogg", () => {
    expect(elegirMimeDeGrabacion(() => true)).toBe("audio/mp4");
    expect(elegirMimeDeGrabacion((m) => m.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(elegirMimeDeGrabacion((m) => m === "audio/ogg")).toBe("audio/ogg");
    expect(elegirMimeDeGrabacion(() => false)).toBe("");
  });
});

describe("formatearDuracion / tieneAdjunto", () => {
  it("formatea m:ss", () => {
    expect(formatearDuracion(0)).toBe("0:00");
    expect(formatearDuracion(75)).toBe("1:15");
    expect(formatearDuracion(300)).toBe("5:00");
    expect(formatearDuracion(-3)).toBe("0:00");
  });

  it("un adjunto exige ruta y un tipo conocido", () => {
    expect(tieneAdjunto({ attachment_path: "a/b.jpg", attachment_kind: "image" })).toBe(true);
    expect(tieneAdjunto({ attachment_path: null, attachment_kind: "image" })).toBe(false);
    expect(tieneAdjunto({ attachment_path: "a/b", attachment_kind: null })).toBe(false);
  });
});
