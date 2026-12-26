import Link from "next/link";

import { logoutAction } from "../(auth)/actions";
import { BotonSecundarioDeEntrar } from "@/components/entrar/campo-de-entrar";
import {
  BotoneraDeEntrar,
  MarcaDeEntrar,
  PantallaDeEntrar,
  TituloDeEntrar,
  botonPrincipalDeEntrar,
} from "@/components/entrar/pantalla-de-entrar";
import { buttonClassName } from "@/components/ui/button-clases";

/**
 * `/sin-vincular`: hay cuenta pero ningún atleta enlazado a ella. Con la
 * pantalla de Entrar (23-dic-2026): «Reintentar» de principal, porque es lo
 * que arregla el caso en cuanto el entrenador da el alta, y «Salir».
 */
export default function NotLinkedPage() {
  return (
    <PantallaDeEntrar>
      <MarcaDeEntrar />
      <TituloDeEntrar titulo="Cuenta sin vincular">
        Tu cuenta existe pero todavía no está vinculada a ningún atleta. Pide a tu entrenador que te dé de alta con
        este mismo correo y vuelve a intentarlo.
      </TituloDeEntrar>
      <BotoneraDeEntrar>
        <Link href="/" className={buttonClassName({ variant: "oro", size: "lg", className: botonPrincipalDeEntrar })}>
          Reintentar
        </Link>
        <form action={logoutAction}>
          <BotonSecundarioDeEntrar>Salir</BotonSecundarioDeEntrar>
        </form>
      </BotoneraDeEntrar>
    </PantallaDeEntrar>
  );
}
