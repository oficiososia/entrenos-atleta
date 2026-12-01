"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { fmtCaduca } from "@/lib/preparacion-carrera/animadores";

import type { EstadoDelEnlace } from "@/app/informe-carrera/[id]/animadores/acciones";

import s from "./enlace-para-animar.module.css";

/**
 * «PARA QUIEN TE ANIMA» en Nexo (F6): el atleta crea, comparte y quita el enlace de
 * su página para la familia y los amigos. Lo decide él (nada sale sin pulsar
 * «Crear»), se quita cuando quiera y caduca solo el D+2. El enlace en claro solo se
 * ve justo al crearlo (la base guarda su huella): si se pierde, se crea otro y el de
 * antes deja de funcionar. «Compartir» abre el menú del móvil (WhatsApp…); sin él,
 * «Copiar».
 */
export function EnlaceParaAnimar({
  gestionar,
  vivo,
  caducaria,
}: {
  /** La acción del servidor: `accion` = «crear» o «quitar» en el formulario. */
  gestionar: (prev: EstadoDelEnlace, f: FormData) => Promise<EstadoDelEnlace>;
  /** El enlace vivo (sin la ficha: no se puede recuperar), o null. */
  vivo: { caduca: string } | null;
  /** Hasta cuándo valdría uno nuevo (para decirlo ANTES de crearlo). */
  caducaria: string | null;
}) {
  const [estado, accion, ocupado] = useActionState(gestionar, null);
  const [aviso, setAviso] = useState<string | null>(null);
  const recien = estado && "enlace" in estado ? estado : null;
  const error = estado && "error" in estado ? estado.error : null;
  const quitado = !!(estado && "quitado" in estado);
  const caduca = recien?.caduca ?? vivo?.caduca ?? caducaria;

  const copiar = async (enlace: string) => {
    try {
      await navigator.clipboard.writeText(enlace);
      setAviso("Copiado. Pégalo en el grupo de la familia.");
    } catch {
      setAviso("Mantén el dedo sobre el enlace para copiarlo.");
    }
  };
  const compartir = async (enlace: string) => {
    if (typeof navigator.share !== "function") return copiar(enlace);
    try {
      await navigator.share({ title: "Dónde animarme", text: "Dónde y a qué hora verme en la carrera:", url: enlace });
    } catch {
      /* Cancelado: nada. */
    }
  };

  return (
    <div className={s.caja}>
      <ul className={s.loQueVe}>
        <li>
          <strong>Ven</strong> tu hora de salida, a qué hora pasas por cada punto, el mapa y los puntos de encuentro, de tu plan aprobado.
        </li>
        <li>
          <strong>No ven</strong> tu nombre, tu salud ni tu plan de comida y bebida.
        </li>
        <li>
          Lo ve <strong>quien tenga el enlace</strong>. Lo puedes quitar cuando quieras y deja de funcionar solo{" "}
          {caduca ? `el ${fmtCaduca(caduca)}` : "dos días después de la carrera"}.
        </li>
      </ul>

      {recien ? (
        <div className={s.recien}>
          <p className={s.titular}>Tu enlace</p>
          <input readOnly value={recien.enlace} aria-label="Enlace para quien te anima" className={s.campo} onFocus={(e) => e.currentTarget.select()} />
          <div className={s.botones}>
            <Button type="button" variant="oro" size="lg" onClick={() => compartir(recien.enlace)}>
              Compartir
            </Button>
            <Button type="button" variant="outline" size="lg" onClick={() => copiar(recien.enlace)}>
              Copiar
            </Button>
            <a href={recien.enlace} target="_blank" rel="noopener noreferrer" className={s.ver}>
              Ver la página
            </a>
          </div>
          <p aria-live="polite" className={s.aviso}>
            {aviso ?? "Guárdalo ahora: por seguridad no lo volvemos a enseñar. Si lo pierdes, crea otro."}
          </p>
        </div>
      ) : quitado ? (
        <p className={s.vivo}>Enlace quitado: ya no funciona.</p>
      ) : vivo ? (
        <p className={s.vivo}>Tienes un enlace activo. Si lo has perdido, crea otro: el de antes dejará de funcionar.</p>
      ) : null}

      {error ? (
        <p role="alert" className={s.error}>
          {error}
        </p>
      ) : null}

      <form action={accion} className={s.botones}>
        <Button type="submit" name="accion" value="crear" variant={recien ? "outline" : "oro"} size="lg" disabled={ocupado} aria-busy={ocupado}>
          {recien || (vivo && !quitado) ? "Crear otro enlace" : "Crear el enlace"}
        </Button>
        {recien || (vivo && !quitado) ? (
          <Button type="submit" name="accion" value="quitar" variant="danger" size="lg" disabled={ocupado}>
            Quitar el enlace
          </Button>
        ) : null}
      </form>
    </div>
  );
}
