import Link from "next/link";

import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { buttonClassName } from "@/components/ui/button-clases";

/**
 * 404 de toda la app: tanto las URLs que no casan con ninguna ruta como los
 * `notFound()` que suben hasta la raíz. Sin esto, una ruta caducada cae en el
 * 404 por defecto de Next: en inglés, en blanco y sin nada de la app.
 *
 * Con las piezas de Entrar (23-dic-2026): la marca, el título, una frase y
 * «Ir a Hoy». Nada más.
 */
export default function NotFound() {
  return (
    <PantallaDeEntrar>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="No encontramos esa pantalla">
        Puede que el enlace sea antiguo o que le falte algún carácter.
      </TituloDeEntrar>
      <BotoneraDeEntrar>
        <Link href="/" className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}>
          Ir a Hoy
        </Link>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
