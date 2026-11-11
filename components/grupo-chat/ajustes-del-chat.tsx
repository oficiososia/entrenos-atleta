"use client";

/**
 * ajustes-del-chat.tsx — la HOJA «Avisos del chat»: qué avisos push le manda
 * a este atleta el chat de su grupo (decisión D3 del dueño, 11-nov): Todos
 * (compañeros, agrupados: uno cada 30 min como mucho) · Entrenador y avisos
 * (sus mensajes, cambios, recordatorios y tiempo) · Ninguno. Se guarda en su
 * cuenta (`grupo_social_ajustes.chat_avisos`), no por dispositivo. Debajo, en
 * tres líneas, qué ve el grupo de él.
 */

import * as React from "react";

import { Sheet, SheetAcciones, SheetDescripcion, SheetTitulo } from "@/components/ui/sheet";
import { buttonClassName } from "@/components/ui/button-clases";
import { guardarMisAvisosDelChat } from "@/app/(app)/grupo/chat/actions";
import type { AvisosDelChat } from "@/lib/grupo-chat/contrato";

import styles from "./grupo-chat.module.css";

const OPCIONES: { id: AvisosDelChat; titulo: string; detalle: string }[] = [
  { id: "todo", titulo: "Todos", detalle: "También los de tus compañeros, uno cada 30 minutos como mucho" },
  { id: "entrenador", titulo: "Entrenador y avisos", detalle: "Sus mensajes, cambios de horario, recordatorios y tiempo" },
  { id: "nada", titulo: "Ninguno", detalle: "Lo verás al abrir el chat" },
];

export function AjustesDelChat({
  abierta,
  onClose,
  inicial,
  esMenor,
}: {
  abierta: boolean;
  onClose: () => void;
  inicial: AvisosDelChat;
  esMenor: boolean;
}) {
  const [valor, setValor] = React.useState<AvisosDelChat>(inicial);
  const [error, setError] = React.useState<string | null>(null);

  async function elegir(v: AvisosDelChat) {
    const antes = valor;
    setValor(v);
    setError(null);
    const r = await guardarMisAvisosDelChat(v);
    if (!r.ok) {
      setValor(antes);
      setError(r.error);
    }
  }

  return (
    <Sheet open={abierta} onClose={onClose} label="Avisos del chat">
      <SheetTitulo>Avisos del chat</SheetTitulo>
      <SheetDescripcion>Para este grupo, en todos tus dispositivos.</SheetDescripcion>
      <div className={styles.opciones} role="radiogroup" aria-label="Avisos del chat">
        {OPCIONES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={valor === o.id}
            className={`pulsable ${styles.opcion}`}
            onClick={() => void elegir(o.id)}
          >
            <span className={styles.radio} aria-hidden />
            <span>
              <b>{o.titulo}</b>
              <small>{o.detalle}</small>
            </span>
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className={styles.nota}>
          {error}
        </p>
      ) : null}
      <ul className={styles.filas} aria-label="Lo que ve el grupo de ti">
        <li>
          <span>Tu nombre</span>
          <span>Nombre e inicial del apellido</span>
        </li>
        <li>
          <span>Tus logros en el chat</span>
          <span>{esMenor ? "Nunca" : "Si compartes insignias"}</span>
        </li>
        <li>
          <span>Teléfono y email</span>
          <span>Nunca</span>
        </li>
      </ul>
      <SheetAcciones>
        <button type="button" onClick={onClose} className={buttonClassName({ variant: "outline", size: "grande" })}>
          Hecho
        </button>
      </SheetAcciones>
    </Sheet>
  );
}
