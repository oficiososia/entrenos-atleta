import type { Metadata } from "next";
import Link from "next/link";

import { Page, Prose } from "@/components/layout/layouts";
import { Seccion } from "@/components/legal/seccion";
import {
  CONTACTO_DATOS as CONTACTO,
  OPERADOR_MARCA,
  OPERADOR_NOMBRE,
  RESPONSABLE_NOMBRE,
} from "@/lib/legal/titular";

/**
 * Política de privacidad — PÚBLICA, sin sesión.
 *
 * Vive fuera del grupo `(app)` a propósito: aquel layout llama a
 * `requireAthlete()` y redirige a quien no ha entrado. Esta página tiene que
 * poder abrirla cualquiera, y por dos motivos concretos:
 *
 *  1. Es requisito del alta de la app en intervals.icu: hay que darles una URL
 *     de política de privacidad que su equipo pueda abrir sin cuenta.
 *  2. Un atleta debe poder leer qué se hace con sus datos ANTES de registrarse.
 *
 * Es EL ÚNICO texto de privacidad del producto (decisión del dueño,
 * 23-oct-2026): la ruta `/privacy` de la app del entrenador redirige aquí. Antes
 * había una copia gemela allí que había que cambiar a mano y ya no coincidía.
 * Cualquier cambio de la política se hace en este fichero y en ningún otro.
 *
 * BORRADOR GARMIN (23-oct-2026, rama `claude/garmin-privacidad`): añade la
 * conexión directa con Garmin Connect, la declaración de transparencia de IA
 * que exige la §15.10 del acuerdo de Garmin (FRM-0952) y la atribución de su
 * marca. Tiene que estar PUBLICADA antes de pedir el alta (Garmin la lee), así
 * que habla de Garmin como algo que llegará («cuando esté disponible»), sin
 * prometer una conexión que la app aún no ofrece. Se publica cuando no quede
 * ningún corchete en `lib/legal/titular.ts`. Diseño en
 * `entrenos-online/docs/specs/apis-integracion/garmin/`.
 *
 * REVISIÓN DEL 1-NOV-2026 (auditoría legal): el contrato de encargo se cita
 * como algo que RIGE, no como «firmado» (hoy es un borrador); la ubicación
 * distingue los sitios guardados (`athlete_weather_places`) de la del
 * dispositivo (solo con «Usar mi ubicación»); proveedores sin CARTO, con las
 * teselas de OSM, Open-Meteo en Suiza, Overpass, OpenAI desde Nexo y
 * Anthropic; §5 dice qué datos de salud recibe hoy la IA; §8 da los plazos de
 * la purga diaria; §9 los derechos en la app («Descargar mis datos», «Borrar
 * mi cuenta») y el mes del art. 12.3; §11 la lista real de cookies y claves
 * de almacenamiento local. Lo que falta para que todo sea cierto lo tiene el
 * responsable en `entrenos-online/docs/legal/PENDIENTE-responsable.md`. Si
 * cambia una cookie o una clave de `localStorage`, cambia §11.
 *
 * Strava salió del producto el 24-oct-2026 (su política prohíbe enseñar los
 * datos al entrenador, cachearlos más de 7 días y usarlos con IA): aquí no se
 * nombra como fuente.
 */

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Qué datos trata Entrenos, para qué, quién los ve y cómo ejercer tus derechos.",
};

/*
 * Quién es quién (entrenador, titular, contacto) vive en `lib/legal/titular.ts`
 * y en ningún otro sitio: lo comparten esta página, los términos y el
 * consentimiento de salud del alta.
 */

/** Fecha de la última revisión del texto. */
const ACTUALIZADA = "1 de noviembre de 2026";

