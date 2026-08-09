"use client";

import { useState } from "react";
import {
  Activity,
  BarChart3,
  Calendar,
  Check,
  Clock,
  Home,
  MessageSquare,
  Mountain,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { AppShell, ToastProvider, useToast, type ShellTab } from "@/components/ui/app-shell";
import { Sheet } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { SportIcon } from "@/components/icons/sport";
import { WorkoutProfile } from "@/components/workout-profile";
import { disciplineColor, zoneColor } from "@/lib/design/tokens";
import { describeSteps } from "@/lib/workouts/describe";
import { cn } from "@/lib/utils";
import type { AthleteAssignment } from "@/lib/athlete/queries";

import {
  COMPLIANCE_LABEL,
  type HoyView,
  type ListItem,
  type WeekKpi,
} from "./types";
import styles from "./full.module.css";

/**
 * TEMPORAL — la app del atleta según `diseno/AtletaAppFull.dc.html`, rama
 * `agenda`. Solo la pestaña «Hoy» está construida; las otras cuatro llevan un
 * cartel de obra a propósito, para que se vea el marco completo sin fingir
 * pantallas que aún no existen.
 *
 * Todo el dato viene ya masticado por `view-model.ts` (que a su vez solo llama
 * a funciones que ya existían en `lib/athlete/*`). Este fichero PINTA: no
 * calcula ni un minuto ni un porcentaje.
 */

const TABS: ShellTab[] = [
  { id: "hoy", label: "Hoy", icon: Home },
  { id: "cal", label: "Calendario", icon: Calendar },
  { id: "prog", label: "Analítica", icon: BarChart3 },
  { id: "obj", label: "Objetivos", icon: Trophy },
  { id: "chat", label: "Coach", icon: MessageSquare },
];

const KPI_ICON: Record<WeekKpi["key"], LucideIcon> = {
  entrenos: Activity,
  tiempo: Clock,
  desnivel: Mountain,
  tss: Zap,
};

const COMPLIANCE_TONE: Record<
  AthleteAssignment["compliance"]["kind"],
  "success" | "warning" | "offrange" | "danger" | "info" | "default"
> = {
  ok: "success",
  partial: "warning",
  off: "offrange",
  missed: "danger",
  pending: "default",
  unplanned: "info",
};

const FEELINGS = [
  ["very_bad", "😖", "Muy mal"],
  ["bad", "😕", "Mal"],
  ["normal", "😐", "Normal"],
  ["good", "🙂", "Bien"],
  ["very_good", "😄", "Muy bien"],
] as const;

const RPE_HINT = [
  "Sin esfuerzo",
  "Muy muy suave",
  "Muy suave",
  "Suave",
  "Moderado",
  "Algo duro",
  "Duro",
  "Muy duro",
  "Muy muy duro",
  "Casi máximo",
  "Máximo esfuerzo",
];

export function FullApp({ view }: { view: HoyView }) {
  return (
    <ToastProvider>
      <FullAppInner view={view} />
    </ToastProvider>
  );
}

function FullAppInner({ view }: { view: HoyView }) {
  const [tab, setTab] = useState("hoy");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [sheetFor, setSheetFor] = useState<{ id: string; title: string; when: string } | null>(null);
  const toast = useToast();

  return (
    <AppShell
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
      header={
        tab === "hoy" ? (
          <HoyHeader view={view} onChat={() => setTab("chat")} />
        ) : (
          <div className={styles.headTitles}>
            <span className={styles.kicker}>
              {TABS.find((t) => t.id === tab)?.label}
            </span>
            <h1 className={styles.h1}>En obra</h1>
          </div>
        )
      }
      overlay={
        <Sheet
          open={sheetFor != null}
          onClose={() => setSheetFor(null)}
          label="Cómo fue el entreno"
        >
          {sheetFor ? (
            <FeedbackSheet
              target={sheetFor}
              onCancel={() => setSheetFor(null)}
              onSave={() => {
                setSheetFor(null);
                toast.show("Feedback enviado a tu entrenador");
              }}
            />
          ) : null}
        </Sheet>
      }
    >
      {tab === "hoy" ? (
        <HoyScreen
          view={view}
          selectedDay={selectedDay}
          onPickDay={setSelectedDay}
          onFeedback={(t) => setSheetFor(t)}
        />
      ) : (
        <Stub label={TABS.find((t) => t.id === tab)?.label ?? ""} />
      )}
    </AppShell>
  );
}

/* ───────────────────────────────────────────────────────────────  Cabecera */

function HoyHeader({ view, onChat }: { view: HoyView; onChat: () => void }) {
  return (
    <>
      <div className={styles.headTitles}>
        <span className={styles.kicker}>
          {view.phaseLabel ?? view.weekRange}
        </span>
        <h1 className={styles.h1}>Mis entrenos</h1>
      </div>
      <div className={styles.headActions}>
        {/*
          El prototipo mete aquí una racha («12 sem») que no existe en el
          modelo: nada cuenta semanas consecutivas con entreno. Fuera hasta
          que haya de dónde sacarla.
        */}
        <button type="button" className={styles.roundBtn} aria-label="Tu perfil y ajustes">
          <span className={styles.avatarGlyph}>{view.initials}</span>
        </button>
        <button
          type="button"
          className={styles.roundBtn}
          onClick={onChat}
          aria-label="Hablar con tu entrenador"
        >
          {/*
            Sin globo de no leídos: no hay mensajería en este repo, así que no
            hay contador que enseñar.
          */}
          <span className={styles.chatGlyph}>
            <MessageSquare className="size-[17px]" aria-hidden />
          </span>
        </button>
      </div>
    </>
  );
}

/* ──────────────────────────────────────────────────────────────  Pantalla */

function HoyScreen({
  view,
  selectedDay,
  onPickDay,
  onFeedback,
}: {
  view: HoyView;
  selectedDay: string | null;
  onPickDay: (iso: string) => void;
  onFeedback: (t: { id: string; title: string; when: string }) => void;
}) {
  return (
    <div className={styles.body}>
      <WeekCard view={view} />
      <DayStrip view={view} selected={selectedDay} onPick={onPickDay} />
      {view.hero ? <Hero hero={view.hero} onFeedback={onFeedback} /> : null}
      <RestOfWeek items={view.rest} onFeedback={onFeedback} />
      <div style={{ height: 8 }} />
    </div>
  );
}

function WeekCard({ view }: { view: HoyView }) {
  return (
    <section className={styles.weekCard} aria-label="Resumen de la semana">
      <div className={styles.weekTop}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <h2 className={styles.weekTitle}>Esta semana</h2>
          <span className={styles.weekRange}>{view.weekRange}</span>
        </div>
        <span className={styles.weekCount}>
          {view.doneCount}
          <span>/{view.weekCount} hechos</span>
        </span>
      </div>

      <div className={styles.kpis}>
        {view.kpis.map((k) => {
          const Icon = KPI_ICON[k.key];
          return (
            <span key={k.key} className={styles.kpi}>
              <span className={styles.kpiIcon}>
                <Icon className="size-[13px]" aria-hidden />
              </span>
              <b>{k.value}</b>
              {k.suffix}
              {k.trend === "up" && (
                <span className={styles.trendUp}>
                  <TrendingUp className="size-3" aria-label="sube respecto a la semana pasada" />
                </span>
              )}
              {k.trend === "down" && (
                <span className={styles.trendDown}>
                  <TrendingDown className="size-3" aria-label="baja respecto a la semana pasada" />
                </span>
              )}
            </span>
          );
        })}
      </div>

      {view.targetTss != null && (
        <div className={styles.tssBox}>
          <div className={styles.tssLine}>
            <span>
              <b>{view.targetTss}</b> TSS objetivo · <b>{view.actualTss}</b> real
              {view.tssPct != null && (
                <span className={styles.tssPct}> ({view.tssPct}%)</span>
              )}
            </span>
            {/*
              Aquí el prototipo pone un badge «RAMP». No existe: nada en el
              modelo dice si la semana es de rampa, de choque o de descarga.
              Fuera. (Además iba en `--warning` crudo sobre su propio tinte:
              1.73:1 medido, muy por debajo de AA.)
            */}
          </div>
          <div className={styles.tssTrack}>
            <span
              className={styles.tssFill}
              style={{ width: `${Math.min(view.tssPct ?? 0, 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className={styles.segments} aria-hidden>
        {view.segments.map((s) => (
          <span
            key={s.id}
            className={styles.segment}
            style={{ background: s.color }}
            title={s.label}
          />
        ))}
      </div>
    </section>
  );
}

function DayStrip({
  view,
  selected,
  onPick,
}: {
  view: HoyView;
  selected: string | null;
  onPick: (iso: string) => void;
}) {
  return (
    <div className={styles.strip}>
      {view.days.map((d) => {
        const on = selected ? d.iso === selected : d.isToday;
        return (
          <button
            key={d.iso}
            type="button"
            onClick={() => onPick(d.iso)}
            aria-pressed={on}
            className={cn(styles.day, on && styles.dayOn)}
          >
            <span className={styles.dayWd}>{d.weekday}</span>
            <span className={cn(styles.dayNum, d.isToday && styles.dayNumToday)}>
              {d.day}
            </span>
            <span className={styles.dayBarBox}>
              {d.barPx > 0 && (
                <span
                  className={styles.dayBar}
                  style={{ height: d.barPx, background: d.accent }}
                  aria-hidden
                />
              )}
            </span>
            <span className={styles.dayDur}>{d.durationLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

function SportTile({
  discipline,
  size = 28,
}: {
  discipline: AthleteAssignment["discipline_code"];
  size?: number;
}) {
  const color = disciplineColor(discipline);
  return (
    <span
      aria-hidden
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: size > 30 ? 10 : 9,
        background: `color-mix(in srgb, ${color} 14%, transparent)`,
        color,
      }}
    >
      <SportIcon
        discipline={discipline}
        style={{ width: size * 0.54, height: size * 0.54 }}
      />
    </span>
  );
}

function Hero({
  hero,
  onFeedback,
}: {
  hero: NonNullable<HoyView["hero"]>;
  onFeedback: (t: { id: string; title: string; when: string }) => void;
}) {
  const steps = describeSteps(hero.structure);
  return (
    <div>
      <div className={styles.focusLabel}>
        <Target className="size-[13px]" aria-hidden />
        En foco · hoy
      </div>

      <article
        className={styles.hero}
        style={
          {
            "--disc": disciplineColor(hero.discipline),
          } as React.CSSProperties
        }
      >
        <span className={styles.heroGlow} aria-hidden />
        <div className={styles.heroInner}>
          <div className={styles.heroTop}>
            <SportTile discipline={hero.discipline} />
            <span className={styles.heroWhen}>{hero.whenLabel}</span>
            <Badge tone="neutral">{hero.statusLabel}</Badge>
          </div>

          <h2 className={styles.heroTitle}>{hero.title}</h2>
          {hero.description && <p className={styles.heroDesc}>{hero.description}</p>}

          <div className={styles.targets}>
            <span className={styles.target}>
              <span className={styles.targetLabel}>Tiempo objetivo</span>
              <span className={styles.targetValue}>{hero.durationLabel}</span>
            </span>
            {hero.distanceLabel && (
              <span className={styles.target}>
                <span className={styles.targetLabel}>Distancia</span>
                <span className={styles.targetValue}>{hero.distanceLabel}</span>
              </span>
            )}
            {/*
              Tercer dato del prototipo: «Zona principal · Z4». Se deja fuera
              por orden expresa. Es DERIVABLE de `structure` (la dirección C ya
              lo hace: máximo de las zonas de `describeSteps`), pero no hay
              ningún campo que diga cuál es la zona principal de la sesión, y
              «la más alta» es una convención, no un dato.
            */}
          </div>

          {hero.structure && (
            <div className={styles.profile}>
              <WorkoutProfile structure={hero.structure} height={96} />
            </div>
          )}

          {steps.length > 0 && (
            <ul className={styles.steps}>
              {steps.map((s, i) => (
                <li key={i} className={styles.step}>
                  <span
                    className={styles.stepDot}
                    style={{ background: s.zone ? zoneColor(s.zone) : "var(--color-fg-subtle)" }}
                    aria-hidden
                  />
                  {s.reps != null && <b className={styles.stepReps}>{s.reps}×</b>}
                  <span className={styles.stepLabel}>{s.label}</span>
                </li>
              ))}
            </ul>
          )}

          <div className={styles.heroActions}>
            <button
              type="button"
              className={styles.primary}
              onClick={() =>
                onFeedback({ id: hero.id, title: hero.title, when: hero.whenLabel })
              }
            >
              <Check className="size-[17px]" aria-hidden strokeWidth={2.5} />
              {hero.done ? "Editar cómo fue" : "Marcar hecho"}
            </button>
            <button type="button" className={styles.secondary}>
              Ver
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}

function RestOfWeek({
  items,
  onFeedback,
}: {
  items: ListItem[];
  onFeedback: (t: { id: string; title: string; when: string }) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <div className={styles.sectionLabel}>Toda la semana</div>
      <div className={styles.list}>
        {items.map((a) => (
          <button
            key={a.id}
            type="button"
            className={styles.row}
            style={{ ["--accent" as string]: a.accent }}
            onClick={() =>
              onFeedback({ id: a.id, title: a.title, when: a.whenLabel })
            }
          >
            <SportTile discipline={a.discipline} size={32} />
            <span className={styles.rowMain}>
              <span className={styles.rowTitle}>{a.title}</span>
              <span className={styles.rowMeta}>
                <span className={styles.rowWhen}>{a.whenLabel}</span>
                <Badge tone={COMPLIANCE_TONE[a.complianceKind]}>
                  {COMPLIANCE_LABEL[a.complianceKind]}
                  {a.compliancePct != null ? ` · ${a.compliancePct}%` : ""}
                </Badge>
                {a.needsFeedback && <Badge tone="brand">Sin rellenar</Badge>}
              </span>
            </span>
            <span className={styles.rowSide}>
              <span className={styles.rowDur}>{a.durationLabel}</span>
              {a.distanceLabel && (
                <span className={styles.rowDist}>{a.distanceLabel}</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────  Hoja de feedback */

function FeedbackSheet({
  target,
  onCancel,
  onSave,
}: {
  target: { id: string; title: string; when: string };
  onCancel: () => void;
  onSave: () => void;
}) {
  const [rpe, setRpe] = useState<number | null>(null);
  const [feeling, setFeeling] = useState<string | null>(null);

  return (
    <>
      <div className={styles.sheetHead}>
        <span style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
          <span className={styles.sheetTitle}>{target.title}</span>
          <span className={styles.sheetWhen}>{target.when}</span>
        </span>
      </div>

      <span className={styles.fieldLabel} id="rpe-label">
        Esfuerzo percibido (RPE)
      </span>
      <div className={styles.rpeGrid} role="group" aria-labelledby="rpe-label">
        {Array.from({ length: 11 }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={rpe === i}
            onClick={() => setRpe(i)}
            className={cn(styles.rpe, rpe === i && styles.rpeOn)}
          >
            {i}
          </button>
        ))}
      </div>
      <span className={styles.rpeHint} aria-live="polite">
        {rpe == null ? "Toca un número del 0 al 10" : `${rpe} · ${RPE_HINT[rpe]}`}
      </span>

      <span className={styles.fieldLabel} id="feeling-label">
        Cómo te ha ido
      </span>
      <div className={styles.feelings} role="group" aria-labelledby="feeling-label">
        {FEELINGS.map(([code, emoji, label]) => (
          <button
            key={code}
            type="button"
            aria-pressed={feeling === code}
            onClick={() => setFeeling(code)}
            className={cn(styles.feeling, feeling === code && styles.feelingOn)}
          >
            <span className={styles.feelingEmoji} aria-hidden>
              {emoji}
            </span>
            <span className={styles.feelingLabel}>{label}</span>
          </button>
        ))}
      </div>

      <label className={styles.fieldLabel} htmlFor="fb-note">
        Nota para tu entrenador
      </label>
      <textarea
        id="fb-note"
        rows={2}
        className={styles.note}
        placeholder="Cuenta cómo fue: sensaciones, condiciones, si tuviste que cambiar algo…"
      />

      <div className={styles.sheetActions}>
        <button type="button" className={styles.sheetCancel} onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className={styles.sheetSave} onClick={onSave}>
          Guardar
        </button>
      </div>
    </>
  );
}

function Stub({ label }: { label: string }) {
  return (
    <div className={styles.stub}>
      <span className={styles.stubTitle}>{label}</span>
      <span className={styles.stubText}>
        Esta pestaña llega en una fase posterior. Aquí solo está el marco: la
        barra, el scroll y la cabecera.
      </span>
    </div>
  );
}
