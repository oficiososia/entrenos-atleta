"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useTransition } from "react";

import { terminarFuerzaGuiada } from "@/app/(app)/fuerza/[id]/actions";
import { Demostracion, MiniaturaDeDemostracion } from "@/components/ejercicios/demostracion";
import { Compartido, nombreCompartido } from "@/components/layout/transiciones";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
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

/**
 * La fuerza guiada: cuatro pantallas (empezar → serie ⇄ descanso → resumen).
 * La lógica es pura y está en `lib/fuerza-guiada/` (con sus tests); aquí solo
 * se pinta, se cuenta el reloj y se guarda a medias en `localStorage` para que
 * cerrar Safari en mitad de la sesión no la pierda.
 */
export function FuerzaGuiada({
  assignmentId,
  titulo,
  items,
  ultimas,
  seriesDisponibles,
  yaHecha,
}: {
  assignmentId: string;
  titulo: string;
  items: StrengthItem[];
  ultimas: [number, number][];
  seriesDisponibles: boolean;
  yaHecha: boolean;
}) {
  const plan = useMemo(() => planDeLaSesion(items, new Map(ultimas)), [items, ultimas]);
  const clave = `fuerza-guiada:${assignmentId}`;
  // Lo restaurado de `localStorage` va en el mismo estado: restaurar es UNA
  // acción (sin un `setState` aparte dentro del efecto de abajo).
  const [{ e: estado, restaurado }, despachar] = useReducer(
    (s: { e: EstadoDeFuerza; restaurado: boolean }, a: Accion | { tipo: "restaurar"; estado: EstadoDeFuerza }) => {
      if (a.tipo === "restaurar") return { e: a.estado, restaurado: true };
      const e = registrar(plan, s.e, a);
      return e === s.e ? s : { e, restaurado: s.restaurado };
    },
    plan,
    (p) => ({ e: estadoInicial(p), restaurado: false }),
  );
  const [now, setNow] = useState(() => Date.now());

  // Restaurar lo que hubiera a medias (después de montar: localStorage no existe en el servidor).
  useEffect(() => {
    const previo = deserializar(plan, window.localStorage.getItem(clave));
    if (previo && previo.fase !== "empezar") despachar({ tipo: "restaurar", estado: previo });
  }, [clave, plan]);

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
      <main className={styles.pantalla}>
        <p className={styles.aviso}>Esta sesión no tiene ejercicios de fuerza.</p>
        <Link href="/" className={styles.secundario}>
          Volver a Hoy
        </Link>
      </main>
    );
  }

  return (
    <main className={styles.pantalla}>
      {estado.fase === "empezar" ? (
        <Empezar titulo={titulo} ejercicios={plan.ejercicios} totalSeries={plan.totalSeries} seriesDisponibles={seriesDisponibles} yaHecha={yaHecha} onEmpezar={() => accion({ tipo: "empezar", now: Date.now() })} />
      ) : estado.fase === "serie" ? (
        <Serie plan={plan.ejercicios} estado={estado} restaurado={restaurado} accion={accion} />
      ) : estado.fase === "descanso" ? (
        <DescansoVista plan={plan.ejercicios} estado={estado} now={now} accion={accion} />
      ) : (
        <Resumen
          assignmentId={assignmentId}
          plan={plan}
          estado={estado}
          seriesDisponibles={seriesDisponibles}
          onGuardado={() => window.localStorage.removeItem(clave)}
          onVolver={(ejercicio, numero) => accion({ tipo: "irASerie", ejercicio, numero })}
        />
      )}
    </main>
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
  ejercicios,
  totalSeries,
  seriesDisponibles,
  yaHecha,
  onEmpezar,
}: {
  titulo: string;
  ejercicios: EjercicioDelPlan[];
  totalSeries: number;
  seriesDisponibles: boolean;
  yaHecha: boolean;
  onEmpezar: () => void;
}) {
  return (
    <>
      <header className={styles.cabecera}>
        <Link href="/" className={styles.atras} aria-label="Volver a Hoy">
          ‹ Hoy
        </Link>
        <p className={styles.etiqueta}>Fuerza guiada</p>
        <h1 className={styles.titulo}>{titulo}</h1>
        <p className={styles.meta}>
          {ejercicios.length} ejercicios · {totalSeries} series
        </p>
      </header>
      <ol className={styles.lista}>
        {ejercicios.map((e) => (
          <li key={e.indice} className={e.media ? `${styles.fila} ${styles.filaConMedia}` : styles.fila}>
            {e.media ? <MiniaturaDeDemostracion media={e.media} nombre={e.nombre} /> : null}
            <span className={styles.filaNombre}>{e.nombre}</span>
            <span className={styles.filaDosis}>
              {e.dosis}
              {e.carga ? ` · ${e.carga}` : ""}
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
      <button type="button" className={styles.principal} onClick={onEmpezar}>
        Empezar
      </button>
    </>
  );
}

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
  unidad: string;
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
        <button type="button" className={styles.pasoBoton} aria-label={`Menos ${etiqueta.toLowerCase()}`} onClick={() => accion({ tipo: "ajustar", campo, delta: -PASO[campo] })}>
          −
        </button>
        <label className={styles.pasoValor}>
          <input
            className={styles.pasoInput}
            inputMode={decimal ? "decimal" : "numeric"}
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
          <span className={styles.pasoUnidad}>{unidad}</span>
        </label>
        <button type="button" className={styles.pasoBoton} aria-label={`Más ${etiqueta.toLowerCase()}`} onClick={() => accion({ tipo: "ajustar", campo, delta: PASO[campo] })}>
          +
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
  return (
    <>
      <header className={styles.cabecera}>
        <p className={styles.etiqueta}>
          Ejercicio {estado.ejercicio + 1} de {plan.length} · Serie {estado.numero} de {e.series}
        </p>
        {/* Punta del elemento compartido `ejercicio-<id>`: llega desde el
            ejercicio de la lista (`components/previsualizacion/`). */}
        {e.itemId != null ? (
          <Compartido nombre={nombreCompartido.ejercicio(String(e.itemId))}>
            <h1 className={styles.titulo}>{e.nombre}</h1>
          </Compartido>
        ) : (
          <h1 className={styles.titulo}>{e.nombre}</h1>
        )}
        <p className={styles.meta}>
          {e.dosis}
          {e.carga ? ` · ${e.carga}` : ""}
          {e.descanso ? ` · desc. ${e.descanso}` : ""}
        </p>
        {e.ultimaKg != null ? <p className={styles.ultima}>La última vez: {formatoKg(e.ultimaKg)} kg</p> : null}
        {e.nota ? <p className={styles.nota}>{e.nota}</p> : null}
        {restaurado && Object.keys(estado.hechas).length > 0 ? <p className={styles.nota}>Sigues donde lo dejaste.</p> : null}
      </header>
      {/* Cómo se hace. `key`: al cambiar de ejercicio, vídeo nuevo desde el principio. */}
      <Demostracion key={e.indice} media={e.media} nombre={e.nombre} />
      <div className={styles.pasos} key={`${estado.ejercicio}:${estado.numero}`}>
        {porTiempo ? (
          <Paso etiqueta="Segundos" valor={estado.borrador.segundos} unidad="s" campo="segundos" accion={accion} />
        ) : (
          <Paso etiqueta="Repeticiones" valor={estado.borrador.reps} unidad="reps" campo="reps" accion={accion} />
        )}
        {e.llevaKg || estado.borrador.kg != null ? (
          <Paso etiqueta="Peso" valor={estado.borrador.kg} unidad="kg" campo="kg" decimal accion={accion} />
        ) : (
          <button type="button" className={styles.enlace} onClick={() => accion({ tipo: "ajustar", campo: "kg", delta: PASO.kg })}>
            + Añadir peso
          </button>
        )}
        {e.carga && estado.borrador.kg == null ? <p className={styles.nota}>Tu entrenador lo pauta en % de tu 1RM: apunta los kg que muevas.</p> : null}
      </div>
      <button type="button" className={styles.principal} onClick={() => accion({ tipo: "serieHecha", now: Date.now() })}>
        Serie hecha
      </button>
      <div className={styles.secundarias}>
        <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "saltarEjercicio", now: Date.now() })}>
          Saltar ejercicio
        </button>
        <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "terminar", now: Date.now() })}>
          Terminar
        </button>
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
      <header className={styles.cabecera}>
        <p className={styles.etiqueta}>Descanso</p>
      </header>
      <div className={styles.reloj} role="timer" aria-live="off" aria-label={`Quedan ${formatoReloj(resta)}`}>
        <svg viewBox="0 0 200 200" className={styles.anillo} aria-hidden>
          <circle cx="100" cy="100" r={R} className={styles.anilloFondo} />
          <circle cx="100" cy="100" r={R} className={styles.anilloArco} strokeDasharray={C} strokeDashoffset={C * (1 - fraccion)} />
        </svg>
        <span className={styles.relojCifra}>{formatoReloj(resta)}</span>
      </div>
      <div className={styles.secundarias}>
        <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "sumarDescanso", deltaS: -15, now: Date.now() })}>
          −15 s
        </button>
        <button type="button" className={styles.secundario} onClick={() => accion({ tipo: "sumarDescanso", deltaS: 15, now: Date.now() })}>
          +15 s
        </button>
      </div>
      <p className={styles.siguiente}>
        Ahora: {siguiente.nombre} · serie {estado.numero} de {siguiente.series}
      </p>
      {/* Si lo siguiente es un ejercicio nuevo, el descanso es el momento de ver cómo se hace. */}
      {estado.numero === 1 && siguiente.media ? <Demostracion key={siguiente.indice} media={siguiente.media} nombre={siguiente.nombre} /> : null}
      <button type="button" className={styles.principal} onClick={() => accion({ tipo: "terminarDescanso" })}>
        Saltar descanso
      </button>
    </>
  );
}

