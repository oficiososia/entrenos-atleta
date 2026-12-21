"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

import { guardarAjustesDelGrupo } from "@/app/(app)/grupo/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Sheet, SheetTitulo } from "@/components/ui/sheet";
import { PARAMETROS_GRUPO_SOCIAL } from "@/lib/grupo-social/parametros";
import { haptic } from "@/lib/ui/haptic";

import styles from "./grupo.module.css";

/**
 * EL CONSENTIMIENTO del grupo: la hoja con los tres interruptores (compartir
 * mis entrenos, compartir mis insignias, aparecer en los rankings), APAGADOS
 * por defecto, separados del alta, granulares y revocables igual de fácil
 * (spec `entrenos-online/docs/specs/grupo-social/PLAN.md`).
 *
 * Se abre sola la primera vez (`abrirAlEntrar`, que decide
 * `hayQuePedirConsentimiento`), desde el icono de la cabecera de `/grupo`,
 * desde las invitaciones (rankings y feed, cuando la base dice «quien no
 * comparte, no ve») y desde la fila de `/ajustes` (`/grupo?ajustes=1`).
 *
 * Guardar manda los tres valores y la versión vigente del texto
 * (`parametros.ts`) a `grupo_guardar_ajustes`, también al decir que no (así no
 * se le vuelve a preguntar). Un menor ve por qué no puede activarlos.
 */

interface Ajustes {
  comparteEntrenos: boolean;
  comparteInsignias: boolean;
  enRankings: boolean;
}

const Contexto = createContext<{ abrir: () => void } | null>(null);

/** Abre la hoja de ajustes del grupo (para botones de invitación). */
export function useAbrirAjustesDelGrupo(): () => void {
  const c = useContext(Contexto);
  return c?.abrir ?? (() => {});
}

