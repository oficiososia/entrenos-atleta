import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { NOMBRE_CASILLA_PUBLICA, TEXTO_BAJA_COMERCIAL, type TipoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { resumenesDeLasCapas } from "@/lib/preparacion-carrera/capas-del-informe";
import { datosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";
import { CIFRA_DE_HIDRATOS_ENTRENO, ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { bandasDeLaCalculadora, constaQueEsAdulto, fmtFecha } from "@/lib/preparacion-carrera/informe";
import { enmascararCorreo } from "@/lib/preparacion-carrera/aviso-listo";
import { datosDelInformePersonal } from "@/lib/preparacion-carrera/datos-del-informe-personal";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { ATRIBUCION_OPEN_METEO } from "@/lib/meteo/open-meteo";
import { entradaDelPintorDeLaFila } from "@/lib/preparacion-carrera/informe-personal-de-la-fila";
import { planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { indiceDelPlan } from "@/lib/preparacion-carrera/indice-del-plan";
import { haciaLas, tituloDeLaEspera } from "@/lib/preparacion-carrera/recordatorios";
import { tituloDelPlano, type PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import type { LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { cn } from "@/lib/utils";

import { BotonImprimir } from "./boton-imprimir";
import { CalculadoraDeCarga } from "./calculadora-de-carga";
import e from "./enlace-personal.module.css";
import { GuardaEstaPagina } from "./guarda-esta-pagina";
import { IndiceDelPlan } from "./indice-del-plan";
import { MapaVivoDelRecorrido } from "./mapa-vivo-del-recorrido";
import { InformeCarrera, type HuecoDeLaCalculadora } from "./informe-carrera";
import { hayLogisticaQuePintar } from "./logistica-del-informe";
import { ParaLlevar } from "./para-llevar";
import { AbreloFuera, RecordatoriosDelPlan } from "./recordatorios-del-plan";
import { InformeWeb } from "./informe-web";
import { CargandoElPlan } from "./cargando-el-plan";
import { RecargarMientrasSePrepara } from "./recargar-mientras-se-prepara";
import s from "./preparar-carrera.module.css";

/**
 * LA PÁGINA DEL ENLACE PERSONAL, entera (TEXTOS §1.3 y §2.4, CHECKLIST D-01,
 * D-04): la pinta `/preparar/mis-datos/<ficha>` con lo que lee de la base. La
 * ruta decide si el enlace vale y carga los mapas del recorrido; aquí solo se
 * pinta, con las acciones de «Tus datos» por parámetro.
 *   · Al enviar el formulario se llega AQUÍ (3-dic): primero el ESTADO y, si
 *     está, el plan; el enlace, secundario y en pequeño debajo («Guarda esta
 *     página», `guarda-esta-pagina.tsx`). Recién pedida (`nuevo`, por la
 *     hora): «Pedido.» delante del estado. Con el plan listo, el PLAN primero:
 *     encima solo la tira de una línea (Guarda esta página · Copiar ·
 *     Compartir); el bloque entero y «Tus datos», en SU página
 *     (`/datos`, 6-dic: el plan no carga con ellos), con el botón «Tus datos».
 *   · Pendiente o rechazada: el estado en tres pasos (Pedido → Se prepara →
 *     Listo, o el motivo corto del entrenador) y, debajo, «Guarda esta página».
 *     NINGÚN texto habla de la revisión del entrenador, ni para decir que la
 *     hay ni que no (decisión del dueño, 4-dic; VALIDACION-DATOS §14).
 *   · Lista (el entrenador la entregó «en su enlace»): EL PLAN con el mismo
 *     pintor que el PDF del entrenador (`InformeCarrera`, espejo de entrenos-online;
 *     sus datos, de la fila leída en esta petición: `entradaDelPintorDeLaFila` +
 *     `datosDelInformePersonal`), la calculadora con su peso si es adulto (el peso
 *     no sale del navegador, VALIDACION-PESO) y «Guardar en PDF» en su hueco de acciones.
 *   · (52) Con «Generar y entregar al recibir»: mientras se genera solo,
 *     el banner de carga (6-dic, `CargandoElPlan`: «suele tardar menos de un
 *     minuto»), «Estoy preparando tu plan…» (y se vuelve a pedir sola cada poco) con los
 *     RECORDATORIOS arriba (4-dic: dentro de Instagram, cerrar la historia es
 *     perder el plan); ya lista, arriba solo «Listo» y la fecha: nada de la IA
 *     ni de la revisión (4-dic, VALIDACION-DATOS §14); lo de la IA lo dice UNA
 *     línea al final del plan (`lineaDeLaAutoria`).
 *   · (55) Con la entrega CON RETRASO: «Tu plan estará listo hacia las HH:MM»
 *     y, debajo, los recordatorios (`RecordatoriosDelPlan`: WhatsApp, el .ics y,
 *     dentro de Instagram & cía., «Ábrelo en Safari/Chrome»); si pidió el aviso
 *     por correo, a qué correo va (enmascarado) y «Quitar». La página se vuelve
 *     a pedir sola a esa hora (la base lo entrega al mirarla).
 *   · «Tus datos», aparte (`PaginaDeTusDatos`): lo que tenemos, descargarlo (JSON),
 *     quitar la D-7, darse de baja de «Avisos de Nexo» y borrarlo todo (con confirmación).
 */

export interface AccionesDelEnlacePersonal {
  quitarD7: (ficha: string) => Promise<void>;
  /** (55) Quitar el aviso «ya está listo» por correo. */
  quitarAviso: (ficha: string) => Promise<void>;
  bajaComercial: (ficha: string) => Promise<void>;
  borrarTodo: (ficha: string) => Promise<void>;
}

const HECHO: Record<string, string> = {
  sin_d7: "Hecho: no actualizaremos tu plan 7 días antes.",
  baja: "Hecho: ya no recibirás avisos de Nexo.",
  sin_aviso: "Hecho: no te avisaré por correo y he borrado tu correo.",
  error: "No se ha podido hacer. Vuelve a intentarlo en un rato.",
};

const fecha = (iso: string | null) => (iso ? fmtFecha(iso.slice(0, 10), true, false) : "—");

export function PaginaDelEnlacePersonal({
  t,
  ficha,
  enlace,
  entrenador,
  hecho,
  nuevo,
  mapas,
  acciones,
  imagenesDelDia,
  hoy,
}: {
  t: LoQueTenemos;
  ficha: string;
  enlace: string;
  /** El nombre de SU entrenador, de la base (la 50); sin él, «tu entrenador» (nunca una constante). */
  entrenador: string | null;
  hecho?: string;
  nuevo: boolean;
  /** Los mapas del recorrido (solo con el plan listo). */
  mapas: readonly PlanoParaPintar[] | null;
  acciones: AccionesDelEnlacePersonal;
  /** Dónde están las imágenes del día (`dia.png`); por defecto, las de esta ficha. La muestra pone las suyas. */
  imagenesDelDia?: string;
  /** AAAA-MM-DD de hoy (los días que faltan); por defecto, hoy en Madrid. */
  hoy?: string;
}) {
  const carrera = t.carrera?.nombre ?? "tu carrera";
  const aviso =
    hecho && HECHO[hecho] ? (
      <p role="status" className="vidrio rounded-[var(--radio-control)] px-4 py-3 text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
        {HECHO[hecho]}
      </p>
    ) : null;

  // LISTO: el plan, sobre su papel, con la banda de arriba; «Tus datos», en su página (`PaginaDeTusDatos`).
  // La dirección de la app, la de este enlace: la privacidad va entera (sale también en el PDF).
  const origen = new URL(enlace).origin;
  const entrada =
    t.estado === "listo" && t.informe
      ? entradaDelPintorDeLaFila(t.informe, {
          hoy: hoy ?? hoyEnMadrid(),
          entrenador,
          mapas,
          atribucionDelTiempo: ATRIBUCION_OPEN_METEO,
          politicaPrivacidadUrl: `${origen}/privacidad`,
        })
      : null;
  if (t.informe && entrada) {
    const plan = entrada.version.cifras.plan as PlanDelInforme;
    const bandas = bandasDeLaCalculadora(plan, t.informe.entradas?.parametros);
    const adulto = t.tramoEdad === "18_o_mas" && constaQueEsAdulto(plan);
    const fechaDeLaCarrera = t.informe.entradas?.carrera?.fecha ?? null;
    const calculadora: HuecoDeLaCalculadora | null =
      bandas && adulto
        ? (sinPeso) => (
            <CalculadoraDeCarga bandas={bandas} adulto={adulto} fecha={fechaDeLaCarrera} sinPeso={{ filas: sinPeso.filas, dia: sinPeso.dia }}>
              {sinPeso.decision}
            </CalculadoraDeCarga>
          )
        : null;
    const nMapas = mapas?.length ?? 0;
    const conLogistica = hayLogisticaQuePintar(entrada.version.entradas.carrera, t.informe.entradas?.entorno);
    // (4-dic) «Para llevar» a la vista, arriba del informe: la ficha del día, el fondo, la pulsera y el reloj.
    const acciones = (
      <>
        <ParaLlevar plan={planParaLlevar(t.informe)} imagenes={imagenesDelDia ?? `/preparar/mis-datos/${ficha}/dia.png`} destacado />
        <Link href={paginaDeTusDatos(ficha)} className={buttonClassName({ variant: "outline", size: "sm" })}>
          Tus datos
        </Link>
        <BotonImprimir enlace={enlace} />
      </>
    );
    // (4-dic) Arriba, el estado en una línea: «Listo» y cuándo. Nada de la IA ni de la revisión (VALIDACION-DATOS §14).
    const estado = (
      <p className={e.estado}>
        <span className={e.listoSello}>Listo</span>
        <span>{`Entregado${t.entregadoAt ? ` el ${fecha(t.entregadoAt)}` : ""}`}</span>
      </p>
    );
    return (
      <main className={s.fondoDelInforme}>
        <InformeWeb
          datos={datosClaveDelInforme(t.informe)}
          nombre={entrada.version.entradas.carrera.nombre}
          capas={resumenesDeLasCapas(t.informe, nMapas)}
          mapasVivos={(mapas ?? []).map((m) => (
            <MapaVivoDelRecorrido key={m.clave} plano={m} titulo={tituloDelPlano(m)} ritmo={m.clave === "carrera" ? (plan.ritmo_por_tramos ?? null) : null} />
          ))}
          encima={
            <div className={e.tira}>
              {estado}
              {aviso}
              <AbreloFuera enlace={enlace} />
              <GuardaEstaPagina enlace={enlace} compacta />
            </div>
          }
        >
          <InformeCarrera
            datos={datosDelInformePersonal(entrada.version, entrada.contexto)}
            marcaDePrueba={null}
            privacidadHref={`${origen}/privacidad#preparar-carrera`}
            calculadora={calculadora}
            acciones={acciones}
            indice={<IndiceDelPlan entradas={indiceDelPlan(t.informe, { mapas: nMapas, conLogistica })} />}
          />
        </InformeWeb>
      </main>
    );
  }

  // PENDIENTE (o rechazada): el estado, «Guarda esta página» debajo y el botón a «Tus datos». (52) Si se está generando solo, «Estoy preparando tu plan…».
  // (55) Con retraso: la hora a la que estará, y los recordatorios para no perderlo.
  const espera = t.estado === "pendiente" && t.listoHacia ? t.listoHacia : null;
  const preparando = t.preparando && t.estado === "pendiente" && !espera;
  const titulo = espera
    ? `${nuevo ? "Pedido. " : ""}${tituloDeLaEspera(espera)}`
    : preparando
      ? nuevo
        ? "Pedido. Estoy preparando tu plan…"
        : "Estoy preparando tu plan…"
      : nuevo
        ? "Pedido. Tu plan está en marcha."
        : `Tu plan para ${carrera}`;
  const entradilla = espera
    ? "Aparecerá aquí, en esta página. Para no perderlo:"
    : preparando
      ? "Aparecerá aquí, en esta página. Para no perderlo:"
      : nuevo
        ? `${entrenador ?? "Tu entrenador"} prepara tu plan con tus datos, para ${carrera}. Aparecerá aquí, en esta página.`
        : null;
  return (
    <MarcoDeEntrada ancho="ancho">
      {espera ? <RecargarMientrasSePrepara hasta={espera} /> : preparando ? <RecargarMientrasSePrepara /> : null}
      {preparando ? <CargandoElPlan pedidaAt={t.pedidaAt} /> : null}
      <TituloDeEntrada titulo={titulo}>{entradilla}</TituloDeEntrada>
      {espera || preparando ? <RecordatoriosDelPlan listoHacia={espera} carrera={t.carrera?.nombre ?? null} enlace={enlace} /> : null}
      {t.avisoListo && t.estado === "pendiente" ? (
        <form action={acciones.quitarAviso.bind(null, ficha)} className="m-0 flex flex-wrap items-center gap-2 text-[length:var(--fs-4)]" data-aviso-listo>
          <span>
            Te aviso en <strong>{enmascararCorreo(t.avisoListo)}</strong> cuando esté listo.
          </span>
          <Button type="submit" variant="ghost" size="sm">
            Quitar
          </Button>
        </form>
      ) : null}
      {aviso}
      <TarjetaDeEntrada>
        <div className="grid gap-6">
          <EstadoDeLaPeticion t={t} entrenador={entrenador ?? "Tu entrenador"} />
          <GuardaEstaPagina enlace={enlace} conAvisoPorCorreo={!!t.avisoListo} />
        </div>
      </TarjetaDeEntrada>
      <Link href={paginaDeTusDatos(ficha)} className={buttonClassName({ variant: "ghost", size: "md", className: "justify-self-start" })}>
        Tus datos
      </Link>
    </MarcoDeEntrada>
  );
}

/** La página aparte de «Tus datos» (6-dic: fuera del plan, para que el plan no cargue con ella). */
export const paginaDeTusDatos = (ficha: string) => `/preparar/mis-datos/${ficha}/datos`;

/**
 * `/preparar/mis-datos/<ficha>/datos` (6-dic, el dueño: «que no se vea tanto»):
 * «Guarda esta página» entera (copiar, compartir y el aviso de que no se puede
 * recuperar) y «Tus datos» con sus acciones del RGPD (arts. 15, 17, 20 y 7.3).
 * En el plan queda la tira de una línea arriba y el botón «Tus datos».
 */
export function PaginaDeTusDatos({
  t,
  ficha,
  enlace,
  contacto,
  hecho,
  borrar,
  acciones,
}: {
  t: LoQueTenemos;
  ficha: string;
  /** El enlace personal (el del plan), para copiarlo o compartirlo. */
  enlace: string;
  contacto: string;
  hecho?: string;
  borrar: boolean;
  acciones: AccionesDelEnlacePersonal;
}) {
  return (
    <MarcoDeEntrada ancho="ancho">
      <Link href={`/preparar/mis-datos/${ficha}`} className={buttonClassName({ variant: "ghost", size: "sm", className: "justify-self-start" })}>
        ← Volver a tu plan
      </Link>
      <TituloDeEntrada titulo="Tus datos" />
      {hecho && HECHO[hecho] ? (
        <p role="status" className="vidrio rounded-[var(--radio-control)] px-4 py-3 text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
          {HECHO[hecho]}
        </p>
      ) : null}
      <TarjetaDeEntrada>
        <GuardaEstaPagina enlace={enlace} conAvisoPorCorreo={t.estado === "pendiente" && !!t.avisoListo} />
      </TarjetaDeEntrada>
      <TarjetaDeEntrada>
        <TusDatos t={t} ficha={ficha} contacto={contacto} borrar={borrar} acciones={acciones} />
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}

/** Pedido → Se prepara → Listo; o, si el entrenador no pudo, su motivo corto. */
function EstadoDeLaPeticion({ t, entrenador }: { t: LoQueTenemos; entrenador: string }) {
  const rechazado = t.estado === "rechazado";
  return (
    <div className="grid gap-4">
      <h2 className={e.subtitulo}>Cómo va</h2>
      <ol className={e.pasos}>
        <li className={cn(e.paso, e.pasoHecho)}>
          <span className={e.punto} aria-hidden="true">
            ✓
          </span>
          <div>
            <p className={e.pasoTitulo}>Pedido</p>
            <p className={e.pasoDetalle}>
              El {fecha(t.pedidaAt)}, para {t.carrera?.nombre ?? "tu carrera"}
              {t.fechaCarrera ? ` (${fecha(t.fechaCarrera)})` : ""}.
            </p>
          </div>
        </li>
        <li className={cn(e.paso, rechazado ? e.pasoMal : e.pasoAhora)} aria-current={rechazado ? undefined : "step"}>
          <span className={e.punto} aria-hidden="true">
            {rechazado ? "!" : "2"}
          </span>
          <div>
            <p className={e.pasoTitulo}>{rechazado ? "No ha podido prepararlo" : t.listoHacia ? `Listo ${haciaLas(t.listoHacia)}` : t.preparando ? "Estoy preparando tu plan…" : `${entrenador} lo prepara`}</p>
            <p className={e.pasoDetalle}>
              {rechazado
                ? (t.rechazoMotivo ?? "Tu entrenador no ha podido preparar este plan.")
                : t.listoHacia
                  ? "Se prepara con tus respuestas y llega aquí a esa hora."
                  : t.preparando
                  ? "Se prepara con tus respuestas y llega aquí; suele tardar menos de un minuto."
                  : "Prepara tu plan con tus respuestas, para tu carrera. Vuelve a esta página en unos días."}
            </p>
          </div>
        </li>
        <li className={e.paso}>
          <span className={e.punto} aria-hidden="true">
            3
          </span>
          <div>
            <p className={e.pasoTitulo}>Listo</p>
            <p className={e.pasoDetalle}>Tu plan aparece aquí: léelo y guárdalo en PDF{t.tramoEdad === "18_o_mas" ? ", y calcula tus hidratos con tu peso" : ""}.</p>
          </div>
        </li>
      </ol>
    </div>
  );
}

/** «Tus datos»: lo que tenemos y lo que puedes hacer con ellos (RGPD arts. 15, 17, 20 y 7.3). */
function TusDatos({ t, ficha, contacto, borrar, acciones }: { t: LoQueTenemos; ficha: string; contacto: string; borrar: boolean; acciones: AccionesDelEnlacePersonal }) {
  const r = t.respuestas;
  const filas: Array<[string, string]> = [
    ["Carrera", t.carrera ? `${t.carrera.nombre} (${fecha(t.fechaCarrera)})` : "—"],
    ["Edad", t.tramoEdad === "18_o_mas" ? "18 años o más" : "Entre 14 y 17"],
    ["Objetivo", r.objetivo ? ETIQUETAS.objetivo[r.objetivo] : "—"],
    ["Experiencia", r.experiencia ? ETIQUETAS.experiencia[r.experiencia] : "—"],
    [
      "Hidratos en entrenos",
      r.hidratos_entreno_g_h
        ? `${ETIQUETAS.hidratos_entreno_g_h[r.hidratos_entreno_g_h]}${CIFRA_DE_HIDRATOS_ENTRENO[r.hidratos_entreno_g_h] ? ` (${CIFRA_DE_HIDRATOS_ENTRENO[r.hidratos_entreno_g_h]})` : ""}`
        : "—",
    ],
    ["Tiempo objetivo", r.tiempo_objetivo_min ? `${Math.floor(r.tiempo_objetivo_min / 60)} h ${r.tiempo_objetivo_min % 60} min` : "—"],
    [
      "Marca reciente",
      r.marca_s && r.marca_distancia
        ? `${ETIQUETAS.marca_distancia[r.marca_distancia]} en ${Math.floor(r.marca_s / 3600)}:${String(Math.floor((r.marca_s % 3600) / 60)).padStart(2, "0")}:${String(r.marca_s % 60).padStart(2, "0")}`
        : "—",
    ],
    ["Correo", t.avisoListo ? `${enmascararCorreo(t.avisoListo)} (solo para avisarte; se borra al enviarlo)` : (t.email ?? "Sin correo")],
    ["Pedido", fecha(t.pedidaAt)],
    ["Actualización 7 días antes", t.actualizarD7 ? "Sí" : "No"],
    ["Avisos de Nexo", t.listaComercial ? "Sí (tu correo se guarda aparte, sin tus respuestas)" : "No"],
  ];
  return (
    <div id="tus-datos" data-indice="Tus datos" className="grid gap-4">
      <dl className={e.tenemos}>
        {filas.map(([k, v]) => (
          <div key={k} className="contents">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <details className="text-[length:var(--fs-4)]">
        <summary className="cursor-pointer font-bold">Las casillas que marcaste</summary>
        <ul className="mt-2 grid gap-1">
          {t.casillas.map((x, i) => (
            <li key={i}>
              <strong>{NOMBRE_CASILLA_PUBLICA[x.tipo as TipoDeCasillaPublica] ?? x.tipo}</strong>: {x.otorgado ? "sí" : "no"} · {fecha(x.marcada_at)} · versión {x.version}
            </li>
          ))}
        </ul>
      </details>

      <div className={e.acciones}>
        <a href={`/preparar/mis-datos/${ficha}/descargar`} className={buttonClassName({ variant: "outline", size: "lg" })}>
          Descargar mis datos (JSON)
        </a>
        {t.actualizarD7 ? (
          <form action={acciones.quitarD7.bind(null, ficha)}>
            <Button type="submit" variant="outline" size="lg">
              Quitar la actualización de 7 días antes
            </Button>
          </form>
        ) : null}
        {t.listaComercial ? (
          <form action={acciones.bajaComercial.bind(null, ficha)}>
            <Button type="submit" variant="outline" size="lg">
              {TEXTO_BAJA_COMERCIAL}
            </Button>
          </form>
        ) : null}
        {borrar ? (
          <form action={acciones.borrarTodo.bind(null, ficha)} className="grid gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-danger-text)] p-3">
            <p className="m-0 text-[length:var(--fs-4)]">
              Se borran tu petición, tu plan y, si te apuntaste, tus avisos de Nexo. Solo queda, bloqueada, la prueba de lo que aceptaste. No se puede deshacer.
            </p>
            <Button type="submit" variant="danger" size="lg">
              Sí, borrar todo ahora
            </Button>
            <Link href={paginaDeTusDatos(ficha)} className={buttonClassName({ variant: "ghost", size: "lg" })}>
              No, volver
            </Link>
          </form>
        ) : (
          <Link href={`${paginaDeTusDatos(ficha)}?borrar=1`} className={buttonClassName({ variant: "outline", size: "lg", className: e.borrar })}>
            Borrar todo
          </Link>
        )}
      </div>
      <p className={e.letraPequena}>Para corregir algo, oponerte o limitar el uso, escribe a {contacto}. Te contestamos en un mes como máximo (art. 12.3 del RGPD).</p>
    </div>
  );
}
