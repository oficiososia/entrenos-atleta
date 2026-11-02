import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";

/**
 * 404 de toda la app: tanto las URLs que no casan con ninguna ruta como los
 * `notFound()` que suben hasta la raíz. Sin esto, una ruta caducada cae en el
 * 404 por defecto de Next: en inglés, en blanco y sin nada de la app.
 *
 * Con el marco de entrada (Amanecer, 2-nov): cielo, una frase y «Ir a Hoy» en
 * oro en su tarjeta de vidrio. Nada más (revisión del 28-oct: fuera la brújula
 * y la frase de relleno). El alto lo resuelve el marco (`flex: 1` dentro del
 * `<body>` en columna, sin volver a pedir `min-h-svh`).
 */
export default function NotFound() {
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="No encontramos esa pantalla" />
      <TarjetaDeEntrada>
        <EnlaceDeEntrada href="/">Ir a Hoy</EnlaceDeEntrada>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
