"use client";

/**
 * EL CUESTIONARIO DE ALTA (`/alta/<código>`), para el móvil: una sola página
 * por secciones (tú, disponibilidad, material, nivel, salud), la casilla de
 * datos de salud y «Enviar». Valida con el MISMO esquema que el servidor
 * (`lib/altas/cuestionario.ts`) para marcar todos los fallos a la vez; el
 * servidor vuelve a validar antes de llamar a la base. Al enviar, «Enviado».
 *
 * Los números se escriben como texto (coma o punto) y se convierten al
 * enviar; los ritmos, «m:ss» (o «4.30», «430»…).
 *
 * Lo escrito se guarda como borrador en el navegador (`lib/altas/borrador-local.ts`)
 * y se recupera al volver. Por eso el formulario SOLO se pinta en el cliente:
 * el servidor no sabe qué hay guardado y pintarlo daría un desajuste de
 * hidratación.
 */

import { cloneElement, useEffect, useState, useSyncExternalStore, useTransition, type ReactElement, type ReactNode } from "react";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";

import { enviarAltaAction } from "@/app/alta/actions";
import { Button } from "@/components/ui/button";
import { Input, inputClassName } from "@/components/ui/input";
import { borrarBorrador, guardarBorrador, leerBorrador, mezclarConVacio } from "@/lib/altas/borrador-local";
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
  URL_PRIVACIDAD,
  ZONA_LESION_ETIQUETA,
  cuestionarioSchema,
  cuestionarioVacio,
  edadEn,
  minSegASegundos,
  textoDelConsentimiento,
  type BorradorDeCuestionario,
  type LesionDelCuestionario,
} from "@/lib/altas/cuestionario";
import { cn } from "@/lib/utils";

type Numeros = {
  peso: string;
  horas: string;
  min: string;
  max: string;
  ftp: string;
  fcUmbral: string;
  fcMax: string;
  ritmo: string;
  css: string;
  natacion: string;
  ciclismo: string;
  carrera: string;
};
const NUMEROS_VACIOS: Numeros = {
  peso: "",
  horas: "",
  min: "",
  max: "",
  ftp: "",
  fcUmbral: "",
  fcMax: "",
  ritmo: "",
  css: "",
  natacion: "",
  ciclismo: "",
  carrera: "",
};

const num = (s: string): number | null => (s.trim() === "" ? null : Number(s.trim().replace(",", ".")));
const texto = (s: string | null): string | null => (s && s.trim() !== "" ? s.trim() : null);

function alternar<T>(xs: readonly T[], x: T): T[] {
  return xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];
}

const selectClassName = cn(inputClassName, "appearance-auto");

/* ── Piezas ───────────────────────────────────────────────────────────────── */

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-[color:var(--color-border-subtle)] pt-6">
      <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
      {children}
    </section>
  );
}

/**
 * Etiqueta + control + error. El control (un solo hijo) recibe `aria-invalid` y
 * `aria-describedby` apuntando al mensaje cuando hay error.
 */
function Campo({ etiqueta, error, children, id }: { etiqueta: string; error?: string; children: ReactElement<Record<string, unknown>>; id?: string }) {
  const idError = id ? `${id}-error` : undefined;
  return (
    <label className="flex flex-col gap-1 text-sm font-medium" id={id}>
      {etiqueta}
      {error ? cloneElement(children, { "aria-invalid": true, "aria-describedby": idError }) : children}
      {error ? (
        <span id={idError} className="text-sm font-normal text-[color:var(--color-danger-text)]">
          {error}
        </span>
      ) : null}
    </label>
  );
}

function Chip({ activo, onClick, children, nombre }: { activo: boolean; onClick: () => void; children: ReactNode; nombre?: string }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      aria-label={nombre}
      onClick={onClick}
      className={cn(
        "min-h-11 min-w-11 rounded-md border px-3 text-sm font-medium transition-colors",
        activo
          ? "border-transparent bg-[color:var(--color-brand-solid)] text-white"
          : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]",
      )}
    >
      {children}
    </button>
  );
}

