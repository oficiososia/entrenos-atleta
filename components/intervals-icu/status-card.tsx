"use client";

import { useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2Off,
  RefreshCw,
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
} from "@/app/(app)/integraciones/intervals-icu-actions";
import type { AvisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import {
  ICU_CONNECTIONS_URL,
  ICU_PLATFORMS,
  type IcuPlatform,
} from "@/lib/intervals-icu/platforms";

/**
 * Tarjeta «Entrenos en tu reloj» — lo que se puede hacer con intervals.icu una
 * vez que el atleta nos ha dado permiso por OAuth: ver qué reloj tiene enlazado
 * allí (comprobado de verdad), traerse sus entrenos y retirar el permiso.
 *
 * Vive en `/integraciones` y SOLO se pinta con permiso (`hasToken`). Hasta el
 * 24-oct esta tarjeta llevaba también los pasos manuales y el botón de
 * conectar; eso pasó al asistente de `/integraciones`
 * (`components/integraciones/asistente.tsx`, pasos en
 * `lib/integraciones/pasos.ts`) — un concepto, un sitio.
 */

export interface IntervalsIcuStatusCardProps {
  icuAthleteId: string | null;
  /** Plataformas enlazadas según la última comprobación. `null` = sin comprobar. */
  conectadas: IcuPlatform[] | null;
  llegaAlDispositivo: boolean;
  platformsCheckedAt: string | null;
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
  icuAthleteId,
  conectadas,
  llegaAlDispositivo,
  platformsCheckedAt,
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

  const tone = llegaAlDispositivo ? "success" : "warning";
  const etiqueta = llegaAlDispositivo ? "Llega a tu reloj" : "Sin reloj enlazado";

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
export function AvisoDelAlta({ aviso }: { aviso: AvisoDeAlta }) {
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