function Resumen({
  assignmentId,
  plan,
  estado,
  seriesDisponibles,
  onGuardado,
  onVolver,
}: {
  assignmentId: string;
  plan: ReturnType<typeof planDeLaSesion>;
  estado: EstadoDeFuerza;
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
        <header className={styles.cabecera}>
          <p className={styles.etiqueta}>Guardado</p>
          <h1 className={styles.titulo}>Sesión hecha</h1>
          <p className={styles.meta}>
            {resultado.seriesGuardadas
              ? "Tu entrenador ya ve cada serie, el RPE y tu comentario."
              : "Tu entrenador ve el RPE y el resumen de las series en el comentario."}
          </p>
        </header>
        <Link href="/" className={styles.principal}>
          Volver a Hoy
        </Link>
      </>
    );
  }

  return (
    <>
      <header className={styles.cabecera}>
        <p className={styles.etiqueta}>Resumen</p>
        <h1 className={styles.titulo}>
          {r.seriesHechas} de {r.seriesTotales} series
        </h1>
        <p className={styles.meta}>
          {[r.minutos != null ? `${r.minutos} min` : null, r.kgLevantados > 0 ? `${formatoKg(r.kgLevantados)} kg movidos` : null, r.porDebajo > 0 ? `${r.porDebajo} por debajo de la pauta` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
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
        <span className={styles.pasoEtiqueta}>Comentario para tu entrenador</span>
        <textarea value={nota} onChange={(ev) => setNota(ev.currentTarget.value)} rows={3} maxLength={800} placeholder="Opcional" />
      </label>
      {seriesDisponibles ? null : <AvisoSinSeries />}
      {resultado && !resultado.ok ? (
        <AvisoEnLinea tono="error" titulo="No se ha podido guardar">
          {resultado.error}
        </AvisoEnLinea>
      ) : null}
      <button type="button" className={styles.principal} onClick={guardar} disabled={pendiente || r.seriesHechas === 0}>
        {pendiente ? "Guardando…" : "Guardar y marcar hecha"}
      </button>
      {pendienteDeHacer ? (
        <button type="button" className={styles.secundario} onClick={() => onVolver(pendienteDeHacer.ejercicio, pendienteDeHacer.numero)}>
          Seguir entrenando
        </button>
      ) : null}
    </>
  );
}
