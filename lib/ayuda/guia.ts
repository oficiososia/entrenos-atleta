/**
 * LA GUÍA DE NEXO: cada pantalla explicada en llano, para quien abre la app por
 * primera vez y no sabe nada de entrenar con datos (plan de intuitividad,
 * 14-nov-2026, `entrenos-online/docs/qa/PLAN-intuitividad.md`).
 *
 * Solo DATOS. La pinta `app/(app)/ayuda/page.tsx`, a la que se llega desde
 * Ajustes («Guía de Nexo») y desde el último paso del tutorial.
 *
 * UN concepto, UN sitio — lo que esta guía NO copia:
 *  · Las siglas: cada sección dice qué términos usa (`terminos`) y la página
 *    los enlaza a su entrada del glosario, que sale ENTERO de
 *    `lib/ayuda/glosario.ts`. Aquí no se define ninguna sigla.
 *  · La frase de cada pantalla que ya dice el tutorial: `recorrido` es el
 *    `data-tour` de su paso en `components/bienvenida/recorrido.ts`, y la
 *    página pinta ESE texto como entrada de la sección. Las pantallas que no
 *    son un paso (el tutorial bajó de diez a cuatro el 14-dic) llevan su
 *    frase aquí, en `entrada`: una de las dos, nunca las dos.
 *
 * `guia.test.ts` comprueba que cada ruta existe, que cada `recorrido` es un
 * paso del tutorial y que ninguna sección nombra una sigla (CTL, TSS, Z2…) sin
 * llevarla en `terminos`: jerga sin explicar no pasa.
 *
 * La voz: tuteando al atleta, frases cortas, sin siglas sueltas.
 */

import type { ClaveDeTermino } from "./glosario";

export interface SeccionDeLaGuia {
  /** El ancla de la sección en la página (`/ayuda#hoy`). */
  id: string;
  titulo: string;
  /** Adónde lleva «Ir a…». Sin ruta, la sección no tiene botón. */
  ruta?: { href: string; texto: string };
  /** El `ancla` del paso del tutorial cuya frase abre la sección. */
  recorrido?: string;
  /** La frase que abre la sección, si su pantalla no es un paso del tutorial. */
  entrada?: string;
  /** Qué puedes hacer ahí, una cosa por línea. */
  puntos: readonly string[];
  /** Las siglas que salen en esta sección, enlazadas al glosario. */
  terminos?: readonly ClaveDeTermino[];
}

