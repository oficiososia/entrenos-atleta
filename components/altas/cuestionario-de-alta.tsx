"use client";

/**
 * EL CUESTIONARIO DE ALTA (`/alta/<código>`), para el móvil. Del boceto de
 * Entrar (23-dic-2026), en dos pasos de los tres del alta (el primero es el
 * código, `/alta`):
 *
 *  · «2 de 3 · Tus datos»: tú, disponibilidad, material, referencias y salud.
 *    «Seguir» comprueba lo escrito con el esquema y pasa a los permisos.
 *  · «3 de 3 · Tus permisos»: los tres consentimientos, separados y sin
 *    marcar, y «Enviar».
 *
 * Los pasos son solo CÓMO SE VE. Lo que se valida y lo que se envía es lo de
 * siempre: el MISMO esquema que el servidor (`lib/altas/cuestionario.ts`),
 * que marca todos los fallos a la vez; el servidor vuelve a validar antes de
 * llamar a la base; y `enviarAltaAction` recibe lo mismo que recibía. Al
 * enviar, «Enviado».
 *
 * Los números se escriben como texto (coma o punto) y se convierten al
 * enviar. Ni horas por semana ni umbrales: salen del histórico importado.
 *
 * Al atleta de un GRUPO (`deGrupo`, lo decide el servidor con
 * `alta_es_de_grupo`) no se le preguntan los días, el gimnasio ni la piscina:
 * los pone el grupo (`MANDA_EL_GRUPO`). Sin ellos, «Disponibilidad» se queda
 * sin preguntas y el ciclo menstrual pasa a «Tú».
 *
 * Lo escrito se guarda como borrador en el navegador (`lib/altas/borrador-local.ts`)
 * y se recupera al volver. Por eso el formulario SOLO se pinta en el cliente:
 * el servidor no sabe qué hay guardado y pintarlo daría un desajuste de
 * hidratación. Los consentimientos nunca se guardan: se marcan cada vez.
 */

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Icon } from "@/components/ui/icon";

import { enviarAltaAction } from "@/app/alta/actions";
import { AreaDeTexto, BotonDeEntrar, CajaDeEntrar, ErrorDeEntrar, entradaDeEntrar } from "@/components/entrar/campo-de-entrar";
import {
  AvisoDeEntrar,
  BotoneraDeEntrar,
  HechoDeEntrar,
  PasosDeEntrar,
  SinRedDeEntrar,
  VolverDeEntrar,
  botonSecundarioDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { useEnvioConRed } from "@/components/entrar/formulario";
import { VOLVER } from "@/components/layout/transiciones";
import { Select } from "@/components/ui/select";
import { borrarBorrador, guardarBorrador, leerBorrador, marcarEnviado, mezclarConVacio, yaEnviado } from "@/lib/altas/borrador-local";
import type { PrecargaParaCompletar } from "@/lib/altas/enviar";
import {
  CONSENTIMIENTO_VERSION,
  DIAS,
  DIA_ETIQUETA,
  DIA_NOMBRE,
  EDAD_MINIMA_SIN_TUTOR,
  DISCIPLINAS_ALTA,
  DISCIPLINA_ETIQUETA,
  ESTADOS_LESION,
  ESTADO_LESION_ETIQUETA,
  GENEROS,
  GENERO_ETIQUETA,
  LADOS_LESION,
  LADO_LESION_ETIQUETA,
  MATERIAL,
  MATERIAL_ETIQUETA,
  MATERIAL_GYM,
  MATERIAL_GYM_ETIQUETA,
  MAX_LESIONES,
  MODALIDADES,
  MODALIDAD_ETIQUETA,
  PISCINAS_ALTA,
  PLATAFORMAS,
  PLATAFORMA_ETIQUETA,
  ZONAS_LESION,
  VERSION_CUESTIONARIO,
  ZONA_LESION_ETIQUETA,
  cuestionarioVacio,
  edadEn,
  esquemaDelCuestionario,
  sinLoQueMandaElGrupo,
  type BorradorDeCuestionario,
  type LesionDelCuestionario,
} from "@/lib/altas/cuestionario";
import { cn } from "@/lib/utils";
import { CasillaDeConsentimiento, EnlacesLegales } from "@/components/consentimientos/casilla-de-consentimiento";
import { NOMBRE_CONSENTIMIENTO, textoDe } from "@/lib/consentimientos/textos";
type Numeros = {
  peso: string;
  natacion: string;
  ciclismo: string;
  carrera: string;
};
const NUMEROS_VACIOS: Numeros = {
  peso: "",
  natacion: "",
  ciclismo: "",
  carrera: "",
};

const num = (s: string): number | null => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));
const texto = (s: string | null): string | null => (s && s.trim() !== "" ? s.trim() : null);

