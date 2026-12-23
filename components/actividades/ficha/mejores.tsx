import { Trophy } from "lucide-react";

import { ChipDeFicha } from "@/components/detalle/piezas";
import type { GrupoDeMarcas } from "@/lib/actividades/marcas-de-la-ficha";

import { Seccion } from "./ficha";
import s from "./ficha.module.css";

/**
 * «TUS MEJORES DE ESTA SALIDA» (23-dic-2026): las mejores marcas de la
 * actividad en filas, sin tabla ni cabecera: «5 s» a un lado y «356 W» al
 * otro. Si hay potencia y distancia, cada grupo lleva su nombre. La que es el
 * mejor de siempre del atleta lleva «Récord» (palabra e icono, no solo color);
 * de dónde sale, en `lib/actividades/marcas-de-la-ficha.ts`.
 */
export function TusMejores({ grupos }: { grupos: GrupoDeMarcas[] }) {
  if (grupos.length === 0) return null;
  const conNombre = grupos.length > 1;
  return (
    <div data-pieza="mejores">
      <Seccion id="mejores" titulo="Tus mejores de esta salida" className={s.tarjetaDeFilas}>
        {grupos.map((g) => (
          <div key={g.id} className={s.grupoDeFilas} role="group" aria-label={g.titulo}>
            {conNombre ? <h3>{g.titulo}</h3> : null}
            <dl className={s.filasSimples}>
              {g.filas.map((f) => (
                <div key={f.clave} data-record={f.record || undefined}>
                  <dt>{f.nombre}</dt>
                  <dd>
                    {f.record ? (
                      <ChipDeFicha tono="acento">
                        <Trophy aria-hidden />
                        Récord
                      </ChipDeFicha>
                    ) : null}
                    {f.detalle ? <span>{f.detalle}</span> : null}
                    <b>{f.valor}</b>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Seccion>
    </div>
  );
}
