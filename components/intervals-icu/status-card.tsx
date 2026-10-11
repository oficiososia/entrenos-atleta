"use client";

import { useTransition, type ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2Off,
  RefreshCw,
  Send,
  Watch,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  comprobarConexionesIcu,
  desconectarIcu,
} from "@/app/(app)/ajustes/intervals-icu-actions";
import type { AvisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import {
  ICU_CONNECTIONS_URL,
  ICU_SIGNUP_URL,
  ICU_PLATFORMS,
  type IcuPlatform,
} from "@/lib/intervals-icu/platforms";

/**
 * Tarjeta «Entrenos en tu reloj» — cómo llegan hasta el reloj del atleta los
 * entrenos que le asigna su entrenador, vía intervals.icu.
 *
 * QUÉ CAMBIA respecto a la versión anterior: era una lista de instrucciones
 * (crea la cuenta, acepta a tu entrenador como «coach», activa «Upload planned
 * workouts», pásale tu ID). Cuatro pasos manuales, ninguno comprobable, y el
 * estado «Conectado» solo significaba que alguien había escrito un ID en una
 * ficha — podía estar «Conectado» y no bajarle nada al reloj.
 *
 * Ahora hay dos caminos y se enseña el que corresponda:
 *  - **Conectar la cuenta** (OAuth), cuando la app está dada de alta en
 *    intervals.icu. Un botón, y el ID llega solo.
 *  - **Los pasos manuales de siempre**, mientras no lo esté. Siguen siendo
 *    válidos: no se borra lo que funciona hasta que lo nuevo esté en pie.
 *
 * Y en los dos casos, cuando hay permiso, se comprueba de verdad qué reloj hay
 * enlazado en intervals.icu en vez de recordarle al atleta que lo revise.
 */

export interface IntervalsIcuStatusCardProps {
  configured: boolean;
  icuAthleteId: string | null;
  hasToken: boolean;
  /** Plataformas enlazadas según la última comprobación. `null` = sin comprobar. */
  conectadas: IcuPlatform[] | null;
  llegaAlDispositivo: boolean;
  platformsCheckedAt: string | null;
  /** ¿Está la app dada de alta en intervals.icu? Si no, solo hay camino manual. */
  oauthDisponible: boolean;
  /**
   * Cómo acabó el alta, si el atleta viene de intentarla (`?icu=…`). `null` en
   * la visita normal. Hasta el 2026-08-29 este dato se tiraba: volvía de
   * autorizar y la pantalla estaba exactamente igual que al irse — ni «listo»
   * ni «no ha podido ser», ni en el caso bueno ni en ninguno de los siete malos.
   */
  desenlace?: AvisoDeAlta | null;
}

/** Los destinos confirmados, para decirle cuál le vale. */
const DESTINOS = ICU_PLATFORMS.filter((p) => p.recibePlan === "si");

export function IntervalsIcuStatusCard({
  configured,
  icuAthleteId,
  hasToken,
  conectadas,
  llegaAlDispositivo,
  platformsCheckedAt,
  oauthDisponible,
  desenlace = null,
}: IntervalsIcuStatusCardProps) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function comprobar() {
    startTransition(async () => {
      const r = await comprobarConexionesIcu();
      toast.show(r.message);
    });
  }

  function desconectar() {
    startTransition(async () => {
      const r = await desconectarIcu();
      toast.show(r.message);
    });
  }

  /**
   * La traída de entrenos va por una ruta y no por una server action porque es
   * una operación larga (una llamada a su API + un guardado en bloque) y así
   * puede decir cuántos ha traído sin recargar la pantalla entera.
   */
  function traerEntrenos() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/intervals-icu/sync", { method: "POST" });
        const data = (await res.json()) as {
          error?: string;
          traidas?: number;
          nuevas?: number;
          yaEnStrava?: number;
        };
        if (!res.ok) {
          toast.show(data.error ?? "No se han podido traer los entrenos.");
          return;
        }
        const nuevas = data.nuevas ?? 0;
        const repetidas = data.yaEnStrava ?? 0;
        toast.show(
          nuevas === 0 && repetidas === 0
            ? "No hay entrenos nuevos en intervals.icu."
            : `${nuevas} entreno(s) traído(s)${repetidas ? `, ${repetidas} ya los teníamos por Strava` : ""}.`,
        );
      } catch {
        toast.show("No se ha podido conectar. Inténtalo de nuevo.");
      }
    });
  }

  // El tono del badge dice la verdad en tres estados, no en dos: conectado de
  // verdad (el entreno baja), enlazado pero sin reloj, y pendiente.
  const tone = llegaAlDispositivo ? "success" : configured ? "warning" : "warning";
  const etiqueta = llegaAlDispositivo
    ? "Llega a tu reloj"
    : configured
      ? "Sin reloj enlazado"
      : "Pendiente";

  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[color:var(--color-brand-soft)]">
          <Watch className="size-5 text-[color:var(--color-brand)]" aria-hidden />
        </span>
        <div className="flex flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>Entrenos en tu reloj</CardTitle>
            <Badge tone={tone}>{etiqueta}</Badge>
          </div>
          {/* Rediseño por ancho: 99 caracteres de una tacada a 834px de tablet
              y 88 en la columna principal de `/ajustes` a 1440px. Es la
              tarjeta que MANDA en esa pantalla —va en la columna ancha— y por
              eso es también la que más se beneficia de que su descripción
              tenga medida propia: el ancho lo pide la lista de estados y los
              botones de abajo, no esta frase. 60ch
              (`--layout-measure-desc`), en `sm:` para no tocar el móvil. */}
          <CardDescription className="sm:max-w-[var(--layout-measure-desc)]">
            Así llegan a tu Garmin, COROS, Wahoo, Suunto o Hammerhead los entrenos
            que te asigna tu entrenador.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent>
        {/* Lo primero de la tarjeta y no lo último: quien vuelve de autorizar
            entra buscando aquí si ha salido bien. */}
        {desenlace ? <AvisoDelAlta aviso={desenlace} /> : null}

        {hasToken ? (
          <ConectadoState
            icuAthleteId={icuAthleteId}
            conectadas={conectadas}
            llegaAlDispositivo={llegaAlDispositivo}
            platformsCheckedAt={platformsCheckedAt}
            pending={pending}
            onComprobar={comprobar}
            onDesconectar={desconectar}
            onTraerEntrenos={traerEntrenos}
          />
        ) : oauthDisponible ? (
          <ConectaState configured={configured} icuAthleteId={icuAthleteId} />
        ) : (
          <PasosManuales configured={configured} />
        )}
      </CardContent>
    </Card>
  );
}

