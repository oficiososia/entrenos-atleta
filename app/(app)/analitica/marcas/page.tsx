import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { Revelado } from "@/components/layout/transiciones";
import { Icon } from "@/components/ui/icon";
import { Detalle } from "@/components/analitica/portada";
import { AvisoDeCurvas, CurvasAlDia } from "@/components/analitica/aviso-de-curvas";
import { MarcasEsqueleto } from "@/components/analitica/esqueletos-de-detalle";
import { fechaConAno, fmtDistancia, fmtDuracion, fmtRitmo, fmtTiempo } from "@/components/analitica/formatos";
import { leerCurvas } from "@/components/analitica/lecturas";
import { mejoresMarcas, type MarcaDelAtleta } from "@/lib/actividades/marcas-del-atleta";
import s from "@/components/analitica/analitica.module.css";

export const metadata: Metadata = { title: "Mejores marcas" };

export default function MarcasPage() {
  return (
    <Detalle id="marcas">
      <Revelado fallback={<MarcasEsqueleto />}>
        <Marcas />
      </Revelado>
    </Detalle>
  );
}

const valorDe = (m: MarcaDelAtleta) => (m.disciplina === "carrera" ? fmtTiempo(m.segundos) : `${Math.round(m.vatios)} W`);
const pruebaDe = (m: MarcaDelAtleta) => (m.disciplina === "carrera" ? fmtDistancia(m.distanciaM) : fmtDuracion(m.duracionS));

function Lista({ titulo, marcas }: { titulo: string; marcas: MarcaDelAtleta[] }) {
  if (marcas.length === 0) return null;
  return (
    <>
      <h2 className={s.rotuloDeGrupo}>{titulo}</h2>
      <ul className={s.grupo}>
        {marcas.map((m) => (
          <li key={pruebaDe(m)} className={s.dato} data-con-icono>
            <span className={s.icono} style={{ "--c": `var(--vol-${m.disciplina})` } as CSSProperties} aria-hidden>
              <Icon name={m.disciplina} />
            </span>
            <span className={s.datoTexto}>
              <b>
                {pruebaDe(m)}
                {m.nueva ? <span className={s.chip}>Nuevo</span> : null}
              </b>
              <small>
                {m.dia ? fechaConAno(m.dia) : "Sin fecha"}
                {m.disciplina === "carrera" ? `, a ${fmtRitmo(m.segundos, m.distanciaM)}/km` : ""}
              </small>
            </span>
            <span className={s.datoValor}>{valorDe(m)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

async function Marcas() {
  const { lectura } = await leerCurvas();
  if (!lectura.ok) return <AvisoDeCurvas lectura={lectura} />;

  const marcas = mejoresMarcas({ ...lectura.porPeriodo.todo, hoy: lectura.hoy, bici: true, carrera: true });
  if (marcas.length === 0) {
    return (
      <div className={s.detalle}>
        <CurvasAlDia lectura={lectura} />
        <div className={s.tarjeta}>
          <p className={s.vacio}>
            <b>Aún sin marcas</b>
            Aparecerán con tu primera carrera de 5 km o tu primera salida en bici con potencia.
          </p>
        </div>
      </div>
    );
  }
  // La que se lee sin tocar nada: la más reciente.
  const ultima = [...marcas].sort((a, b) => (b.dia ?? "").localeCompare(a.dia ?? ""))[0];

  return (
    <div className={s.detalle}>
      <CurvasAlDia lectura={lectura} />
      <div className={s.tarjeta}>
        <p className={s.cifra}>
          <b>{valorDe(ultima)}</b>
          <span>
            en {pruebaDe(ultima)}
            {ultima.disciplina === "ciclismo" ? " en bici" : ""}
          </span>
        </p>
        <p className={s.frase}>
          {ultima.nueva ? "Nuevo récord" : "Tu marca más reciente"}
          {ultima.dia ? `, del ${fechaConAno(ultima.dia)}` : ""}.
        </p>
      </div>
      <Lista titulo="Carrera" marcas={marcas.filter((m) => m.disciplina === "carrera")} />
      <Lista titulo="Bici" marcas={marcas.filter((m) => m.disciplina === "ciclismo")} />
    </div>
  );
}
