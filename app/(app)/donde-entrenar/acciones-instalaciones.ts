"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { MOTIVO_TOPE_SERVICIOS_EXTERNOS, permitirServicioExterno } from "@/lib/seguridad/limite-servicios-externos";
import {
  buscarInstalaciones,
  necesitanOverpass,
  type ResultadoBusqueda,
} from "@/lib/instalaciones/overpass";
import { pistasCerca } from "@/lib/instalaciones/pistas";
import { enriquecerTodas } from "@/lib/instalaciones/municipal";
import { ordenarParaElAtleta, TIPOS_INSTALACION } from "@/lib/instalaciones/tipos";

/**
 * La ubicación del atleta viaja en el CUERPO de una server action, nunca en
 * la URL.
 *
 * No es escrúpulo teórico: la coordenada desde la que alguien busca «piscinas
 * cerca» es, casi siempre, su casa. En un query string acaba en los logs del
 * servidor, en el historial del navegador y en el `Referer` que se manda a
 * terceros. Strava se comió un escándalo por exactamente esto. Además no se
 * persiste: entra, se consulta y se olvida.
 */
const Entrada = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  // 20 km es el techo por respeto a una API pública y gratuita que no es
  // nuestra: un radio mayor devuelve miles de objetos y penaliza a todos.
  radioM: z.number().int().min(500).max(20_000),
  tipos: z.array(z.enum(TIPOS_INSTALACION)).min(1),
});

export async function buscarCerca(entrada: unknown): Promise<ResultadoBusqueda> {
  // La pantalla es del atleta autenticado: sin sesión no se consulta nada.
  const athlete = await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La ubicación recibida no es válida." };
  }
  // Tope por atleta al proxy de un servicio gratuito (auditoría 13-dic).
  if (!permitirServicioExterno("instalaciones", athlete.id)) return { estado: "error", motivo: MOTIVO_TOPE_SERVICIOS_EXTERNOS };

  const { lat, lon, radioM, tipos } = parseada.data;

  // Las pistas salen del fichero empotrado y no de la red. Si el atleta solo
  // pidió pistas, esto no hace NINGUNA llamada: se resuelve en memoria.
  const pistas = tipos.includes("pista-atletismo")
    ? pistasCerca({ lat, lon }, radioM)
    : [];

  const porRed = necesitanOverpass(tipos);
  const resultado =
    porRed.length > 0
      ? await buscarInstalaciones({ lat, lon, radioM, tipos: porRed })
      : ({ estado: "ok", instalaciones: [] } as const);

  // El error se propaga TAL CUAL. Convertirlo aquí en una lista vacía es
  // justo el fallo que este proyecto arrastra fichado: la consulta falla y al
  // usuario se le enseña «no hay nada».
  if (resultado.estado === "error") return resultado;

  // El orden se decide DESPUÉS de enriquecer: hasta que no se cruza con el
  // censo no se sabe cuáles traen medida de vaso, que es lo que sube arriba.
  // Las pistas también pasan por el censo: en Madrid les pone nombre y horario.
  return {
    estado: "ok",
    instalaciones: ordenarParaElAtleta(
      enriquecerTodas([...resultado.instalaciones, ...pistas]),
    ),
  };
}
