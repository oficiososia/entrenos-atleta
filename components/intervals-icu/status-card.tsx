"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2Off,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { AvisoEnLinea } from "@/components/ui/aviso-en-linea";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { MenuDeAcciones } from "@/components/ui/menu-de-acciones";
import {
  comprobarConexionesIcu,
  desconectarIcu,
  type AccionResult,
} from "@/app/(app)/integraciones/intervals-icu-actions";
import type { AvisoDeAlta } from "@/lib/intervals-icu/desenlace-alta";
import {
  COMO_ACTIVAR_GARMIN_ENTRENOS,
  ICU_CONNECTIONS_URL,
  ICU_PLATFORMS,
  esGarminSinEntrenos,
  type IcuPlatform,
} from "@/lib/intervals-icu/platforms";

/**
 * Tarjeta «Entrenos en tu reloj» — lo que se puede hacer con intervals.icu una
 * vez que el atleta nos ha dado permiso por OAuth: ver qué reloj tiene enlazado
 * allí (comprobado de verdad) y retirar el permiso. Traer lo entrenado ya no
 * vive aquí: es el «Traer ahora» de Actividades
 * (`components/actividades/traer-ahora.tsx`) — un concepto, un sitio.
 *
 * Vive en `/integraciones` y SOLO se pinta con permiso (`hasToken`). Hasta el
 * 24-oct esta tarjeta llevaba también los pasos manuales y el botón de
 * conectar; eso pasó al asistente de `/integraciones`
 * (`components/integraciones/asistente.tsx`, pasos en
 * `lib/integraciones/pasos.ts`) — un concepto, un sitio.
 *
 * «Desconectar» no está a la vista (31-oct): vive en el menú «⋯», como
 * «Eliminar» en Objetivos, y pide confirmación. Lo que hace de verdad
 * (`desconectarIcu` → RPC `icu_disconnect`) es BORRAR el permiso que nos dio
 * —el token y la foto de plataformas—; su id de intervals.icu se queda. Sin el
 * token, lo que habla con intervals.icu cae a la clave del entrenador, que solo
 * vale si el atleta le ha aceptado allí. Por eso el diálogo no promete «dejarás
 * de recibir entrenos»: dice que solo seguirán llegando en ese caso.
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
  const [pending, startTransition] = useTransition();
  const [confirmando, setConfirmando] = useState(false);

  function avisar(r: AccionResult) {
    if (r.ok) toast.success(r.message);
    else toast.error(r.message);
  }

  function comprobar() {
    startTransition(async () => {
      avisar(await comprobarConexionesIcu());
    });
  }

  function desconectar() {
    startTransition(async () => {
      avisar(await desconectarIcu());
    });
  }

  const tone = llegaAlDispositivo ? "success" : "warning";
  const etiqueta = llegaAlDispositivo
    ? "Llega a tu reloj"
    : conectadas && esGarminSinEntrenos(conectadas)
      ? "Falta activar Garmin"
      : "Sin reloj enlazado";

  return (
    // Tarjeta de vidrio (Amanecer, 2-nov-2026); el relleno, el de `CardHeader`/`CardContent`.
    <section className="vidrio">
      <CardHeader className="flex-row items-start gap-3">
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
          onDesconectar={() => setConfirmando(true)}
        />
      </CardContent>

      <AlertDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        title="Desconectar intervals.icu"
        description="Retiras el permiso que nos diste. Tus entrenos solo seguirán llegando si has aceptado a tu entrenador en intervals.icu."
        confirmLabel="Desconectar"
        cancelLabel="Cancelar"
        confirmTone="danger"
        onConfirm={desconectar}
      />
    </section>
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
}: {
  icuAthleteId: string | null;
  conectadas: IcuPlatform[] | null;
  llegaAlDispositivo: boolean;
  platformsCheckedAt: string | null;
  pending: boolean;
  onComprobar: () => void;
  onDesconectar: () => void;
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
        // El aviso con la gramática común (`AvisoEnLinea`, 21-dic-2026):
        // título, detalle y el botón que el texto pide.
        <AvisoEnLinea
          tono="advertencia"
          role="note"
          titulo={
            esGarminSinEntrenos(conectadas)
              ? "Los entrenos no llegan a tu Garmin"
              : "No tienes ningún reloj enlazado"
          }
          accion={
            <a
              href={ICU_CONNECTIONS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClassName({ variant: "outline", size: "sm" })}
            >
              <ExternalLink className="size-4" aria-hidden />
              {esGarminSinEntrenos(conectadas)
                ? "Activar los entrenos en intervals.icu"
                : "Enlazar mi reloj en intervals.icu"}
            </a>
          }
        >
          {esGarminSinEntrenos(conectadas) ? (
            <>
              Tu Garmin solo está enlazado para salud y actividades.{" "}
              {COMO_ACTIVAR_GARMIN_ENTRENOS}
            </>
          ) : (
            <>
              El entreno llega a tu calendario de intervals.icu, pero no baja al
              dispositivo. Enlaza {DESTINOS.map((p) => p.label).join(", ")} y activa
              «Upload planned workouts».
            </>
          )}
        </AvisoEnLinea>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onComprobar} loading={pending}>
          <RefreshCw className="size-4" aria-hidden />
          Comprobar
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
        {/* «Desconectar», a un toque más y con confirmación (el diálogo, arriba). */}
        <MenuDeAcciones
          className="ml-auto"
          disabled={pending}
          acciones={[
            {
              etiqueta: "Desconectar",
              icono: <Link2Off className="size-4" aria-hidden />,
              peligro: true,
              alElegir: onDesconectar,
            },
          ]}
        />
      </div>
    </div>
  );
}