export const GUIA: readonly SeccionDeLaGuia[] = [
  {
    id: "hoy",
    titulo: "Hoy",
    ruta: { href: "/", texto: "Ir a Hoy" },
    recorrido: "hoy-entreno",
    puntos: [
      "«Hecho según el plan» la marca hecha. Si te has equivocado, «Deshacer» o, más tarde, «Reabrir».",
      "«Añadir cómo fue»: cuánto te ha costado del 0 al 10 (el RPE), cómo te has sentido y una nota para tu entrenador.",
      "«Me duele algo» avisa a tu entrenador de una molestia en un toque.",
      "«Mandar a mi reloj» manda el entreno de hoy, o lo que queda de semana, a tu reloj si lo tienes conectado.",
      "Toca un día de la tira de arriba, o desliza la sesión a un lado, para ver otro día de esta semana.",
      "Arriba a la derecha: el globo abre el chat con tu entrenador y la campana, lo que tienes pendiente.",
      "«Esta semana» compara lo hecho con lo planificado, en tiempo, distancia o TSS. «Tu forma» lo resume en tres números: CTL, ATL y TSB.",
    ],
    terminos: ["rpe", "tss", "forma", "ctl", "atl", "tsb"],
  },
  {
    id: "calendario",
    titulo: "Calendario",
    ruta: { href: "/calendario", texto: "Ir al Calendario" },
    recorrido: "nav-calendario",
    puntos: [
      "Cada entreno dice si está «Pendiente», «Hecho» o «No realizado».",
      "Toca un día para ver sus sesiones enteras: cada bloque, su ritmo y su zona (Z1, Z2…).",
      "En el día también apuntas cómo te ha ido cada sesión, o la marcas hecha o saltada.",
    ],
    terminos: ["zonas"],
  },
  {
    id: "tiempo",
    titulo: "El tiempo",
    ruta: { href: "/ajustes/tiempo", texto: "Elegir tus sitios" },
    puntos: [
      "Si tu entreno es al aire libre, Hoy te enseña el tiempo de ese día debajo de la sesión.",
      "«Mejor de 17 a 18» es el rato del día con el tiempo más cómodo para salir.",
      "Tócalo para ver la previsión hora a hora: lluvia, viento y temperatura.",
      "Para que acierte, guarda en Ajustes la localidad donde entrenas.",
    ],
    terminos: ["mejor-hora"],
  },
  {
    id: "entrenador",
    titulo: "Tu entrenador",
    ruta: { href: "/coach", texto: "Escribir a tu entrenador" },
    entrada: "Escríbele aquí: dudas, molestias o cómo te ha ido.",
    puntos: [
      "Puedes mandarle texto, fotos y notas de voz.",
      "Llegas desde el globo de arriba en Hoy, o desde la pestaña Grupo → «Entrenador».",
      "Lo que apuntas en «cómo fue» también le llega, sin escribirle.",
    ],
  },
  {
    id: "grupo",
    titulo: "Grupo",
    ruta: { href: "/grupo", texto: "Ir a Grupo" },
    puntos: [
      "Arriba eliges: «Chat» (el del grupo), «Grupo» (lo que hacen tus compañeros) o «Entrenador» (tu chat a solas con él).",
      "En «Grupo» ves los entrenos de tus compañeros, los aplaudes y miras las metas del mes y las insignias.",
      "Qué compartes con el grupo lo decides tú, en Ajustes → «Tu grupo».",
      "Si no tienes grupo, esta pestaña te lleva directo al chat con tu entrenador.",
    ],
  },
  {
    id: "analitica",
    titulo: "Analítica",
    ruta: { href: "/analitica", texto: "Ir a Analítica" },
    entrada: "Tu forma, tu carga, el tiempo en cada zona y tus mejores marcas.",
    puntos: [
      "«Tu carga» dibuja tu forma de fondo (CTL), tu fatiga (ATL) y lo fresco que estás (TSB) día a día, con lo que viene por delante.",
      "Cada entreno suma a la carga según lo que te cuesta: su TSS.",
      "«Tiempo en zonas» dice cuánto has ido suave y cuánto fuerte (de Z1 a Z8).",
      "Las curvas de potencia guardan tus mejores marcas en la bici y corriendo, si tu reloj o tu potenciómetro las mide.",
      "Toca cualquier «?» para leer qué significa una sigla y de dónde sale.",
    ],
    terminos: ["ctl", "atl", "tsb", "tss", "zonas"],
  },
  {
    id: "actividades",
    titulo: "Actividades",
    ruta: { href: "/actividades", texto: "Ir a Actividades" },
    puntos: [
      "Lo que has hecho de verdad, tal como llega de tu reloj, ordenado por días.",
      "«Traer ahora» pide lo último que has grabado sin esperar a mañana.",
      "Se llega desde Ajustes → «Actividades».",
    ],
  },
  {
    id: "tu-plan",
    titulo: "Lo que tu entrenador necesita saber",
    ruta: { href: "/ajustes", texto: "Ir a Ajustes" },
    entrada: "Tu disponibilidad, tus zonas y tus objetivos. Lo que falte sale en ámbar.",
    puntos: [
      "«Disponibilidad»: qué días entrenas, cuántas horas a la semana, si vas al gimnasio o a la piscina y qué material tienes.",
      "«Zonas y umbrales»: tus ritmos y vatios de referencia (FTP en bici, CSS en natación). Los fija tu entrenador; tú puedes proponer un cambio.",
      "«Objetivos»: las carreras que preparas. El plan se ordena hacia la más importante.",
    ],
    terminos: ["ftp", "css", "zonas"],
  },
  {
    id: "reloj",
    titulo: "Tu reloj",
    ruta: { href: "/integraciones", texto: "Conectar tu reloj" },
    entrada: "Se hace una vez, paso a paso: tus entrenos llegan al reloj y lo que hagas vuelve aquí.",
    puntos: [
      "Funciona con Garmin, COROS, Wahoo y Suunto.",
      "El reloj se conecta a través de intervals.icu, un servicio gratuito que hace de puente: te creas una cuenta allí una vez y no tienes que volver.",
      "Cada paso dice qué vas a ver y qué pulsar, y «Paso 2 de 4» te dice por dónde vas.",
      "Sin reloj puedes usar Nexo igual: marca tus entrenos a mano.",
    ],
  },
  {
    id: "donde-entrenar",
    titulo: "Dónde entrenar",
    ruta: { href: "/donde-entrenar", texto: "Ir a Dónde entrenar" },
    entrada: "Rutas y tramos para tus series, y piscinas, pistas y gimnasios cerca.",
    puntos: [
      "Si tu sesión de hoy es al aire libre, Hoy también te sugiere dónde hacerla.",
    ],
  },
  {
    id: "mis-rutas",
    titulo: "Mis rutas",
    ruta: { href: "/rutas", texto: "Ir a Mis rutas" },
    puntos: [
      "Guarda una ruta subiendo su GPX (de Strava, Garmin Connect o Komoot) o diciendo los pueblos por los que pasas.",
      "Elige el día y la hora de salida y verás el tiempo de cada tramo a la hora a la que pasas por él.",
      "Te marca la mejor hora para salir, en qué sentido te da menos viento de cara y qué ruta te conviene ese día.",
      "«Mapa» pinta todas tus salidas con GPS a la vez; «3D» le pone el relieve.",
    ],
  },
  {
    id: "mis-segmentos",
    titulo: "Mis segmentos",
    ruta: { href: "/rutas/segmentos", texto: "Ir a Mis segmentos" },
    puntos: [
      "Un segmento es un trozo de una salida tuya que quieres cronometrar: una cuesta, una recta, la vuelta a un circuito.",
      "Para crearlo, abre una actividad con mapa y toca «Crear segmento». Mueve los dos tiradores sobre el perfil hasta el principio y el final, y ponle nombre.",
      "También sale de una ruta guardada: «Crear segmento» bajo su mapa, o en su ⋯ en Mis rutas.",
      "En «Recorrido» de una actividad, «Subidas» te enseña las cuestas de esa salida. Toca «Guardar» en la que quieras y ya es un segmento.",
      "Desde entonces, cada vez que pases por ahí en bici o corriendo se guarda tu tiempo, sin que hagas nada.",
      "En su ficha ves tu mejor tiempo, el último y todos los demás. Toca uno para abrir esa salida.",
      "En «Recorrido» de cada actividad, «Segmentos» te dice por cuáles pasaste, en cuánto y qué puesto hace entre todas tus veces.",
      "«Archivar», en el ⋯ de su ficha, deja de medirlo sin borrar sus tiempos. «Recuperar» lo devuelve.",
      "Un tiempo con «~» es de un día con el GPS dudoso y uno con «⏸», con una parada dentro: se enseñan, pero no cuentan como mejor tiempo.",
      "Si tu entrenador tiene segmentos y pasas por uno, sale aquí con tus tiempos y la marca «De tu entrenador». Ese no lo puedes cambiar.",
      "Solo los ves tú y tu entrenador. No salen en el grupo, y nadie ve los tiempos de otro.",
    ],
  },
  {
    id: "lesion",
    titulo: "Si te duele algo",
    ruta: { href: "/coach?me-duele=1", texto: "Avisar a tu entrenador" },
    puntos: [
      "Toca «Me duele algo» en Hoy y cuéntale dónde y desde cuándo.",
      "Si tu entrenador te apunta una lesión, sale «Tu lesión» en Hoy con lo que no puedes hacer y lo que mejor evitas.",
      "Mientras dure, al marcar un entreno hecho te preguntará cuánto te ha dolido, del 0 al 10.",
      "Cuando estés bien, toca «Me he recuperado» en «Tu lesión»; tu entrenador lo confirma.",
    ],
  },
  {
    id: "instalar",
    titulo: "Nexo en tu móvil",
    ruta: { href: "/ajustes", texto: "Ir a Ajustes" },
    puntos: [
      "«Descargar app», en Ajustes, te dice cómo dejar Nexo en la pantalla de inicio de tu móvil, con los pasos de tu sistema.",
      "En iPhone, los avisos solo llegan con la app instalada así.",
      "Con los avisos activados te enteras de los entrenos nuevos y de los mensajes de tu entrenador.",
    ],
  },
  {
    id: "tus-datos",
    titulo: "Tus datos",
    ruta: { href: "/ajustes/privacidad", texto: "Privacidad y consentimientos" },
    puntos: [
      "En Ajustes → «Tus datos» ves y cambias lo que has permitido, descargas todos tus datos y puedes borrar tu cuenta.",
    ],
  },
];

/**
 * Las siglas que una sección no puede nombrar sin llevarlas en `terminos`:
 * la regla de «sin jerga sin explicar», la usa `guia.test.ts`.
 */
export const SIGLAS_CON_TERMINO: readonly { patron: RegExp; termino: ClaveDeTermino }[] = [
  { patron: /\bCTL\b/, termino: "ctl" },
  { patron: /\bATL\b/, termino: "atl" },
  { patron: /\bTSB\b/, termino: "tsb" },
  { patron: /\bTSS\b/, termino: "tss" },
  { patron: /\bFTP\b/, termino: "ftp" },
  { patron: /\bCSS\b/, termino: "css" },
  { patron: /\bRPE\b/, termino: "rpe" },
  { patron: /\bZ[1-8]\b/, termino: "zonas" },
  { patron: /«Mejor de/, termino: "mejor-hora" },
];

/** El ancla de la entrada del glosario en la guía: `/ayuda#termino-ctl`. */
export const anclaDeTermino = (clave: ClaveDeTermino) => `termino-${clave}`;