function alternar<T>(xs: readonly T[], x: T): T[] {
  return xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];
}

/* ── Piezas ───────────────────────────────────────────────────────────────── */

/** Cada sección: su título y, debajo, sus campos sobre el fondo agrupado. */
function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className={styles.seccion}>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

/** Un campo de una línea: la caja de Entrar con su `<input>`. */
function CampoDeTexto({
  id,
  etiqueta,
  error,
  ...input
}: { id: string; etiqueta: string; error?: string } & Omit<React.ComponentProps<"input">, "id" | "className">) {
  return (
    <CajaDeEntrar id={id} etiqueta={etiqueta} error={error}>
      <input className={entradaDeEntrar} {...input} />
    </CajaDeEntrar>
  );
}

function Chip({ activo, onClick, children, nombre }: { activo: boolean; onClick: () => void; children: ReactNode; nombre?: string }) {
  return (
    <button type="button" aria-pressed={activo} aria-label={nombre} onClick={onClick} className={cn("pulsable", styles.chip)}>
      {children}
    </button>
  );
}

function Grupo({ etiqueta, error, children, id }: { etiqueta: string; error?: string; children: ReactNode; id?: string }) {
  return (
    <div className={styles.campo} id={id} role="group" aria-label={etiqueta} aria-describedby={error && id ? `${id}-error` : undefined}>
      <span className={styles.etiqueta}>{etiqueta}</span>
      <div className={styles.chips}>{children}</div>
      <ErrorDeEntrar id={id ? `${id}-error` : "error-de-grupo"}>{error}</ErrorDeEntrar>
    </div>
  );
}

/* ── El cuestionario ──────────────────────────────────────────────────────── */

const sinSuscripcion = () => () => {};

/** Solo en el cliente: el borrador vive en el navegador, no en el servidor. */
export function CuestionarioDeAlta({
  codigo,
  precarga,
  deGrupo,
}: {
  codigo: string;
  precarga: PrecargaParaCompletar | null;
  /** El atleta es de un grupo: días, gimnasio y piscina los pone el grupo. */
  deGrupo: boolean;
}) {
  const enCliente = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  if (!enCliente) return <div aria-busy="true" />;
  // Ya enviado desde este móvil (el enlace de grupo sigue valiendo después).
  if (yaEnviado(codigo)) return <Enviado />;
  return <Formulario codigo={codigo} precarga={precarga} deGrupo={deGrupo} />;
}

function Enviado() {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, []);
  return (
    <>
      <HechoDeEntrar />
      <h1 ref={titulo} tabIndex={-1} className={styles.titulo}>
        Enviado
      </h1>
      {/* La cuenta la crea la Edge Function `acceso-atleta` (entrenos-online) cuando él lo verifica,
          y el enlace se lo MANDA ÉL (WhatsApp…): desde el 24-oct ya no sale ningún correo. */}
      <p className={styles.sub}>
        Cuando tu entrenador lo revise, te mandará un enlace para poner tu contraseña. Mientras, no hace falta que
        hagas nada más.
      </p>
      <BotoneraDeEntrar>
        <Link href="/bienvenida" transitionTypes={VOLVER} className={botonSecundarioDeEntrar}>
          Volver al inicio
        </Link>
      </BotoneraDeEntrar>
    </>
  );
}

const hoyIso = () => new Date().toISOString().slice(0, 10);

/** Los dos permisos que hacen falta: sus errores no son de un campo de «Tus datos». */
const ES_PERMISO = new Set(["terminos", "consentimiento"]);
/** Lo que el servidor puede rechazar y no es un campo que el atleta rellene. */
const FUERA_DEL_FORMULARIO = new Set(["codigo", "version_consentimiento", "ia_salud"]);

