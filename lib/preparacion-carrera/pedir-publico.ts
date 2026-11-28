/**
 * PEDIR EL INFORME DESDE LA PÁGINA PÚBLICA, de principio a fin (lo que hace la
 * acción `pedirInformePublico` de `app/preparar/acciones.ts`, que solo pone la
 * configuración, las cabeceras y la dirección, y redirige):
 *   1. la barrera propia: campo trampa y hora firmada (`anti-bots.ts`). Un bot
 *      sale como si hubiera ido bien y no toca nada; una página abierta más de
 *      2 h pide recargar;
 *   2. el proveedor (BotID en Vercel). Un bot, igual que arriba; si el
 *      proveedor falla, un error (no se finge un envío);
 *   3. la IP del cliente (sin IP no se pide nada) y lo que se escribió;
 *   4. `solicitarInformePublico` (la base pone los topes en cascada, S-01);
 *   5. el correo: la confirmación si es nueva; si YA LA TENÍA CONFIRMADA
 *      («ya_pedida»), la MISMA pantalla y su enlace personal a SU correo
 *      (S-03: la pantalla no dice si ese correo ya pidió).
 * Diseño: entrenos-online/docs/specs/preparar-carrera/SEGURIDAD-FORMULARIO.md.
 * NO registra el formulario, el correo ni las fichas (G-01).
 */
import "server-only";

import type { ComprobadorDeBots } from "./anti-bots";
import { pareceUnBot } from "./anti-bots";
import { correoDeConfirmacion, correoDeEntrega, type DatosDelCorreo, type EnviadorDeCorreo } from "./correo";
import { respuestasDelFormulario } from "./formulario";
import { correoValido, normalizarCorreo, type TramoDeEdad } from "./modelo";
import { nuevaFichaDelEnlace, registrarEnvio, type ConfiguracionPublica } from "./pagina-publica";
import { huellaDeIp, ipDeLaPeticion, solicitarInformePublico, type RpcDelFormulario } from "./solicitud-publica";

/** «Mira tu correo»: adonde va todo lo que salió bien (o lo parece). */
export const ENVIADO = "/preparar/enviado";

export const MENSAJES_DEL_FORMULARIO: Record<string, string> = {
  apagado: "Esta página no está disponible ahora mismo.",
  demasiadas: "Demasiadas peticiones. Vuelve a intentarlo más tarde.",
  email_no_valido: "Escribe un correo válido.",
  carrera_no_disponible: "Esa carrera ya no está disponible.",
  sin_consentimiento: "Marca la casilla para pedir el informe.",
  datos_no_validos: "Revisa las respuestas.",
  caducado: "La página lleva demasiado rato abierta. Recárgala y vuelve a enviar el formulario.",
  error: "No se ha podido enviar. Vuelve a intentarlo en un rato.",
};

const TRAMOS: readonly TramoDeEdad[] = ["18_o_mas", "14_a_17", "menos_de_14"];

/** Los datos comunes de los correos del servicio (URL absolutas desde `base`). */
export function datosDelCorreo(c: ConfiguracionPublica, base: string, para: string, carrera: string, clave: string, ficha: string | null): DatosDelCorreo {
  return {
    para,
    carrera,
    responsable: c.responsable,
    contacto: c.contacto,
    paginaUrl: `${base}/preparar/${clave}`,
    privacidadUrl: `${base}/privacidad#preparar-carrera`,
    enlacePersonalUrl: ficha ? `${base}/preparar/mis-datos/${ficha}` : null,
  };
}

export interface DependenciasDePedir {
  config: ConfiguracionPublica;
  cliente: RpcDelFormulario;
  cabeceras: Headers;
  /** La dirección pública de Nexo (`https://…`, sin barra final). */
  base: string;
  ahoraMs: number;
  enviador: EnviadorDeCorreo;
  comprobador: ComprobadorDeBots;
  /** La carrera visible del catálogo por su clave, o null. */
  leerCarrera(clave: string): Promise<{ id: string; nombre: string; clave: string } | null>;
  /** Para el interruptor del servidor (por defecto, `process.env`). */
  env?: Record<string, string | undefined>;
}