function Grupo({ etiqueta, error, children, id }: { etiqueta: string; error?: string; children: ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-2" id={id} role="group" aria-label={etiqueta} aria-describedby={error && id ? `${id}-error` : undefined}>
      <span className="text-sm font-medium">{etiqueta}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
      {error ? (
        <span id={id ? `${id}-error` : undefined} className="text-sm text-[color:var(--color-danger-text)]">
          {error}
        </span>
      ) : null}
    </div>
  );
}

/* ── El cuestionario ──────────────────────────────────────────────────────── */

const sinSuscripcion = () => () => {};

/** Solo en el cliente: el borrador vive en el navegador, no en el servidor. */
export function CuestionarioDeAlta({ codigo }: { codigo: string }) {
  const enCliente = useSyncExternalStore(sinSuscripcion, () => true, () => false);
  if (!enCliente) return <div className="pt-4" aria-busy="true" />;
  return <Formulario codigo={codigo} />;
}

const hoyIso = () => new Date().toISOString().slice(0, 10);

function Formulario({ codigo }: { codigo: string }) {
  const [b, setB] = useState<BorradorDeCuestionario>(() => {
    const g = leerBorrador(codigo) as { b?: unknown } | null;
    return mezclarConVacio(cuestionarioVacio(), g?.b);
  });
  const [n, setN] = useState<Numeros>(() => {
    const g = leerBorrador(codigo) as { n?: unknown } | null;
    return mezclarConVacio(NUMEROS_VACIOS, g?.n);
  });
  const [consentimiento, setConsentimiento] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [enviando, startTransition] = useTransition();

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
    return {
      ...b,
      tutor: menor ? { nombre: (b.tutor?.nombre ?? "").trim() } : null,
      intervals_icu_athlete_id: b.plataformas.includes("intervals_icu") ? texto(b.intervals_icu_athlete_id) : null,
      body_weight_kg: num(n.peso),
      weekly_hours_target: num(n.horas),
      min_weekly_hours: num(n.min),
      max_weekly_hours: num(n.max),
      menstrual_cycle_tracking: b.gender === "female" && b.menstrual_cycle_tracking,
      material_gym: b.includes_gym ? b.material_gym : [],
      material_notas: texto(b.material_notas),
      marcas: texto(b.marcas),
      reloj: texto(b.reloj),
      salud_notas: texto(b.salud_notas),
      umbrales: {
        ftp_watts: num(n.ftp),
        threshold_hr: num(n.fcUmbral),
        max_hr: num(n.fcMax),
        threshold_pace_s_per_km: minSegASegundos(n.ritmo),
        css_swim_s_per_100m: minSegASegundos(n.css),
      },
      anos: { natacion: num(n.natacion), ciclismo: num(n.ciclismo), carrera: num(n.carrera) },
      lesiones: b.lesiones.map((l) => ({ ...l, notas: texto(l.notas), hasta: l.status === "historica" ? l.hasta : null })),
    };
  }

  function irA(campo: string) {
    document.getElementById(`campo-${campo}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function enviar() {
    setErrorGeneral(null);
    const d = datos();
    const v = cuestionarioSchema.safeParse(d);
    const nuevos: Record<string, string> = {};
    if (!v.success) {
      for (const i of v.error.issues) {
        const campo = i.path.join(".");
        const noEsNumero = /expected number|NaN/i.test(i.message);
        const esRitmo = /pace|css/.test(campo);
        if (!nuevos[campo]) nuevos[campo] = esRitmo && noEsNumero ? "Escríbelo así: 4:30" : noEsNumero ? "Número no válido" : i.message;
      }
    }
    if (!consentimiento) nuevos.consentimiento = "Marca la casilla para enviar";
    setErrores(nuevos);
    const primero = Object.keys(nuevos)[0];
    if (primero) {
      irA(primero);
      return;
    }
    startTransition(async () => {
      const r = await enviarAltaAction({ codigo, datos: d, consentimiento: true, version_consentimiento: CONSENTIMIENTO_VERSION });
      if (r.ok) {
        borrarBorrador(codigo);
        setEnviado(true);
        window.scrollTo({ top: 0 });
        return;
      }
      if (r.campo) {
        setErrores({ [r.campo]: r.error });
        irA(r.campo);
      } else {
        setErrorGeneral(r.error);
      }
    });
  }

  if (enviado) {
    return (
      <div className="flex flex-col items-start gap-3 pt-10">
        <CheckCircle2 className="size-10 text-[color:var(--color-success)]" aria-hidden />
        <h1 className="text-2xl font-semibold tracking-tight">Enviado</h1>
        <p className="text-[color:var(--color-fg-muted)]">Tu entrenador ya lo tiene.</p>
      </div>
    );
  }

  const e = errores;
  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar();
      }}
      className="flex flex-col gap-6 pt-4"
    >
      <h1 className="text-2xl font-semibold tracking-tight">Alta</h1>

      <Seccion titulo="Tú">
        <Campo etiqueta="Nombre" error={e.first_name} id="campo-first_name">
          <Input value={b.first_name} onChange={(x) => poner("first_name", x.target.value)} autoComplete="given-name" maxLength={80} />
        </Campo>
        <Campo etiqueta="Apellidos" error={e.last_name} id="campo-last_name">
          <Input value={b.last_name} onChange={(x) => poner("last_name", x.target.value)} autoComplete="family-name" maxLength={120} />
        </Campo>
        <Campo etiqueta="Correo" error={e.email} id="campo-email">
          <Input type="email" inputMode="email" value={b.email} onChange={(x) => poner("email", x.target.value)} autoComplete="email" maxLength={200} />
        </Campo>
        <Campo etiqueta="Fecha de nacimiento" error={e.birthdate} id="campo-birthdate">
          <Input type="date" value={b.birthdate} onChange={(x) => poner("birthdate", x.target.value)} autoComplete="bday" />
        </Campo>
        {menor ? (
          <Campo etiqueta="Nombre de tu madre, padre o tutor" error={e["tutor.nombre"]} id="campo-tutor.nombre">
            <Input value={b.tutor?.nombre ?? ""} onChange={(x) => poner("tutor", { nombre: x.target.value })} maxLength={120} />
          </Campo>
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
        <Campo etiqueta="Peso (kg)" error={e.body_weight_kg} id="campo-body_weight_kg">
          <Input inputMode="decimal" value={n.peso} onChange={ponerN("peso")} />
        </Campo>
      </Seccion>

      <Seccion titulo="Disponibilidad">
        <Grupo etiqueta="Días que puedes entrenar" error={e.available_days} id="campo-available_days">
          {DIAS.map((d) => (
            <Chip key={d} nombre={DIA_NOMBRE[d]} activo={b.available_days.includes(d)} onClick={() => poner("available_days", alternar(b.available_days, d))}>
              {DIA_ETIQUETA[d]}
            </Chip>
          ))}
        </Grupo>
        <div className="grid grid-cols-3 gap-3">
          <Campo etiqueta="Horas/semana" error={e.weekly_hours_target} id="campo-weekly_hours_target">
            <Input inputMode="decimal" value={n.horas} onChange={ponerN("horas")} />
          </Campo>
          <Campo etiqueta="Mínimo" error={e.min_weekly_hours} id="campo-min_weekly_hours">
            <Input inputMode="decimal" value={n.min} onChange={ponerN("min")} />
          </Campo>
          <Campo etiqueta="Máximo" error={e.max_weekly_hours} id="campo-max_weekly_hours">
            <Input inputMode="decimal" value={n.max} onChange={ponerN("max")} />
          </Campo>
        </div>
        <Grupo etiqueta="Gimnasio">
          <Chip activo={b.includes_gym} onClick={() => poner("includes_gym", true)}>
            Sí
          </Chip>
          <Chip activo={!b.includes_gym} onClick={() => poner("includes_gym", false)}>
            No
          </Chip>
        </Grupo>
        {b.gender === "female" ? (
          <Grupo etiqueta="Seguir el ciclo menstrual" error={e.menstrual_cycle_tracking} id="campo-menstrual_cycle_tracking">
            <Chip activo={b.menstrual_cycle_tracking} onClick={() => poner("menstrual_cycle_tracking", true)}>
              Sí
            </Chip>
            <Chip activo={!b.menstrual_cycle_tracking} onClick={() => poner("menstrual_cycle_tracking", false)}>
              No
            </Chip>
          </Grupo>
        ) : null}
      </Seccion>

      <Seccion titulo="Material">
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
        <Grupo etiqueta="Tienes" error={e.material} id="campo-material">
          {MATERIAL.map((m) => (
            <Chip key={m} activo={b.material.includes(m)} onClick={() => poner("material", alternar(b.material, m))}>
              {MATERIAL_ETIQUETA[m]}
            </Chip>
          ))}
        </Grupo>
        {b.includes_gym ? (
          <Grupo etiqueta="En el gimnasio" error={e.material_gym} id="campo-material_gym">
            {MATERIAL_GYM.map((m) => (
              <Chip key={m} activo={b.material_gym.includes(m)} onClick={() => poner("material_gym", alternar(b.material_gym, m))}>
                {MATERIAL_GYM_ETIQUETA[m]}
              </Chip>
            ))}
          </Grupo>
        ) : null}
        <Campo etiqueta="Notas" error={e.material_notas} id="campo-material_notas">
          <textarea
            value={b.material_notas ?? ""}
            onChange={(x) => poner("material_notas", x.target.value)}
            maxLength={500}
            rows={2}
            className={cn(inputClassName, "h-auto py-2")}
          />
        </Campo>
      </Seccion>

      <Seccion titulo="Nivel · si lo sabes">
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="FTP (W)" error={e["umbrales.ftp_watts"]} id="campo-umbrales.ftp_watts">
            <Input inputMode="numeric" value={n.ftp} onChange={ponerN("ftp")} />
          </Campo>
          <Campo etiqueta="CSS (m:ss /100 m)" error={e["umbrales.css_swim_s_per_100m"]} id="campo-umbrales.css_swim_s_per_100m">
            <Input inputMode="decimal" placeholder="1:45" value={n.css} onChange={ponerN("css")} />
          </Campo>
          <Campo etiqueta="Ritmo umbral (m:ss /km)" error={e["umbrales.threshold_pace_s_per_km"]} id="campo-umbrales.threshold_pace_s_per_km">
            <Input inputMode="decimal" placeholder="4:30" value={n.ritmo} onChange={ponerN("ritmo")} />
          </Campo>
          <Campo etiqueta="FC umbral" error={e["umbrales.threshold_hr"]} id="campo-umbrales.threshold_hr">
            <Input inputMode="numeric" value={n.fcUmbral} onChange={ponerN("fcUmbral")} />
          </Campo>
          <Campo etiqueta="FC máxima" error={e["umbrales.max_hr"]} id="campo-umbrales.max_hr">
            <Input inputMode="numeric" value={n.fcMax} onChange={ponerN("fcMax")} />
          </Campo>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {DISCIPLINAS_ALTA.map((d) => (
            <Campo key={d} etiqueta={`Años ${DISCIPLINA_ETIQUETA[d].toLowerCase()}`} error={e[`anos.${d}`]} id={`campo-anos.${d}`}>
              <Input inputMode="numeric" value={n[d]} onChange={ponerN(d)} />
            </Campo>
          ))}
        </div>
        <Campo etiqueta="Marcas recientes" error={e.marcas} id="campo-marcas">
          <textarea
            value={b.marcas ?? ""}
            onChange={(x) => poner("marcas", x.target.value)}
            maxLength={1000}
            rows={3}
            className={cn(inputClassName, "h-auto py-2")}
          />
        </Campo>
        <Campo etiqueta="Reloj" error={e.reloj} id="campo-reloj">
          <Input value={b.reloj ?? ""} onChange={(x) => poner("reloj", x.target.value)} maxLength={80} />
        </Campo>
        <Grupo etiqueta="Usas">
          {PLATAFORMAS.map((p) => (
            <Chip key={p} activo={b.plataformas.includes(p)} onClick={() => poner("plataformas", alternar(b.plataformas, p))}>
              {PLATAFORMA_ETIQUETA[p]}
            </Chip>
          ))}
        </Grupo>
        {b.plataformas.includes("intervals_icu") ? (
          <Campo etiqueta="Tu id de intervals.icu" error={e.intervals_icu_athlete_id} id="campo-intervals_icu_athlete_id">
            <Input
              placeholder="i664334"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={b.intervals_icu_athlete_id ?? ""}
              onChange={(x) => poner("intervals_icu_athlete_id", x.target.value)}
              maxLength={32}
            />
          </Campo>
        ) : null}
      </Seccion>

      <Seccion titulo="Salud">
        {b.lesiones.map((l, i) => (
          <fieldset
            key={i}
            id={`campo-lesiones.${i}`}
            className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
          >
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold">Lesión {i + 1}</legend>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar la lesión ${i + 1}`}
                onClick={() => poner("lesiones", b.lesiones.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
            <Campo etiqueta="Zona" error={e[`lesiones.${i}.body_zone`]} id={`campo-lesiones.${i}.body_zone`}>
              <select
                value={l.body_zone}
                onChange={(x) => ponerLesion(i, { body_zone: x.target.value as LesionDelCuestionario["body_zone"] })}
                className={selectClassName}
              >
                {ZONAS_LESION.map((z) => (
                  <option key={z} value={z}>
                    {ZONA_LESION_ETIQUETA[z]}
                  </option>
                ))}
              </select>
            </Campo>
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
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Desde" error={e[`lesiones.${i}.desde`]} id={`campo-lesiones.${i}.desde`}>
                <Input type="date" value={l.desde ?? ""} onChange={(x) => ponerLesion(i, { desde: x.target.value || null })} />
              </Campo>
              {l.status === "historica" ? (
                <Campo etiqueta="Hasta" error={e[`lesiones.${i}.hasta`]} id={`campo-lesiones.${i}.hasta`}>
                  <Input type="date" value={l.hasta ?? ""} onChange={(x) => ponerLesion(i, { hasta: x.target.value || null })} />
                </Campo>
              ) : null}
            </div>
            <Campo etiqueta="Notas" error={e[`lesiones.${i}.notas`]} id={`campo-lesiones.${i}.notas`}>
              <textarea
                value={l.notas ?? ""}
                onChange={(x) => ponerLesion(i, { notas: x.target.value })}
                maxLength={500}
                rows={2}
                className={cn(inputClassName, "h-auto py-2")}
              />
            </Campo>
          </fieldset>
        ))}
        {b.lesiones.length < MAX_LESIONES ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              poner("lesiones", [
                ...b.lesiones,
                { body_zone: "rodilla", side: null, status: "activa", desde: null, hasta: null, notas: null },
              ])
            }
          >
            <Plus className="size-4" aria-hidden />
            Añadir lesión
          </Button>
        ) : null}
        <Campo etiqueta="Otras cosas de salud" error={e.salud_notas} id="campo-salud_notas">
          <textarea
            value={b.salud_notas ?? ""}
            onChange={(x) => poner("salud_notas", x.target.value)}
            maxLength={1000}
            rows={3}
            className={cn(inputClassName, "h-auto py-2")}
          />
        </Campo>
      </Seccion>

      <div className="flex flex-col gap-2 border-t border-[color:var(--color-border-subtle)] pt-6" id="campo-consentimiento">
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={consentimiento}
            onChange={(x) => setConsentimiento(x.target.checked)}
            className="mt-0.5 size-6 shrink-0 accent-[color:var(--color-brand-solid)]"
          />
          <span>
            {textoDelConsentimiento(menor)}{" "}
            <a href={URL_PRIVACIDAD} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">
              Privacidad
            </a>
          </span>
        </label>
        {e.consentimiento ? (
          <span className="text-sm text-[color:var(--color-danger-text)]" role="alert">
            {e.consentimiento}
          </span>
        ) : null}
      </div>

      {errorGeneral ? (
        <p role="alert" className="text-sm text-[color:var(--color-danger-text)]">
          {errorGeneral}
        </p>
      ) : null}

      <Button type="submit" variant="brand" size="lg" loading={enviando} disabled={enviando}>
        Enviar
      </Button>
    </form>
  );
}