/**
 * El desenlace del alta, en la voz de la app y con el tono que le corresponde.
 *
 * Tres tonos y no dos, porque «has dicho que no» no es un error: es una
 * respuesta legítima y pintarla en rojo sería regañarle por ejercerla. Y los
 * que se arreglan volviendo a darle al botón lo dicen con el botón, no con una
 * frase — el que no se arregla así (no hay alta todavía) no lo lleva.
 */
function AvisoDelAlta({ aviso }: { aviso: AvisoDeAlta }) {
  // Clases LITERALES y no compuestas: Tailwind lee el fuente, y una clase
  // construida con una plantilla (`--color-${tono}`) no existe al compilar y
  // sale sin estilo. Es el gotcha clásico y aquí se caza mirándolo en pantalla.
  const PALETA = {
    exito: {
      caja: "border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10",
      texto: "text-[color:var(--color-success-text)]",
    },
    aviso: {
      caja: "border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10",
      texto: "text-[color:var(--color-warning-text)]",
    },
    error: {
      caja: "border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10",
      texto: "text-[color:var(--color-danger-text)]",
    },
  } as const;

  const paleta = PALETA[aviso.tono];
  const Icono = aviso.tono === "exito" ? CheckCircle2 : AlertCircle;

  return (
    <div
      // `role="status"` y no `alert`: esto se pinta al cargar la pantalla, no
      // interrumpe nada. Un lector de pantalla lo anuncia sin cortar.
      role="status"
      className={`mb-4 flex flex-col items-start gap-2 rounded-md border px-3 py-2 ${paleta.caja}`}
    >
      <p className={`flex items-start gap-2 text-sm ${paleta.texto}`}>
        <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{aviso.mensaje}</span>
      </p>
      {aviso.reintentable ? (
        <a
          href="/api/intervals-icu/authorize"
          className={buttonClassName({ variant: "outline", size: "sm" })}
        >
          <RefreshCw className="size-4" aria-hidden />
          Volver a intentarlo
        </a>
      ) : null}
    </div>
  );
}

