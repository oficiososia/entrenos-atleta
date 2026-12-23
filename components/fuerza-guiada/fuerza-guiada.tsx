"use client";

import Link from "next/link";
import { Check, MessageCircle, Minus, Play, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useTransition, type CSSProperties } from "react";

import { terminarFuerzaGuiada } from "@/app/(app)/fuerza/[id]/actions";
import { Demostracion, MiniaturaDeDemostracion } from "@/components/ejercicios/demostracion";
import { Compartido, nombreCompartido, VOLVER } from "@/components/layout/transiciones";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { Icon } from "@/components/ui/icon";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import type { StrengthItem } from "@/lib/athlete/strength";
import { formatoKg, planDeLaSesion, seriesEnOrden, type EjercicioDelPlan } from "@/lib/fuerza-guiada/plan";
import {
  claveDeSerie,
  deserializar,
  estadoInicial,
  PASO,
  registrar,
  serializar,
  type Accion,
  type Campo,
  type EstadoDeFuerza,
} from "@/lib/fuerza-guiada/registro";
import { filasParaGuardar, resumenDeLaSesion, resumenEnTexto } from "@/lib/fuerza-guiada/resumen";
import { formatoReloj, fraccionRestante, haAcabado, restanteS } from "@/lib/fuerza-guiada/temporizador";

import styles from "./fuerza-guiada.module.css";

/** A dónde se vuelve al cerrar: la ficha de la sesión (o «Hoy»). */
export interface VueltaDeLaGuiada {
  href: string;
  texto: string;
}

const A_HOY: VueltaDeLaGuiada = { href: "/", texto: "Hoy" };

/**
 * La fuerza guiada: cuatro pantallas (empezar → serie ⇄ descanso → resumen).
 * La lógica es pura y está en `lib/fuerza-guiada/` (con sus tests); aquí solo
 * se pinta, se cuenta el reloj y se guarda a medias en `localStorage` para que
 * cerrar Safari en mitad de la sesión no la pierda.
 *
 * La pantalla (23-dic-2026, dirección A · Ficha): UN ejercicio cada vez. Arriba
 * la «✕» y el progreso por ejercicios; el vídeo o la foto; el nombre y la serie
 * en curso; las cifras grandes con su «−» y su «+»; y abajo, al alcance del
 * pulgar, «Serie hecha» (64 de alto) y los dos secundarios (56). El descanso
 * es un anillo con el tiempo que queda. Es una pantalla empujada: en el móvil
 * no lleva la barra de pestañas.
 *
 * `directo`: se viene de pulsar «Empezar» en la ficha de la sesión, así que no
 * se enseña otra vez la pantalla de empezar (lo que hubiera a medias manda).
 */