export function AjustesDelGrupo({
  inicial,
  esMenor,
  nombreDelGrupo,
  abrirAlEntrar,
  children,
}: {
  inicial: Ajustes;
  esMenor: boolean;
  nombreDelGrupo: string | null;
  abrirAlEntrar: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [abierta, setAbierta] = useState(abrirAlEntrar);
  const [valores, setValores] = useState<Ajustes>(inicial);
  const [guardando, empezar] = useTransition();

  function abrir() {
    setValores(inicial);
    setAbierta(true);
  }

  function cerrar() {
    setAbierta(false);
    // Si llegó con `?ajustes=1`, que recargar no la vuelva a abrir.
    if (typeof window !== "undefined" && window.location.search.includes("ajustes=")) {
      router.replace("/grupo", { scroll: false });
    }
  }

  function guardar(v: Ajustes) {
    empezar(async () => {
      const r = await guardarAjustesDelGrupo(v);
      if (!r.ok) {
        haptic("warning");
        toast.error(r.error);
        return;
      }
      haptic("success");
      toast.success("Guardado", { description: v.comparteEntrenos || v.comparteInsignias || v.enRankings ? "Gracias por compartir con tu grupo." : "No compartes nada con tu grupo." });
      cerrar();
      router.refresh();
    });
  }

  const conGrupo = nombreDelGrupo ? `con ${nombreDelGrupo}` : "con tu grupo";
  const filas: { clave: keyof Ajustes; titulo: string; detalle: string }[] = [
    {
      clave: "comparteEntrenos",
      titulo: "Compartir mis entrenos",
      detalle: "Los hechos: título, deporte, duración, distancia, día y franja. Y ver los de los demás.",
    },
    {
      clave: "comparteInsignias",
      titulo: "Compartir mis insignias",
      detalle: "Que el grupo vea cuando ganas una («8 semanas seguidas»).",
    },
    {
      clave: "enRankings",
      titulo: "Aparecer en los rankings",
      detalle: "Constancia, racha, mejora, el que más anima y horas de la semana.",
    },
  ];

  return (
    <Contexto.Provider value={{ abrir }}>
      {children}
      <Sheet open={abierta} onClose={cerrar} label="Qué compartes con tu grupo">
        <SheetTitulo>Qué compartes {conGrupo}</SheetTitulo>
        {esMenor ? (
          <p className={styles.avisoMenor} role="note">
            Eres menor de {PARAMETROS_GRUPO_SOCIAL.edadMinima} años: no puedes compartir nada con el grupo ni
            aparecer en los rankings. Sí puedes leer los anuncios y el chat del grupo, y la meta del grupo.
          </p>
        ) : (
          <p className={styles.textoSuave}>
            Todo empieza apagado y lo cambias cuando quieras. Quien no comparte sus entrenos no ve los de los demás.
          </p>
        )}

        <div className={styles.interruptores}>
          {filas.map((f) => {
            const on = !esMenor && valores[f.clave];
            return (
              <button
                key={f.clave}
                type="button"
                role="switch"
                aria-checked={on}
                disabled={esMenor || guardando}
                onClick={() => setValores((v) => ({ ...v, [f.clave]: !v[f.clave] }))}
                className={`${styles.interruptor} pulsable pulsable-fila`}
              >
                <span className={styles.interruptorTexto}>
                  <span className={styles.interruptorTitulo}>{f.titulo}</span>
                  <span className={styles.interruptorDetalle}>{f.detalle}</span>
                </span>
                <span className={styles.carril} data-on={on} aria-hidden>
                  <span className={styles.boton} />
                </span>
              </button>
            );
          })}
        </div>

        <p className={styles.textoSuave}>
          <strong>Nunca se comparte:</strong> pulso, potencia, ritmo por tramos, mapa o GPS, la hora exacta (como mucho
          «por la mañana»), esfuerzo percibido, sensaciones, notas a tu entrenador, lesiones ni peso. Con la duración y
          la distancia sí se puede calcular tu ritmo medio. Más en la{" "}
          <Link href="/privacidad" className={styles.enlace}>
            política de privacidad
          </Link>
          .
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="grande" onClick={cerrar} disabled={guardando}>
            Ahora no
          </Button>
          <Button
            variant="oro"
            size="grande"
            aria-busy={guardando}
            disabled={guardando}
            onClick={() => guardar(esMenor ? { comparteEntrenos: false, comparteInsignias: false, enRankings: false } : valores)}
          >
            {esMenor ? "Entendido" : "Guardar"}
          </Button>
        </div>
      </Sheet>
    </Contexto.Provider>
  );
}

/** El icono de la cabecera de `/grupo`, en una pastilla de vidrio sobre el cielo. */
export function BotonAjustesDelGrupo() {
  const abrir = useAbrirAjustesDelGrupo();
  return (
    // El botón de icono del sistema (40 + diana de 44), no una pastilla propia.
    <Button variant="outline" size="icon" onClick={abrir} aria-label="Qué compartes con tu grupo">
      <Icon name="ajustes" size={20} />
    </Button>
  );
}

/**
 * La invitación que sustituye a lo que no se ve por reciprocidad («quien no
 * comparte, no ve»): dice qué hace falta y abre la hoja. Va dentro de la
 * tarjeta de vidrio del bloque que sustituye (rankings, feed).
 */
export function InvitacionACompartir({ titulo, texto, esMenor }: { titulo: string; texto: string; esMenor: boolean }) {
  const abrir = useAbrirAjustesDelGrupo();
  return (
    <div className={styles.invitacion}>
      <p className={styles.invitacionTitulo}>{titulo}</p>
      <p className={styles.textoSuave}>
        {esMenor ? `Los menores de ${PARAMETROS_GRUPO_SOCIAL.edadMinima} años no participan en esta parte del grupo.` : texto}
      </p>
      {esMenor ? null : (
        <Button variant="outline" onClick={abrir}>
          Elegir qué comparto
        </Button>
      )}
    </div>
  );
}
