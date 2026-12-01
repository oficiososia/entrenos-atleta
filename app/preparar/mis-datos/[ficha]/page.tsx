import type { Metadata } from "next";
import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { CalculadoraDeCarga } from "@/components/preparacion-carrera/calculadora-de-carga";
import { CopiarEnlace } from "@/components/preparacion-carrera/copiar-enlace";
import e from "@/components/preparacion-carrera/enlace-personal.module.css";
import { InformeImpreso } from "@/components/preparacion-carrera/informe-impreso";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { NOMBRE_CASILLA_PUBLICA, TEXTO_BAJA_COMERCIAL, type TipoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { direccionPublica } from "@/lib/direccion-publica";
import { ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { bandasDeLaCalculadora, constaQueEsAdulto, fmtFecha } from "@/lib/preparacion-carrera/informe";
import { leerMapasDeLaFila } from "@/lib/preparacion-carrera/mapa/mapa-base-queries";
import { entrenadorDeLaFicha, exigirPaginaPublica, verLoQueTenemos, type LoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { bajaComercialAccion, borrarTodoAccion, quitarD7Accion } from "../../acciones";

/** Bloquea a propósito: apagada tiene que ser un 404 de verdad (`exigirPaginaPublica`). */
export const instant = false;

/**
 * `/preparar/mis-datos/<ficha>` — EL ENLACE PERSONAL de una petición pública
 * (sin cuenta y sin correo, 30-nov-2026; TEXTOS §1.3 y §2.4, CHECKLIST D-01,
 * D-04). Es lo ÚNICO que se lleva la persona: la base solo guarda su huella.
 *   · Recién pedida (`?nuevo=1`): «Pedido», el enlace para copiar y «Guárdalo:
 *     es tu acceso».
 *   · Pendiente o rechazada: el estado en tres pasos (Pedido → En revisión →
 *     Listo, o el motivo corto del entrenador) y el enlace.
 *   · Lista (el entrenador la entregó «en su enlace»): EL PLAN con el mismo
 *     pintor que Nexo (`informe-impreso`), la calculadora con su peso si es
 *     adulto (el peso no sale del navegador, VALIDACION-PESO) y «Guardar en PDF».
 *   · Siempre, «Tus datos»: lo que tenemos, descargarlo (JSON), quitar la D-7,
 *     darse de baja de «Avisos de Nexo» y borrarlo todo (con confirmación).
 * Para lo demás, el correo de contacto.
 */

export const metadata: Metadata = { title: "Tu plan de carrera", robots: { index: false, follow: false } };

const HECHO: Record<string, string> = {
  sin_d7: "Hecho: no actualizaremos tu plan 7 días antes.",
  baja: "Hecho: ya no recibirás avisos de Nexo.",
  error: "No se ha podido hacer. Vuelve a intentarlo en un rato.",
};

const fecha = (iso: string | null) => (iso ? fmtFecha(iso.slice(0, 10), true, false) : "—");

export default async function MisDatosPage({ params, searchParams }: { params: Promise<{ ficha: string }>; searchParams: Promise<{ hecho?: string; borrar?: string; nuevo?: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const { hecho, borrar, nuevo } = await searchParams;
  const cliente = await createClient();
  // El nombre de SU entrenador, de la base (la 50); sin él, «tu entrenador» (nunca una constante).
  const [t, entrenador] = await Promise.all([verLoQueTenemos(cliente, c.secreto, ficha), entrenadorDeLaFicha(cliente, c.secreto, ficha)]);
  if (!t) {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Este enlace ya no vale" />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)]">Puede que los datos ya se hayan borrado (30 días después de la carrera, o porque lo pediste). Para cualquier cosa, escribe a {c.contacto}.</p>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }
  const enlace = `${await direccionPublica()}/preparar/mis-datos/${ficha}`;
  const carrera = t.carrera?.nombre ?? "tu carrera";
  const aviso =
    hecho && HECHO[hecho] ? (
      <p role="status" className="vidrio rounded-[var(--radio-control)] px-4 py-3 text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
        {HECHO[hecho]}
      </p>
    ) : null;
  const datos = <TusDatos t={t} ficha={ficha} contacto={c.contacto} borrar={borrar === "1"} enlace={enlace} />;

  // LISTO: el plan, sobre su papel, con la banda de arriba y «Tus datos» debajo.
  if (t.estado === "listo" && t.informe?.cifras?.plan) {
    const mapas = await leerMapasDeLaFila(cliente, t.informe);
    const plan = t.informe.cifras.plan as PlanDelInforme;
    const bandas = bandasDeLaCalculadora(plan);
    const adulto = t.tramoEdad === "18_o_mas" && constaQueEsAdulto(plan);
    const calculadora = bandas && adulto ? <CalculadoraDeCarga bandas={bandas} adulto={adulto} /> : null;
    return (
      <main className={s.fondoDelInforme}>
        <div className={e.banda}>
          <div className={e.bandaTarjeta}>
            <div className={e.bandaCabeza}>
              <span className={e.listoSello}>Listo</span>
              <p className="m-0 text-[length:var(--fs-4-5)] font-bold">
                {entrenador ?? "Tu entrenador"} lo ha revisado{t.entregadoAt ? ` el ${fecha(t.entregadoAt)}` : ""}.
              </p>
            </div>
            {aviso}
          </div>
        </div>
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
      </main>
    );
  }

  // PENDIENTE (o rechazada): el enlace, el estado y «Tus datos».
  const recien = nuevo === "1";
  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo={recien ? "Pedido. Tu entrenador lo revisa." : `Tu plan para ${carrera}`}>
        {recien ? `${entrenador ?? "Tu entrenador"} prepara tu plan para ${carrera} y lo revisa antes de dártelo. Aparecerá aquí, en tu enlace.` : null}
      </TituloDeEntrada>
      {aviso}
      <TarjetaDeEntrada>
        <div className="grid gap-3">
          <h2 className={e.subtitulo}>Tu enlace personal</h2>
          <CopiarEnlace enlace={enlace} destacado={recien} />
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
      <TarjetaDeEntrada>{datos}</TarjetaDeEntrada>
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
            <p className={e.pasoTitulo}>{rechazado ? "No ha podido prepararlo" : `${entrenador} lo revisa`}</p>
            <p className={e.pasoDetalle}>
              {rechazado ? (t.rechazoMotivo ?? "Tu entrenador no ha podido preparar este plan.") : "Prepara tu plan con tus respuestas y lo revisa antes de dártelo. Vuelve a este enlace en unos días."}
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
function TusDatos({ t, ficha, contacto, borrar, enlace }: { t: LoQueTenemos; ficha: string; contacto: string; borrar: boolean; enlace: string }) {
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
    <div id="tus-datos" className="grid gap-4">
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
          <form action={quitarD7Accion.bind(null, ficha)}>
            <Button type="submit" variant="outline" size="lg">
              Quitar la actualización de 7 días antes
            </Button>
          </form>
        ) : null}
        {t.listaComercial ? (
          <form action={bajaComercialAccion.bind(null, ficha)}>
            <Button type="submit" variant="outline" size="lg">
              {TEXTO_BAJA_COMERCIAL}
            </Button>
          </form>
        ) : null}
        {borrar ? (
          <form action={borrarTodoAccion.bind(null, ficha)} className="grid gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-danger-text)] p-3">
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
          <Link href={`/preparar/mis-datos/${ficha}?borrar=1#tus-datos`} className={buttonClassName({ variant: "danger", size: "lg" })}>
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