/** Ya nos ha dado permiso: aquí se enseña la verdad comprobable. */
function ConectadoState({
  icuAthleteId,
  conectadas,
  llegaAlDispositivo,
  platformsCheckedAt,
  pending,
  onComprobar,
  onDesconectar,
  onTraerEntrenos,
}: {
  icuAthleteId: string | null;
  conectadas: IcuPlatform[] | null;
  llegaAlDispositivo: boolean;
  platformsCheckedAt: string | null;
  pending: boolean;
  onComprobar: () => void;
  onDesconectar: () => void;
  onTraerEntrenos: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
        Cuenta conectada{icuAthleteId ? ` (${icuAthleteId})` : ""}. Tu entrenador
        ya puede publicarte la semana.
      </p>

      {conectadas === null ? (
        <p className="text-sm text-[color:var(--color-fg-muted)]">
          Falta comprobar qué reloj tienes enlazado en intervals.icu.
        </p>
      ) : llegaAlDispositivo ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm text-[color:var(--color-fg-muted)]">
            Le baja a:
          </span>
          {conectadas
            .filter((p) => p.recibePlan === "si")
            .map((p) => (
              <Badge key={p.key} tone="success">
                {p.label}
              </Badge>
            ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2">
          <p className="flex items-start gap-2 text-sm text-[color:var(--color-warning-text)]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              No tienes ningún reloj enlazado en intervals.icu: el entreno llega a
              tu calendario de allí, pero no baja al dispositivo. Enlaza{" "}
              {DESTINOS.map((p) => p.label).join(", ")} y activa «Upload planned
              workouts».
            </span>
          </p>
          <a
            href={ICU_CONNECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClassName({ variant: "outline", size: "sm" })}
          >
            <ExternalLink className="size-4" aria-hidden />
            Enlazar mi reloj en intervals.icu
          </a>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onComprobar} loading={pending}>
          <RefreshCw className="size-4" aria-hidden />
          Comprobar
        </Button>
        {/* La vuelta del puente: lo que entrenas con el reloj conectado allí
            (Garmin, COROS, Wahoo…) llega aquí sin pasar por Strava. */}
        <Button variant="outline" size="sm" onClick={onTraerEntrenos} disabled={pending}>
          <Download className="size-4" aria-hidden />
          Traer mis entrenos
        </Button>
        <Button variant="ghost" size="sm" onClick={onDesconectar} disabled={pending}>
          <Link2Off className="size-4" aria-hidden />
          Desconectar
        </Button>
        {platformsCheckedAt ? (
          <span className="text-xs text-[color:var(--color-fg-muted)]">
            Comprobado el{" "}
            {new Date(platformsCheckedAt).toLocaleDateString("es-ES", {
              day: "numeric",
              month: "short",
            })}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Hay alta de OAuth: un botón sustituye a los cuatro pasos manuales. */
function ConectaState({
  configured,
  icuAthleteId,
}: {
  configured: boolean;
  icuAthleteId: string | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        Conecta tu cuenta de intervals.icu y tu entrenador podrá enviarte los
        entrenos al reloj. No hace falta que le pases ningún ID ni que le aceptes
        como entrenador allí: con el permiso basta, y puedes retirarlo cuando
        quieras.
      </p>

      <a
        href="/api/intervals-icu/authorize"
        className={buttonClassName({ variant: "brand", size: "md" })}
      >
        <Watch className="size-4" aria-hidden />
        Conectar con intervals.icu
      </a>

      {configured && icuAthleteId ? (
        <p className="text-xs text-[color:var(--color-fg-muted)]">
          Tu entrenador ya tiene apuntado el ID {icuAthleteId}. Conectando aquí
          dejáis de depender de ese paso manual.
        </p>
      ) : (
        <p className="flex items-start gap-2 text-xs text-[color:var(--color-fg-muted)]">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            ¿No tienes cuenta en intervals.icu? Es gratis:{" "}
            <a
              href={ICU_SIGNUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[color:var(--color-brand)] underline underline-offset-2 hover:no-underline"
            >
              créala aquí
            </a>{" "}
            y vuelve a este botón.
          </span>
        </p>
      )}
    </div>
  );
}

/**
 * Camino manual — el de siempre. Sigue en pie mientras no haya alta de OAuth:
 * es lo único que funciona hoy y borrarlo antes de tiempo dejaría al atleta sin
 * forma de recibir nada.
 */
function PasosManuales({ configured }: { configured: boolean }) {
  if (configured) {
    return (
      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 rounded-md border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-3 py-2 text-sm text-[color:var(--color-success-text)]">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Tu entrenador ya puede publicarte la semana en intervals.icu.
        </p>
        <p className="flex items-start gap-2 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-3 py-2 text-xs text-[color:var(--color-warning-text)]">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            Si algún entreno no te baja al reloj, revisa que en intervals.icu
            tengas activado <strong>«Upload planned workouts»</strong> y tu reloj
            enlazado ahí — es el paso que más se olvida.
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[color:var(--color-fg-muted)]">
        Sigue estos pasos para que tu entrenador pueda enviarte los entrenos
        directamente a tu reloj:
      </p>

      <ol className="flex flex-col gap-4">
        <StepItem n={1} title="Crea una cuenta gratuita en intervals.icu">
          <p>
            Entra en{" "}
            <a
              href="https://intervals.icu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[color:var(--color-brand)] underline underline-offset-2 hover:no-underline"
            >
              intervals.icu
              <ExternalLink className="size-3.5" aria-hidden />
            </a>{" "}
            y crea una cuenta. Es gratis y tarda un minuto.
          </p>
        </StepItem>

        <StepItem n={2} title='Acepta a tu entrenador como "coach", no "follow"'>
          <p>
            Cuando te llegue su solicitud dentro de intervals.icu verás dos tipos
            de relación: <strong>«follow»</strong> solo le deja ver tus datos;{" "}
            <strong>«coach»</strong> le permite escribir los entrenos en tu
            calendario. Acepta como coach — si no, no podrá publicarte nada.
          </p>
        </StepItem>

        <StepItem n={3} title='Activa «Upload planned workouts» y enlaza tu reloj'>
          <p>
            En los ajustes de intervals.icu, activa esa opción y conecta ahí tu
            Garmin, COROS, Wahoo o Suunto.
          </p>
          <p className="flex items-start gap-1.5 rounded-md border border-[color:var(--color-warning)]/30 bg-[color:var(--color-warning)]/10 px-2.5 py-1.5 text-xs text-[color:var(--color-warning-text)]">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              Es el paso que más se olvida: sin él, el entreno llega a tu
              calendario de intervals.icu pero no baja al reloj.
            </span>
          </p>
        </StepItem>
      </ol>

      <p className="flex items-start gap-2 rounded-md border border-[color:var(--color-info)]/30 bg-[color:var(--color-info)]/10 px-3 py-2 text-sm text-[color:var(--color-info-text)]">
        <Send className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Por último, pásale a tu entrenador tu ID de intervals.icu — lo ves en tu
          perfil, dentro de los ajustes de intervals.icu. Sin ese dato no puede
          enlazar tu cuenta a la suya.
        </span>
      </p>
    </div>
  );
}

function StepItem({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[color:var(--color-brand-soft)] text-xs font-semibold text-[color:var(--color-brand)]">
        {n}
      </span>
      <div className="flex flex-1 flex-col gap-1.5 pt-0.5">
        <p className="text-sm font-medium text-[color:var(--color-fg)]">{title}</p>
        <div className="flex flex-col gap-1.5 text-sm text-[color:var(--color-fg-muted)]">
          {children}
        </div>
      </div>
    </li>
  );
}