function Formulario({ codigo, precarga, deGrupo }: { codigo: string; precarga: PrecargaParaCompletar | null; deGrupo: boolean }) {
  const [b, setB] = useState<BorradorDeCuestionario>(() => {
    const g = leerBorrador(codigo) as { b?: unknown } | null;
    // Lo de la ficha (enlace «para completar») de partida; lo escrito en el móvil manda sobre ello.
    return mezclarConVacio({ ...cuestionarioVacio(), ...(precarga ?? {}) }, g?.b);
  });
  const [n, setN] = useState<Numeros>(() => {
    const g = leerBorrador(codigo) as { n?: unknown } | null;
    return mezclarConVacio(NUMEROS_VACIOS, g?.n);
  });
  // Las tres casillas, SEPARADAS y desmarcadas: términos y salud hacen falta
  // para enviar; la de la IA es opcional (lib/consentimientos/textos.ts).
  const [terminos, setTerminos] = useState(false);
  const [consentimiento, setConsentimiento] = useState(false);
  const [iaSalud, setIaSalud] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  // El envío aguanta un corte de red: lo escrito se queda y se avisa junto a «Enviar».
  const { corteDeRed, pendiente: enviando, enviar: enviarConRed, quitarCorte } = useEnvioConRed();
  const [sinConexion, setSinConexion] = useState(false);
  // El paso a la vista. Solo es presentación: nada se envía hasta «Enviar».
  const [paso, setPaso] = useState<"datos" | "permisos">("datos");
  const titulo = useRef<HTMLHeadingElement>(null);


  // Al cambiar algo se guarda el borrador; una vez enviado ya no.
  useEffect(() => {
    if (!enviado) guardarBorrador(codigo, { b, n });
  }, [codigo, b, n, enviado]);

  const menor = /^\d{4}-\d{2}-\d{2}$/u.test(b.birthdate) && edadEn(b.birthdate, hoyIso()) < EDAD_MINIMA_SIN_TUTOR;

  const poner = <K extends keyof BorradorDeCuestionario>(k: K, v: BorradorDeCuestionario[K]) =>
    setB((x) => ({ ...x, [k]: v }));
  const ponerN = (k: keyof Numeros) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setN((x) => ({ ...x, [k]: e.target.value }));
  const ponerLesion = (i: number, cambio: Partial<LesionDelCuestionario>) =>
    setB((x) => ({ ...x, lesiones: x.lesiones.map((l, j) => (j === i ? { ...l, ...cambio } : l)) }));

  function datos() {
    const d = {
      ...b,
      // Un borrador guardado con una versión anterior se envía con la de hoy.
      version: VERSION_CUESTIONARIO,
      tutor: menor ? { nombre: (b.tutor?.nombre ?? "").trim() } : null,
      intervals_icu_athlete_id: b.plataformas.includes("intervals_icu") ? texto(b.intervals_icu_athlete_id) : null,
      body_weight_kg: num(n.peso),
      menstrual_cycle_tracking: b.gender === "female" && b.menstrual_cycle_tracking,
      material_gym: b.includes_gym ? b.material_gym : [],
      material_notas: texto(b.material_notas),
      marcas: texto(b.marcas),
      reloj: texto(b.reloj),
      salud_notas: texto(b.salud_notas),
      anos: { natacion: num(n.natacion), ciclismo: num(n.ciclismo), carrera: num(n.carrera) },
      lesiones: b.lesiones.map((l) => ({ ...l, notas: texto(l.notas), hasta: l.status === "historica" ? l.hasta : null })),
    };
    // Lo que manda el grupo no se manda (un borrador de antes podría traerlo).
    return deGrupo ? sinLoQueMandaElGrupo(d) : d;
  }

  /** Lleva la vista y el foco al campo con error (o a su primer control). */
  function irA(campo: string) {
    const bloque = document.getElementById(`campo-${campo}`);
    if (!bloque) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    bloque.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "center" });
    const control = bloque.matches("input, select, textarea, button")
      ? bloque
      : bloque.querySelector<HTMLElement>("input, select, textarea, button");
    (control as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** Cambia de paso: arriba del todo y con el foco en su título. */
  function mostrar(siguiente: "datos" | "permisos", campo?: string) {
    setPaso(siguiente);
    window.setTimeout(() => {
      if (campo) return irA(campo);
      window.scrollTo({ top: 0 });
      titulo.current?.focus({ preventScroll: true });
    }, 0);
  }

  /** Los fallos de lo escrito, según el esquema: los mismos que ve el servidor. */
  function erroresDeLosDatos(d: ReturnType<typeof datos>): Record<string, string> {
    const v = esquemaDelCuestionario(deGrupo).safeParse(d);
    const nuevos: Record<string, string> = {};
    if (!v.success) {
      for (const i of v.error.issues) {
        const campo = i.path.join(".");
        const noEsNumero = /expected number|NaN/i.test(i.message);
        if (!nuevos[campo]) nuevos[campo] = noEsNumero ? "Número no válido" : i.message;
      }
    }
    return nuevos;
  }

  /** «Seguir»: si lo escrito vale, a los permisos. No envía nada. */
  function seguir() {
    setErrorGeneral(null);
    const nuevos = erroresDeLosDatos(datos());
    setErrores(nuevos);
    const primero = Object.keys(nuevos)[0];
    if (primero) {
      irA(primero);
      return;
    }
    // Una entrada en el historial: el «atrás» del móvil vuelve a «Tus datos».
    window.history.pushState({ ...window.history.state, altaPermisos: true }, "");
    mostrar("permisos");
  }

  function enviar() {
    setErrorGeneral(null);
    setSinConexion(false);
    quitarCorte();
    const d = datos();
    const nuevos = erroresDeLosDatos(d);
    if (!terminos) nuevos.terminos = "Acepta los términos y la privacidad para enviar";
    if (!consentimiento) nuevos.consentimiento = "Marca la casilla de salud para enviar";
    setErrores(nuevos);
    const primero = Object.keys(nuevos)[0];
    if (primero) {
      if (ES_PERMISO.has(primero)) irA(primero);
      else mostrar("datos", primero);
      return;
    }
    if (navigator.onLine === false) {
      setSinConexion(true);
      return;
    }
    enviarConRed(async () => {
      const r = await enviarAltaAction({
        codigo,
        datos: d,
        terminos: true,
        consentimiento: true,
        version_consentimiento: CONSENTIMIENTO_VERSION,
        ia_salud: iaSalud,
      });
      if (r.ok) {
        borrarBorrador(codigo);
        marcarEnviado(codigo);
        setEnviado(true);
        window.scrollTo({ top: 0 });
        return;
      }
      // Lo que no es un campo de estas dos pantallas (el propio código del
      // enlace) no tiene dónde pintarse: va como aviso, junto a «Enviar».
      if (r.campo && !FUERA_DEL_FORMULARIO.has(r.campo)) {
        setErrores({ [r.campo]: r.error });
        if (ES_PERMISO.has(r.campo)) irA(r.campo);
        else mostrar("datos", r.campo);
      } else {
        setErrorGeneral(r.error);
      }
    });
  }

  // El «atrás» y el «adelante» del navegador entre los dos pasos.
  useEffect(() => {
    const alMoverse = () => {
      const enPermisos = Boolean((window.history.state as { altaPermisos?: boolean } | null)?.altaPermisos);
      setPaso(enPermisos ? "permisos" : "datos");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", alMoverse);
    return () => window.removeEventListener("popstate", alMoverse);
  }, []);

  if (enviado) return <Enviado />;

  const e = errores;
  // El ciclo menstrual: en «Disponibilidad» o, si es de grupo (sin esa sección), en «Tú».
  const ciclo =
    b.gender === "female" ? (
      <Grupo etiqueta="Seguir el ciclo menstrual" error={e.menstrual_cycle_tracking} id="campo-menstrual_cycle_tracking">
        <Chip activo={b.menstrual_cycle_tracking} onClick={() => poner("menstrual_cycle_tracking", true)}>
          Sí
        </Chip>
        <Chip activo={!b.menstrual_cycle_tracking} onClick={() => poner("menstrual_cycle_tracking", false)}>
          No
        </Chip>
      </Grupo>
    ) : null;

  if (paso === "permisos") {
    return (
      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar();
        }}
      >
        <button type="button" className={cn("pulsable", styles.volver)} onClick={() => window.history.back()}>
          <Icon name="atras" size={22} strokeWidth={2.2} />
          Volver
        </button>
        <PasosDeEntrar paso={3} />
        {/* El cierre: los tres consentimientos, separados y sin marcar, y «Enviar»
            (auditoría 10-nov, R-01 y R-08). */}
        <h1 ref={titulo} tabIndex={-1} className={styles.titulo}>
          Tus permisos
        </h1>
        <p className={styles.sub}>Los puedes cambiar cuando quieras en Ajustes › Privacidad.</p>

        <div className={cn(styles.form, styles.formJunto)}>
          <CasillaDeConsentimiento
            id="terminos"
            titulo={NOMBRE_CONSENTIMIENTO.terminos}
            texto={textoDe("terminos", menor)}
            marcada={terminos}
            alCambiar={setTerminos}
            error={e.terminos}
            enlaces={<EnlacesLegales />}
          />
          <CasillaDeConsentimiento
            id="consentimiento"
            titulo={NOMBRE_CONSENTIMIENTO.salud}
            texto={textoDe("salud", menor)}
            marcada={consentimiento}
            alCambiar={setConsentimiento}
            error={e.consentimiento}
          />
          <CasillaDeConsentimiento
            id="ia_salud"
            titulo={NOMBRE_CONSENTIMIENTO.ia_salud}
            texto={textoDe("ia_salud", menor)}
            marcada={iaSalud}
            alCambiar={setIaSalud}
            opcional
          />

          {errorGeneral ? <AvisoDeEntrar>{errorGeneral}</AvisoDeEntrar> : null}

          <SinRedDeEntrar activo={sinConexion || corteDeRed} />
          <BotonDeEntrar enviando="Enviando…" pendiente={enviando}>
            Enviar
          </BotonDeEntrar>
        </div>
      </form>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        seguir();
      }}
    >
      <VolverDeEntrar href="/alta" />
      <PasosDeEntrar paso={2} />
      <h1 ref={titulo} tabIndex={-1} className={styles.titulo}>
        Tus datos
      </h1>
      <p className={styles.sub}>
        Para que tu entrenador te conozca: quién eres, {deGrupo ? "" : "cuándo puedes entrenar, "}tu material y tu salud.
        Lo que escribes se guarda en este móvil hasta que lo envíes.
      </p>

      <div className={styles.form}>
        <Seccion titulo="Tú">
          <CampoDeTexto
            id="campo-first_name"
            etiqueta="Nombre"
            error={e.first_name}
            value={b.first_name}
            onChange={(x) => poner("first_name", x.target.value)}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            maxLength={80}
          />
          <CampoDeTexto
            id="campo-last_name"
            etiqueta="Apellidos"
            error={e.last_name}
            value={b.last_name}
            onChange={(x) => poner("last_name", x.target.value)}
            autoComplete="family-name"
            autoCapitalize="words"
            enterKeyHint="next"
            maxLength={120}
          />
          <CampoDeTexto
            id="campo-email"
            etiqueta="Correo"
            error={e.email}
            type="email"
            inputMode="email"
            value={b.email}
            onChange={(x) => poner("email", x.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="nombre@correo.es"
            maxLength={200}
          />
          <CampoDeTexto
            id="campo-birthdate"
            etiqueta="Fecha de nacimiento"
            error={e.birthdate}
            type="date"
            value={b.birthdate}
            onChange={(x) => poner("birthdate", x.target.value)}
            autoComplete="bday"
          />
          {menor ? (
            <CampoDeTexto
              id="campo-tutor.nombre"
              etiqueta="Nombre de tu madre, padre o tutor"
              error={e["tutor.nombre"]}
              value={b.tutor?.nombre ?? ""}
              onChange={(x) => poner("tutor", { nombre: x.target.value })}
              autoComplete="off"
              autoCapitalize="words"
              maxLength={120}
            />
          ) : null}
          <Grupo etiqueta="Género" error={e.gender} id="campo-gender">
            {GENEROS.map((g) => (
              <Chip key={g} activo={b.gender === g} onClick={() => poner("gender", g)}>
                {GENERO_ETIQUETA[g]}
              </Chip>
            ))}
          </Grupo>
          <Grupo etiqueta="Deporte" error={e.modality} id="campo-modality">
            {MODALIDADES.map((m) => (
              <Chip key={m} activo={b.modality === m} onClick={() => poner("modality", m)}>
                {MODALIDAD_ETIQUETA[m]}
              </Chip>
            ))}
          </Grupo>
          <CampoDeTexto
            id="campo-body_weight_kg"
            etiqueta="Peso (kg)"
            error={e.body_weight_kg}
            inputMode="decimal"
            autoComplete="off"
            value={n.peso}
            onChange={ponerN("peso")}
          />
          {deGrupo ? ciclo : null}
        </Seccion>

        {deGrupo ? null : (
          <Seccion titulo="Disponibilidad">
            <Grupo etiqueta="Días que puedes entrenar" error={e.available_days} id="campo-available_days">
              {DIAS.map((d) => (
                <Chip key={d} nombre={DIA_NOMBRE[d]} activo={b.available_days.includes(d)} onClick={() => poner("available_days", alternar(b.available_days, d))}>
                  {DIA_ETIQUETA[d]}
                </Chip>
              ))}
            </Grupo>
            <Grupo etiqueta="Gimnasio">
              <Chip activo={b.includes_gym} onClick={() => poner("includes_gym", true)}>
                Sí
              </Chip>
              <Chip activo={!b.includes_gym} onClick={() => poner("includes_gym", false)}>
                No
              </Chip>
            </Grupo>
            {ciclo}
          </Seccion>
        )}

        <Seccion titulo="Material">
          {deGrupo ? null : (
            <>
              <Grupo etiqueta="Piscina">
                {PISCINAS_ALTA.map((p) => (
                  <Chip key={p} activo={b.pool_length_m === p} onClick={() => poner("pool_length_m", b.pool_length_m === p ? null : p)}>
                    {p} m
                  </Chip>
                ))}
              </Grupo>
              <Grupo etiqueta="Días de piscina" error={e.pool_days} id="campo-pool_days">
                {DIAS.map((d) => (
                  <Chip key={d} nombre={DIA_NOMBRE[d]} activo={b.pool_days.includes(d)} onClick={() => poner("pool_days", alternar(b.pool_days, d))}>
                    {DIA_ETIQUETA[d]}
                  </Chip>
                ))}
              </Grupo>
            </>
          )}
          <Grupo etiqueta="Tienes" error={e.material} id="campo-material">
            {MATERIAL.map((m) => (
              <Chip key={m} activo={b.material.includes(m)} onClick={() => poner("material", alternar(b.material, m))}>
                {MATERIAL_ETIQUETA[m]}
              </Chip>
            ))}
          </Grupo>
          {!deGrupo && b.includes_gym ? (
            <Grupo etiqueta="En el gimnasio" error={e.material_gym} id="campo-material_gym">
              {MATERIAL_GYM.map((m) => (
                <Chip key={m} activo={b.material_gym.includes(m)} onClick={() => poner("material_gym", alternar(b.material_gym, m))}>
                  {MATERIAL_GYM_ETIQUETA[m]}
                </Chip>
              ))}
            </Grupo>
          ) : null}
          <CajaDeEntrar id="campo-material_notas" etiqueta="Notas" error={e.material_notas}>
            <AreaDeTexto value={b.material_notas ?? ""} onChange={(x) => poner("material_notas", x.target.value)} maxLength={500} rows={2} />
          </CajaDeEntrar>
        </Seccion>

        <Seccion titulo="Referencias">
          <div className={styles.rejilla3}>
            {DISCIPLINAS_ALTA.map((d) => (
              <CampoDeTexto
                key={d}
                id={`campo-anos.${d}`}
                etiqueta={`Años ${DISCIPLINA_ETIQUETA[d].toLowerCase()}`}
                error={e[`anos.${d}`]}
                inputMode="numeric"
                autoComplete="off"
                value={n[d]}
                onChange={ponerN(d)}
              />
            ))}
          </div>
          <CajaDeEntrar id="campo-marcas" etiqueta="Marcas recientes" error={e.marcas}>
            <AreaDeTexto value={b.marcas ?? ""} onChange={(x) => poner("marcas", x.target.value)} maxLength={1000} rows={3} />
          </CajaDeEntrar>
          <CampoDeTexto
            id="campo-reloj"
            etiqueta="Reloj"
            error={e.reloj}
            value={b.reloj ?? ""}
            onChange={(x) => poner("reloj", x.target.value)}
            autoComplete="off"
            maxLength={80}
          />
          <Grupo etiqueta="Usas">
            {PLATAFORMAS.map((p) => (
              <Chip key={p} activo={b.plataformas.includes(p)} onClick={() => poner("plataformas", alternar(b.plataformas, p))}>
                {PLATAFORMA_ETIQUETA[p]}
              </Chip>
            ))}
          </Grupo>
          {b.plataformas.includes("intervals_icu") ? (
            <CampoDeTexto
              id="campo-intervals_icu_athlete_id"
              etiqueta="Tu id de intervals.icu"
              error={e.intervals_icu_athlete_id}
              placeholder="i664334"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={b.intervals_icu_athlete_id ?? ""}
              onChange={(x) => poner("intervals_icu_athlete_id", x.target.value)}
              maxLength={32}
            />
          ) : null}
        </Seccion>

        <Seccion titulo="Salud">
          {b.lesiones.map((l, i) => (
            // El nombre del grupo lo da su título (`aria-labelledby`): un `<legend>`
            // solo nombra al `<fieldset>` si es su primera hija, y aquí comparte fila
            // con el botón de quitar.
            <fieldset key={i} id={`campo-lesiones.${i}`} className={styles.lesion} aria-labelledby={`lesion-${i}-titulo`}>
              <div className={styles.lesionCabecera}>
                <span id={`lesion-${i}-titulo`}>Lesión {i + 1}</span>
                <button
                  type="button"
                  className={cn("pulsable", styles.quitar)}
                  aria-label={`Quitar la lesión ${i + 1}`}
                  onClick={() => poner("lesiones", b.lesiones.filter((_, j) => j !== i))}
                >
                  <Trash2 size={20} aria-hidden />
                </button>
              </div>
              <CajaDeEntrar id={`campo-lesiones.${i}.body_zone`} etiqueta="Zona" error={e[`lesiones.${i}.body_zone`]} sinCaja>
                <Select
                  value={l.body_zone}
                  onChange={(x) => ponerLesion(i, { body_zone: x.target.value as LesionDelCuestionario["body_zone"] })}
                >
                  {ZONAS_LESION.map((z) => (
                    <option key={z} value={z}>
                      {ZONA_LESION_ETIQUETA[z]}
                    </option>
                  ))}
                </Select>
              </CajaDeEntrar>
              <Grupo etiqueta="Lado">
                {LADOS_LESION.map((s) => (
                  <Chip key={s} activo={l.side === s} onClick={() => ponerLesion(i, { side: l.side === s ? null : s })}>
                    {LADO_LESION_ETIQUETA[s]}
                  </Chip>
                ))}
              </Grupo>
              <Grupo etiqueta="Cuándo">
                {ESTADOS_LESION.map((s) => (
                  <Chip key={s} activo={l.status === s} onClick={() => ponerLesion(i, { status: s })}>
                    {ESTADO_LESION_ETIQUETA[s]}
                  </Chip>
                ))}
              </Grupo>
              <div className={styles.rejilla2}>
                <CampoDeTexto
                  id={`campo-lesiones.${i}.desde`}
                  etiqueta="Desde"
                  error={e[`lesiones.${i}.desde`]}
                  type="date"
                  value={l.desde ?? ""}
                  onChange={(x) => ponerLesion(i, { desde: x.target.value || null })}
                />
                {l.status === "historica" ? (
                  <CampoDeTexto
                    id={`campo-lesiones.${i}.hasta`}
                    etiqueta="Hasta"
                    error={e[`lesiones.${i}.hasta`]}
                    type="date"
                    value={l.hasta ?? ""}
                    onChange={(x) => ponerLesion(i, { hasta: x.target.value || null })}
                  />
                ) : null}
              </div>
              <CajaDeEntrar id={`campo-lesiones.${i}.notas`} etiqueta="Notas" error={e[`lesiones.${i}.notas`]}>
                <AreaDeTexto value={l.notas ?? ""} onChange={(x) => ponerLesion(i, { notas: x.target.value })} maxLength={500} rows={2} />
              </CajaDeEntrar>
            </fieldset>
          ))}
          {b.lesiones.length < MAX_LESIONES ? (
            <button
              type="button"
              className={cn(botonSecundarioDeEntrar, styles.anadir)}
              onClick={() =>
                poner("lesiones", [
                  ...b.lesiones,
                  { body_zone: "rodilla", side: null, status: "activa", desde: null, hasta: null, notas: null },
                ])
              }
            >
              <Icon name="anadir" size={20} aria-hidden />
              Añadir lesión
            </button>
          ) : null}
          <CajaDeEntrar id="campo-salud_notas" etiqueta="Otras cosas de salud" error={e.salud_notas}>
            <AreaDeTexto value={b.salud_notas ?? ""} onChange={(x) => poner("salud_notas", x.target.value)} maxLength={1000} rows={3} />
          </CajaDeEntrar>
        </Seccion>

        {errorGeneral ? <AvisoDeEntrar>{errorGeneral}</AvisoDeEntrar> : null}

        <BotonDeEntrar enviando="Comprobando…">Seguir</BotonDeEntrar>
      </div>
    </form>
  );
}
