import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { AccesoParaAnimar } from "@/components/preparacion-carrera/acceso-para-animar";
import { BotonImprimir } from "@/components/preparacion-carrera/boton-imprimir";
import { CalculadoraDeCarga } from "@/components/preparacion-carrera/calculadora-de-carga";
import { ChatDeLaCarrera } from "@/components/preparacion-carrera/chat-de-la-carrera";
import { InformeCarrera, type HuecoDeLaCalculadora } from "@/components/preparacion-carrera/informe-carrera";
import { InformeWeb } from "@/components/preparacion-carrera/informe-web";
import { ParaLlevar } from "@/components/preparacion-carrera/para-llevar";
import s from "@/components/preparacion-carrera/preparar-carrera.module.css";
import { buttonClassName } from "@/components/ui/button-clases";
import { leerNombreDelEntrenador } from "@/lib/athlete/nota-del-entrenador-queries";
import { requireAthlete } from "@/lib/auth";
import { direccionPublica } from "@/lib/direccion-publica";
import { hoyEnMadrid } from "@/lib/grupo-social/semana";
import { ATRIBUCION_OPEN_METEO } from "@/lib/meteo/open-meteo";
import { preguntasSugeridas } from "@/lib/preparacion-carrera/chat-contexto";
import { clienteDelChat } from "@/lib/preparacion-carrera/chat-ia";
import { cargarDatosDelChat, leerConversacion } from "@/lib/preparacion-carrera/chat-queries";
import { resumenesDeLasCapas } from "@/lib/preparacion-carrera/capas-del-informe";
import { datosClaveDelInforme } from "@/lib/preparacion-carrera/datos-clave-del-informe";
import { datosDelInformePersonal } from "@/lib/preparacion-carrera/datos-del-informe-personal";
import { entradaDelPintorDeLaFila } from "@/lib/preparacion-carrera/informe-personal-de-la-fila";
import { chatConIa } from "@/lib/preparacion-carrera/chat-turno";
import { leerEntradaDelCatalogo } from "@/lib/preparacion-carrera/catalogo-queries";
import { planParaLlevar } from "@/lib/preparacion-carrera/exportar/plan-para-llevar";
import { estadoParaElAtleta, leerMiInforme } from "@/lib/preparacion-carrera/del-atleta";
import { metadatosDeIa } from "@/lib/preparacion-carrera/marca-de-ia";
import { bandasDeLaCalculadora, constaQueEsAdulto, fmtFecha } from "@/lib/preparacion-carrera/informe";
import type { PlanDelInforme } from "@/lib/preparacion-carrera/plan";
import { secretoDePrepararCarrera } from "@/lib/preparacion-carrera/solicitud-publica";
import { leerMapasDeLaFila } from "@/lib/preparacion-carrera/mapa/mapa-base-queries";
import { createClient } from "@/lib/supabase/server";

/**
 * `/informe-carrera/<id>` — EL INFORME del atleta, como página para leer y
 * para imprimir o guardar en PDF (A4). Fuera del marco de la app a propósito:
 * sin barra de pestañas, para que el papel salga limpio. La RLS solo deja ver
 * los suyos; uno ajeno o que no existe, 404. La fila solo trae lo que su
 * entrenador aprobó: sin nada aprobado, solo «Esperando a tu entrenador» (o
 * «No lo va a preparar» con su motivo, D12) y la carrera. «Preguntar» (el chat de la
 * carrera) solo sale si su tabla existe (`leerConversacion` ≠ null) y la
 * fila trae la foto de la carrera (`cargarDatosDelChat`).
 *
 * La calculadora con SU peso (VALIDACION-PESO) solo si la versión aprobada trae
 * las bandas y consta que es mayor de edad (en el plan y, si se puede leer, por su
 * fecha de nacimiento: `chat.adulto`). Recibe SOLO las bandas: nunca `body_weight_kg`.
 *
 * El informe lo pinta EL MISMO pintor que el PDF del entrenador (`InformeCarrera`, espejo de
 * entrenos-online), con los datos de la fila leídos de la base en CADA petición (RLS, sin caché:
 * `requireAthlete` lee la sesión) por `entradaDelPintorDeLaFila` + `datosDelInformePersonal`.
 * Lo de la pantalla entra por sus huecos: `acciones`, `calculadora` y `dondeEntrenar`.
 *
 * LA MARCA DE LA IA (RIA art. 50.2), legible por máquina como en el PDF del entrenador: si alguna
 * sección visible es de la IA, la página lleva `<meta name="ai-generated">` y sus palabras clave
 * (`metadatosDeIa`, espejo de `marca-de-ia.ts`), con la fila leída una sola vez por petición.
 */