export function FuerzaGuiada({
  assignmentId,
  titulo,
  items,
  ultimas,
  seriesDisponibles,
  yaHecha,
  volver = A_HOY,
  directo = false,
}: {
  assignmentId: string;
  titulo: string;
  items: StrengthItem[];
  ultimas: [number, number][];
  seriesDisponibles: boolean;
  yaHecha: boolean;
  volver?: VueltaDeLaGuiada;
  directo?: boolean;
}) {
  const plan = useMemo(() => planDeLaSesion(items, new Map(ultimas)), [items, ultimas]);
  const clave = `fuerza-guiada:${assignmentId}`;
  // `restaurado` va en el mismo reductor: se sabe en el efecto de montar, y un
  // `setState` aparte ahí sería un segundo pintado.
  const [{ estado, restaurado }, despachar] = useReducer(
    (s: { estado: EstadoDeFuerza; restaurado: boolean }, a: Accion | { tipo: "restaurar"; estado: EstadoDeFuerza }) => {
      if (a.tipo === "restaurar") return { estado: a.estado, restaurado: true };
      const siguiente = registrar(plan, s.estado, a);
      return siguiente === s.estado ? s : { estado: siguiente, restaurado: s.restaurado };
    },
    plan,
    (p) => {
      const inicial = estadoInicial(p);
      return {
        estado: directo && inicial.fase === "empezar" ? registrar(p, inicial, { tipo: "empezar", now: Date.now() }) : inicial,
        restaurado: false,
      };
    },
  );
  const [now, setNow] = useState(() => Date.now());
  const [cerrando, setCerrando] = useState(false);

  // Restaurar lo que hubiera a medias (después de montar: localStorage no existe
  // en el servidor). Viniendo de «Empezar», solo si ya había algo hecho o
  // saltado: una sesión abierta y sin tocar no vale más que la recién empezada.
  useEffect(() => {
    const previo = deserializar(plan, window.localStorage.getItem(clave));
    if (!previo || previo.fase === "empezar") return;
    if (directo && Object.keys(previo.hechas).length === 0 && previo.saltados.length === 0) return;
    despachar({ tipo: "restaurar", estado: previo });
  }, [clave, plan, directo]);

  useEffect(() => {
    if (estado.fase === "empezar") return;
    try {
      window.localStorage.setItem(clave, serializar(plan, estado));
    } catch {
      /* modo privado sin almacenamiento: se sigue sin guardar a medias */
    }
  }, [clave, plan, estado]);

  // Reloj del descanso: cuenta con marcas de tiempo, el intervalo solo repinta.
  useEffect(() => {
    if (estado.fase !== "descanso") return;
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [estado.fase]);

  useEffect(() => {
    if (estado.fase === "descanso" && estado.descanso && haAcabado(estado.descanso, now)) {
      navigator.vibrate?.([200, 100, 200]);
      despachar({ tipo: "terminarDescanso" });
    }
  }, [estado.fase, estado.descanso, now]);

  // Pantalla encendida mientras entrena (Safari 16.4+; si no hay, nada).
  const bloqueo = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    const activa = estado.fase === "serie" || estado.fase === "descanso";
    if (activa && !bloqueo.current && "wakeLock" in navigator) {
      navigator.wakeLock
        .request("screen")
        .then((s) => {
          bloqueo.current = s;
          s.addEventListener("release", () => {
            bloqueo.current = null;
          });
        })
        .catch(() => {});
    }
    if (!activa && bloqueo.current) void bloqueo.current.release();
  }, [estado.fase]);
  useEffect(() => () => void bloqueo.current?.release(), []);

  const accion = useCallback((a: Accion) => despachar(a), []);

  if (plan.ejercicios.length === 0) {
    return (
      <div className={styles.pantalla}>
        <div className={styles.barra}>
          <Vuelta volver={volver} />
        </div>
        <p className={styles.aviso}>Esta sesión no tiene ejercicios de fuerza.</p>
      </div>
    );
  }

  const enCurso = estado.fase === "serie" || estado.fase === "descanso";

  return (
    <div className={styles.pantalla} data-fase={estado.fase}>
      {enCurso ? <Barra plan={plan.ejercicios} estado={estado} onCerrar={() => setCerrando(true)} /> : null}
      {estado.fase === "empezar" ? (
        <Empezar
          titulo={titulo}
          volver={volver}
          ejercicios={plan.ejercicios}
          totalSeries={plan.totalSeries}
          seriesDisponibles={seriesDisponibles}
          yaHecha={yaHecha}
          onEmpezar={() => accion({ tipo: "empezar", now: Date.now() })}
        />
      ) : estado.fase === "serie" ? (
        <Serie plan={plan.ejercicios} estado={estado} restaurado={restaurado} accion={accion} />
      ) : estado.fase === "descanso" ? (
        <DescansoVista plan={plan.ejercicios} estado={estado} now={now} accion={accion} />
      ) : (
        <Resumen
          assignmentId={assignmentId}
          plan={plan}
          estado={estado}
          volver={volver}
          seriesDisponibles={seriesDisponibles}
          onGuardado={() => window.localStorage.removeItem(clave)}
          onVolver={(ejercicio, numero) => accion({ tipo: "irASerie", ejercicio, numero })}
        />
      )}

      {/* La «✕»: terminar ya (al resumen) o salir y seguir luego. */}
      <Sheet open={cerrando} onClose={() => setCerrando(false)} label="Cerrar la sesión guiada">
        <SheetTitulo>¿Lo dejas aquí?</SheetTitulo>
        <div className={styles.salida}>
          <button
            type="button"
            className={styles.salidaFila}
            onClick={() => {
              setCerrando(false);
              accion({ tipo: "terminar", now: Date.now() });
            }}
          >
            <b>Terminar y ver el resumen</b>
            <span>Guardas las series que llevas hechas</span>
          </button>
          <Link href={volver.href} transitionTypes={VOLVER} className={styles.salidaFila}>
            <b>Salir y seguir luego</b>
            <span>Se queda apuntado en este móvil</span>
          </Link>
          <button type="button" className={`${styles.secundario} ${styles.salidaSeguir}`} onClick={() => setCerrando(false)}>
            Seguir entrenando
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function Vuelta({ volver }: { volver: VueltaDeLaGuiada }) {
  return (
    <Link href={volver.href} transitionTypes={VOLVER} className={styles.atras}>
      <Icon name="atras" aria-hidden />
      {volver.texto}
    </Link>
  );
}

/** La «✕» y el progreso: un tramo por ejercicio, relleno según sus series hechas. */
function Barra({ plan, estado, onCerrar }: { plan: EjercicioDelPlan[]; estado: EstadoDeFuerza; onCerrar: () => void }) {
  return (
    <div className={styles.barra}>
      <button type="button" className={styles.cerrar} aria-label="Cerrar la sesión guiada" onClick={onCerrar}>
        <X aria-hidden />
      </button>
      <div className={styles.progreso} role="img" aria-label={`Ejercicio ${estado.ejercicio + 1} de ${plan.length}`}>
        {plan.map((e, i) => {
          let hechas = 0;
          for (let n = 1; n <= e.series; n++) if (estado.hechas[claveDeSerie(i, n)]) hechas++;
          return <span key={e.indice} style={{ "--hecho": e.series > 0 ? hechas / e.series : 0 } as CSSProperties} />;
        })}
      </div>
      <span className={styles.cuenta} aria-hidden>
        {estado.ejercicio + 1} de {plan.length}
      </span>
    </div>
  );
}

function AvisoSinSeries() {
  return (
    <AvisoEnLinea tono="dato" role="note" titulo="Las series aún no se guardan una a una">
      Al terminar, tu entrenador verá el resumen en el comentario, con el RPE.
    </AvisoEnLinea>
  );
}

function Empezar({
  titulo,
  volver,
  ejercicios,
  totalSeries,
  seriesDisponibles,
  yaHecha,
  onEmpezar,
}: {
  titulo: string;
  volver: VueltaDeLaGuiada;
  ejercicios: EjercicioDelPlan[];
  totalSeries: number;
  seriesDisponibles: boolean;
  yaHecha: boolean;
  onEmpezar: () => void;
}) {
  return (
    <>
      <div className={styles.barra}>
        <Vuelta volver={volver} />
      </div>
      <header className={styles.cabecera}>
        <h1 className={styles.titulo}>{titulo}</h1>
        <p className={styles.meta}>
          {ejercicios.length} {ejercicios.length === 1 ? "ejercicio" : "ejercicios"}, {totalSeries} series
        </p>
      </header>
      <ol className={styles.lista}>
        {ejercicios.map((e) => (
          <li key={e.indice} className={`${styles.fila} ${styles.filaConMedia}`}>
            {/* La misma caja con miniatura o sin ella: las filas no bailan. */}
            <span className={styles.filaMedia}>
              {e.media ? <MiniaturaDeDemostracion media={e.media} nombre={e.nombre} /> : <Icon name="fuerza" aria-hidden />}
            </span>
            <span className={styles.filaNombre}>{e.nombre}</span>
            <span className={styles.filaDosis}>
              {e.dosis}
              {e.carga ? `, ${e.carga}` : ""}
            </span>
            {e.ultimaKg != null ? <span className={styles.filaUltima}>La última vez: {formatoKg(e.ultimaKg)} kg</span> : null}
          </li>
        ))}
      </ol>
      {seriesDisponibles ? null : <AvisoSinSeries />}
      {yaHecha ? (
        <AvisoEnLinea tono="dato" role="note" titulo="Ya la marcaste hecha">
          Si la repites, se guardará encima.
        </AvisoEnLinea>
      ) : null}
      <div className={styles.pie}>
        <button type="button" className={`boton-oro ${styles.principal}`} onClick={onEmpezar}>
          <Play aria-hidden />
          Empezar
        </button>
      </div>
    </>
  );
}

/**
 * Una cifra grande con su «−» y su «+» (56 de diana) y el número editable: al
 * tocarla sale el teclado numérico (con coma para los kg). Sin valor enseña la
 * raya de «sin dato» («— kg»), nunca un 0 que parezca un peso apuntado.
 */
function Paso({
  etiqueta,
  valor,
  unidad,
  campo,
  decimal,
  accion,
}: {
  etiqueta: string;
  valor: number | null;
  unidad?: string;
  campo: Campo;
  decimal?: boolean;
  accion: (a: Accion) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado = texto ?? (valor == null ? "" : decimal ? formatoKg(valor) : String(valor));
  return (
    <div className={styles.paso}>
      <span className={styles.pasoEtiqueta}>{etiqueta}</span>
      <div className={styles.pasoFila}>
        <label className={styles.pasoValor}>
          <input
            className={styles.pasoInput}
            style={{ width: `${Math.max(mostrado === "" ? 2 : 1, mostrado.length)}ch` }}
            name={campo}
            inputMode={decimal ? "decimal" : "numeric"}
            autoComplete="off"
            enterKeyHint="done"
            aria-label={etiqueta}
            placeholder="—"
            value={mostrado}
            onFocus={(ev) => ev.currentTarget.select()}
            onChange={(ev) => setTexto(ev.currentTarget.value)}
            onBlur={() => {
              if (texto != null) {
                const t = texto.replace(",", ".").trim();
                const n = t === "" ? null : Number(t);
                accion({ tipo: "fijar", campo, valor: n == null || Number.isNaN(n) ? null : n });
              }
              setTexto(null);
            }}
          />
          {unidad ? <span className={styles.pasoUnidad}>{unidad}</span> : null}
        </label>
        <button type="button" className={styles.pasoBoton} aria-label={`Menos ${etiqueta.toLowerCase()}`} disabled={valor == null} onClick={() => accion({ tipo: "ajustar", campo, delta: -PASO[campo] })}>
          <Minus aria-hidden />
        </button>
        <button type="button" className={styles.pasoBoton} aria-label={`Más ${etiqueta.toLowerCase()}`} onClick={() => accion({ tipo: "ajustar", campo, delta: PASO[campo] })}>
          <Plus aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Serie({
  plan,
  estado,
  restaurado,
  accion,
}: {
  plan: EjercicioDelPlan[];
  estado: EstadoDeFuerza;
  restaurado: boolean;
  accion: (a: Accion) => void;
}) {
  const e = plan[estado.ejercicio]!;
  const porTiempo = e.regimen === "tiempo";
  // La serie de antes: la anterior de este ejercicio o la última del previo.
  const anterior =
    estado.numero > 1
      ? { ejercicio: estado.ejercicio, numero: estado.numero - 1 }
      : estado.ejercicio > 0
        ? { ejercicio: estado.ejercicio - 1, numero: plan[estado.ejercicio - 1]!.series }
        : null;
  const pauta = [e.dosis, e.carga, e.descanso ? `descanso ${e.descanso}` : null].filter(Boolean).join(", ");
  const apuntes = [
    e.nota,
    e.ultimaKg != null ? `La última vez: ${formatoKg(e.ultimaKg)} kg.` : null,
    e.carga && estado.borrador.kg == null ? "Tu entrenador lo pauta en % de tu 1RM: apunta los kg que muevas." : null,
    restaurado && Object.keys(estado.hechas).length > 0 ? "Sigues donde lo dejaste." : null,
  ].filter(Boolean);
  const titulo = <h1 className={styles.titulo}>{e.nombre}</h1>;
  return (
    <>
      {/* Cómo se hace. `key`: al cambiar de ejercicio, vídeo nuevo desde el principio. */}
      <Demostracion key={e.indice} media={e.media} nombre={e.nombre} className={styles.demo} />
      <header className={styles.cabecera}>
        {/* Punta del elemento compartido `ejercicio-<id>`: llega desde el
            ejercicio de la lista de la ficha. */}
        {e.itemId != null ? <Compartido nombre={nombreCompartido.ejercicio(String(e.itemId))}>{titulo}</Compartido> : titulo}
        <p className={styles.series}>
          <span className={styles.puntos} aria-hidden>
            {Array.from({ length: e.series }, (_, i) => (
              <i key={i} data-hecha={Boolean(estado.hechas[claveDeSerie(estado.ejercicio, i + 1)]) || undefined} data-actual={i + 1 === estado.numero || undefined} />
            ))}
          </span>
          Serie {estado.numero} de {e.series}
        </p>
        <p className={styles.meta}>Pauta: {pauta}</p>
      </header>
      <div className={styles.cifras} key={`${estado.ejercicio}:${estado.numero}`}>
        {porTiempo ? (
          <Paso etiqueta="Segundos" valor={estado.borrador.segundos} unidad="s" campo="segundos" accion={accion} />
        ) : (
          <Paso etiqueta="Repeticiones" valor={estado.borrador.reps} campo="reps" accion={accion} />
        )}
        {e.llevaKg || estado.borrador.kg != null ? (
          <Paso etiqueta="Peso" valor={estado.borrador.kg} unidad="kg" campo="kg" decimal accion={accion} />
        ) : (
          <button type="button" className={styles.enlace} onClick={() => accion({ tipo: "ajustar", campo: "kg", delta: PASO.kg })}>
            <Plus aria-hidden />
            Añadir peso
          </button>
        )}
      </div>
      {apuntes.length > 0 ? (
        <p className={styles.nota}>
          <MessageCircle aria-hidden />
          <span>{apuntes.join(" ")}</span>
        </p>
      ) : null}
      <div className={styles.pie}>
        <button type="button" className={`boton-oro ${styles.principal}`} onClick={() => accion({ tipo: "serieHecha", now: Date.now() })}>
          <Check aria-hidden />
          Serie hecha
        </button>
        <div className={styles.secundarias}>
          <button type="button" className={styles.secundario} disabled={!anterior} onClick={() => anterior && accion({ tipo: "irASerie", ...anterior })}>
            Anterior
          </button>
          <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "saltarEjercicio", now: Date.now() })}>
            Saltar ejercicio
          </button>
        </div>
      </div>
    </>
  );
}

function DescansoVista({
  plan,
  estado,
  now,
  accion,
}: {
  plan: EjercicioDelPlan[];
  estado: EstadoDeFuerza;
  now: number;
  accion: (a: Accion) => void;
}) {
  const d = estado.descanso!;
  const resta = restanteS(d, now);
  const fraccion = fraccionRestante(d, now);
  const siguiente = plan[estado.ejercicio]!;
  const R = 88;
  const C = 2 * Math.PI * R;
  return (
    <>
      <div className={styles.descanso}>
        <h1 className={styles.descansoTitulo}>Descanso</h1>
        <div className={styles.reloj} role="timer" aria-live="off" aria-label={`Quedan ${formatoReloj(resta)} de ${formatoReloj(d.totalS)}`}>
          <svg viewBox="0 0 200 200" className={styles.anillo} aria-hidden>
            <circle cx="100" cy="100" r={R} className={styles.anilloFondo} />
            <circle cx="100" cy="100" r={R} className={styles.anilloArco} strokeDasharray={C} strokeDashoffset={C * (1 - fraccion)} />
          </svg>
          <span className={styles.relojCifra}>{formatoReloj(resta)}</span>
          <span className={styles.relojTotal}>de {formatoReloj(d.totalS)}</span>
        </div>
        <p className={styles.siguiente}>
          <span>Ahora</span>
          <b>
            {siguiente.nombre}, serie {estado.numero} de {siguiente.series}
          </b>
        </p>
        {/* Si lo siguiente es un ejercicio nuevo, el descanso es el momento de ver cómo se hace. */}
        {estado.numero === 1 && siguiente.media ? <Demostracion key={siguiente.indice} media={siguiente.media} nombre={siguiente.nombre} className={styles.demo} /> : null}
      </div>
      <div className={styles.pie}>
        <div className={styles.secundarias}>
          <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "sumarDescanso", deltaS: -15, now: Date.now() })}>
            −15 s
          </button>
          <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "sumarDescanso", deltaS: 15, now: Date.now() })}>
            +15 s
          </button>
        </div>
        <button type="button" className={`boton-oro ${styles.principal}`} onClick={() => accion({ tipo: "terminarDescanso" })}>
          Terminar el descanso
        </button>
      </div>
    </>
  );
}

