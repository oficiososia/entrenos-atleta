import type { Metadata } from "next";
import Link from "next/link";

import { MarcoLegal } from "@/components/legal/marco-legal";
import { idDeSeccion, Seccion } from "@/components/legal/seccion";
import {
  ENLACES_A_GOOGLE_MAPS,
  NOMBRE_CONSENTIMIENTO,
  OBLIGATORIOS,
  SI_LO_RETIRAS,
  SUFIJO_DE_VERSION_CON_CORREO,
  TIPOS_DE_CONSENTIMIENTO,
  VERSIONES,
  textoDe,
} from "@/lib/consentimientos/textos";
import {
  CONTACTO_DATOS as CONTACTO,
  OPERADOR_MARCA,
  OPERADOR_NOMBRE,
  RESPONSABLE_NOMBRE,
} from "@/lib/legal/titular";
import { enviadorDelEntorno } from "@/lib/preparacion-carrera/correo";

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
 * 23-oct-2026): la ruta `/privacy` de la app del entrenador redirige aquí.
 * Cualquier cambio de la política se hace en este fichero y en ningún otro, y
 * sube `VERSION` (la citan los consentimientos y la aceptación del alta).
 *
 * BORRADOR GARMIN (23-oct-2026): la conexión directa con Garmin Connect, la
 * declaración de IA de la §15.10 de su acuerdo (FRM-0952) y su marca. Habla de
 * Garmin como algo que llegará («cuando esté disponible»).
 *
 * REVISIÓN DEL 10-NOV-2026 (auditoría `entrenos-online/docs/legal/
 * AUDITORIA-CUMPLIMIENTO-2026-11-10.md`, anexo A): Nexo y Entrenos son lo
 * mismo; §1 sin «se rige por un contrato» (R-02: el contrato de encargo está
 * sin firmar); «Mandar una mejora» (R-07); marcas precalculadas y miniaturas;
 * metas del mes, «Récord del grupo», «Mes récord», logros, el feed y los avisos
 * del grupo (empujón y cierre del mes); la IA con consentimiento APARTE para la
 * salud (R-01 a); qué se conserva al borrar (R-06: la prueba MÍNIMA de los
 * consentimientos, 3 años) y el copiloto; lista COMPLETA de cookies y
 * almacenamiento de las DOS apps (L-02); la descarga completa (R-05).
 *
 * ⚖️ CLÁUSULAS QUE DEBE VALIDAR UN ABOGADO antes de publicar (marcadas abajo
 * con «⚖️» en un comentario junto a cada una):
 *   A. §1 — papeles: entrenador responsable, titulares encargados (¿o hay
 *      corresponsabilidad, art. 26, en las sugerencias y la mejora del
 *      producto? auditoría R-13 y §6.1).
 *   B. §2 — base de «Mandar una mejora» (6.1.b o 6.1.f) y su plazo.
 *   C. §2 y §5 — consentimiento de salud y consentimiento APARTE para la IA
 *      (arts. 7.4 y 9.2.a; auditoría R-01).
 *   D. §6 — garantías de las transferencias a EE. UU. (DPF / cláusulas tipo):
 *      el texto describe el mecanismo; los DPA están SIN ACEPTAR (R-02).
 *   E. §9 — conservar 3 años la prueba mínima de los consentimientos tras el
 *      borrado (arts. 5.2, 7.1, 17.3.e) y el plazo del copiloto.
 *   F. §12 — exención de consentimiento de cookies y almacenamiento (LSSI 22.2).
 * Los marcadores visibles «[POR COMPLETAR: …]» los rellena el dueño (lista en
 * `entrenos-online/docs/legal/PENDIENTE-DUENO.md`).
 *
 * REVISIÓN DEL 29-NOV-2026 (validación legal SIN abogado, decisión del dueño:
 * `entrenos-online/docs/legal/preparar-carrera/VALIDACION-DATOS.md` §4, §5, §6,
 * §7, §9 y §10; decisiones P-2 y P-4): el apartado propio «Preparar la carrera»
 * (§14, ancla `#preparar-carrera`), con su IA (Anthropic Ireland, Limited y
 * Anthropic, PBC, cláusulas tipo), el chat (solo con 18 o más; la puerta de
 * salud; el entrenador lo lee desde que se acepta esta versión), los plazos y
 * los derechos; §6 con la entidad irlandesa y la garantía; §9 manda al §14; §12
 * nombra Vercel BotID del formulario público. Con esta versión sube la de
 * `terminos` (`lib/consentimientos/textos.ts`): Nexo la vuelve a pedir al entrar,
 * y ese es el aviso en la app. Lo marcado «{pública}» en la validación espera a
 * que se encienda la página pública (P-3) y NO está aquí.
 *
 * REVISIÓN DEL 1-DIC-2026 («mi hotel», decisión del dueño; validado SIN abogado en
 * `entrenos-online/docs/legal/preparar-carrera/VALIDACION-DATOS.md` §13): el
 * punto 14 dice qué se guarda de dónde se aloja (solo un punto a unos 100 m,
 * nunca la dirección; no va a la IA; se borra con el informe) y el punto 6
 * nombra a Nominatim (Fundación OpenStreetMap, Reino Unido), que recibe desde
 * nuestro servidor el texto escrito. Es un dato y un destinatario nuevos: sube
 * `VERSIONES.terminos` (`terminos-2026-12-01.1`) y Nexo la vuelve a pedir con
 * su novedad (el aviso en la app del punto 15).
 *
 * REVISIÓN DEL 14-DIC-2026 (la IA de las dos apps pasa a Claude; validado SIN
 * abogado en `entrenos-online/docs/legal/cambio-encargado-ia-2026-12.md`): el
 * punto 5 dice que el copiloto, los borradores y el buscador de Dónde entrenar
 * los hace Claude (Anthropic: no entrena con los datos, los borra a los 30 días)
 * y que OpenAI solo pasa a texto el dictado del entrenador y busca en la
 * biblioteca de metodología; el punto 6 reparte las tareas entre los dos.
 *
 * Si cambia una cookie o una clave de `localStorage`/`sessionStorage` en
 * CUALQUIERA de las dos apps, cambia §12. Strava salió del producto el
 * 24-oct-2026: aquí no se nombra como fuente.
 */

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Qué datos tratan Nexo y Entrenos, para qué, quién los ve y cómo ejercer tus derechos.",
};

/** Fecha de la última revisión del texto. */
const ACTUALIZADA = "14 de diciembre de 2026";

