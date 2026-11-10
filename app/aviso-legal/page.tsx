import type { Metadata } from "next";
import Link from "next/link";

import { MarcoLegal } from "@/components/legal/marco-legal";
import { Seccion } from "@/components/legal/seccion";
import {
  CONTACTO_DATOS as CONTACTO,
  DOMICILIO_TITULARES,
  NIF_TITULARES,
  OPERADOR_MARCA,
  RESPONSABLE_NOMBRE,
  TITULARES,
  porCompletar,
} from "@/lib/legal/titular";

/**
 * Aviso legal (LSSI art. 10) — PÚBLICO, sin sesión, como la política y los
 * términos; la ruta `/aviso-legal` de la app del entrenador redirige aquí.
 *
 * Nace de la auditoría del 10-nov-2026 (L-01 y anexo A.5 de
 * `entrenos-online/docs/legal/AUDITORIA-CUMPLIMIENTO-2026-11-10.md`): ninguna
 * de las dos apps decía quién presta el servicio con sus datos de
 * identificación. Los datos que no tenemos (NIF, domicilio) salen como
 * MARCADORES VISIBLES «[POR COMPLETAR: …]» desde `lib/legal/titular.ts`:
 * nunca se inventan. Mientras quede alguno, `avisoLegalCompleto()` es falso y
 * esta página no está lista para publicarse en serio.
 *
 * ⚖️ CLÁUSULAS QUE DEBE VALIDAR UN ABOGADO:
 *   A. Si el art. 10 LSSI aplica a un servicio gratuito y sin lucro de dos
 *      personas físicas (si se cobra o se publica en tiendas, aplica seguro).
 *   B. Si hacen falta más datos del art. 10.1 (registro, colegio profesional,
 *      códigos de conducta): hoy no aplican a personas físicas sin actividad
 *      regulada; el marcador de la sección 1 lo deja abierto.
 *   C. La cláusula de exclusión de responsabilidad por enlaces y contenidos
 *      de terceros (sección 4).
 */

export const metadata: Metadata = {
  title: "Aviso legal",
  description: "Quién presta Entrenos y Nexo y cómo contactar con sus titulares.",
};

const ACTUALIZADA = "10 de noviembre de 2026";

/** Versión del texto: cambiar una coma es una versión nueva. */
const VERSION_AVISO_LEGAL = "aviso-legal-2026-11-10.1";

const APARTADOS = [
  "Quién presta el servicio",
  "Qué es y para quién",
  "Uso y datos personales",
  "Contenidos y enlaces de terceros",
  "Propiedad intelectual y marcas",
] as const;

const enlace = "underline underline-offset-2";

export default function AvisoLegalPage() {
  return (
    <MarcoLegal
      titulo="Aviso legal"
      actualizada={ACTUALIZADA}
      version={VERSION_AVISO_LEGAL}
      apartados={APARTADOS}
    >
      {/* ⚖️ A y B — datos del art. 10.1 LSSI. */}
      <Seccion n={1} titulo={APARTADOS[0]}>
        <p>
          <strong>Entrenos</strong> (y su app del atleta, <strong>Nexo</strong>) es
          un servicio prestado por dos personas físicas que actúan con la marca{" "}
          <strong>{OPERADOR_MARCA}</strong>:
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          {TITULARES.map((t, i) => (
            <li key={t}>
              <strong>{t}</strong> — NIF: {NIF_TITULARES[i]}
            </li>
          ))}
        </ul>
        <p>
          Domicilio: {DOMICILIO_TITULARES}. Correo de contacto:{" "}
          <strong>{CONTACTO}</strong>.
        </p>
        <p>
          Inscripción en registros públicos, autorizaciones o colegios profesionales:{" "}
          {porCompletar("confirmar con el abogado que no aplica a los titulares")}.
        </p>
      </Seccion>

      <Seccion n={2} titulo={APARTADOS[1]}>
        <p>
          Es una plataforma de entrenamiento de triatlón{" "}
          <strong>gratuita y sin ánimo de lucro</strong>: nadie paga por usarla y no
          hay publicidad. Se presta por encargo del entrenador{" "}
          <strong>{RESPONSABLE_NOMBRE}</strong> para él y para los atletas a los que
          invita.
        </p>
      </Seccion>

      <Seccion n={3} titulo={APARTADOS[2]}>
        <p>
          Las condiciones de uso están en los{" "}
          <Link href="/terminos" className={enlace}>
            términos de uso
          </Link>
          . Del tratamiento de los datos personales de los atletas es responsable su
          entrenador, {RESPONSABLE_NOMBRE}, y los titulares los tratan por su
          encargo; todo ello, y cómo ejercer tus derechos, está en la{" "}
          <Link href="/privacidad" className={enlace}>
            política de privacidad
          </Link>
          .
        </p>
      </Seccion>

      {/* ⚖️ C — responsabilidad por terceros. */}
      <Seccion n={4} titulo={APARTADOS[3]}>
        <p>
          La plataforma enseña datos de terceros (mapas de OpenStreetMap, el tiempo
          de Open-Meteo, instalaciones y rutas de fuentes públicas) y enlaza a webs
          ajenas. Se citan con su fuente y su licencia, pero los titulares no
          responden de su exactitud ni del contenido de esas webs. Si ves algo que
          infringe derechos de alguien, escribe a <strong>{CONTACTO}</strong> y se
          retirará en cuanto se compruebe.
        </p>
      </Seccion>

      <Seccion n={5} titulo={APARTADOS[4]}>
        <p>
          El software de la plataforma y la marca {OPERADOR_MARCA} son de sus
          titulares. Los planes, sesiones y biblioteca son del entrenador. Los datos
          de cada atleta son suyos. Las demás marcas que se citan (por ejemplo,
          Garmin, intervals.icu o TrainingPeaks) son de sus dueños y se nombran solo
          para decir con qué se conecta la plataforma.
        </p>
      </Seccion>
    </MarcoLegal>
  );
}
