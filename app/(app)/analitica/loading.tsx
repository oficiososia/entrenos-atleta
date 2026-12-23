import { Portada, type IdDeAnalisis } from "@/components/analitica/portada";
import { FormaEsqueleto } from "@/components/analitica/forma-esqueleto";
import { HuesoDeCifra } from "@/components/analitica/esqueletos";

/**
 * El esqueleto de Analítica: el mismo armazón que la página (título, «Tu
 * forma» con su selector y su tarjeta, y las cinco filas), con huesos en los
 * huecos. Misma caja: al llegar la página no se mueve nada.
 */
export default function Loading() {
  const ids: IdDeAnalisis[] = ["volumen", "zonas", "marcas", "potencia", "carrera"];
  const cifra = Object.fromEntries(ids.map((id) => [id, <HuesoDeCifra key={id} />])) as Record<IdDeAnalisis, React.ReactNode>;
  const mini = Object.fromEntries(ids.map((id) => [id, null])) as Record<IdDeAnalisis, React.ReactNode>;
  return <Portada forma={<FormaEsqueleto />} cifra={cifra} mini={mini} />;
}