export type SalidaDePedir = { ir: string } | { error: string };

export async function atenderPeticionPublica(d: DependenciasDePedir, f: FormData): Promise<SalidaDePedir> {
  const { config: c } = d;
  const clave = String(f.get("clave") ?? "");

  // 1. La barrera propia.
  const motivo = pareceUnBot(f, d.ahoraMs, c.secreto, clave);
  if (motivo === "caducado") return { error: MENSAJES_DEL_FORMULARIO.caducado! };
  if (motivo) return { ir: ENVIADO };

  // 3 (antes que el proveedor, que gasta). Sin IP no hay límites: no se pide nada.
  const ip = ipDeLaPeticion(d.cabeceras);
  if (!ip) return { error: MENSAJES_DEL_FORMULARIO.error! };

  // 2. El proveedor.
  const bots = await d.comprobador.comprobar({ ficha: (f.get("cf-turnstile-response") as string | null) ?? null, ipHuella: huellaDeIp(ip, c.secreto) });
  if (bots.fallo) return { error: MENSAJES_DEL_FORMULARIO.error! };
  if (!bots.ok) return { ir: ENVIADO };

  // 3. Lo que se escribió.
  const tramo = String(f.get("tramo_edad") ?? "") as TramoDeEdad;
  if (!TRAMOS.includes(tramo)) return { error: "Dinos tu tramo de edad." };
  if (tramo === "menos_de_14") return { error: "Con menos de 14 años no podemos preparar el informe desde aquí." };
  const { respuestas } = respuestasDelFormulario(f);
  if (!respuestas) return { error: MENSAJES_DEL_FORMULARIO.datos_no_validos! };
  const email = normalizarCorreo(String(f.get("email") ?? ""));
  if (!correoValido(email)) return { error: MENSAJES_DEL_FORMULARIO.email_no_valido! };
  const carrera = await d.leerCarrera(clave);
  if (!carrera) return { error: MENSAJES_DEL_FORMULARIO.carrera_no_disponible! };

  // 4. La base.
  const comerciales = tramo === "18_o_mas" ? f.get("acepta_comerciales") === "si" : null;
  const r = await solicitarInformePublico(
    d.cliente,
    c.secreto,
    ip,
    {
      entrenador: c.entrenador,
      responsable: c.responsable,
      email,
      catalogoId: carrera.id,
      tramoEdad: tramo,
      actualizarD7: f.get("actualizar_d7") === "si",
      respuestas,
      aceptaCondiciones: f.get("acepta_condiciones") === "si",
      aceptaComerciales: comerciales,
    },
    d.env,
  );

  // 5. El correo.
  if (r.resultado === "ok") {
    const confirmar = `${d.base}/preparar/confirmar/${r.fichaConfirmacion}`;
    const correo = correoDeConfirmacion(datosDelCorreo(c, d.base, email, carrera.nombre, carrera.clave, null), confirmar, comerciales ? `${confirmar}?solo=informe` : null);
    const envio = await d.enviador.enviar(correo);
    if (envio.enviado) await registrarEnvio(d.cliente, c.secreto, "confirmacion", r.peticionId);
    return { ir: ENVIADO };
  }
  if (r.resultado === "ya_pedida") {
    // Solo con correo de verdad: cambiar la ficha sin mandarla le dejaría sin enlace.
    if (d.enviador.real) {
      const nueva = await nuevaFichaDelEnlace(d.cliente, c.secreto, r.peticionId);
      if (nueva) {
        const datos = datosDelCorreo(c, d.base, email, carrera.nombre, carrera.clave, nueva);
        const envio = await d.enviador.enviar(correoDeEntrega(datos, `${d.base}/preparar/informe/${nueva}`, null, null));
        if (envio.enviado) await registrarEnvio(d.cliente, c.secreto, "entrega", r.peticionId);
      }
    }
    return { ir: ENVIADO };
  }
  return { error: MENSAJES_DEL_FORMULARIO[r.resultado] ?? MENSAJES_DEL_FORMULARIO.error! };
}