/**
 * Versión del texto: cambiar una coma es una versión nueva. La 30-nov aclaró en el
 * punto 14 la calculadora del peso (VALIDACION-PESO §6), sin uso nuevo. La 1-dic
 * añade «dónde te alojas» (punto 14) y Nominatim (punto 6): dato y destinatario
 * nuevos, así que sube `VERSIONES.terminos` y se vuelve a pedir al entrar.
 * La 2-dic (migración 52, VALIDACION-DATOS §14) dice en el punto 14 que, con la
 * «entrega automática» de su entrenador encendida, el plan pedido desde el
 * formulario público puede llegar SIN que él lo revise: sube esta versión (el
 * texto cambia), pero NO `VERSIONES.terminos`, porque a quien tiene cuenta no
 * le cambia nada (no hay uso nuevo de sus datos, art. 13.3) y quien pide sin
 * cuenta lo lee antes de pedir, en la primera capa, con su casilla propia.
 * La 3-dic (migración 55, VALIDACION-DATOS §16): la entrega automática ya no
 * llega «en unos minutos» sino a la hora que se le dice al pedir, la puede
 * encender el interruptor general y el entrenador puede pararla; el texto
 * cambia, sube esta versión y, por lo mismo que la del 2-dic, NO `terminos`.
 * EL CORREO DEL AVISO «ya está listo» (y Resend en el punto 6) SOLO aparece
 * con proveedor de correo de verdad (`enviadorDelEntorno().real`: las dos
 * variables puestas); entonces la versión lleva `-c`: sube SOLA el día que se
 * enciende, sin tocar nada aquí (§16.2).
 * La 4-dic (decisión del dueño, VALIDACION-DATOS §14): el punto 14 deja de decir
 * nada de la revisión del entrenador (ni que la hay ni que no) y llama «plan» a lo
 * que recibe; la entrega automática sigue informada (cuándo llega, con reglas y
 * una IA). Sube esta versión; NO `VERSIONES.terminos`: a quien tiene cuenta no le
 * cambia ningún uso de sus datos (art. 13.3).
 * La 14-dic (la IA pasa de OpenAI a Claude; `entrenos-online/docs/legal/
 * cambio-encargado-ia-2026-12.md`): el copiloto, los borradores y el buscador de
 * Dónde entrenar los hace Anthropic (ya encargado y ya nombrado en el
 * consentimiento `ia_salud`); OpenAI queda solo para el dictado por voz y la
 * búsqueda en la biblioteca de metodología. Mismos fines, mismos datos, ningún
 * destinatario nuevo: sube esta versión; `VERSIONES.terminos` NO se ha subido
 * (el aviso en la app es decisión del dueño, ver ese documento).
 */
const VERSION_PRIVACIDAD = "privacidad-2026-12-14.1";

/** Los apartados, en orden: el índice de `<MarcoLegal>` y los `<Seccion>` salen de aquí. */
const APARTADOS = [
  "Quién trata tus datos",
  "Qué datos se tratan y para qué",
  "De dónde salen",
  "Quién los ve",
  "Inteligencia artificial: qué hace y con qué datos",
  "Proveedores y transferencias fuera de la UE",
  "Mensajes, fotos, audios y avisos",
  "Grupo: entrenos compartidos, rankings, metas, insignias y comentarios",
  "Cuánto tiempo se conservan y qué queda al borrar",
  "Tus derechos",
  "Desconectar una plataforma",
  "Cookies y almacenamiento en tu dispositivo",
  "Seguridad",
  "Preparar la carrera",
  "Cambios en esta política",
] as const;

const enlace = "underline underline-offset-2";

