import { TarjetaDeFicha } from "@/components/detalle/piezas";
import { pasosDeLaFicha } from "@/lib/detalle-sesion/pasos";
import { biciARodillo, type EntradaRodillo } from "@/lib/workouts/bici-a-rodillo";

import { PerfilConPasos } from "./perfil-con-pasos";
import s from "./ficha.module.css";

/**
 * La sesión de bici PASADA A RODILLO (`biciARodillo`, reglas en
 * `docs/bici-a-rodillo.md`), con el mismo perfil y la misma lista de pasos que
 * la de fuera, su resumen y los consejos para hacerla bien. Solo se pinta con
 * la bandera `RODILLO_EN_LA_FICHA` encendida.
 */
export function EnRodillo({ entrada, rangos }: { entrada: EntradaRodillo; rangos?: Readonly<Record<string, string>> }) {
  const r = biciARodillo(entrada);
  if (!r.convertible) {
    return (
      <TarjetaDeFicha>
        <p className={`${s.texto} ${s.textoApagado}`}>{r.explicacion}</p>
      </TarjetaDeFicha>
    );
  }
  return (
    <>
      <TarjetaDeFicha>
        <PerfilConPasos pasos={pasosDeLaFicha(r.structure, { rangos })} etiqueta="Perfil de la sesión en rodillo" />
      </TarjetaDeFicha>
      <TarjetaDeFicha className={`${s.descanso} ${s.bloque}`}>
        {r.resumen.map((linea, i) => (i === 0 ? <b key={i}>{linea}</b> : <span key={i}>{linea}</span>))}
        {r.avisos.map((a) => (
          <span key={a}>{a}</span>
        ))}
      </TarjetaDeFicha>
    </>
  );
}
