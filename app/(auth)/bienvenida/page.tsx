import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, MessageCircle, Watch } from "lucide-react";

import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
  botonSecundarioDeEntrar,
  estilosDeEntrar as styles,
} from "@/components/entrar/pantalla-de-entrar";
import { IR_AL_DETALLE } from "@/components/layout/transiciones";
import { buttonClassName } from "@/components/ui/button-clases";
import { marca } from "@/marcas";

export const metadata: Metadata = { title: "Bienvenida" };

/**
 * `/bienvenida` (23-dic-2026): la primera pantalla del boceto de Entrar. El
 * icono de la app, qué es en una frase, tres razones y las dos puertas:
 * «Iniciar sesión» y «Tengo un código de mi club».
 *
 * Es una pantalla NUEVA y solo enlaza: no decide nada. Quien llega sin sesión
 * a la app sigue yendo a `/login`, como siempre (`lib/auth.ts`); aquí se llega
 * con el «Volver» de `/login` y de `/alta`. Con sesión, el layout del grupo
 * manda a Hoy.
 */
const VALORES = [
  {
    color: "laton",
    Icono: CalendarDays,
    titulo: "Tu semana, ya planificada",
    texto: "Tu entrenador la ajusta a tus horas.",
  },
  {
    color: "noche",
    Icono: Watch,
    titulo: "Las sesiones, en tu reloj",
    texto: "Garmin, COROS, Wahoo o Suunto.",
  },
  {
    color: "azul",
    Icono: MessageCircle,
    titulo: "Tu entrenador, a un mensaje",
    texto: "Y tu grupo, en el mismo sitio.",
  },
] as const;

export default function BienvenidaPage() {
  return (
    <PantallaDeEntrar cielo>
      {/* El nombre va escrito debajo: el icono es decorativo. */}
      <MarcaDeEntrar grande etiqueta="" />
      <p className={styles.nombreDeMarca} translate="no">
        {marca.nombre}
      </p>
      <TituloDeEntrar grande titulo="Tus entrenos, con tu entrenador al lado.">
        Tu plan, cada sesión y el chat con tu entrenador, en tu móvil.
      </TituloDeEntrar>

      <ul className={styles.valores}>
        {VALORES.map(({ color, Icono, titulo, texto }) => (
          <li key={titulo}>
            <span className={styles.cuadro} data-color={color} aria-hidden>
              <Icono size={18} strokeWidth={2} />
            </span>
            <span>
              <b>{titulo}</b>
              {texto}
            </span>
          </li>
        ))}
      </ul>

      <BotoneraDeEntrar>
        <Link
          href="/login"
          transitionTypes={IR_AL_DETALLE}
          className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}
        >
          Iniciar sesión
        </Link>
        <Link href="/alta" transitionTypes={IR_AL_DETALLE} className={botonSecundarioDeEntrar}>
          Tengo un código de mi club
        </Link>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
