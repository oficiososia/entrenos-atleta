import { logoutAction } from "../(auth)/actions";
import { EnlaceDeEntrada } from "@/components/entrada/enlace-de-entrada";
import { MarcoDeEntrada, TarjetaDeEntrada, TituloDeEntrada } from "@/components/entrada/marco-de-entrada";
import { Button } from "@/components/ui/button";

/**
 * `/sin-vincular`: hay cuenta pero ningún atleta enlazado a ella. Con el marco
 * de entrada (cielo y vidrio, Amanecer 2-nov): «Reintentar» en oro, porque es
 * lo que arregla el caso en cuanto el entrenador da el alta, y «Salir».
 */
export default function NotLinkedPage() {
  return (
    <MarcoDeEntrada>
      <TituloDeEntrada titulo="Cuenta sin vincular" />
      <TarjetaDeEntrada>
        <p className="text-[length:var(--fs-5)] text-[color:var(--color-fg-muted)]">
          Tu cuenta existe pero todavía no está vinculada a ningún atleta. Pide a tu entrenador que te dé de alta con
          este mismo email y vuelve a intentarlo.
        </p>
        <div className="flex flex-col gap-3">
          <EnlaceDeEntrada href="/">Reintentar</EnlaceDeEntrada>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="lg" formAware className="w-full">
              Salir
            </Button>
          </form>
        </div>
      </TarjetaDeEntrada>
    </MarcoDeEntrada>
  );
}
