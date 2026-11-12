import { describe, expect, it } from "vitest";

import { autorDeLaCita, autorDelAnuncio, autorDelMensaje, lineaDelEntrenador } from "./entrenador-a-la-vista";

const USUARIOS = ["miguelbenito2003", "ana@club.es"];

describe("el entrenador a la vista en el chat del grupo", () => {
  it.each(USUARIOS)("la cabecera no enseña el usuario ni el email (%s)", (crudo) => {
    expect(lineaDelEntrenador(crudo)).toBe("con tu entrenador");
    expect(lineaDelEntrenador(crudo)).not.toContain(crudo);
  });
  it("la cabecera enseña el nombre bonito", () => {
    expect(lineaDelEntrenador("Miguel Benito")).toBe("Entrenador: Miguel Benito");
  });

  it.each(USUARIOS)("la burbuja del entrenador dice «Tu entrenador» (%s)", (crudo) => {
    expect(autorDelMensaje({ esMio: false, autorEsEntrenador: true, autorNombre: crudo })).toBe("Tu entrenador");
  });
  it("la burbuja del entrenador con nombre lo enseña; la propia es «Tú»; el compañero, tal cual", () => {
    expect(autorDelMensaje({ esMio: false, autorEsEntrenador: true, autorNombre: "Borja" })).toBe("Borja");
    expect(autorDelMensaje({ esMio: true, autorEsEntrenador: false, autorNombre: "ana2001" })).toBe("Tú");
    expect(autorDelMensaje({ esMio: false, autorEsEntrenador: false, autorNombre: "Ana G." })).toBe("Ana G.");
    expect(autorDelMensaje({ esMio: false, autorEsEntrenador: false, autorNombre: null })).toBe("Compañero");
  });

  it.each(USUARIOS)("el anuncio fijado y la cita al entrenador pasan por la regla (%s)", (crudo) => {
    expect(autorDelAnuncio(crudo)).toBe("Tu entrenador");
    expect(autorDeLaCita(crudo, crudo)).toBe("Tu entrenador");
  });
  it("la cita a un compañero queda igual; el anuncio con nombre lo enseña", () => {
    expect(autorDeLaCita("Ana G.", "miguelbenito2003")).toBe("Ana G.");
    expect(autorDeLaCita(null, "miguelbenito2003")).toBeNull();
    expect(autorDelAnuncio("Miguel Benito")).toBe("Miguel Benito");
  });
});