export default function PrivacidadPage() {
  // (55) El aviso por correo y Resend, solo con proveedor de verdad; y entonces, otra versión.
  const conCorreo = enviadorDelEntorno().real;
  const version = `${VERSION_PRIVACIDAD}${conCorreo ? SUFIJO_DE_VERSION_CON_CORREO : ""}`;
  return (
    <MarcoLegal
      titulo="Política de privacidad"
      actualizada={ACTUALIZADA}
      version={version}
      apartados={APARTADOS}
    >
      <p className="leading-relaxed">
        La aplicación del atleta se llama <strong>Nexo</strong>; la plataforma
        completa, con la app de tu entrenador, se llama <strong>Entrenos</strong>.
        Con ella tu entrenador, <strong>{RESPONSABLE_NOMBRE}</strong>, planifica y
        sigue tu entrenamiento de triatlón: él planifica tu temporada en su app y
        tú ves tus entrenos en Nexo, donde se recoge lo que haces. Esta política
        vale para las dos. El uso se rige por los{" "}
        <Link href="/terminos" className={enlace}>
          términos de uso
        </Link>{" "}
        y quién presta el servicio está en el{" "}
        <Link href="/aviso-legal" className={enlace}>
          aviso legal
        </Link>
        .
      </p>

      {/* ⚖️ A — papeles del art. 4.7/4.8/28 (y posible art. 26). */}
      <Seccion n={1} titulo={APARTADOS[0]}>
        <p>
          El responsable es tu entrenador, <strong>{RESPONSABLE_NOMBRE}</strong>,
          que usa esta plataforma para entrenarte. Para cualquier cosa relacionada
          con tus datos, escribe a <strong>{CONTACTO}</strong>.
        </p>
        <p>
          La aplicación la desarrollan y la mantienen{" "}
          <strong>{OPERADOR_NOMBRE}</strong> ({OPERADOR_MARCA}),{" "}
          <strong>por encargo de tu entrenador y según sus instrucciones</strong>{" "}
          (artículo 28 del RGPD): tratan los datos solo para que la plataforma
          funcione. Entrenos no se comercializa: es{" "}
          <strong>gratuito y sin ánimo de lucro</strong>, nadie paga por usarlo y
          tus datos no se usan para ganar dinero.
        </p>
      </Seccion>

      <Seccion n={2} titulo={APARTADOS[1]}>
        <Dato
          que="Identidad y contacto"
          detalle="Nombre y apellidos, correo, fecha de nacimiento, sexo y tu foto si la subes."
          para="Identificarte, que tu entrenador sepa quién eres y poder escribirte."
        />
        <Dato
          que="Cuestionario del alta"
          detalle="Lo que rellenas al darte de alta (o tu madre, padre o tutor si tienes menos de 14 años) y la prueba de tus consentimientos: qué versión del texto aceptaste y cuándo."
          para="Crear tu ficha. Pasados 30 días se borra el cuestionario y solo se guarda la prueba de los consentimientos."
        />
        <Dato
          que="Perfil deportivo"
          detalle="Nivel por disciplina, umbrales (FTP, ritmo umbral, CSS, frecuencia cardiaca máxima y de reposo), zonas, años de experiencia, horas y días disponibles, material y piscina."
          para="Calcular tus zonas de entrenamiento y ajustar el plan a lo que puedes hacer."
        />
        <Dato
          que="Salud"
          detalle="Lesiones y su evolución (etapas, ajustes del plan y el dolor de 0 a 10 que reportes), restricciones, el peso, notas de salud y el seguimiento del ciclo menstrual si lo activas."
          para="No prescribirte lo que pueda hacerte daño y adaptar la carga."
          especial
        />
        <Dato
          que="Entrenamiento y actividad"
          detalle="Los entrenos que te asignan y los que haces, con lo que reportas de ellos (esfuerzo percibido, sensaciones y notas): duración, distancia, ritmo, potencia, frecuencia cardiaca, cadencia, calorías, desnivel, vueltas, las series segundo a segundo y la ruta GPS cuando la actividad la trae. Con eso se calculan y se guardan tus mejores marcas (por ejemplo, tu mejor potencia de 5 minutos o tu ritmo más rápido en 5 km), pequeños gráficos de cada actividad y el tiempo que hacía donde y cuando saliste, para que la app cargue rápido; se recalculan si cambian tus actividades y se borran con ellas."
          para="Seguir tu progreso, medir tu carga y comparar lo planificado con lo hecho."
        />
        <Dato
          que="Tus segmentos"
          detalle="Los trozos de recorrido que marcas sobre tus salidas o sobre tus rutas guardadas, o que guardas de las subidas que la app te propone en una actividad: su trazado, su nombre y, de cada vez que pasas por ellos, el tiempo, la potencia, el pulso y la cadencia, que se calculan de tus actividades. Dicen por dónde entrenas: los ves tú y tu entrenador y no salen en el grupo. Se borran cuando los borras y con tu cuenta, y van en la descarga de tus datos."
          para="Cronometrarte en los trozos que tú eliges y ver cómo vas en ellos."
        />
        <Dato
          que="Datos de Garmin Connect"
          detalle="Cuando la conexión directa esté disponible y conectes tu cuenta de Garmin: tus actividades (resumen, vueltas, pulso, potencia, ritmo, cadencia, la ruta GPS y el fichero .FIT original que genera tu reloj). No se piden tus datos de salud diarios (sueño, estrés, variabilidad cardiaca)."
          para="Que tu entrenador vea lo que haces sin que tengas que subir nada, y comparar lo planificado con lo hecho."
        />
        <Dato
          que="Tu localidad y tus sitios del tiempo"
          detalle="La localidad que eliges para el tiempo y los sitios que guardas, hasta cinco: su nombre y sus coordenadas redondeadas a dos decimales (un margen de alrededor de un kilómetro). Uno de ellos es el principal."
          para="Enseñarte la previsión de tus entrenos al aire libre (lluvia por horas, calor) y el ajuste de ritmo por calor. Los borras cuando quieras desde Ajustes › Tus sitios para el tiempo."
        />
        <Dato
          que="Ubicación de tu dispositivo"
          detalle="Solo si activas «Usar mi ubicación» en Ajustes › Tus sitios para el tiempo (se activa por dispositivo), o cuando pulsas buscar cerca de ti en Dónde entrenar. La app nunca pide el permiso de ubicación por abrir una pantalla. Para el tiempo, la posición se redondea a dos decimales y se guarda 30 minutos en una cookie de tu navegador, no en tu ficha; para Dónde entrenar se usa en esa búsqueda y no se guarda."
          para="Darte el tiempo de donde estás y encontrarte piscinas, pistas, tramos y rutas cerca."
        />
        <Dato
          que="Mensajes"
          detalle="Lo que os escribís tu entrenador y tú dentro de la app: textos, y las fotos y los audios que enviéis o recibáis."
          para="Que podáis hablar sin salir de la plataforma, y mandaros una foto o una nota de voz cuando el texto no basta."
        />
        <Dato
          que="Lo que compartes con tu grupo"
          detalle="Solo si tu entrenador te ha puesto en un grupo y tú lo activas: lo que eliges compartir con tus compañeros, los aplausos y comentarios, tus insignias, los avisos del grupo que te llegan y la prueba de tu consentimiento (detalle en el punto 8)."
          para="Entrenar acompañado: ver lo que hace tu grupo, animaros y las metas comunes."
        />
        {/* ⚖️ B — base y plazo de «Mandar una mejora» (auditoría R-07, R-13). */}
        <Dato
          que="Mejoras y fallos que nos mandas"
          detalle="Lo que escribes en «Mandar una mejora» (en Ajustes o en la pantalla de error): el tipo (idea o fallo), tu texto, la pantalla desde la que lo mandas y el modelo de navegador y sistema de tu dispositivo."
          para="Arreglar fallos y mejorar la app. Lo leen tu entrenador y los titulares de la plataforma. Es voluntario y se borra con tu cuenta."
        />
        <Dato
          que="Conversaciones con el copiloto"
          detalle="Lo que tu entrenador le pregunta al asistente de inteligencia artificial y el contexto de entrenamiento que necesita para responder (detalle en el punto 5)."
          para="Ayudar a tu entrenador a preparar y explicar tus sesiones."
        />
        <Dato
          que="Datos técnicos"
          detalle="Tu sesión y, si activas los avisos, la suscripción técnica de tu navegador (un identificador y unas claves que permiten enviar el aviso a ese dispositivo y no a otro), y qué avisos del grupo se te han enviado, para no repetirlos."
          para="Que la app funcione y puedas recibir notificaciones."
        />
        {/* ⚖️ C — consentimiento de salud (9.2.a) y su retirada (7.3). */}
        <p className="pt-2">
          <strong>Base legal.</strong> Casi todo se trata porque es necesario para
          la <strong>relación de entrenamiento</strong> que tienes con tu entrenador
          o para darte una función que tú pides, como los sitios del tiempo, tu
          ubicación, los avisos o «Mandar una mejora» (artículo 6.1.b del RGPD). Los
          datos de salud son una categoría especial y se tratan{" "}
          <strong>solo con tu consentimiento explícito</strong> (artículo 9.2.a). Que
          el asistente de inteligencia artificial lea también tu salud es{" "}
          <strong>otro consentimiento, aparte y opcional</strong> (punto 5). Lo que
          compartes con tu grupo también va por consentimiento (punto 8). Puedes
          retirar cualquiera de ellos cuando quieras (artículo 7.3), igual de fácil
          que lo diste, desde{" "}
          <Link href="/ajustes" className={enlace}>
            Ajustes
          </Link>{" "}
          o escribiendo a <strong>{CONTACTO}</strong>, y desde entonces se dejan de
          usar. Conectar una plataforma como intervals.icu o Garmin es decisión tuya
          y la puedes deshacer cuando quieras.
        </p>
        <p>
          Si tienes <strong>menos de 14 años</strong>, los consentimientos los da tu
          madre, padre o tutor (artículo 7 de la Ley Orgánica 3/2018), y es a ellos a
          quien se dirige esta política.
        </p>
      </Seccion>

      <Seccion n={3} titulo={APARTADOS[2]}>
        <p>
          Los introduces tú o tu entrenador, o llegan de las plataformas que{" "}
          <strong>tú</strong> conectas: hoy, <strong>intervals.icu</strong> (que a su
          vez recoge de Garmin, COROS, Wahoo, Polar, Suunto o Zwift si los tienes
          enlazados allí) y, cuando esté disponible, <strong>Garmin Connect</strong>{" "}
          directamente. Nada se conecta sin que lo autorices y puedes desconectarlo
          cuando quieras desde{" "}
          <Link href="/integraciones" className={enlace}>
            Integraciones
          </Link>
          .
        </p>
        <p>
          Para no empezar de cero, tu entrenador también puede{" "}
          <strong>importar tu histórico de TrainingPeaks</strong>: los ficheros que
          él exporta desde allí (lo que entrenaste, sus series y lo que tenías
          planificado). La plataforma no entra en TrainingPeaks ni recoge nada de
          allí por su cuenta.
        </p>
        <p>
          Cuando conectes Garmin, los entrenos que te pone tu entrenador{" "}
          <strong>se envían a tu calendario de Garmin Connect</strong> para que
          lleguen a tu reloj: nombre, fecha, deporte y sus pasos con las zonas o
          ritmos objetivo. Antes del primer envío se te pide permiso expreso. Lo que
          llega a Garmin lo trata Garmin según su propia{" "}
          <a
            href="https://www.garmin.com/privacy/connect"
            target="_blank"
            rel="noopener noreferrer"
            className={enlace}
          >
            política de privacidad de Garmin Connect
          </a>
          .
        </p>
      </Seccion>

      <Seccion n={4} titulo={APARTADOS[3]}>
        <p>
          De las personas, <strong>tu entrenador</strong>, y los titulares de la
          plataforma solo cuando hace falta para mantenerla, arreglar un fallo o leer
          las mejoras que mandas. Si estás en un grupo de entrenamiento, también tus
          compañeros de grupo, pero solo lo que tú decidas compartir con ellos (punto
          8), que es opcional y empieza apagado. Los proveedores del punto 6 reciben
          lo justo para dar su servicio. Tus datos no se venden, no se ceden con fines
          publicitarios y no se usan para entrenar modelos de inteligencia
          artificial. Lo que llega de Garmin no se reenvía a ninguna otra plataforma
          (ni a intervals.icu ni a nadie, ni por ninguna API), y en la app se muestra
          siempre señalando que viene de Garmin.
        </p>
      </Seccion>

      {/* ⚖️ C — consentimiento APARTE para la IA (auditoría R-01, salida a; anexo A.3).
          Este texto describe el modelo de consentimientos de la migración
          20261110100000: sin ella aplicada, la IA no ve la salud de nadie (falla
          cerrado: lib/consentimientos/ia-salud.ts del repo del entrenador). */}
      <Seccion n={5} titulo={APARTADOS[4]}>
        <p>
          Tu entrenador tiene un asistente de inteligencia artificial (el
          «copiloto») que le ayuda a preparar, revisar y explicar tus sesiones. Para
          eso puede leer:
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            tu <strong>perfil deportivo</strong> (nivel, umbrales, zonas,
            disponibilidad y material);
          </li>
          <li>
            tu plan y un <strong>resumen de lo que has entrenado</strong>: duración,
            distancia, carga, pulso, potencia o ritmo medios y cómo te fue;
          </li>
          <li>
            cuando tu entrenador le pide un borrador para contestarte, los últimos
            mensajes de vuestra conversación, lo que reportaste de esa sesión
            (esfuerzo percibido, sensaciones y tu nota) y tu estado de carga;
          </li>
          <li>
            <strong>tus datos de salud</strong> (lesiones, restricciones, peso y,
            si lo tienes activado, el ciclo menstrual){" "}
            <strong>solo si das ese consentimiento aparte</strong>. Es opcional, empieza
            desmarcado y no tiene nada que ver con darte de alta: si no lo das, la app
            funciona igual y el asistente no ve tu salud (como mucho, que tienes una
            restricción activa, para que tu entrenador la mire él). Lo cambias cuando
            quieras desde{" "}
            <Link href="/ajustes" className={enlace}>
              Ajustes
            </Link>
            .
          </li>
        </ul>
        <p>
          No toma decisiones por su cuenta ni te escribe solo: propone, y quien
          decide y firma es tu entrenador.
        </p>
        <p>
          En esta app, el buscador de <strong>Dónde entrenar</strong> usa la
          inteligencia artificial (Claude, de Anthropic) solo cuando no entiende tu
          frase con sus reglas: le pasa la frase (hasta 300 caracteres), sin tu nombre
          ni tu ubicación, para traducirla a una búsqueda.
        </p>
        <p>
          En <strong>Preparar la carrera</strong>, el texto de tu informe y las
          respuestas del chat de tu carrera los redacta <strong>Claude</strong>, de
          Anthropic: qué recibe y qué no, en el{" "}
          <a href="#preparar-carrera" className={enlace}>
            punto 14
          </a>
          .
        </p>
        <p>
          El copiloto y los borradores de respuesta también los hace{" "}
          <strong>Claude</strong>, de Anthropic (punto 6), a través de su API. Según
          sus condiciones comerciales, no entrena sus modelos con esos datos y los
          borra a los 30 días (más tiempo solo lo que marque por incumplir su
          política de uso). Nosotros tampoco entrenamos ningún modelo con tus datos.
        </p>
        <p>
          Dos tareas de la app de tu entrenador siguen con <strong>OpenAI</strong>{" "}
          (EE. UU.), también por su API, que según sus condiciones no usa esos datos
          para entrenar sus modelos: pasar a texto lo que tu entrenador dicta por voz,
          y la búsqueda del copiloto en su biblioteca de metodología, que solo recibe
          el texto de esa búsqueda (lo escribe el copiloto; no tu ficha ni tu nombre).
        </p>
        <p>
          Además, los titulares usan Claude para desarrollar y mantener la
          plataforma, y tu entrenador puede conectarlo a la plataforma para consultar
          los datos de sus atletas y proponer sesiones (punto 6).
        </p>
        <p>
          <strong>
            Los datos que vienen de Garmin solo entrarán en la inteligencia artificial
            si das tu consentimiento explícito
          </strong>
          , aparte del de conectar la cuenta. Se te preguntará al conectar Garmin;
          podrás decir que no y la conexión funcionará igual, y podrás retirarlo en
          cualquier momento desde{" "}
          <Link href="/integraciones" className={enlace}>
            Integraciones
          </Link>
          .
        </p>
        <p>
          Si cambia lo que hace la inteligencia artificial con tus datos, esta sección
          se actualiza y se te avisa dentro de la app.
        </p>
        {/* Los textos literales salen de lib/consentimientos/textos.ts (espejo en
            las dos apps): son los mismos que se guardan en `consentimientos`. */}
        <p>Estos son, palabra por palabra, los consentimientos que se te piden:</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          {TIPOS_DE_CONSENTIMIENTO.map((tipo) => (
            <li key={tipo}>
              <strong>{NOMBRE_CONSENTIMIENTO[tipo]}</strong>
              {OBLIGATORIOS.includes(tipo) ? " (obligatorio)" : " (opcional)"} ·{" "}
              <span className="text-xs">{VERSIONES[tipo]}</span>: «{textoDe(tipo)}»{" "}
              {SI_LO_RETIRAS[tipo]}
            </li>
          ))}
        </ul>
      </Seccion>

      {/* ⚖️ D — transferencias (arts. 28 y 44-46). Este texto NO afirma que los
          DPA estén aceptados ni que cada empresa esté en el DPF: describe el
          mecanismo. Comprobar cada una en dataprivacyframework.gov y aceptar
          los DPA (PENDIENTE-DUENO.md) ANTES de publicar. */}
      <Seccion n={6} titulo={APARTADOS[5]}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>Supabase</strong> (EE. UU.; los datos se alojan en la Unión Europea) —
            base de datos, cuentas y ficheros (tu foto, los adjuntos del chat y las
            fotos del chat del grupo).
          </li>
          <li>
            <strong>Vercel</strong> (EE. UU.) — alojamiento de las dos aplicaciones;
            sus funciones se ejecutan en Dublín. Sus registros técnicos guardan por
            poco tiempo las peticiones a la app.
          </li>
          <li>
            <strong>Anthropic Ireland, Limited</strong> (Irlanda), que se apoya en{" "}
            <strong>Anthropic, PBC</strong> (EE. UU.) — el modelo Claude: el copiloto
            y los borradores de respuesta de tu entrenador y el buscador de Dónde
            entrenar (punto 5), y el texto de los informes de Preparar la carrera y las
            respuestas de su chat (punto 14). El envío a EE. UU. va con las{" "}
            <strong>cláusulas contractuales tipo</strong> de la Comisión Europea
            (Decisión 2021/914, de encargado a encargado) que incorpora su acuerdo de
            tratamiento de datos. También es el asistente Claude, que los titulares
            usan para desarrollar y mantener la plataforma y que tu entrenador puede
            conectar a ella; puede ver los datos que haga falta para esa tarea.
          </li>
          <li>
            <strong>OpenAI</strong> (EE. UU.) — dos tareas de la app de tu entrenador:
            pasar a texto su dictado por voz y la búsqueda del copiloto en la
            biblioteca de metodología, de la que solo recibe el texto de la búsqueda
            (punto 5).
          </li>
          {conCorreo ? (
            <li>
              <strong>Resend</strong> (EE. UU.) — envía el único correo del aviso «ya
              está listo» de Preparar la carrera, si lo pides (punto 14): tu correo y tu
              enlace, nada más. La transferencia va con las garantías del RGPD de su
              acuerdo de tratamiento de datos.
            </li>
          ) : null}
          <li>
            <strong>Apple, Google o Mozilla</strong> (EE. UU.) — el servicio de avisos
            de tu navegador o de tu móvil, solo si activas los avisos. Transporta el
            aviso cifrado hasta tu dispositivo y no puede leerlo.
          </li>
          <li>
            <strong>Open-Meteo</strong> (Suiza) — la previsión y el tiempo que hizo en
            tus actividades. Recibe desde nuestros servidores una coordenada
            redondeada a dos decimales, nunca quién eres.
          </li>
          <li>
            <strong>OpenFreeMap</strong> y <strong>Mapterhorn</strong> — los mapas y su
            relieve, con datos de OpenStreetMap. El dibujo del mapa lo pide tu
            navegador a <em>tiles.openfreemap.org</em> y, si enciendes el 3D, el
            relieve a <em>tiles.mapterhorn.com</em>, así que reciben tu dirección IP y
            la zona que miras. Tus recorridos se pintan en tu dispositivo: no se les
            envían.
          </li>
          <li>
            <strong>Overpass</strong> (servidores públicos de datos de OpenStreetMap),{" "}
            <strong>BRouter</strong> y el <strong>Instituto Geográfico Nacional</strong>{" "}
            — instalaciones deportivas, rutas, tramos y su desnivel. Reciben desde
            nuestros servidores la zona o los puntos de la búsqueda, nunca quién eres.
          </li>
          <li>
            <strong>Nominatim</strong>, el buscador de direcciones de OpenStreetMap, de la{" "}
            <strong>Fundación OpenStreetMap</strong> (Reino Unido) — solo si tú o tu
            entrenador escribís el nombre o la dirección de tu alojamiento en Preparar
            la carrera (punto 14). Recibe desde nuestros servidores ese texto, nunca
            quién eres, y lo trata con su propia política de privacidad: según ella,
            guarda sus registros en el Reino Unido y los Países Bajos y puede analizar
            las búsquedas para completar el mapa. Nosotros no guardamos lo escrito.
          </li>
          <li>
            <strong>intervals.icu</strong>, <strong>TrainingPeaks</strong> y, cuando
            esté disponible, <strong>Garmin</strong> — no son proveedores nuestros,
            sino plataformas que tú conectas o de las que tu entrenador importa sus
            ficheros (punto 3).
          </li>
        </ul>
        <p className="pt-2">
          Cuando un proveedor está fuera del Espacio Económico Europeo, o es una
          empresa de EE. UU. que puede acceder a los datos desde allí, la
          transferencia tiene que apoyarse en una garantía del RGPD (artículos 44 a
          46): para Suiza y el Reino Unido, la decisión de adecuación de la Comisión
          Europea; para las empresas de EE. UU., su adhesión al{" "}
          <strong>Marco de Privacidad de Datos UE-EE. UU.</strong> o, si no está
          adherida, las <strong>cláusulas contractuales tipo</strong> aprobadas por la
          Comisión que incorpora su acuerdo de tratamiento de datos. Si quieres saber
          qué garantía se usa con cada uno o una copia, pídela en{" "}
          <strong>{CONTACTO}</strong>.
        </p>
      </Seccion>

      <Seccion n={7} titulo={APARTADOS[6]}>
        <p>
          <strong>Mensajes.</strong> Los textos, las fotos y los audios del chat con
          tu entrenador se guardan en la plataforma para que los dos podáis
          releerlos. Las fotos y los audios están en un almacenamiento privado: solo
          tú y tu entrenador podéis abrirlos, con enlaces temporales que caducan en
          una hora. No se usan para publicidad ni para entrenar modelos de
          inteligencia artificial. La cámara y el micrófono solo se usan cuando tú
          eliges una foto o pulsas grabar: la app no graba nada por su cuenta.
        </p>
        <p>
          <strong>Tu foto.</strong> Si subes una foto de perfil, está en
          almacenamiento privado y solo la ven tu entrenador y tú. En el grupo no
          sale tu foto: solo tus iniciales.
        </p>
        <p>
          <strong>Avisos en el móvil (notificaciones push).</strong> Son opcionales:
          solo se activan si tú lo pides y tu dispositivo te da a elegir con su
          propio permiso. Al activarlos se guarda la suscripción técnica de tu
          navegador, que sirve únicamente para enviarte avisos del servicio: de tus
          entrenos, de los mensajes de tu entrenador y, si estás en un grupo, de su
          chat (según elijas en «Avisos del chat»: todo, solo el entrenador y los
          avisos de horario, o nada), de los aplausos y comentarios que recibes, de las insignias «Meta
          del mes» y «Récord del grupo», un <strong>empujón</strong> en los últimos
          días del mes si una meta del grupo va justa pero aún se alcanza (sin
          cifras ni nombres de nadie) y el <strong>resumen del mes</strong> cerrado
          cuando el grupo consiguió alguna meta o récord. Nunca son publicidad. El
          aviso de un mensaje o de un comentario incluye su texto (puede verse en la
          pantalla de bloqueo) y viaja cifrado hasta tu dispositivo: el servicio de
          avisos de tu navegador —Apple, Google o Mozilla, según el dispositivo— solo
          lo transporta cifrado y no puede leerlo. Puedes desactivarlos cuando
          quieras desde los ajustes de la app o desde los ajustes de notificaciones
          de tu móvil, y se dejan de enviar.
        </p>
      </Seccion>

      {/* Sección social del grupo (spec entrenos-online/docs/specs/grupo-social/).
          Si cambia lo que se comparte, sube `versionConsentimiento` en
          lib/grupo-social/parametros.ts: la app vuelve a pedir el
          consentimiento a quien lo dio con el texto anterior. */}
      <Seccion n={8} titulo={APARTADOS[7]}>
        <p>
          Si tu entrenador te ha puesto en un grupo, en la pestaña «Grupo» de la app
          puedes compartir algunas cosas con los <strong>demás atletas de tu mismo
          grupo y con tu entrenador</strong>, y con nadie más: ni con otros grupos ni
          fuera de la plataforma. Es <strong>opcional</strong>: hay tres
          interruptores separados, empiezan apagados y no tienen nada que ver con
          darte de alta.
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>Compartir mis entrenos</strong> (el «feed» del grupo): de cada
            entreno hecho, tu nombre y la inicial de tu apellido, el título de la
            sesión (en los entrenos libres, solo el deporte), el deporte, la
            duración, la distancia, el día y, cuando se puede, la franja del día
            (mañana, tarde o noche). Solo se ven los de los últimos tres meses. Quien
            no comparte sus entrenos tampoco ve los de los demás.
          </li>
          <li>
            <strong>Compartir mis insignias:</strong> las que ganas por constancia
            con tu plan, por hitos y logros (por ejemplo, «8 semanas seguidas», tu
            primera vez en una distancia, un desnivel, una salida larga o un «Mes
            récord») o por las metas del grupo.
          </li>
          <li>
            <strong>Aparecer en los rankings:</strong> cinco clasificaciones de la
            semana (constancia con tu plan, racha, mejora frente a tus semanas
            anteriores, aplausos y comentarios dados, y horas). Se ven los tres
            primeros de cada una y tu propio puesto.
          </li>
        </ul>
        <p>
          Si compartes tus entrenos, tus compañeros pueden{" "}
          <strong>aplaudirlos y comentarlos</strong>, y tú los suyos. Tu nombre
          aparece en lo que aplaudes y comentas, y el dueño del entreno recibe un
          aviso en el móvil si los tiene activados. Tu entrenador puede borrar
          comentarios. Los entrenos de hace más de 90 días ya no admiten aplausos ni
          comentarios nuevos.
        </p>
        <p>
          <strong>Nunca se comparte</strong> con el grupo: pulso, potencia, el ritmo
          por tramos o por series, mapa o GPS, la hora exacta, el esfuerzo
          percibido, las sensaciones, las notas a tu entrenador, las lesiones ni el
          peso. Tampoco lo que llega de otras plataformas que no permiten
          enseñárselo a terceros. Ten en cuenta que, como se ven la duración y la
          distancia, con ellas <strong>se puede calcular tu ritmo o velocidad
          media</strong> de ese entreno.
        </p>
        <p>
          <strong>Metas del mes y récords del grupo.</strong> Sin compartir nada
          puedes leer los anuncios de tu entrenador (texto y, a veces, una foto) y las
          metas comunes del grupo: un porcentaje por meta, sin nombres, que{" "}
          <strong>solo cuenta a quienes comparten</strong> con el grupo (si no
          compartes, lo tuyo no suma). Para fijar cada meta se usa lo que hizo cada
          participante en meses anteriores, sin enseñárselo a nadie. Si son menos de
          tres compañeros los que cuentan, no se enseñan cifras, solo si se alcanzó.
        </p>
        <p>
          <strong>Insignias.</strong> Salen solo de lo planificado y lo hecho y de
          tus propias marcas (distancias, desnivel, «Mes récord», logros). Dos
          dependen del grupo: <strong>«Meta del mes»</strong>, si el grupo alcanza la
          meta común, y <strong>«Récord del grupo»</strong>, si el grupo supera su
          mejor mes; ninguna de las dos enseña cifras de nadie. Si no las compartes,
          solo las ves tú y tu entrenador. Las insignias{" "}
          <strong>no usan tus lesiones ni tu salud</strong>.
        </p>
        <p>
          <strong>Base legal:</strong> tu consentimiento, que se guarda con la fecha y
          la versión de este texto. Puedes retirarlo cuando quieras, igual de fácil,
          desde el icono de ajustes de la pestaña «Grupo» o desde Ajustes → Tu grupo.
          Desde ese momento el grupo deja de ver tus entrenos, tus insignias, tu
          puesto en los rankings y tus comentarios.{" "}
          <strong>Los menores de 16 años</strong> no pueden compartir nada ni
          aparecer en los rankings, y lo suyo no se enseña al grupo.
        </p>
        <p>
          <strong>Conservación:</strong> los aplausos, los comentarios, las insignias
          y el registro de avisos del grupo se guardan mientras seas atleta de tu
          entrenador y se borran con tu cuenta. Un comentario borrado deja de verse
          en el acto y su texto no se guarda. El historial de tus decisiones de
          consentimiento se guarda como se cuenta en el punto 9.
        </p>
      </Seccion>

      {/* ⚖️ E — qué se conserva tras el borrado (arts. 5.2, 7.1, 17.3.e) y
          el plazo del copiloto (decisión pendiente del responsable). Debe
          coincidir con private.rgpd_borrar_atleta_interno / rgpd_purga
          (migración 20261110110000) y con lib/rgpd/plazos.ts. */}
      <Seccion n={9} titulo={APARTADOS[8]}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>Tu histórico deportivo y el chat</strong> (mensajes, fotos y
            audios), con tus marcas y gráficos calculados: mientras sigas con tu
            entrenador y <strong>12 meses</strong> más después de la baja, para que
            puedas volver sin perder tu historial. Pasado ese plazo se borra todo
            solo, como si borraras tu cuenta.
          </li>
          <li>
            <strong>El cuestionario del alta</strong>: 30 días desde que se crea tu
            ficha. Después solo se guarda la prueba de tus consentimientos.
          </li>
          <li>
            <strong>Tu localidad y tus sitios del tiempo</strong>: hasta que los
            borres o borres tu cuenta.
          </li>
          <li>
            <strong>La suscripción a los avisos</strong>: hasta que los desactivas.
          </li>
          <li>
            <strong>Las mejoras y fallos que mandas</strong>: hasta que se borra tu
            cuenta.
          </li>
          <li>
            <strong>Las conversaciones del copiloto</strong> en las que tu entrenador
            consultó tus datos: en la cuenta de tu entrenador durante{" "}
            <strong>[POR COMPLETAR: plazo del copiloto, p. ej. 90 días]</strong> y, en
            cualquier caso, cuando se borra tu ficha se borran los mensajes en los que
            se consultaron tus datos y tu nombre se quita del resto.
          </li>
          <li>
            <strong>El chat de tu grupo</strong>: cada mensaje, <strong>12 meses</strong>{" "}
            desde que se escribe; sus fotos, <strong>90 días</strong> (después queda
            «Foto caducada»); los avisos automáticos (recordatorios, tiempo, logros),
            90 días. Tu entrenador modera el chat (puede borrar mensajes y pausar los
            de alguien). En el grupo se te ve con tu nombre y la inicial de tu
            apellido, nunca tu teléfono ni tu email; si tienes menos de 16 años,
            puedes leerlo pero no escribir. Al borrar tu cuenta se borran tus
            mensajes y tus fotos del chat.
          </li>
          <li>
            <strong>Lo que compartes con tu grupo</strong>: como se cuenta en el punto
            8.
          </li>
          <li>
            <strong>Tus informes de Preparar la carrera y su chat</strong>: como se
            cuenta en el{" "}
            <a href="#preparar-carrera" className={enlace}>
              punto 14
            </a>{" "}
            (el informe, hasta 30 días después de la carrera; cada mensaje del chat, 30
            días).
          </li>
          <li>
            <strong>Si borras tu cuenta</strong> (o tu entrenador elimina tu ficha), se
            borra todo lo tuyo a la vez: tu ficha, tu acceso, tu foto, los adjuntos
            del chat, tus datos del alta, tus actividades con sus marcas, lo del
            grupo, tus mejoras enviadas y los avisos. Solo se conserva,{" "}
            <strong>bloqueada</strong>, la prueba mínima de tus consentimientos de
            salud, de términos y de inteligencia artificial (de qué eran, el texto y
            la versión que aceptaste, cuándo los diste o retiraste, desde dónde y, si
            lo hubo, el nombre del tutor), sin el cuestionario ni ningún dato de
            salud, durante <strong>3 años</strong>{" "}
            desde el borrado, para poder demostrar que se trataron con tu permiso
            (artículos 5.2 y 7.1 del RGPD). Pasado ese plazo se borra sola.
          </li>
        </ul>
      </Seccion>

      <Seccion n={10} titulo={APARTADOS[9]}>
        <p>
          Puedes acceder a tus datos, corregirlos, borrarlos, oponerte a su
          tratamiento, limitarlo o llevártelos a otro sitio (artículos 15 a 22 del
          RGPD), y retirar tus consentimientos cuando quieras.
        </p>
        <p>
          Dos de ellos los tienes <strong>en la propia app</strong>, en{" "}
          <Link href="/ajustes" className={enlace}>
            Ajustes
          </Link>
          : <strong>«Descargar mis datos»</strong> y <strong>«Borrar mi cuenta»</strong>
          , que lo borra todo como se cuenta en el punto 9. La descarga es un fichero
          JSON (legible por cualquier programa) con todo lo que la plataforma guarda
          de ti, tabla a tabla: tu ficha, tus consentimientos, tus planes y
          sesiones, tus actividades con sus series (pulso, potencia, ritmo, GPS y
          vueltas), tus marcas y gráficos calculados, tus lesiones, tus mensajes, lo
          del grupo (ajustes, historial de consentimientos, insignias, aplausos,
          comentarios y avisos recibidos) y las mejoras que mandaste; tu foto y los
          adjuntos del chat van como enlaces de descarga que caducan en 24 horas.
          Para todo lo demás, o si lo prefieres, escribe a <strong>{CONTACTO}</strong>.
          Te contestamos en <strong>un mes</strong> como máximo; si la petición es muy
          compleja ese plazo puede ampliarse dos meses más, y te lo diríamos dentro
          del primer mes (artículo 12.3).
        </p>
        <p>
          Si crees que no se han atendido como debían, puedes reclamar ante la
          Agencia Española de Protección de Datos (
          <a href="https://www.aepd.es" target="_blank" rel="noopener noreferrer" className={enlace}>
            aepd.es
          </a>
          ).
        </p>
      </Seccion>

      <Seccion n={11} titulo={APARTADOS[10]}>
        <p>
          En{" "}
          <Link href="/integraciones" className={enlace}>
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

      {/* ⚖️ F — exención del art. 22.2 LSSI. Lista sacada del código el
          10-nov-2026 (grep de localStorage, sessionStorage y cookies en las
          dos apps). */}
      <Seccion n={12} titulo={APARTADOS[11]}>
        <p>
          No hay cookies de publicidad ni de analítica. Todo lo que se guarda en tu
          dispositivo es técnico o lo pides tú, así que no necesita tu
          consentimiento (artículo 22.2 de la LSSI) y por eso no hay aviso de
          cookies: aquí tienes la lista completa.
        </p>
        <p>
          <strong>Nexo: cookies</strong>
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>La de tu sesión</strong> (Supabase, <em>sb-…-auth-token</em>, a
            veces partida en varias): mantiene tu sesión iniciada. Se renueva
            mientras usas la app y se borra al cerrar sesión.
          </li>
          <li>
            <strong>nexo_tiempo_donde</strong>: la posición de tu dispositivo,
            redondeada, cuando tienes activado «Usar mi ubicación». Dura 30 minutos.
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
          <strong>Nexo: almacenamiento local del navegador</strong> (no sale de tu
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
            <strong>entrenos:avisos-cerrados:v1</strong>: los avisos de «Hoy» que has
            cerrado.
          </li>
          <li>
            <strong>entrenos:hoy-visitas:v1</strong>: cuántas veces has abierto «Hoy»,
            para no repetir avisos.
          </li>
          <li>
            <strong>entrenos:insignia-vista:…</strong>: las insignias nuevas que ya
            viste.
          </li>
          <li>
            <strong>nexo.grupo.metas-celebradas</strong>: las metas del grupo cuya
            celebración ya viste.
          </li>
          <li>
            <strong>nexo:coach-avisos-descartado</strong>: que dijiste «Ahora no» a
            activar los avisos del chat.
          </li>
          <li>
            <strong>integraciones:v1:…</strong>: los pasos que marcaste como hechos en
            el asistente de Integraciones.
          </li>
          <li>
            <strong>alta:…</strong>: el borrador del cuestionario del alta mientras lo
            rellenas, para que no lo pierdas. Incluye lo que rellenas sobre tu salud
            y <strong>se borra al enviarlo</strong>; si lo dejas a medias en un
            dispositivo compartido, bórralo desde los ajustes del navegador.
          </li>
          <li>
            <strong>alta:…:enviada</strong>: que ya enviaste el cuestionario desde ese
            dispositivo, para no mandarlo dos veces.
          </li>
          <li>
            <strong>nexo-recarga-por-fallo-de-carga</strong> (almacenamiento de la
            sesión, se borra al cerrar la pestaña): la hora en que una pantalla falló
            al cargar, para no reintentar en bucle.
          </li>
        </ul>
        <p>
          <strong>El formulario público de Preparar la carrera</strong> (la página
          para pedir un informe sin cuenta) usa <strong>Vercel BotID</strong> para
          distinguir a las personas de los programas automáticos: lee señales técnicas
          de tu navegador al enviar el formulario, sin cookies de seguimiento ni
          publicidad. Es seguridad del servicio que pides (artículo 22.2 de la LSSI) y
          no se usa para nada más.
        </p>
        <p>
          La app también guarda en tu dispositivo sus propios ficheros (iconos y
          código) para abrir más rápido y funcionar sin conexión; ahí no van datos
          tuyos.
        </p>
        <p>
          <strong>App del entrenador</strong> (solo la usa él)
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            Cookies: la de su sesión (Supabase) y <strong>lateral</strong>, si deja el
            menú lateral abierto o cerrado (un año).
          </li>
          <li>
            Almacenamiento local: <strong>catalog-sheet:show-ladders</strong> (mostrar
            las progresiones en la biblioteca), <strong>entrenos.voice.provider</strong>{" "}
            (con qué servicio dicta) y <strong>mapa-temporada:…:borrador-nuevo</strong>{" "}
            (el borrador de un mapa de temporada que aún no ha guardado).
          </li>
          <li>
            Almacenamiento de la sesión (se borra al cerrar la pestaña):{" "}
            <strong>ayuda:recorrido</strong> (por dónde va en la ayuda),{" "}
            <strong>entrenos.voice.prefill</strong> y{" "}
            <strong>entrenos.voice.prefill.context</strong> (un dictado que pasa al
            chat) y <strong>escribir-entreno:para-importar</strong> (un texto pegado
            que pasa al importador).
          </li>
          <li>
            Mide visitas de forma agregada con la analítica de Vercel, que no usa
            cookies ni identifica a nadie.
          </li>
        </ul>
      </Seccion>

      <Seccion n={13} titulo={APARTADOS[12]}>
        <p>
          Los datos viajan cifrados, cada persona solo puede leer lo suyo (tu
          entrenador, lo de sus atletas), las fotos y los adjuntos están en
          almacenamiento privado y las credenciales de las plataformas conectadas no
          se muestran nunca. Si hubiera una brecha que pusiera en riesgo tus datos,
          se comunicaría a la Agencia Española de Protección de Datos en 72 horas y,
          si el riesgo para ti fuera alto, se te avisaría sin dilación (artículos 33
          y 34 del RGPD).
        </p>
      </Seccion>

      {/* Validado SIN abogado (VALIDACION-DATOS.md §10, decisión P-4 del dueño). Lo
          que dice tiene que seguir siendo cierto en el código: la puerta de salud
          antes de guardar y la IA solo con 18 (chat-turno.ts), el aviso y la marca de
          la IA (chat-de-la-carrera.tsx), la RLS del entrenador (migración
          20261129130000) y los plazos (lib/rgpd/plazos.ts de entrenos-online). El
          ancla #preparar-carrera la enlazan el informe, los formularios y el correo. */}
      <div id="preparar-carrera" className="scroll-mt-6">
        <Seccion n={14} titulo={APARTADOS[13]}>
          <p>
            <strong>Qué es.</strong> Tu entrenador, <strong>{RESPONSABLE_NOMBRE}</strong>,
            puede prepararte un plan para una carrera: cuánto comer y beber, los días
            previos, los ritmos y lo que da la organización.
          </p>
          <p>
            <strong>Qué datos usa.</strong> La carrera y tus respuestas en tramos:
            objetivo, tiempo objetivo, una marca reciente, volumen y sesión larga, los
            hidratos que ya tomas en entrenos, si quieres cafeína y si ya la has
            probado, y los geles o barritas que eliges. También si eres mayor de edad
            (no tu fecha). <strong>No</strong> usa tus lesiones ni otros datos de
            salud. <strong>No recibimos tu peso.</strong> Si lo escribes en la
            calculadora del plan, la cuenta se hace en tu dispositivo y no se envía
            ni se guarda. <strong>Por qué:</strong> es parte de tu entrenamiento o se lo
            pides tú (artículo 6.1.b del RGPD).
          </p>
          <p>
            <strong>Dónde te alojas (opcional).</strong> Si nos dices dónde duermes la
            noche antes de la carrera, guardamos <strong>solo un punto aproximado (unos
            100 m), nunca la dirección ni el nombre del alojamiento</strong>, para medir
            los trayectos a pie hasta la salida, la consigna y la meta y ver qué
            supermercados y farmacias tienes cerca. Si escribes un nombre o una
            dirección, se busca en el buscador de OpenStreetMap (<strong>Nominatim</strong>,
            de la Fundación OpenStreetMap, punto 6) desde nuestro servidor, sin nada tuyo,
            y lo escrito <strong>no se guarda</strong>; escribe el nombre o la calle y el
            número, sin piso ni puerta. Para las calles y las tiendas, a OpenStreetMap
            solo va una zona de más de 2 km de lado, no el punto. El punto{" "}
            <strong>no va a la IA</strong>, lo ve tu entrenador y{" "}
            <strong>se borra con el plan</strong>. Por qué: lo mismo que el resto
            (artículo 6.1.b del RGPD).
          </p>
          <p>
            <strong>Los enlaces a Google Maps.</strong> {ENLACES_A_GOOGLE_MAPS}
          </p>
          <p>
            <strong>Cómo se calcula.</strong> Con reglas basadas en estudios
            publicados, adaptadas a tus respuestas. Eso es un perfil, pero no se toma
            ninguna decisión automática que te afecte: es una pauta que sigues o no.
          </p>
          <p>
            <strong>La inteligencia artificial.</strong> El texto alrededor de las
            cifras y las respuestas del chat «Pregúntale a tu carrera» los redacta{" "}
            <strong>Claude</strong>, de <strong>Anthropic Ireland, Limited</strong>{" "}
            (Irlanda), que se apoya en <strong>Anthropic, PBC</strong> (EE. UU.).
            Recibe la carrera, tus tramos, las cifras ya calculadas y, en el chat, lo
            que preguntas y tus últimas preguntas; <strong>nunca</strong> tu nombre, tu
            correo, tu edad, tu peso ni el nombre de tus productos. Según su contrato,{" "}
            <strong>no entrena sus modelos con ello</strong> y lo borra a los 30 días.
            La transferencia a EE. UU. va con las{" "}
            <strong>cláusulas contractuales tipo</strong> de la Comisión Europea: pide
            una copia en <strong>{CONTACTO}</strong>. Lo que redacta la IA se dice en
            el propio plan y en cada respuesta del chat, y puede equivocarse: si algo
            no te cuadra, pregunta a tu entrenador.
          </p>
          <p>
            <strong>El chat.</strong> Solo con 18 años o más; si no, te contestan reglas
            fijas, sin IA. Antes de tu primera pregunta se te dice quién te contesta.{" "}
            <strong>No escribas ahí nada de tu salud</strong>: si la app reconoce que tu
            pregunta es de salud, no se envía a la IA ni se guarda su texto (solo que
            hubo una pregunta de salud) y te mandamos a hablar con tu entrenador.{" "}
            <strong>Tu entrenador puede leer tus conversaciones del chat</strong> desde
            que aceptas esta versión de la política; las de antes, no.
          </p>
          <p>
            <strong>7 días antes</strong> se rehace con la previsión del tiempo y te
            llega al mismo sitio. Te avisamos en la app, sin cifras.
          </p>
          <p>
            <strong>Entrega automática (solo el formulario público).</strong> Tu
            entrenador puede activar (o tenerla activada por defecto en la plataforma,
            y apagarla cuando quiera) que el plan que se pide desde su formulario
            público, sin cuenta, se prepare solo y llegue al enlace personal a la hora
            que se te dice al pedirlo (de unos minutos a, como mucho, un día). Solo con
            18 años o más, con un tope de planes al día, y solo si al pedirlo se te dijo
            así. Las cifras salen de las mismas reglas; el texto de la IA pasa las
            mismas comprobaciones y, si alguna no la pasa, se usa el de las reglas. El
            plan dice al final que se ha generado así. No es una decisión automática
            que te afecte: es una pauta que sigues o no.
          </p>
          {conCorreo ? (
            <p>
              <strong>El aviso por correo (opcional, 18 años o más).</strong> Si al
              pedirlo nos das tu correo para avisarte cuando esté listo, te mandamos{" "}
              <strong>un único correo</strong> con tu enlace personal y lo borramos al
              enviarlo (o antes, si lo quitas desde tu enlace o lo ves ya listo). Hasta
              entonces lo guardamos <strong>cifrado</strong>, junto con tu enlace, y no
              lo usamos para nada más. Lo envía Resend (punto 6). Base: que nos pides el
              plan y el aviso (art. 6.1.b del RGPD). No es publicidad.
            </p>
          ) : null}
          <p>
            <strong>Sin cuenta.</strong> Si se lo pides a tu entrenador sin ser atleta
            de Nexo, él apunta tus respuestas con una etiqueta (sin tu correo ni tu
            teléfono) y te da el plan en PDF. Solo con 14 años o más.
          </p>
          <p>
            <strong>Cuánto tiempo.</strong> El plan y tus respuestas, hasta 30 días
            después de la carrera y nunca más de 12 meses; el chat, 30 días desde cada
            mensaje; antes, si se borra el plan o tu cuenta.
          </p>
          <p>
            <strong>Tus derechos.</strong> Los del{" "}
            <a href={`#${idDeSeccion(10)}`} className={enlace}>
              punto 10
            </a>
            . Con cuenta, «Descargar mis datos» ya trae tus planes y el chat; sin
            cuenta, escribe a <strong>{CONTACTO}</strong> con el código de tu PDF.
          </p>
        </Seccion>
      </div>

      <Seccion n={15} titulo={APARTADOS[14]}>
        <p>
          Si cambia algo importante se avisa dentro de la app, y aquí siempre están
          la fecha de la última revisión y la versión del texto ({version}).
        </p>
      </Seccion>
      <p className="pt-2 text-xs text-[color:var(--color-fg-subtle)]">
        Garmin y Garmin Connect son marcas de Garmin Ltd. o sus filiales.
      </p>
    </MarcoLegal>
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
      <p className="font-medium text-[color:var(--color-fg)]">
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
