"use server";

import { z } from "zod";

import { requireAthlete } from "@/lib/auth";
import { buscarInstalaciones, type ResultadoBusqueda } from "@/lib/instalaciones/overpass";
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
  await requireAthlete();

  const parseada = Entrada.safeParse(entrada);
  if (!parseada.success) {
    return { estado: "error", motivo: "La ubicación recibida no es válida." };
  }

  const resultado = await buscarInstalaciones(parseada.data);
  // El error se propaga TAL CUAL. Convertirlo aquí en una lista vacía es
  // justo el fallo que este proyecto arrastra fichado: la consulta falla y al
  // usuario se le enseña «no hay nada».
  if (resultado.estado === "error") return resultado;

  // El orden se decide DESPUÉS de enriquecer: hasta que no se cruza con el
  // censo no se sabe cuáles traen medida de vaso, que es lo que sube arriba.
  return {
    estado: "ok",
    instalaciones: ordenarParaElAtleta(enriquecerTodas(resultado.instalaciones)),
  };
}
