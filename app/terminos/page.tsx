import type { Metadata } from "next";
import Link from "next/link";

import { Page, Prose } from "@/components/layout/layouts";
import { Seccion } from "@/components/legal/seccion";
import {
  CIUDAD_TITULAR,
  CONTACTO_DATOS as CONTACTO,
  OPERADOR_MARCA,
  OPERADOR_NOMBRE,
  RESPONSABLE_NOMBRE,
} from "@/lib/legal/titular";

/**
 * Términos de uso — PÚBLICOS, sin sesión, y el ÚNICO texto para las dos apps:
 * la ruta `/terms` de la app del entrenador redirige aquí (igual que la
 * política de privacidad).
 *
 * Por qué existen ahora (23-oct-2026): el acuerdo del programa de
 * desarrolladores de Garmin (FRM-0952 §5.3) obliga a tener «a written
 * agreement with each End User» con protecciones y limitaciones de
 * responsabilidad a favor de Garmin al menos tan fuertes como las suyas, y un
 * canal para denunciar abusos. La sección 7 es esa cláusula; el resto es lo
 * mínimo de unas condiciones de uso de un servicio GRATUITO y sin ánimo de
 * lucro (si eso cambia, estos términos cambian).
 *
 * Borrador: lo revisa un asesor antes de publicarse, y los corchetes de
 * `lib/legal/titular.ts` tienen que estar rellenos.
 */

export const metadata: Metadata = {
  title: "Términos de uso",
  description:
    "Las condiciones para usar Entrenos, la plataforma de entrenamiento de triatlón.",
};

/** Fecha de la última revisión del texto. */
const ACTUALIZADA = "1 de noviembre de 2026";

