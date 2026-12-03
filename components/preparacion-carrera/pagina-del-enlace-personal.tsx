import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { NOMBRE_CASILLA_PUBLICA, TEXTO_BAJA_COMERCIAL, type TipoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { datosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";
import { ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { bandasDeLaCalculadora, constaQueEsAdulto, fmtFecha } from "@/lib/preparacion-carrera/informe";
import { TEXTO_SIN_REVISAR } from "@/lib/preparacion-carrera/modelo";
import type { PlanoParaPintar } from "@/lib/preparacion-carrera/mapa/plano";
import type { LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { cn } from "@/lib/utils";

import { BotonImprimir } from "./boton-imprimir";
import { CalculadoraDeCarga } from "./calculadora-de-carga";
import { CopiarEnlace } from "./copiar-enlace";
import e from "./enlace-personal.module.css";
import { InformeImpreso } from "./informe-impreso";
import { InformeWeb } from "./informe-web";
import { RecargarMientrasSePrepara } from "./recargar-mientras-se-prepara";
import s from "./preparar-carrera.module.css";

/**
 * LA PÁGINA DEL ENLACE PERSONAL, entera (TEXTOS §1.3 y §2.4, CHECKLIST D-01,
 * D-04): la pinta `/preparar/mis-datos/<ficha>` con lo que lee de la base. La
 * ruta decide si el enlace vale y carga los mapas del recorrido; aquí solo se
 * pinta, con las acciones de «Tus datos» por parámetro.
 *   · Recién pedida (`nuevo`): «Pedido», el enlace para copiar y «Guárdalo:
 *     es tu acceso».
 *   · Pendiente o rechazada: el estado en tres pasos (Pedido → En revisión →
 *     Listo, o el motivo corto del entrenador) y el enlace.
 *   · Lista (el entrenador la entregó «en su enlace»): EL PLAN con el mismo
 *     pintor que Nexo (`informe-impreso`), la calculadora con su peso si es
 *     adulto (el peso no sale del navegador, VALIDACION-PESO) y «Guardar en PDF».
 *   · (52) Con «Generar y entregar al recibir»: mientras se genera solo,
 *     «Estoy preparando tu plan…» (y se vuelve a pedir sola cada poco); ya
 *     lista y entregada por el sistema, en vez de «lo ha revisado», la línea
 *     `TEXTO_SIN_REVISAR` (y el pintor la pone en lugar de su firma).
 *   · Siempre, «Tus datos»: lo que tenemos, descargarlo (JSON), quitar la D-7,
 *     darse de baja de «Avisos de Nexo» y borrarlo todo (con confirmación).
 */

export interface AccionesDelEnlacePersonal {
  quitarD7: (ficha: string) => Promise<void>;
  bajaComercial: (ficha: string) => Promise<void>;
  borrarTodo: (ficha: string) => Promise<void>;
}

const HECHO: Record<string, string> = {
  sin_d7: "Hecho: no actualizaremos tu plan 7 días antes.",
  baja: "Hecho: ya no recibirás avisos de Nexo.",
  error: "No se ha podido hacer. Vuelve a intentarlo en un rato.",
};

const fecha = (iso: string | null) => (iso ? fmtFecha(iso.slice(0, 10), true, false) : "—");

export function PaginaDelEnlacePersonal({
  t,
  ficha,
  enlace,
  entrenador,
  contacto,
  hecho,
  borrar,
  nuevo,
  mapas,
  acciones,
}: {
  t: LoQueTenemos;
  ficha: string;
  enlace: string;
  /** El nombre de SU entrenador, de la base (la 50); sin él, «tu entrenador» (nunca una constante). */
  entrenador: string | null;
  contacto: string;
  hecho?: string;
  borrar: boolean;
  nuevo: boolean;
  /** Los mapas del recorrido (solo con el plan listo). */
  mapas: readonly PlanoParaPintar[] | null;
  acciones: AccionesDelEnlacePersonal;
}) {
  const carrera = t.carrera?.nombre ?? "tu carrera";
  const aviso =
    hecho && HECHO[hecho] ? (
      <p role="status" className="vidrio rounded-[var(--radio-control)] px-4 py-3 text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
        {HECHO[hecho]}
      </p>
    ) : null;
  const datos = <TusDatos t={t} ficha={ficha} contacto={contacto} borrar={borrar} enlace={enlace} acciones={acciones} />;

  // LISTO: el plan, sobre su papel, con la banda de arriba y «Tus datos» debajo.
  if (t.estado === "listo" && t.informe?.cifras?.plan) {
    const plan = t.informe.cifras.plan as PlanDelInforme;
    const bandas = bandasDeLaCalculadora(plan);
    const adulto = t.tramoEdad === "18_o_mas" && constaQueEsAdulto(plan);
    const calculadora = bandas && adulto ? <CalculadoraDeCarga bandas={bandas} adulto={adulto} fecha={t.informe.entradas?.carrera?.fecha ?? null} /> : null;
    return (
      <main className={s.fondoDelInforme}>
        <InformeWeb
          datos={datosClaveDelInforme(t.informe)}
          encima={
            <div className={e.banda}>
              <div className={e.bandaTarjeta}>
                <div className={e.bandaCabeza}>
                  <span className={e.listoSello}>Listo</span>
                  {t.informe.sin_revisar ? (
                    <p className="m-0 text-[length:var(--fs-4-5)] font-bold" data-sin-revisar>
                      {TEXTO_SIN_REVISAR}
                    </p>
                  ) : (
                    <p className="m-0 text-[length:var(--fs-4-5)] font-bold">
                      {entrenador ?? "Tu entrenador"} lo ha revisado{t.entregadoAt ? ` el ${fecha(t.entregadoAt)}` : ""}.
                    </p>
                  )}
                </div>
                {aviso}
              </div>
            </div>
          }
        >
          <InformeImpreso
            informe={t.informe}
            mapas={mapas}
            calculadora={calculadora}
            entrenador={entrenador}
            acciones={
              <>
                <a href="#tus-datos" className={buttonClassName({ variant: "outline", size: "sm" })}>
                  Tus datos
                </a>
                <BotonImprimir />
              </>
            }
          />
          <section className={e.datosSobrePapel} aria-label="Tus datos">
            <div>{datos}</div>
          </section>
        </InformeWeb>
      </main>
    );
  }

  // PENDIENTE (o rechazada): el enlace, el estado y «Tus datos». (52) Si se está generando solo, «Estoy preparando tu plan…».
  const preparando = t.preparando && t.estado === "pendiente";
  const titulo = preparando ? (nuevo ? "Pedido. Estoy preparando tu plan…" : "Estoy preparando tu plan…") : nuevo ? "Pedido. Tu entrenador lo revisa." : `Tu plan para ${carrera}`;
  const entradilla = preparando
    ? `Aparecerá aquí en unos minutos, sin que ${entrenador ?? "tu entrenador"} lo haya revisado todavía.`
    : nuevo
      ? `${entrenador ?? "Tu entrenador"} prepara tu plan para ${carrera} y lo revisa antes de dártelo. Aparecerá aquí, en tu enlace.`
      : null;
  return (
    <MarcoDeEntrada ancho="doble">
      {preparando ? <RecargarMientrasSePrepara /> : null}
      <TituloDeEntrada titulo={titulo}>{entradilla}</TituloDeEntrada>
      {aviso}
      <div className={e.rejilla}>
        <div className={e.principal}>
          <TarjetaDeEntrada>
            <div className="grid gap-3">
              <h2 className={e.subtitulo}>Tu enlace personal</h2>
              <CopiarEnlace enlace={enlace} destacado={nuevo} />
              <div className={e.guardalo}>
                <strong>Guárdalo: es tu acceso.</strong>
                <span>
                  Con él ves cómo va, abres tu plan cuando esté listo y gestionas tus datos. No lo mandamos por correo y no podemos recuperarlo: solo guardamos una huella cifrada. Si lo pierdes, no sabremos cuál es tu petición, y se borrará sola 30 días después de la carrera.
                </span>
              </div>
            </div>
          </TarjetaDeEntrada>
          <TarjetaDeEntrada>
            <EstadoDeLaPeticion t={t} entrenador={entrenador ?? "Tu entrenador"} />
          </TarjetaDeEntrada>
        </div>
        <TarjetaDeEntrada>{datos}</TarjetaDeEntrada>
      </div>
    </MarcoDeEntrada>
  );
}

/** Pedido → En revisión → Listo; o, si el entrenador no pudo, su motivo corto. */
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
            <p className={e.pasoTitulo}>{rechazado ? "No ha podido prepararlo" : t.preparando ? "Estoy preparando tu plan…" : `${entrenador} lo revisa`}</p>
            <p className={e.pasoDetalle}>
              {rechazado
                ? (t.rechazoMotivo ?? "Tu entrenador no ha podido preparar este plan.")
                : t.preparando
                  ? `Se prepara con tus respuestas y llega aquí en unos minutos, sin revisar. ${entrenador} puede revisarlo después y mandarte otra versión a este enlace.`
                  : "Prepara tu plan con tus respuestas y lo revisa antes de dártelo. Vuelve a este enlace en unos días."}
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
function TusDatos({ t, ficha, contacto, borrar, enlace, acciones }: { t: LoQueTenemos; ficha: string; contacto: string; borrar: boolean; enlace: string; acciones: AccionesDelEnlacePersonal }) {
  const r = t.respuestas;
  const filas: Array<[string, string]> = [
    ["Carrera", t.carrera ? `${t.carrera.nombre} (${fecha(t.fechaCarrera)})` : "—"],
    ["Edad", t.tramoEdad === "18_o_mas" ? "18 años o más" : "Entre 14 y 17"],
    ["Objetivo", r.objetivo ? ETIQUETAS.objetivo[r.objetivo] : "—"],
    ["Experiencia", r.experiencia ? ETIQUETAS.experiencia[r.experiencia] : "—"],
    ["Hidratos en entrenos", r.hidratos_entreno_g_h ? ETIQUETAS.hidratos_entreno_g_h[r.hidratos_entreno_g_h] : "—"],
    ["Tiempo objetivo", r.tiempo_objetivo_min ? `${Math.floor(r.tiempo_objetivo_min / 60)} h ${r.tiempo_objetivo_min % 60} min` : "—"],
    [
      "Marca reciente",
      r.marca_s && r.marca_distancia
        ? `${ETIQUETAS.marca_distancia[r.marca_distancia]} en ${Math.floor(r.marca_s / 3600)}:${String(Math.floor((r.marca_s % 3600) / 60)).padStart(2, "0")}:${String(r.marca_s % 60).padStart(2, "0")}`
        : "—",
    ],
    ["Correo", t.email ?? "Sin correo"],
    ["Pedido", fecha(t.pedidaAt)],
    ["Actualización 7 días antes", t.actualizarD7 ? "Sí" : "No"],
    ["Avisos de Nexo", t.listaComercial ? "Sí (tu correo se guarda aparte, sin tus respuestas)" : "No"],
  ];
  return (
    <div id="tus-datos" data-indice="Tus datos" className="grid gap-4">
      <h2 className={e.subtitulo}>Tus datos</h2>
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
            <Link href={`/preparar/mis-datos/${ficha}#tus-datos`} className={buttonClassName({ variant: "ghost", size: "lg" })}>
              No, volver
            </Link>
          </form>
        ) : (
          <Link href={`/preparar/mis-datos/${ficha}?borrar=1#tus-datos`} className={buttonClassName({ variant: "outline", size: "lg", className: e.borrar })}>
            Borrar todo
          </Link>
        )}
      </div>
      {t.estado === "listo" ? (
        <div className="grid gap-2">
          <p className="m-0 text-[length:var(--fs-4)] font-bold">Tu enlace personal (guárdalo: es tu acceso)</p>
          <CopiarEnlace enlace={enlace} />
        </div>
      ) : null}
      <p className={e.letraPequena}>Para corregir algo, oponerte o limitar el uso, escribe a {contacto}. Te contestamos en un mes como máximo (art. 12.3 del RGPD).</p>
    </div>
  );
}
