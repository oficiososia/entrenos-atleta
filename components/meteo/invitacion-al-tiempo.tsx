"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudSun, LocateFixed } from "lucide-react";

import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-clases";
import { guardarDesdeMiUbicacion } from "./sitios-actions";

import { AvisoDelTiempo } from "./aviso-del-tiempo";
import { guardarPreferencia, pedirPosicion } from "./ubicacion-del-dispositivo";
import styles from "./tiempo.module.css";

/**
 * LA INVITACIÓN AL TIEMPO — sin localidad guardada, UNA en cada pantalla
 * (en «Hoy», en el sitio de «El tiempo» de la sesión o, si ese día no hay,
 * en el de «Próximos días»; en el detalle del día y en `/tiempo`).
 *
 * «Usar mi ubicación» pide el GPS (aquí sí: lo ha tocado el atleta), lo GUARDA
 * como su primer sitio, el principal (`guardarDesdeMiUbicacion`, la misma
 * action de Ajustes y de «El tiempo»: el municipio con `municipioDe`), deja activado «usar mi
 * ubicación» en este dispositivo (`ubicacion-del-dispositivo.ts`) y refresca:
 * desde ahí el tiempo sale en todas partes. Si el GPS se deniega o falla, lo
 * dice en la tarjeta y queda «Elegir localidad».
 */
export function InvitacionAlTiempo() {
  const router = useRouter();
  const [fallo, setFallo] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [guardando, empezar] = useTransition();

  const usarMiUbicacion = async () => {
    setFallo(null);
    setBuscando(true);
    const posicion = await pedirPosicion();
    if (!posicion) {
      setBuscando(false);
      setFallo("No se ha podido usar tu ubicación. Elige tu localidad.");
      return;
    }
    empezar(async () => {
      const r = await guardarDesdeMiUbicacion(posicion);
      setBuscando(false);
      if (!r.ok) {
        setFallo(r.motivo);
        return;
      }
      guardarPreferencia(true);
      router.refresh();
    });
  };

  return (
    <AvisoDelTiempo
      icono={CloudSun}
      titulo="El tiempo de tus entrenos"
      detalle="Lluvia por horas y la mejor hora para salir"
      acciones={
        <>
          <Button variant="oro" size="lg" onClick={usarMiUbicacion} loading={buscando || guardando}>
            {!(buscando || guardando) && <LocateFixed className="size-4" aria-hidden />}
            Usar mi ubicación
          </Button>
          <Link href="/ajustes/tiempo" className={buttonClassName({ variant: "outline", size: "lg" })}>
            Elegir localidad
          </Link>
        </>
      }
      pie={
        fallo ? (
          <p role="alert" className={styles.avisoFallo}>
            {fallo}
          </p>
        ) : null
      }
    />
  );
}
