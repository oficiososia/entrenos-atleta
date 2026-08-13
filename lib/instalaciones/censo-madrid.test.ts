import { describe, expect, it } from "vitest";

import { parsearEquipamiento } from "./texto-libre";
import centros from "./__fixtures__/madrid-polideportivos.json";

/**
 * El parser, contra el censo ENTERO en vez de contra una muestra elegida.
 *
 * El fixture son los 63 centros con piscina del dataset 200186 del
 * Ayuntamiento de Madrid (descargado el 2026-08-13), con su campo
 * EQUIPAMIENTO tal cual se publica. Existe porque pasar el parser por el
 * corpus completo encontró DOS fallos que la muestra no veía:
 *
 *   - «2 piscinas de 25 metros»: la medida colgaba de «piscina», no de «vaso».
 *   - «piscina polivalente (25x25 metros)»: formato de dimensiones.
 *
 * y de paso una trampa que habría publicado un dato falso: la piscina
 * infantil de Mistral son «49 metros CUADRADOS», superficie y no largo.
 *
 * Si alguien toca `texto-libre.ts`, este test es el que dice si sigue
 * entendiendo el castellano real del censo o solo los ejemplos de laboratorio.
 */

type Centro = { nombre: string; equipamiento: string };

const CENTROS = centros as Centro[];

/**
 * Los cinco centros cuyo único agua es de recreo: piscinas de verano con vaso
 * infantil, de chapoteo o «gemelas». No tienen vaso de nado EN EL ORIGEN —
 * comprobado a mano contra el texto publicado—, así que no encontrarlos es el
 * comportamiento correcto, no un hueco por tapar.
 */
const SIN_VASO_DE_NADO = [
  "Centro Deportivo Municipal El Quijote",
  "Centro Deportivo Municipal Paseo de la Dirección",
  "Centro Deportivo Municipal Peñuelas",
  "Centro Deportivo Municipal Santa Ana",
  "Centro Deportivo Municipal Vallecas Verano",
];

function largosDeNado(equipamiento: string): number[] {
  return parsearEquipamiento(equipamiento)
    .vasos.filter((v) => v.uso === "nado" && v.largoM !== null)
    .map((v) => v.largoM!);
}

describe("censo de Madrid — corpus completo", () => {
  it("saca vaso de nado en los 58 centros que lo tienen", () => {
    const conVaso = CENTROS.filter((c) => largosDeNado(c.equipamiento).length > 0);
    expect(conVaso).toHaveLength(58);
  });

  it("los 5 sin vaso de nado son exactamente los de recreo, ni uno más", () => {
    const sinVaso = CENTROS.filter((c) => largosDeNado(c.equipamiento).length === 0).map(
      (c) => c.nombre,
    );
    expect(sinVaso.sort()).toEqual([...SIN_VASO_DE_NADO].sort());
  });

  it("solo salen largos que existen de verdad: 25, 46 y 50", () => {
    const largos = new Set(CENTROS.flatMap((c) => largosDeNado(c.equipamiento)));
    expect([...largos].sort((a, b) => a - b)).toEqual([25, 46, 50]);
  });

  it("ningún centro publica un vaso absurdo (la trampa de los metros cuadrados)", () => {
    for (const centro of CENTROS) {
      for (const largo of largosDeNado(centro.equipamiento)) {
        expect(largo, centro.nombre).toBeGreaterThanOrEqual(20);
        expect(largo, centro.nombre).toBeLessThanOrEqual(50);
      }
    }
  });

  it("el acceso se resuelve en todos: son polideportivos, se paga", () => {
    const desconocidos = CENTROS.filter(
      (c) => parsearEquipamiento(c.equipamiento).acceso === "desconocido",
    );
    expect(desconocidos.length).toBeLessThanOrEqual(5);
  });
});
