import type { Metadata } from "next";
import Link from "next/link";

import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { NOMBRE_CASILLA_PUBLICA, TEXTO_BAJA_COMERCIAL, type TipoDeCasillaPublica } from "@/lib/consentimientos/textos";
import { ETIQUETAS } from "@/lib/preparacion-carrera/formulario";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import { exigirPaginaPublica, verLoQueTenemos } from "@/lib/preparacion-carrera/pagina-publica";
import { createClient } from "@/lib/supabase/server";

import { bajaComercialAccion, borrarTodoAccion, otroEnlaceAccion, quitarD7Accion } from "../../acciones";

/**
 * `/preparar/mis-datos/<ficha>` — EL ENLACE PERSONAL (sin cuenta; TEXTOS §2.4,
 * CHECKLIST D-01, D-04): lo que tenemos, el informe, descargar los datos
 * (JSON), quitar la D-7, la baja comercial, pedir otro enlace y borrarlo todo
 * (con confirmación). Para lo demás, el correo de contacto.
 */

export const metadata: Metadata = { title: "Tus datos", robots: { index: false, follow: false } };

const HECHO: Record<string, string> = {
  confirmado: "Correo confirmado. Tu entrenador lo está preparando.",
  sin_d7: "Hecho: no te mandaremos la actualización de D-7.",
  baja: "Hecho: ya no recibirás correos comerciales.",
  sin_correo: "Ahora mismo no podemos enviarte correos: este enlace sigue valiendo, guárdalo.",
  error: "No se ha podido hacer. Vuelve a intentarlo en un rato.",
};

const fecha = (iso: string | null) => (iso ? fmtFecha(iso.slice(0, 10), true, false) : "—");