function Resumen({
  assignmentId,
  plan,
  estado,
  volver,
  seriesDisponibles,
  onGuardado,
  onVolver,
}: {
  assignmentId: string;
  plan: ReturnType<typeof planDeLaSesion>;
  estado: EstadoDeFuerza;
  volver: VueltaDeLaGuiada;
  seriesDisponibles: boolean;
  onGuardado: () => void;
  onVolver: (ejercicio: number, numero: number) => void;
}) {
  const r = resumenDeLaSesion(plan, estado);
  const pendienteDeHacer = seriesEnOrden(plan).find((x) => !estado.hechas[claveDeSerie(x.ejercicio, x.numero)]);
  const [rpe, setRpe] = useState<number | null>(null);
  const [nota, setNota] = useState("");
  const [pendiente, empezar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: true; seriesGuardadas: boolean } | { ok: false; error: string } | null>(null);

  const guardar = () =>
    empezar(async () => {
      const res = await terminarFuerzaGuiada({
        assignmentId,
        filas: filasParaGuardar(plan, estado),
        rpe,
        nota,
        resumenTexto: resumenEnTexto(r),
      });
      setResultado(res);
      if (res.ok) onGuardado();
    });

  if (resultado?.ok) {
    return (
      <>
        <header className={`${styles.cabecera} ${styles.cabeceraSola}`}>
          <h1 className={styles.titulo}>Sesión hecha</h1>
          <p className={styles.meta}>
            {resultado.seriesGuardadas
              ? "Tu entrenador ya ve cada serie, el RPE y tu comentario."
              : "Tu entrenador ve el RPE y el resumen de las series en el comentario."}
          </p>
        </header>
        <div className={styles.pie}>
          <Link href={volver.href} transitionTypes={VOLVER} className={`boton-oro ${styles.principal}`}>
            Volver a {volver.texto === "Hoy" ? "Hoy" : "la sesión"}
          </Link>
        </div>
      </>
    );
  }

  const cifras = [
    r.minutos != null ? `${r.minutos} min` : null,
    r.kgLevantados > 0 ? `${formatoKg(r.kgLevantados)} kg movidos` : null,
    r.porDebajo > 0 ? `${r.porDebajo} por debajo de la pauta` : null,
  ].filter(Boolean);

  return (
    <>
      <header className={`${styles.cabecera} ${styles.cabeceraSola}`}>
        <p className={styles.meta}>Resumen</p>
        <h1 className={styles.titulo}>
          {r.seriesHechas} de {r.seriesTotales} series
        </h1>
        {cifras.length > 0 ? <p className={styles.meta}>{cifras.join(", ")}</p> : null}
      </header>
      <ol className={styles.lista}>
        {r.ejercicios.map((e, i) => (
          <li key={i} className={styles.fila}>
            <span className={styles.filaNombre}>{e.nombre}</span>
            <span className={styles.filaDosis}>{e.pauta}</span>
            <span className={styles.filaHechas}>
              {e.saltado && e.hechas.length === 0 ? (
                "Saltado"
              ) : (
                <>
                  {e.hechas.map((h, j) => (
                    <button key={j} type="button" className={h.corta ? styles.hechaCorta : styles.hecha} onClick={() => onVolver(i, j + 1)} aria-label={`Corregir serie ${j + 1}`}>
                      {h.texto}
                    </button>
                  ))}
                  {e.carga ? <span className={styles.filaUltima}> {e.carga}</span> : null}
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
      <fieldset className={styles.rpe}>
        <legend className={styles.pasoEtiqueta}>¿Cuánto te ha costado? (RPE)</legend>
        <div className={styles.rpeFila}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" aria-pressed={rpe === n} className={rpe === n ? styles.rpeElegido : styles.rpeBoton} onClick={() => setRpe(rpe === n ? null : n)}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <label className={styles.comentario}>
        <span className={styles.pasoEtiqueta}>Comentario para tu entrenador (opcional)</span>
        <textarea name="comentario" autoComplete="off" value={nota} onChange={(ev) => setNota(ev.currentTarget.value)} rows={3} maxLength={800} placeholder="Sensaciones, molestias, cambios de peso…" />
      </label>
      {seriesDisponibles ? null : <AvisoSinSeries />}
      {resultado && !resultado.ok ? (
        <AvisoEnLinea tono="error" titulo="No se ha podido guardar">
          {resultado.error}
        </AvisoEnLinea>
      ) : null}
      <div className={styles.pie}>
        <button type="button" className={`boton-oro ${styles.principal}`} onClick={guardar} disabled={pendiente || r.seriesHechas === 0} aria-busy={pendiente || undefined}>
          {pendiente ? "Guardando…" : "Guardar y marcar hecha"}
        </button>
        {pendienteDeHacer ? (
          <button type="button" className={styles.secundario} onClick={() => onVolver(pendienteDeHacer.ejercicio, pendienteDeHacer.numero)}>
            Seguir entrenando
          </button>
        ) : null}
      </div>
    </>
  );
}
