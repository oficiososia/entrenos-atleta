import type { Metadata } from "next";
import Link from "next/link";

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
 * El texto es gemelo del de la app del entrenador
 * (`entrenos-online/app/(legal)/privacy/page.tsx`). Si se cambia aquí, hay que
 * cambiarlo allí: son dos despliegues del mismo producto y dos versiones
 * distintas de lo mismo serían peor que ninguna.
 */

export const metadata: Metadata = {
  title: "Política de privacidad",
  description:
    "Qué datos trata Entrenos, para qué, quién los ve y cómo ejercer tus derechos.",
};

/**
 * TODO(privacidad): sustituir por el correo de contacto real antes de publicar
 * la URL en ningún sitio (el alta de intervals.icu la pide). Se deja vacío a
 * propósito en vez de poner un correo personal por defecto.
 */
const CONTACTO = "(pendiente de rellenar)";

/** Quién responde de los datos. */
const RESPONSABLE = "Miguel Benito Castellanos";

/** Fecha de la última revisión del texto. */
const ACTUALIZADA = "21 de agosto de 2026";

export default function PrivacidadPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Política de privacidad
        </h1>
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          Última actualización: {ACTUALIZADA}
        </p>
      </header>

      <p className="text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
        Entrenos es una plataforma de entrenamiento de triatlón con dos
        aplicaciones: una que usa tu entrenador para planificar tu temporada y
        esta, la tuya, donde ves tus entrenos y se recoge lo que haces. Esta
        política vale para las dos.
      </p>

      <Seccion n={1} titulo="Quién trata tus datos">
        <p>
          El responsable es tu entrenador, <strong>{RESPONSABLE}</strong>, que usa
          esta plataforma para entrenarte. Para cualquier cosa relacionada con tus
          datos, escríbele a <strong>{CONTACTO}</strong>.
        </p>
      </Seccion>

      <Seccion n={2} titulo="Qué datos se tratan y para qué">
        <Dato
          que="Identidad y contacto"
          detalle="Nombre y apellidos, correo, fecha de nacimiento, sexo y tu foto si la subes."
          para="Identificarte, que tu entrenador sepa quién eres y poder escribirte."
        />
        <Dato
          que="Perfil deportivo"
          detalle="Peso, nivel por disciplina, umbrales (FTP, ritmo umbral, CSS, frecuencia cardiaca máxima y de reposo), años de experiencia, horas y días disponibles, material y piscina."
          para="Calcular tus zonas de entrenamiento y ajustar el plan a lo que puedes hacer."
        />
        <Dato
          que="Salud"
          detalle="Lesiones y restricciones que anotes tú o tu entrenador, y el seguimiento del ciclo menstrual si lo activas."
          para="No prescribirte lo que pueda hacerte daño y adaptar la carga."
          especial
        />
        <Dato
          que="Entrenamiento y actividad"
          detalle="Los entrenos que te asignan y los que ejecutas: duración, distancia, ritmo, potencia, frecuencia cardiaca, cadencia, calorías, vueltas y la ruta GPS cuando la actividad la trae."
          para="Seguir tu progreso, medir tu carga y comparar lo planificado con lo hecho."
        />
        <Dato
          que="Ubicación"
          detalle="El municipio o las coordenadas que indiques, solo cuando usas la búsqueda de instalaciones o consultas el tiempo."
          para="Encontrarte piscinas y pistas cerca y saber qué tiempo va a hacer en tu entreno."
        />
        <Dato
          que="Mensajes"
          detalle="Lo que os escribís tu entrenador y tú dentro de la app."
          para="Que podáis hablar sin salir de la plataforma."
        />
        <Dato
          que="Conversaciones con el copiloto"
          detalle="Lo que se le pregunta al asistente de inteligencia artificial y el contexto de entrenamiento que necesita para responder."
          para="Ayudar a tu entrenador a preparar y explicar tus sesiones."
        />
        <Dato
          que="Datos técnicos"
          detalle="Tu sesión y, si activas los avisos, la suscripción de tu navegador para poder enviártelos."
          para="Que la app funcione y puedas recibir notificaciones."
        />
        <p className="pt-2">
          La base legal es la <strong>ejecución de la relación de entrenamiento</strong>{" "}
          que tienes con tu entrenador. Los datos de salud son una categoría
          especial y se tratan <strong>solo con tu consentimiento explícito</strong>:
          puedes retirarlo cuando quieras, y entonces se dejan de usar.
        </p>
      </Seccion>

      <Seccion n={3} titulo="De dónde salen">
        <p>
          Los introduces tú o tu entrenador, o llegan de las plataformas que{" "}
          <strong>tú</strong> conectas: Strava e intervals.icu, que a su vez recoge
          de Garmin, COROS, Wahoo, Polar, Suunto o Zwift si los tienes enlazados
          allí. Nada se conecta sin que lo autorices y puedes desconectarlo cuando
          quieras desde <Link href="/ajustes" className="underline underline-offset-2">Ajustes</Link>.
        </p>
      </Seccion>

      <Seccion n={4} titulo="Quién los ve">
        <p>
          Tu entrenador, y nadie más. No se venden, no se ceden con fines
          publicitarios y no se usan para entrenar modelos de inteligencia
          artificial.
        </p>
      </Seccion>

      <Seccion n={5} titulo="Proveedores necesarios para que esto funcione">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>Supabase</strong> — base de datos y sistema de cuentas.
          </li>
          <li>
            <strong>Vercel</strong> — alojamiento de las dos aplicaciones.
          </li>
          <li>
            <strong>OpenAI</strong> — el copiloto y el dictado por voz. Recibe el
            contexto de entrenamiento necesario para responder y, según sus
            condiciones para la API, no lo usa para entrenar sus modelos.
          </li>
          <li>
            <strong>intervals.icu</strong> — si conectas tu cuenta: para dejar tu
            plan en su calendario (y que baje a tu reloj) y leer tus actividades.
          </li>
          <li>
            <strong>Strava</strong> — si conectas tu cuenta: para leer tus
            actividades.
          </li>
          <li>
            <strong>Open-Meteo</strong> y <strong>OpenStreetMap</strong> —
            meteorología e instalaciones deportivas. Reciben una coordenada, nunca
            quién eres.
          </li>
        </ul>
        <p className="pt-2">
          Algunos de estos proveedores están fuera de la Unión Europea. En ese caso
          la transferencia se ampara en las cláusulas contractuales tipo aprobadas
          por la Comisión Europea.
        </p>
      </Seccion>

      <Seccion n={6} titulo="Cuánto tiempo se conservan">
        <p>
          Mientras seas atleta de tu entrenador, y después el tiempo necesario para
          mantener tu histórico deportivo. Si dejas la relación y pides que se
          borren, se borran.
        </p>
      </Seccion>

      <Seccion n={7} titulo="Tus derechos">
        <p>
          Puedes pedir acceso a tus datos, corregirlos, borrarlos, oponerte a su
          tratamiento, limitarlo o llevártelos a otro sitio. Para ejercerlos,
          escribe a <strong>{CONTACTO}</strong>. Si crees que no se han atendido
          como debían, puedes reclamar ante la Agencia Española de Protección de
          Datos (<a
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

      <Seccion n={8} titulo="Desconectar una plataforma">
        <p>
          En <Link href="/ajustes" className="underline underline-offset-2">Ajustes</Link>{" "}
          puedes retirar el permiso de intervals.icu o de Strava cuando quieras.
          Retirarlo corta la entrada de datos nuevos; lo ya traído se borra si lo
          pides.
        </p>
      </Seccion>

      <Seccion n={9} titulo="Cambios en esta política">
        <p>
          Si cambia algo importante se avisa dentro de la app, y aquí siempre está
          la fecha de la última revisión.
        </p>
      </Seccion>
    </div>
  );
}

function Seccion({
  n,
  titulo,
  children,
}: {
  n: number;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold text-[color:var(--color-fg)]">
        {n}. {titulo}
      </h2>
      <div className="flex flex-col gap-2 text-sm leading-relaxed text-[color:var(--color-fg-muted)]">
        {children}
      </div>
    </section>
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
