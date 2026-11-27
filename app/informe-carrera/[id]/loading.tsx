import s from "@/components/preparacion-carrera/preparar-carrera.module.css";

/** Mientras llega el informe: el fondo del papel. */
export default function Loading() {
  return <div className={s.fondoDelInforme} aria-busy="true" />;
}