export default function TerminosPage() {
  return (
    // La región principal (axe, QA 9-nov X-07: «/privacidad sin <main>»).
    <main id="contenido">
    <Page className="my-2">
      <Prose className="mx-auto">
        <div className="flex flex-col gap-6">
          <header className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold text-[color:var(--color-fg)]">
              Términos de uso
            </h1>
            <p className="text-sm text-[color:var(--color-fg-muted)]">
              Última actualización: {ACTUALIZADA}
            </p>
          </header>

          <Seccion n={1} titulo="Qué es Entrenos y quién lo presta">
            <p>
              Entrenos es la plataforma con la que{" "}
              <strong>{RESPONSABLE_NOMBRE}</strong> entrena a sus atletas de triatlón.
              Tiene dos aplicaciones: la suya, donde planifica, y la del atleta, donde
              se ven los entrenos y se recoge lo que se hace. Su objetivo es ayudarle a
              sacar más rendimiento del entrenamiento de sus atletas, con métricas más
              completas que las de las aplicaciones habituales. La desarrollan y la
              mantienen <strong>{OPERADOR_NOMBRE}</strong> ({OPERADOR_MARCA}) por
              encargo suyo. Contacto: <strong>{CONTACTO}</strong>.
            </p>
            <p>
              No se comercializa: es <strong>gratuita y sin ánimo de lucro</strong>. Si algún día
              dejara de serlo, se avisará antes y nadie tendrá que pagar nada que no
              haya aceptado.
            </p>
            <p>
              Usar las aplicaciones supone aceptar estos términos. Cómo se tratan los
              datos está en la{" "}
              <Link href="/privacidad" className="underline underline-offset-2">
                política de privacidad
              </Link>
              .
            </p>
          </Seccion>

          <Seccion n={2} titulo="Quién puede usarla">
            <p>
              {RESPONSABLE_NOMBRE} y los atletas a los que él invita. Si tienes menos de 14 años, necesitas que tu madre,
              padre o tutor acepte estos términos y los consentimientos por ti.
            </p>
            <p>
              Tu cuenta es personal: cuida tu contraseña y avisa en cuanto sospeches
              que alguien la usa.
            </p>
          </Seccion>

          <Seccion n={3} titulo="Entrenar es responsabilidad tuya">
            <p>
              Entrenos ayuda a tu entrenador a planificar y a ti a seguir el plan,
              pero <strong>no es un servicio médico</strong> ni sustituye a un
              profesional de la salud. Antes de empezar o de cambiar mucho la carga,
              consulta con un médico si tienes dudas sobre tu salud. Si algo duele o
              no va bien, para y avisa a tu entrenador.
            </p>
            <p>
              El asistente de inteligencia artificial de la plataforma propone; quien
              decide es tu entrenador. Puede equivocarse, y sus respuestas no son
              consejo médico.
            </p>
            <p>
              No uses la app ni el reloj para nada en lo que dependa tu seguridad o tu
              vida (por ejemplo, para orientarte en un sitio peligroso o en una
              emergencia).
            </p>
          </Seccion>

          <Seccion n={4} titulo="Uso aceptable">
            <p>
              No está permitido usar la plataforma para algo ilegal; suplantar a otra
              persona; acceder a datos que no son tuyos; extraer datos de forma
              automática; atacarla o saltarse sus medidas de seguridad; ni subir
              contenido ofensivo o que no tengas derecho a compartir.
            </p>
            <p>
              <strong>Para denunciar un abuso</strong> o un uso indebido, escribe a{" "}
              <strong>{CONTACTO}</strong>. Quien incumpla estos términos puede perder
              el acceso.
            </p>
          </Seccion>

          <Seccion n={5} titulo="De quién es cada cosa">
            <p>
              Tus datos son tuyos. Los planes, sesiones y la biblioteca de entrenos son
              de tu entrenador: puedes usarlos para entrenar, no para copiarlos ni
              distribuirlos. La aplicación, su código y su marca son de{" "}
              {OPERADOR_NOMBRE}, que la desarrollan.
            </p>
          </Seccion>

          <Seccion n={6} titulo="Plataformas que conectas">
            <p>
              Si conectas otras plataformas (hoy intervals.icu; Garmin Connect cuando
              esté disponible), lo haces con tu cuenta en ellas y bajo sus propias
              condiciones, que siguen valiendo además de estas. Puedes desconectarlas
              cuando quieras desde{" "}
              <Link href="/integraciones" className="underline underline-offset-2">
                Integraciones
              </Link>
              . No conectes ni subas a una plataforma nada que sus condiciones o la
              ley te impidan subir.
            </p>
          </Seccion>

          <Seccion n={7} titulo="Garmin">
            <p>
              Si conectas tu cuenta de Garmin Connect, los datos llegan a través de
              los servicios de Garmin y los entrenos que aceptes se envían a tu cuenta
              de Garmin, que los trata según la{" "}
              <a
                href="https://www.garmin.com/privacy/connect"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                política de privacidad de Garmin Connect
              </a>
              . Sobre todo ello aceptas que:
            </p>
            <ul className="flex list-disc flex-col gap-1.5 pl-5">
              <li>
                Garmin presta sus servicios «tal cual», sin garantías de ningún tipo
                (de funcionamiento, exactitud, disponibilidad o idoneidad para un
                fin), y puede cambiarlos o retirarlos.
              </li>
              <li>
                En la medida en que la ley lo permita, <strong>Garmin Ltd. y sus
                filiales no responden ante ti</strong> de ningún daño, directo o
                indirecto, que se derive de esos servicios, de los datos que llegan
                por ellos o de esta conexión.
              </li>
              <li>
                Tu relación por esta conexión es con {OPERADOR_NOMBRE}, no con Garmin:
                cualquier reclamación sobre Entrenos se dirige a ellos.
              </li>
              <li>
                Garmin puede hacer valer esta sección directamente frente a ti.
              </li>
            </ul>
            <p>Garmin y Garmin Connect son marcas de Garmin Ltd. o sus filiales.</p>
          </Seccion>

          <Seccion n={8} titulo="Mensajes y avisos">
            <p>
              El chat es para hablar de tu entrenamiento con tu entrenador, y le
              valen las normas de uso aceptable: no envíes contenido ofensivo, ilegal
              o que no tengas derecho a compartir, ni fotos o audios de otras
              personas sin su permiso. Los mensajes, las fotos y los audios se
              guardan mientras sigas con tu entrenador y 12 meses más después de la
              baja, y se borran antes si borras tu cuenta; cómo se tratan está en la
              política de privacidad.
            </p>
            <p>
              Tu entrenador responde en el día, no al instante: el chat no es un
              canal de urgencias. Si tienes una emergencia o una lesión grave, llama
              al 112 o acude a un servicio médico.
            </p>
            <p>
              Los avisos en el móvil son opcionales: solo se envían si los activas y
              tu dispositivo lo permite, y puedes desactivarlos cuando quieras desde
              los ajustes de la app o del móvil.
            </p>
          </Seccion>

          {/* Sección social del grupo (1-nov-2026). Lo que se comparte y con
              qué base está en la política de privacidad (sección 8). */}
          <Seccion n={9} titulo="El grupo: comentarios y aplausos">
            <p>
              Si compartes tus entrenos con tu grupo, puedes aplaudir y comentar los
              de tus compañeros. Los comentarios son para animar y hablar de
              entrenamiento, con las normas de uso aceptable: nada ofensivo, ni
              burlas sobre el rendimiento, el cuerpo o la salud de nadie, ni datos
              personales de otras personas, ni publicidad. Tu entrenador modera el
              grupo y puede borrar cualquier comentario; tú puedes borrar los tuyos
              cuando quieras.
            </p>
            <p>
              Compartir es opcional y lo cambias en cualquier momento desde la
              pestaña «Grupo» o desde Ajustes. Los rankings y las insignias son un
              juego para animar a la constancia, no una valoración de tu
              entrenamiento: lo que cuenta es lo que hablas con tu entrenador.
            </p>
          </Seccion>

          <Seccion n={10} titulo="Disponibilidad y responsabilidad">
            <p>
              Al ser un servicio gratuito, se presta tal cual y según disponibilidad:
              puede haber fallos, interrupciones o cambios, y se procura avisar con
              antelación de los importantes. Sus titulares responden de los daños
              que causen por dolo o culpa grave y en los demás casos que la ley no
              permita excluir; fuera de ellos, no responden de pérdidas indirectas ni de
              las decisiones de entrenamiento que tomes.
            </p>
          </Seccion>

          <Seccion n={11} titulo="Darte de baja">
            <p>
              Puedes dejar de usar Entrenos cuando quieras y borrar tu cuenta tú
              mismo desde Ajustes, con «Borrar mi cuenta», o pidiéndolo en{" "}
              <strong>{CONTACTO}</strong>. Lo que pase con tus datos está en la
              política de privacidad.
            </p>
          </Seccion>

          <Seccion n={12} titulo="Cambios en estos términos">
            <p>
              Si cambian en algo importante se avisa dentro de la app antes de que se
              apliquen, y aquí siempre está la fecha de la última revisión.
            </p>
          </Seccion>

          <Seccion n={13} titulo="Ley y tribunales">
            <p>
              Se rigen por la ley española. Para cualquier conflicto son competentes
              los juzgados de {CIUDAD_TITULAR}, salvo que seas consumidor: entonces
              puedes acudir a los de tu domicilio.
            </p>
          </Seccion>
        </div>
      </Prose>
    </Page>
    </main>
  );
}