export default async function MisDatosPage({ params, searchParams }: { params: Promise<{ ficha: string }>; searchParams: Promise<{ hecho?: string; borrar?: string }> }) {
  const c = await exigirPaginaPublica();
  const { ficha } = await params;
  const { hecho, borrar } = await searchParams;
  const t = await verLoQueTenemos(await createClient(), c.secreto, ficha);
  if (!t) {
    return (
      <MarcoDeEntrada>
        <TituloDeEntrada titulo="Este enlace ya no vale" />
        <TarjetaDeEntrada>
          <p className="text-[length:var(--fs-5)]">Puede que pidieras uno nuevo o que los datos ya se hayan borrado. Para cualquier cosa, escribe a {c.contacto}.</p>
        </TarjetaDeEntrada>
      </MarcoDeEntrada>
    );
  }
  const r = t.respuestas;
  const filas: Array<[string, string]> = [
    ["Correo", t.email],
    ["Carrera", t.carrera ? `${t.carrera.nombre} (${fecha(t.fechaCarrera)})` : "—"],
    ["Edad", t.tramoEdad === "18_o_mas" ? "18 años o más" : "Entre 14 y 17"],
    ["Objetivo", r.objetivo ? ETIQUETAS.objetivo[r.objetivo] : "—"],
    ["Experiencia", r.experiencia ? ETIQUETAS.experiencia[r.experiencia] : "—"],
    ["Hidratos en entrenos", r.hidratos_entreno_g_h ? ETIQUETAS.hidratos_entreno_g_h[r.hidratos_entreno_g_h] : "—"],
    ["Tiempo objetivo", r.tiempo_objetivo_min ? `${Math.floor(r.tiempo_objetivo_min / 60)} h ${r.tiempo_objetivo_min % 60} min` : "—"],
    ["Marca reciente", r.marca_s && r.marca_distancia ? `${ETIQUETAS.marca_distancia[r.marca_distancia]} en ${Math.floor(r.marca_s / 3600)}:${String(Math.floor((r.marca_s % 3600) / 60)).padStart(2, "0")}:${String(r.marca_s % 60).padStart(2, "0")}` : "—"],
    ["Pedido", fecha(t.pedidaAt)],
    ["Confirmado", fecha(t.confirmadaAt)],
    ["Actualización D-7", t.actualizarD7 ? "Sí" : "No"],
  ];

  return (
    <MarcoDeEntrada ancho="ancho">
      <TituloDeEntrada titulo={`Tus datos para ${t.carrera?.nombre ?? "tu carrera"}`} />
      {hecho && HECHO[hecho] ? (
        <p role="status" className="vidrio rounded-[var(--radio-control)] px-4 py-3 text-[length:var(--fs-4-5)] font-semibold text-[color:var(--color-fg)]">
          {HECHO[hecho]}
        </p>
      ) : null}
      <TarjetaDeEntrada>
        <div className="grid gap-5">
          {t.informe?.estado === "listo" ? (
            <Link href={`/preparar/informe/${ficha}`} className={buttonClassName({ variant: "oro", size: "grande" })}>
              Abrir mi informe
            </Link>
          ) : (
            <p className="text-[length:var(--fs-4-5)] text-[color:var(--color-fg)]">Tu entrenador lo está preparando: vuelve a este enlace más adelante.</p>
          )}

          <section aria-labelledby="md-tenemos" className="grid gap-2">
            <h2 id="md-tenemos" className="text-[length:var(--fs-5)] font-extrabold">
              Lo que tenemos
            </h2>
            <dl className="grid grid-cols-[minmax(110px,max-content)_minmax(0,1fr)] gap-x-3 gap-y-1 text-[length:var(--fs-4)]">
              {filas.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-bold text-[color:var(--color-fg-muted)]">{k}</dt>
                  <dd className="min-w-0 break-words">{v}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-2 text-[length:var(--fs-4-5)] font-extrabold">Las casillas que marcaste</h3>
            <ul className="grid gap-1 text-[length:var(--fs-4)]">
              {t.casillas.map((x, i) => (
                <li key={i}>
                  <strong>{NOMBRE_CASILLA_PUBLICA[x.tipo as TipoDeCasillaPublica] ?? x.tipo}</strong>: {x.otorgado ? "sí" : "no"} · {fecha(x.marcada_at)} · versión {x.version}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="md-acciones" className="grid gap-2">
            <h2 id="md-acciones" className="text-[length:var(--fs-5)] font-extrabold">
              Qué puedes hacer
            </h2>
            <a href={`/preparar/mis-datos/${ficha}/descargar`} className={buttonClassName({ variant: "outline", size: "lg" })}>
              Descargar mis datos (JSON)
            </a>
            <form action={otroEnlaceAccion.bind(null, ficha)}>
              <Button type="submit" variant="outline" size="lg" className="w-full">
                Pedir otro enlace al informe
              </Button>
            </form>
            {t.actualizarD7 ? (
              <form action={quitarD7Accion.bind(null, ficha)}>
                <Button type="submit" variant="outline" size="lg" className="w-full">
                  No mandarme la actualización D-7
                </Button>
              </form>
            ) : null}
            {t.listaComercial ? (
              <form action={bajaComercialAccion.bind(null, ficha)}>
                <Button type="submit" variant="outline" size="lg" className="w-full">
                  {TEXTO_BAJA_COMERCIAL}
                </Button>
              </form>
            ) : null}
            {borrar === "1" ? (
              <form action={borrarTodoAccion.bind(null, ficha)} className="grid gap-2 rounded-[var(--radio-control)] border border-[color:var(--color-danger-text)] p-3">
                <p className="text-[length:var(--fs-4)]">Se borran tu petición, tu informe y, si estabas, tu entrada en la lista de correos. Solo queda, bloqueada, la prueba de lo que aceptaste. No se puede deshacer.</p>
                <Button type="submit" variant="danger" size="lg">
                  Sí, borrar todo ahora
                </Button>
              </form>
            ) : (
              <Link href={`/preparar/mis-datos/${ficha}?borrar=1`} className={buttonClassName({ variant: "danger", size: "lg" })}>
                Borrar todo ahora
              </Link>
            )}
          </section>

          <p className="text-[length:var(--fs-4)] text-[color:var(--color-fg-muted)]">
            Para corregir algo u otra petición, escribe a {c.contacto}. Te contestamos en un mes como máximo (art. 12.3 del RGPD).
          </p>
        </div>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