const METADATOS: Metadata = { title: "Informe de carrera", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La sesión y la fila, UNA vez por petición (la página y sus metadatos; la RLS solo deja ver las suyas). */
const leerLaFila = cache(async (id: string) => {
  const atleta = await requireAthlete();
  const cliente = await createClient();
  const r = await leerMiInforme(cliente, id);
  return { atleta, cliente, r };
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return METADATOS;
  const { r } = await leerLaFila(id);
  const pintada = r.ok && r.datos?.estado === "listo" && r.datos.cifras?.plan ? r.datos : null;
  const ia = pintada ? metadatosDeIa(pintada.secciones) : null;
  return ia ? { ...METADATOS, other: ia } : METADATOS;
}

export default async function InformeDeCarreraPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) {
    await requireAthlete();
    notFound();
  }
  const { atleta, cliente, r } = await leerLaFila(id);
  if (r.ok && !r.datos) notFound();

  const volver = (
    <Link href="/preparar-carrera" className={buttonClassName({ variant: "outline", size: "sm" })}>
      Volver
    </Link>
  );

  if (!r.ok || !r.datos) {
    return (
      <main className={s.fondoDelInforme}>
        <div className={s.pendiente}>
          <h1 className="text-[length:var(--fs-6)] font-extrabold">No hemos podido cargar el informe</h1>
          <div>{volver}</div>
        </div>
      </main>
    );
  }

  if (r.datos.estado !== "listo" || !r.datos.cifras?.plan) {
    const informe = r.datos;
    const ficha = informe.catalogo_id ? await leerEntradaDelCatalogo(cliente, informe.catalogo_id) : null;
    // Nada que pintar: se lee como «sin entregar» (esperando o rechazado).
    const e = estadoParaElAtleta({ ...informe, estado: "pendiente" });
    const carrera = ficha?.ok ? ficha.datos : null;
    const nombre = carrera?.nombre ?? informe.entradas.carrera?.nombre ?? "Carrera";
    const linea = [carrera?.distancia_oficial, fmtFecha(carrera?.fecha ?? informe.fecha_carrera), carrera?.ciudad].filter(Boolean).join(" · ");
    return (
      <main className={s.fondoDelInforme}>
        <div className={s.pendiente}>
          <h1 className="text-[length:var(--fs-6)] font-extrabold">{e.clave === "rechazado" ? "Tu entrenador no lo va a preparar" : "Esperando a tu entrenador"}</h1>
          {e.clave === "rechazado" && e.motivo ? <p>{e.motivo}</p> : null}
          <p>
            <strong>{nombre}</strong>
            {linea ? <> · {linea}</> : null}
          </p>
          <div>{volver}</div>
        </div>
      </main>
    );
  }

  // Los mapas del recorrido (la línea y la base del catálogo de su carrera: entrenos-online, MAPA-RECORRIDO.md).
  // Y el nombre de su entrenador, que firma el informe (de los datos, nunca una constante).
  const [chat, conversacion, mapas, entrenador, direccion] = await Promise.all([
    cargarDatosDelChat(cliente, id),
    leerConversacion(cliente, id),
    leerMapasDeLaFila(cliente, r.datos),
    leerNombreDelEntrenador(atleta.coach_id),
    direccionPublica(),
  ]);
  const entrada = entradaDelPintorDeLaFila(r.datos, {
    hoy: hoyEnMadrid(),
    entrenador,
    mapas,
    atribucionDelTiempo: ATRIBUCION_OPEN_METEO,
    politicaPrivacidadUrl: `${direccion}/privacidad`,
  });
  if (!entrada) notFound();
  // El aviso de arriba de la hoja dice quién contesta ANTES de la primera pregunta: la IA (adulto, con clave y secreto) o las reglas.
  const conIa = chat.ok && chatConIa({ adulto: chat.adulto, claude: clienteDelChat(), secreto: secretoDePrepararCarrera() });
  const preguntar =
    chat.ok && conversacion ? <ChatDeLaCarrera informeId={id} sugeridas={preguntasSugeridas(chat.datos)} conversacion={conversacion} conIa={conIa} /> : null;
  const plan = r.datos.cifras.plan as PlanDelInforme;
  const bandas = bandasDeLaCalculadora(plan, r.datos.entradas?.parametros);
  const adulto = constaQueEsAdulto(plan) && r.datos.entradas?.atleta?.adulto === true && (!chat.ok || chat.adulto);
  const fechaDeLaCarrera = r.datos.entradas?.carrera?.fecha ?? null;
  const calculadora: HuecoDeLaCalculadora | null =
    bandas && adulto
      ? (sinPeso) => (
          <CalculadoraDeCarga bandas={bandas} adulto={adulto} fecha={fechaDeLaCarrera} sinPeso={{ filas: sinPeso.filas, dia: sinPeso.dia }}>
            {sinPeso.decision}
          </CalculadoraDeCarga>
        )
      : null;

  return (
    <main className={s.fondoDelInforme}>
      {/* F6: la página para quien le anima (la crea y la quita él; no sale al imprimir). En escritorio va en la columna de la vista web. */}
      <InformeWeb
        datos={datosClaveDelInforme(r.datos)}
        nombre={entrada.version.entradas.carrera.nombre}
        capas={resumenesDeLasCapas(r.datos, mapas?.length ?? 0)}
        encima={<AccesoParaAnimar informeId={id} />}
      >
        <InformeCarrera
          datos={datosDelInformePersonal(entrada.version, entrada.contexto)}
          marcaDePrueba={null}
          privacidadHref={`${direccion}/privacidad#preparar-carrera`}
          calculadora={calculadora}
          dondeEntrenar={
            <p className="nota">
              {/* La pestaña de «Dónde entrenar» viaja en `?en=` (y la instalación en `?tipo=`): app/(app)/donde-entrenar. */}
              <a href={plan.triatlon ? "/donde-entrenar?en=interior&tipo=piscina" : "/donde-entrenar?en=aire-libre"}>
                {plan.triatlon ? "Piscinas cerca: Dónde entrenar" : "Rutas para soltar piernas: Dónde entrenar"}
              </a>
            </p>
          }
          acciones={
            <>
              {volver}
              {preguntar}
              <ParaLlevar plan={planParaLlevar(r.datos)} />
              <BotonImprimir />
            </>
          }
        />
      </InformeWeb>
    </main>
  );
}