export default function PrivacidadPage() {
  return (
    /**
     * `<Page>` fuera, `<Prose>` dentro. Ese orden es el de las primitivas y no
     * se invierte: `<Page>` pone el lienzo de la ruta (tope de 1440px, centrado
     * y canalón de 16 → 24 → 32px) y `<Prose>` pone la MEDIDA de lectura dentro
     * de él.
     *
     * QUÉ ARREGLA. Esta página no se veía rota —tenía su `max-w-2xl` de 672px—
     * pero su línea más larga medía 99 caracteres a 1440, por encima de los 90
     * que fija el contrato. Nueve páginas de texto legal es justo donde una
     * medida larga se paga: cada renglón que se pasa de ancho es un renglón que
     * hay que volver a buscar al saltar de línea.
     *
     * ─────────────────────────────────────────────────────────────────────
     * ESTA PANTALLA DESTAPÓ DOS FALLOS DEL MARCO — YA CORREGIDOS
     * ─────────────────────────────────────────────────────────────────────
     * `<Prose>` no bastaba, y no por gusto: fallaba por los dos lados, medido
     * aquí y confirmado después por otras dos rutas por separado.
     *
     *  · POR EL VALOR. `PRIMITIVAS.md` da por hecho que su tope de `68ch` son
     *    «~605px con la Geist a 16px». En el navegador, con la Geist cargada de
     *    verdad, `1ch` mide 10,61px —el cero de la Geist es 0,663em, bastante
     *    más ancho que el 0,556 de una Arial, que es de donde debió de salir
     *    aquella cifra—, así que `68ch` son **721px**. Y en 721px el texto de
     *    estas secciones (`text-sm`, 14px, 6,05px por carácter) da **115
     *    caracteres por línea**: peor que los 99 de partida y muy por encima
     *    del tope de 90. La primitiva, tal y como está calibrada hoy, no puede
     *    cumplir la regla que el propio contrato fija, y no solo aquí: le pasa
     *    a cualquier pantalla de texto seguido.
     *
     *  · POR EL ESCALÓN. `<Prose>` no acota NADA por debajo de 1024px, así que
     *    en la tablet este texto se iba a los 786px de `<Page>` = **127
     *    caracteres**, cuando el `max-w-2xl` que había antes sí lo frenaba en
     *    672px. Seguir la primitiva al pie de la letra empeoraba el ancho
     *    intermedio, no solo el grande.
     *
     * Las dos cosas eran del MARCO, y el contrato dice qué hacer con los fallos
     * del marco: reportarlos, no parchearlos por tu cuenta en `globals.css`.
     * Se reportaron, y el marco los arregló: `--layout-measure` bajó de 68ch a
     * **48ch** y el tope de `<Prose>` se adelantó de 1024 a **640**. Los dos
     * números salen justo de las mediciones de arriba.
     *
     * Por eso aquí ya no hay ningún tope local: esta ruta no tiene una sola
     * medida propia. Manda `<Prose>`, que es lo que debió mandar siempre. Si
     * alguien vuelve a ver una línea larga en una pantalla de texto seguido, el
     * sitio donde se arregla es el token, no la ruta — que es exactamente la
     * lección que costó descubrir esto.
     *
     * ─────────────────────────────────────────────────────────────────────
     * EL `mx-auto` DEL `<Prose>`: LO ÚNICO QUE ESTA RUTA DECIDE SOBRE ANCHO
     * ─────────────────────────────────────────────────────────────────────
     * `<Prose>` NO se centra a sí mismo, y eso es deliberado y está justificado
     * en `layouts.module.css`: vive dentro de `<Page>`, que ya centra, y dejar
     * libre lo que queda a su derecha permite que una ruta ponga algo al lado.
     * La primitiva hace bien en no decidirlo. Lo que pasa es que ALGUIEN tiene
     * que decidirlo, y aquí ese alguien es esta página.
     *
     * Porque esta ruta tiene una particularidad que ninguna otra de texto
     * seguido tiene: va FUERA del shell (es pública, sin sesión, sin barra
     * lateral), así que su `<Page>` se centra respecto al monitor entero. A
     * 1440 el lienzo son los 1440 completos y `<Prose>` medía 509,17px pegados
     * al borde izquierdo, con 899px de vacío a la derecha. Nueve páginas de
     * texto legal en una cinta arrimada a un lado de la pantalla: era el hueco
     * muerto más grande de la app.
     *
     * `mx-auto` lo centra, y no se salta la regla de que a estas primitivas no
     * se les cuela el ancho por `className`: no toca el ancho —lo sigue
     * poniendo `--layout-measure`—, solo reparte el sobrante en dos mitades de
     * 433px en vez de dejarlo todo a un lado. Y en móvil es un no-op exacto:
     * por debajo de 640px `.prose` es `max-width: none`, o sea ancho completo,
     * y un margen automático sobre una caja que ya ocupa todo su contenedor no
     * mueve nada. La línea base a 390px no se entera.
     *
     * EL `my-2` ES LA INVARIANTE DEL MÓVIL, no un margen decorativo. Esta
     * página iba con `py-8` (32px arriba y abajo) mientras que `<Page>` pinta
     * `py-6` (24px) a los tres anchos —y eso último es deliberado: son los 24
     * que pintan las once rutas que ya lo usaban—. Pasarle un `py-8` por
     * `className` dejaría el resultado a merced del orden en que el navegador
     * junte la hoja de Tailwind y la del CSS module (misma especificidad, gana
     * el último), y un móvil que cambia según cómo se empaqueten los estilos no
     * es un móvil que se pueda comparar contra su línea base. Un MARGEN no
     * compite con nada: 8 + 24 = 32, y a 390px la captura no se mueve un píxel.
     */
    // La región principal (axe, QA 9-nov X-07: «/privacidad sin <main>»).
    <main id="contenido">
    <Page className="my-2">
      <Prose className="mx-auto">
        {/* El `flex flex-col gap-6` es de esta columna de texto y no de
            `<Page>`, que es un lienzo y no una maqueta. El ancho ya no se toca
            aquí: lo pone `<Prose>` desde que se corrigió el token. */}
        <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-[color:var(--color-fg)]">
            Política de privacidad
          </h1>
          <p className="text-sm text-[color:var(--color-fg-muted)]">
            Última actualización: {ACTUALIZADA}
          </p>
        </header>

        <p className="text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
          Entrenos es la plataforma con la que tu entrenador,{" "}
          <strong>{RESPONSABLE_NOMBRE}</strong>, planifica y sigue tu entrenamiento
          de triatlón. Tiene dos aplicaciones: la suya, donde planifica tu temporada,
          y esta, la tuya, donde ves tus entrenos y se recoge lo que haces. Su
          objetivo es ayudarle a sacar más rendimiento de tu entrenamiento, con
          métricas más completas que las de las aplicaciones habituales. Esta
          política vale para las dos, y su uso se rige por los{" "}
          <Link href="/terminos" className="underline underline-offset-2">
            términos de uso
          </Link>
          .
        </p>

        <Seccion n={1} titulo="Quién trata tus datos">
          <p>
            El responsable es tu entrenador, <strong>{RESPONSABLE_NOMBRE}</strong>,
            que usa esta plataforma para entrenarte. Para cualquier cosa relacionada
            con tus datos, escribe a <strong>{CONTACTO}</strong>.
          </p>
          <p>
            La aplicación la desarrollan y la mantienen{" "}
            <strong>{OPERADOR_NOMBRE}</strong> ({OPERADOR_MARCA}) por encargo de tu
            entrenador. Tratan los datos solo para que la plataforma funcione, por
            cuenta de él y según sus instrucciones, y esa relación se rige por un
            contrato de encargo del tratamiento (artículo 28 del RGPD). Entrenos no
            se comercializa: es <strong>gratuito y sin ánimo de lucro</strong>,
            nadie paga por usarlo y tus datos no se usan para ganar dinero.
          </p>
        </Seccion>

        <Seccion n={2} titulo="Qué datos se tratan y para qué">
          <Dato
            que="Identidad y contacto"
            detalle="Nombre y apellidos, correo, fecha de nacimiento, sexo y tu foto si la subes."
            para="Identificarte, que tu entrenador sepa quién eres y poder escribirte."
          />
          <Dato
            que="Cuestionario del alta"
            detalle="Lo que rellenas al darte de alta (o tu madre, padre o tutor si tienes menos de 14 años) y la prueba de que aceptaste el tratamiento de tus datos de salud: qué versión del texto y cuándo."
            para="Crear tu ficha. Pasados 30 días se borra el cuestionario y solo se guarda la prueba del consentimiento."
          />
          <Dato
            que="Perfil deportivo"
            detalle="Nivel por disciplina, umbrales (FTP, ritmo umbral, CSS, frecuencia cardiaca máxima y de reposo), años de experiencia, horas y días disponibles, material y piscina."
            para="Calcular tus zonas de entrenamiento y ajustar el plan a lo que puedes hacer."
          />
          <Dato
            que="Salud"
            detalle="Lesiones y restricciones que anotes tú o tu entrenador, el peso, notas de salud y el seguimiento del ciclo menstrual si lo activas."
            para="No prescribirte lo que pueda hacerte daño y adaptar la carga."
            especial
          />
          <Dato
            que="Entrenamiento y actividad"
            detalle="Los entrenos que te asignan y los que haces, con lo que reportas de ellos (esfuerzo percibido, sensaciones y notas): duración, distancia, ritmo, potencia, frecuencia cardiaca, cadencia, calorías, vueltas y la ruta GPS cuando la actividad la trae."
            para="Seguir tu progreso, medir tu carga y comparar lo planificado con lo hecho."
          />
          <Dato
            que="Datos de Garmin Connect"
            detalle="Cuando la conexión directa esté disponible y conectes tu cuenta de Garmin: tus actividades (resumen, vueltas, pulso, potencia, ritmo, cadencia, la ruta GPS y el fichero .FIT original que genera tu reloj). No se piden tus datos de salud diarios (sueño, estrés, variabilidad cardiaca)."
            para="Que tu entrenador vea lo que haces sin que tengas que subir nada, y comparar lo planificado con lo hecho."
          />
          <Dato
            que="Sitios del tiempo"
            detalle="Los sitios que guardas para ver el tiempo, hasta cinco: su nombre y sus coordenadas redondeadas a dos decimales (un margen de alrededor de un kilómetro). Uno de ellos es el principal."
            para="Enseñarte la previsión de tus entrenos y el ajuste de ritmo por calor. Los borras cuando quieras desde Ajustes › Tus sitios para el tiempo."
          />
          <Dato
            que="Ubicación de tu dispositivo"
            detalle="Solo si activas «Usar mi ubicación» en Ajustes › Tus sitios para el tiempo (se activa por dispositivo), o cuando pulsas buscar cerca de ti en Dónde entrenar. La app nunca pide el permiso de ubicación por abrir una pantalla. Para el tiempo, la posición se redondea a dos decimales y se guarda 30 minutos en una cookie de tu navegador, no en tu ficha; para Dónde entrenar se usa en esa búsqueda y no se guarda."
            para="Darte el tiempo de donde estás y encontrarte piscinas, pistas y rutas cerca."
          />
          <Dato
            que="Mensajes"
            detalle="Lo que os escribís tu entrenador y tú dentro de la app: textos, y las fotos y los audios que enviéis o recibáis."
            para="Que podáis hablar sin salir de la plataforma, y mandaros una foto o una nota de voz cuando el texto no basta."
          />
          <Dato
            que="Lo que compartes con tu grupo"
            detalle="Solo si tu entrenador te ha puesto en un grupo y tú lo activas: lo que eliges compartir con tus compañeros, los aplausos y comentarios, tus insignias y la prueba de tu consentimiento (detalle en el punto 8)."
            para="Entrenar acompañado: ver lo que hace tu grupo, animaros y la meta común."
          />
          <Dato
            que="Conversaciones con el copiloto"
            detalle="Lo que tu entrenador le pregunta al asistente de inteligencia artificial y el contexto de entrenamiento que necesita para responder (detalle en el punto 5)."
            para="Ayudar a tu entrenador a preparar y explicar tus sesiones."
          />
          <Dato
            que="Datos técnicos"
            detalle="Tu sesión y, si activas los avisos, la suscripción técnica de tu navegador (un identificador y unas claves que permiten enviar el aviso a ese dispositivo y no a otro)."
            para="Que la app funcione y puedas recibir notificaciones."
          />
          <p className="pt-2">
            <strong>Base legal.</strong> Casi todo se trata porque es necesario para
            la <strong>relación de entrenamiento</strong> que tienes con tu
            entrenador o para darte una función que tú pides, como los sitios del
            tiempo, tu ubicación o los avisos (artículo 6.1.b del RGPD). Los datos de
            salud son una categoría especial y se tratan{" "}
            <strong>solo con tu consentimiento explícito</strong> (artículo 9.2.a),
            que das en el alta. Puedes retirarlo cuando quieras (artículo 7.3)
            escribiendo a <strong>{CONTACTO}</strong> o diciéndoselo a tu
            entrenador, y desde entonces se dejan de usar. Conectar una plataforma
            como intervals.icu o Garmin es decisión tuya y la puedes deshacer cuando
            quieras.
          </p>
          <p>
            Si tienes <strong>menos de 14 años</strong>, los consentimientos los da
            tu madre, padre o tutor (artículo 7 de la Ley Orgánica 3/2018), y es a
            ellos a quien se dirige esta política.
          </p>
        </Seccion>

        <Seccion n={3} titulo="De dónde salen">
          <p>
            Los introduces tú o tu entrenador, o llegan de las plataformas que{" "}
            <strong>tú</strong> conectas: hoy, <strong>intervals.icu</strong> (que a
            su vez recoge de Garmin, COROS, Wahoo, Polar, Suunto o Zwift si los tienes
            enlazados allí) y, cuando esté disponible, <strong>Garmin Connect</strong>{" "}
            directamente. Nada se conecta sin que lo autorices y puedes desconectarlo
            cuando quieras desde{" "}
            <Link href="/integraciones" className="underline underline-offset-2">
              Integraciones
            </Link>
            .
          </p>
          <p>
            Para no empezar de cero, tu entrenador también puede{" "}
            <strong>importar tu histórico de TrainingPeaks</strong> (los ficheros que
            se exportan desde allí): lo que entrenaste y lo que tenías planificado.
          </p>
          <p>
            Cuando conectes Garmin, los entrenos que te pone tu entrenador{" "}
            <strong>se envían a tu calendario de Garmin Connect</strong> para que
            lleguen a tu reloj: nombre, fecha, deporte y sus pasos con las zonas o
            ritmos objetivo. Antes del primer envío se te pide permiso expreso. Lo
            que llega a Garmin lo trata Garmin según su propia{" "}
            <a
              href="https://www.garmin.com/privacy/connect"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              política de privacidad de Garmin Connect
            </a>
            .
          </p>
        </Seccion>

        <Seccion n={4} titulo="Quién los ve">
          <p>
            De las personas, <strong>tu entrenador</strong>, y los titulares de la
            plataforma solo cuando hace falta para mantenerla o arreglar un fallo.
            Si estás en un grupo de entrenamiento, también tus compañeros de grupo,
            pero solo lo que tú decidas compartir con ellos (punto 8), que es
            opcional y empieza apagado. Los proveedores del punto 6 reciben lo justo
            para dar su servicio. Tus datos no se venden, no se ceden con fines
            publicitarios y no se usan para entrenar modelos de inteligencia
            artificial. Lo que llega de Garmin no se reenvía a ninguna otra
            plataforma (ni a intervals.icu ni a nadie, ni por ninguna API), y en la
            app se muestra siempre señalando que viene de Garmin.
          </p>
        </Seccion>

        <Seccion n={5} titulo="Inteligencia artificial: qué hace y con qué datos">
          <p>
            Tu entrenador tiene un asistente de inteligencia artificial (el
            «copiloto») que le ayuda a preparar, revisar y explicar tus sesiones. Para
            eso puede leer:
          </p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              tu <strong>perfil deportivo completo</strong>, que incluye{" "}
              <strong>datos de salud</strong>: tus lesiones y restricciones, tu peso
              y, si lo tienes activado, el seguimiento del ciclo menstrual;
            </li>
            <li>
              tu plan y un <strong>resumen de lo que has entrenado</strong>:
              duración, distancia, carga, pulso, potencia o ritmo medios y cómo te
              fue;
            </li>
            <li>
              cuando tu entrenador le pide un borrador para contestarte, los últimos
              mensajes de vuestra conversación, lo que reportaste de esa sesión
              (esfuerzo percibido, sensaciones y tu nota) y tu estado de carga.
            </li>
          </ul>
          <p>
            No toma decisiones por su cuenta ni te escribe solo: propone, y quien
            decide y firma es tu entrenador.
          </p>
          <p>
            En esta app, el buscador de <strong>Dónde entrenar</strong> usa la
            inteligencia artificial solo cuando no entiende tu frase con sus reglas:
            le pasa la frase (hasta 300 caracteres), sin tu nombre ni tu ubicación,
            para traducirla a una búsqueda.
          </p>
          <p>
            Todo eso lo hace el modelo de lenguaje de <strong>OpenAI</strong>, a
            través de su API, que según sus condiciones no usa esos datos para
            entrenar sus modelos. Nosotros tampoco entrenamos ningún modelo con tus
            datos. Además, los titulares usan <strong>Claude</strong>, de Anthropic,
            para desarrollar y mantener la plataforma, y tu entrenador puede
            conectarlo a la plataforma para consultar los datos de sus atletas y
            proponer sesiones (punto 6).
          </p>
          <p>
            <strong>Los datos que vienen de Garmin solo entrarán en la inteligencia
            artificial si das tu consentimiento explícito</strong>, aparte del de
            conectar la cuenta. Se te preguntará al conectar Garmin; podrás decir que
            no y la conexión funcionará igual, y podrás retirarlo en cualquier
            momento desde{" "}
            <Link href="/integraciones" className="underline underline-offset-2">
              Integraciones
            </Link>
            .
          </p>
          <p>
            Si cambia lo que hace la inteligencia artificial con tus datos, esta
            sección se actualiza y se te avisa dentro de la app.
          </p>
        </Seccion>

        <Seccion n={6} titulo="Proveedores y transferencias fuera de la UE">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <strong>Supabase</strong> (EE. UU.) — base de datos, cuentas y ficheros
              (tu foto y los adjuntos del chat).
            </li>
            <li>
              <strong>Vercel</strong> (EE. UU.) — alojamiento de las dos
              aplicaciones; sus funciones se ejecutan en Dublín.
            </li>
            <li>
              <strong>OpenAI</strong> (EE. UU.) — el copiloto, los borradores de
              respuesta, el dictado por voz de tu entrenador y el buscador de Dónde
              entrenar. Recibe lo descrito en el punto 5.
            </li>
            <li>
              <strong>Anthropic</strong> (EE. UU.) — el asistente Claude, que los
              titulares usan para desarrollar y mantener la plataforma y que tu
              entrenador puede conectar a ella. Puede ver los datos que haga falta
              para esa tarea.
            </li>
            <li>
              <strong>Apple, Google o Mozilla</strong> (EE. UU.) — el servicio de
              avisos de tu navegador o de tu móvil, solo si activas los avisos.
              Transporta el aviso cifrado hasta tu dispositivo y no puede leerlo.
            </li>
            <li>
              <strong>Open-Meteo</strong> (Suiza) — la previsión y el tiempo que hizo.
              Recibe desde nuestros servidores una coordenada redondeada a dos
              decimales, nunca quién eres.
            </li>
            <li>
              <strong>OpenStreetMap</strong> (Reino Unido) — los mapas. Las imágenes
              del mapa las pide tu navegador a <em>tile.openstreetmap.org</em>, así
              que reciben tu dirección IP y la zona que miras.
            </li>
            <li>
              <strong>Overpass</strong> (servidores públicos de datos de
              OpenStreetMap), <strong>BRouter</strong> y el{" "}
              <strong>Instituto Geográfico Nacional</strong> — instalaciones
              deportivas, rutas y su desnivel. Reciben desde nuestros servidores la
              zona o los puntos de la búsqueda, nunca quién eres.
            </li>
            <li>
              <strong>intervals.icu</strong> y, cuando esté disponible,{" "}
              <strong>Garmin</strong> — no son proveedores nuestros, sino plataformas
              que tú conectas (punto 3).
            </li>
          </ul>
          <p className="pt-2">
            Cuando un proveedor está fuera del Espacio Económico Europeo, la
            transferencia se apoya en una garantía del RGPD (artículos 44 a 46): para
            Suiza y el Reino Unido, la decisión de adecuación de la Comisión Europea;
            para las empresas de EE. UU., su adhesión al Marco de Privacidad de Datos
            UE-EE. UU. o, si no, las cláusulas contractuales tipo aprobadas por la
            Comisión que incluye su contrato de tratamiento. Si quieres una copia de
            esas garantías, pídela en <strong>{CONTACTO}</strong>.
          </p>
        </Seccion>

        <Seccion n={7} titulo="Mensajes, fotos, audios y avisos">
          <p>
            <strong>Mensajes.</strong> Los textos, las fotos y los audios del chat con
            tu entrenador se guardan en la plataforma para que los dos podáis
            releerlos. Las fotos y los audios están en un almacenamiento privado:
            solo tú y tu entrenador podéis abrirlos, con enlaces temporales que
            caducan en una hora. No se usan para publicidad ni para entrenar modelos
            de inteligencia artificial. La cámara y el micrófono solo se usan cuando
            tú eliges una foto o pulsas grabar: la app no graba nada por su cuenta.
          </p>
          <p>
            <strong>Avisos en el móvil (notificaciones push).</strong> Son opcionales:
            solo se activan si tú lo pides y tu dispositivo te da a elegir con su
            propio permiso. Al activarlos se guarda la suscripción técnica de tu
            navegador, que sirve únicamente para enviarte avisos de tus entrenos, de
            los mensajes de tu entrenador y, si estás en un grupo, de su tablón y de
            los aplausos y comentarios que recibes (punto 8). El aviso de un
            mensaje o de un comentario incluye su texto
            (puede verse en la pantalla de bloqueo) y viaja cifrado hasta tu
            dispositivo: el servicio de avisos de tu navegador —Apple, Google o
            Mozilla, según el dispositivo— solo lo transporta cifrado y no puede
            leerlo. Puedes desactivarlos cuando quieras desde los ajustes de la app
            o desde los ajustes de notificaciones de tu móvil, y se dejan de enviar.
          </p>
        </Seccion>

        {/* Sección social del grupo (1-nov-2026, spec
            entrenos-online/docs/specs/grupo-social/PLAN.md). Si cambia lo que
            se comparte, sube `versionConsentimiento` en
            lib/grupo-social/parametros.ts: la app vuelve a pedir el
            consentimiento a quien lo dio con el texto anterior. */}
        <Seccion n={8} titulo="Grupo: entrenos compartidos, rankings, insignias y comentarios">
          <p>
            Si tu entrenador te ha puesto en un grupo, en la pestaña «Grupo» de la
            app puedes compartir algunas cosas con los <strong>demás atletas de tu
            mismo grupo y con tu entrenador</strong>, y con nadie más: ni con otros
            grupos ni fuera de la plataforma. Es <strong>opcional</strong>: hay tres
            interruptores separados, empiezan apagados y no tienen nada que ver con
            darte de alta.
          </p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <strong>Compartir mis entrenos:</strong> de cada entreno hecho, tu
              nombre y la inicial de tu apellido, el título de la sesión (en los
              entrenos libres, solo el deporte), el deporte, la duración, la
              distancia, el día y, cuando se puede, la franja del día (mañana, tarde
              o noche). Solo se ven los de los últimos tres meses. Quien no comparte
              sus entrenos tampoco ve los de los demás.
            </li>
            <li>
              <strong>Compartir mis insignias:</strong> las que ganas por constancia
              con tu plan o por hitos (por ejemplo, «8 semanas seguidas»).
            </li>
            <li>
              <strong>Aparecer en los rankings:</strong> cinco clasificaciones de la
              semana (constancia con tu plan, racha, mejora frente a tus semanas
              anteriores, aplausos y comentarios dados, y horas). Se ven los tres
              primeros de cada una y tu propio puesto.
            </li>
          </ul>
          <p>
            Si compartes tus entrenos, tus compañeros pueden <strong>aplaudirlos y
            comentarlos</strong>, y tú los suyos. Tu nombre aparece en lo que aplaudes
            y comentas, y el dueño del entreno recibe un aviso en el móvil si los
            tiene activados. Tu entrenador puede borrar comentarios. Los entrenos de
            hace más de 90 días ya no admiten aplausos ni comentarios nuevos.
          </p>
          <p>
            <strong>Nunca se comparte</strong> con el grupo: pulso, potencia, el
            ritmo por tramos o por series, mapa o GPS, la hora exacta, el esfuerzo
            percibido, las sensaciones, las notas a tu entrenador, las lesiones ni el
            peso. Tampoco lo que llega de otras plataformas que no permiten
            enseñárselo a terceros. Ten en cuenta que, como se ven la duración y la
            distancia, con ellas <strong>se puede calcular tu ritmo o velocidad
            media</strong> de ese entreno.
          </p>
          <p>
            Sin compartir nada puedes leer el tablón de tu entrenador y la meta común
            del grupo: un porcentaje, sin nombres, que <strong>solo cuenta a quienes
            comparten</strong> con el grupo (si no compartes, lo tuyo no suma); si son
            menos de tres compañeros los que cuentan, no se enseñan cifras, solo si
            se alcanzó. Tus insignias se calculan igual, pero solo las ves tú y tu
            entrenador. Las insignias <strong>no usan tus lesiones</strong>: salen
            solo de lo planificado y lo hecho, tus distancias y, para la de la meta
            común, de si el grupo la alcanzó (sin cifras de los demás).
          </p>
          <p>
            <strong>Base legal:</strong> tu consentimiento, que se guarda con la
            fecha y la versión de este texto. Puedes retirarlo cuando quieras, igual
            de fácil, desde el icono de ajustes de la pestaña «Grupo» o desde
            Ajustes → Tu grupo. Desde ese momento el grupo deja de ver tus entrenos,
            tus insignias, tu puesto en los rankings y tus comentarios.
            <strong> Los menores de 16 años</strong> no pueden compartir nada ni
            aparecer en los rankings, y lo suyo no se enseña al grupo.
          </p>
          <p>
            <strong>Conservación:</strong> los aplausos, los comentarios y las
            insignias se guardan mientras seas atleta de tu entrenador y se borran
            con tu cuenta. Un comentario borrado deja de verse en el acto y su texto
            no se guarda. El
            historial de tus decisiones de consentimiento se guarda como prueba de
            que lo diste o lo retiraste mientras exista tu cuenta.
          </p>
        </Seccion>

        <Seccion n={9} titulo="Cuánto tiempo se conservan">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <strong>Tu histórico deportivo y el chat</strong> (mensajes, fotos y
              audios): mientras sigas con tu entrenador y <strong>12 meses</strong>{" "}
              más después de la baja, para que puedas volver sin perder tu
              historial. Pasado ese plazo se borran solos.
            </li>
            <li>
              <strong>El cuestionario del alta</strong>: 30 días desde que se crea tu
              ficha. Después solo se guarda la prueba de tu consentimiento (qué
              versión del texto aceptaste y cuándo).
            </li>
            <li>
              <strong>Tus sitios del tiempo</strong>: hasta que los borres o borres tu
              cuenta.
            </li>
            <li>
              <strong>La suscripción a los avisos</strong>: hasta que los desactivas.
            </li>
            <li>
              <strong>Las conversaciones del copiloto</strong>: en la cuenta de tu
              entrenador, hasta que las borra.
            </li>
            <li>
              <strong>Lo que compartes con tu grupo</strong> (aplausos, comentarios,
              insignias y el historial de tu consentimiento): como se cuenta en el
              punto 8.
            </li>
            <li>
              <strong>Si borras tu cuenta</strong> (o tu entrenador elimina tu
              ficha), se borra todo lo tuyo a la vez: tu
              ficha, tu acceso, tu foto, los adjuntos del chat y tus datos del alta,
              salvo la prueba del consentimiento.
            </li>
          </ul>
        </Seccion>

        <Seccion n={10} titulo="Tus derechos">
          <p>
            Puedes acceder a tus datos, corregirlos, borrarlos, oponerte a su
            tratamiento, limitarlo o llevártelos a otro sitio (artículos 15 a 22 del
            RGPD), y retirar tu consentimiento cuando quieras.
          </p>
          <p>
            Dos de ellos los tienes <strong>en la propia app</strong>, en{" "}
            <Link href="/ajustes" className="underline underline-offset-2">
              Ajustes
            </Link>
            : <strong>«Descargar mis datos»</strong>, que te da una copia en un
            formato que puedes llevarte, y <strong>«Borrar mi cuenta»</strong>, que
            lo borra todo como se cuenta en el punto 9. Para todo lo demás, o si lo
            prefieres, escribe a <strong>{CONTACTO}</strong>. Te contestamos en{" "}
            <strong>un mes</strong> como máximo; si la petición es muy compleja ese
            plazo puede ampliarse dos meses más, y te lo diríamos dentro del primer
            mes (artículo 12.3).
          </p>
          <p>
            Si crees que no se han atendido como debían, puedes reclamar ante la
            Agencia Española de Protección de Datos (
            <a
              href="https://www.aepd.es"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              aepd.es
            </a>
            ).
          </p>
        </Seccion>

        <Seccion n={11} titulo="Desconectar una plataforma">
          <p>
            En{" "}
            <Link href="/integraciones" className="underline underline-offset-2">
              Integraciones
            </Link>{" "}
            puedes retirar el permiso de intervals.icu (y el de Garmin, cuando esté)
            cuando quieras; el de Garmin, también desde la propia Garmin Connect.
            Retirarlo corta la entrada de datos nuevos y el envío de entrenos. Al
            desconectar Garmin eliges si tu entrenador conserva tu historial de
            actividades de Garmin o si se borra; si eliges borrarlo, se borra en un
            plazo máximo de 30 días, ficheros .FIT incluidos.
          </p>
        </Seccion>

        <Seccion n={12} titulo="Cookies y almacenamiento en tu dispositivo">
          <p>
            No hay cookies de publicidad ni de analítica. Todo lo que se guarda en
            tu dispositivo es técnico o lo pides tú, así que no necesita tu
            consentimiento (artículo 22.2 de la LSSI) y por eso no hay aviso de
            cookies: aquí tienes la lista completa.
          </p>
          <p>
            <strong>Cookies</strong>
          </p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <strong>La de tu sesión</strong> (Supabase): mantiene tu sesión
              iniciada. Se renueva mientras usas la app y se borra al cerrar sesión.
            </li>
            <li>
              <strong>nexo_tiempo_donde</strong>: la posición de tu dispositivo,
              redondeada, cuando tienes activado «Usar mi ubicación». Dura 30
              minutos.
            </li>
            <li>
              <strong>nexo_tiempo_buscado</strong>: el sitio que has buscado en «El
              tiempo» sin guardarlo. Dura 2 horas.
            </li>
            <li>
              <strong>icu_oauth_state</strong>: un código de un solo uso mientras
              conectas intervals.icu, para comprobar que la vuelta es tuya. Dura 10
              minutos.
            </li>
          </ul>
          <p>
            <strong>Almacenamiento local del navegador</strong> (no sale de tu
            dispositivo)
          </p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <strong>nexo.tiempo.usarMiUbicacion</strong>: si has activado «Usar mi
              ubicación» en este dispositivo.
            </li>
            <li>
              <strong>entrenos:tutorial-visto:v2</strong>: que ya viste el tutorial.
            </li>
            <li>
              <strong>entrenos:avisos-cerrados:v1</strong>: los avisos de «Hoy» que
              has cerrado.
            </li>
            <li>
              <strong>nexo:coach-avisos-descartado</strong>: que dijiste «Ahora no» a
              activar los avisos del chat.
            </li>
            <li>
              <strong>integraciones:v1:…</strong>: los pasos que marcaste como
              hechos en el asistente de Integraciones.
            </li>
            <li>
              <strong>alta:…</strong>: el borrador del cuestionario del alta mientras
              lo rellenas, para que no lo pierdas.
            </li>
          </ul>
          <p>
            La app también guarda en tu dispositivo sus propios ficheros (iconos y
            código) para abrir más rápido y funcionar sin conexión; ahí no van datos
            tuyos. La app del entrenador usa además su cookie de sesión, algunas
            preferencias de pantalla en su navegador y mide visitas de forma
            agregada con la analítica de Vercel, que no usa cookies ni identifica a
            nadie.
          </p>
        </Seccion>

        <Seccion n={13} titulo="Seguridad">
          <p>
            Los datos viajan cifrados, cada persona solo puede leer lo suyo (tu
            entrenador, lo de sus atletas), las fotos y los adjuntos están en
            almacenamiento privado y las credenciales de las plataformas conectadas
            no se muestran nunca. Si hubiera una brecha que pusiera en riesgo tus
            datos, se comunicaría a la Agencia Española de Protección de Datos en
            72 horas y, si el riesgo para ti fuera alto, se te avisaría sin
            dilación (artículos 33 y 34 del RGPD).
          </p>
        </Seccion>

        <Seccion n={14} titulo="Cambios en esta política">
          <p>
            Si cambia algo importante se avisa dentro de la app, y aquí siempre está
            la fecha de la última revisión.
          </p>
        </Seccion>
        <p className="pt-2 text-xs text-[color:var(--color-fg-subtle)]">
          Garmin y Garmin Connect son marcas de Garmin Ltd. o sus filiales.
        </p>
        </div>
      </Prose>
    </Page>
    </main>
  );
}

function Dato({
  que,
  detalle,
  para,
  especial = false,
}: {
  que: string;
  detalle: string;
  para: string;
  /** Categoría especial del RGPD (salud): se marca, porque cambia las reglas. */
  especial?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 border-l-2 border-[color:var(--color-border)] pl-3">
      <p className="text-sm font-medium text-[color:var(--color-fg)]">
        {que}
        {especial ? (
          <span className="ml-2 rounded bg-[color:var(--color-warning)]/15 px-1.5 py-0.5 text-xs font-normal text-[color:var(--color-warning-text)]">
            datos de salud
          </span>
        ) : null}
      </p>
      <p>{detalle}</p>
      <p className="text-[color:var(--color-fg-subtle)]">Para qué: {para}</p>
    </div>
  );
}
