import { MapaDeLaCarrera } from "@/components/preparacion-carrera/mapa-de-la-carrera";
import { TarjetaDeEntrada } from "@/components/entrada/marco-de-entrada";
import {
  etiquetaDelPunto,
  fmtCaduca,
  type PaginaDelAnimador,
  type PasoParaAnimar,
} from "@/lib/preparacion-carrera/animadores";
import type { FotoDePortada } from "@/lib/preparacion-carrera/foto-de-portada";
import { fmtFecha } from "@/lib/preparacion-carrera/informe";
import {
  tituloDelPlano,
  type PlanoParaPintar,
} from "@/lib/preparacion-carrera/mapa/plano";
import { cn } from "@/lib/utils";

import s from "./pagina-del-animador.module.css";

/**
 * LA PÁGINA PARA QUIEN TE ANIMA (`app/animar/[ficha]`; F6): la cabecera con la foto
 * del sitio de la carrera (la de la guía), SU salida, la tabla «Por dónde pasa» (km y
 * hora estimada, del plan que aprobó su entrenador), el mapa del recorrido con los km
 * (el mismo `MapaDeLaCarrera` de siempre, sin tocarlo), la meta y los puntos de
 * encuentro, cómo llegar y el seguimiento oficial. Móvil primero.
 *
 * Sin nombre del atleta, ni salud, ni nada de su plan de comida: solo DÓNDE y CUÁNDO.
 * Los datos ya llegan filtrados (`paginaDelAnimador`).
 */
export function PaginaDelAnimador({
  p,
  mapas,
  foto,
}: {
  p: PaginaDelAnimador;
  mapas: readonly PlanoParaPintar[];
  foto: FotoDePortada | null;
}) {
  const recorrido = mapas.filter((m) => m.clave !== "salida_meta");
  const salidaMeta = mapas.find((m) => m.clave === "salida_meta") ?? null;
  const conHoras = p.pasos.some((x) => x.hora) || !!p.meta.paso?.hora;
  const filas: PasoParaAnimar[] = [
    ...p.pasos,
    ...(p.meta.paso ? [p.meta.paso] : []),
  ];

  return (
    <>
      <header
        className={cn(s.portada, !foto && s.sinFoto)}
        style={foto ? { backgroundImage: `url("${foto.src}")` } : undefined}
      >
        <div className={s.velo} aria-hidden="true" />
        <div className={s.arriba}>
          <span className={s.sello}>Para quien anima</span>
          {p.carrera.distancia ? (
            <span className={s.distancia}>{p.carrera.distancia}</span>
          ) : null}
        </div>
        <h1 className={s.titulo}>{p.carrera.nombre}</h1>
        <p className={s.meta}>
          {[
            p.carrera.fecha ? fmtFecha(p.carrera.fecha, false) : null,
            p.carrera.ciudad,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {foto ? (
          <p className={s.credito}>
            Foto: <a href={foto.origen_url}>{foto.autor}</a>,{" "}
            {foto.licencia_url ? (
              <a href={foto.licencia_url}>{foto.licencia}</a>
            ) : (
              foto.licencia
            )}
          </p>
        ) : null}
      </header>

      <TarjetaDeEntrada className={s.tarjeta}>
        <h2 className={s.rotulo}>Sale</h2>
        {p.salida.hora ? (
          <p className={s.horaGrande}>
            {p.salida.hora}
            {p.salida.oleada ? (
              <span className={s.oleada}>oleada {p.salida.oleada}</span>
            ) : null}
          </p>
        ) : (
          <p className={s.sinHora}>Hora de salida sin publicar</p>
        )}
        {p.salida.oleada &&
        p.salida.oficial &&
        p.salida.oficial !== p.salida.hora ? (
          <p className={s.nota}>
            La primera oleada sale a las {p.salida.oficial}.
          </p>
        ) : null}
        {p.salida.lugar ? <p className={s.lugar}>{p.salida.lugar}</p> : null}
      </TarjetaDeEntrada>

      {filas.length > 0 ? (
        <TarjetaDeEntrada className={s.tarjeta}>
          <h2 className={s.rotulo}>Por dónde pasa</h2>
          <table className={s.tabla}>
            <caption className={s.oculto}>
              Hora estimada de paso por cada punto del recorrido
            </caption>
            <thead>
              <tr>
                <th scope="col">Punto</th>
                <th scope="col">{conHoras ? "Hora" : "Desde su salida"}</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((x) => (
                <tr
                  key={`${x.tipo}-${x.km}`}
                  className={cn(
                    x.tipo === "media" && s.filaMedia,
                    x.tipo === "meta" && s.filaMeta,
                  )}
                >
                  <th scope="row">
                    <span className={s.punto}>
                      {x.tipo === "km" ? (
                        <span className={s.hito} aria-hidden="true">
                          {Math.round(x.km)}
                        </span>
                      ) : null}
                      {etiquetaDelPunto(x)}
                    </span>
                  </th>
                  <td>{(conHoras ? x.hora : x.desdeLaSalida) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.nota}>
            Estimado con su plan: puede pasar antes o después.
          </p>
        </TarjetaDeEntrada>
      ) : null}

      {recorrido.map((m) => (
        <TarjetaDeEntrada
          key={m.clave}
          className={cn(s.tarjeta, s.tarjetaMapa)}
        >
          <h2 className={s.rotulo}>
            {m.clave === "bici"
              ? "La bici"
              : p.triatlon
                ? "A pie"
                : "El recorrido"}
          </h2>
          <MapaDeLaCarrera
            plano={m}
            titulo={tituloDelPlano(m)}
            leyendaDePuestos={false}
          />
        </TarjetaDeEntrada>
      ))}

      {p.meta.paso?.hora ||
      p.meta.lugar ||
      p.encuentro.length > 0 ||
      salidaMeta ? (
        <TarjetaDeEntrada className={s.tarjeta}>
          <h2 className={s.rotulo}>Meta</h2>
          {p.meta.paso?.hora ? (
            <p className={s.horaGrande}>{p.meta.paso.hora}</p>
          ) : null}
          {p.meta.lugar ? <p className={s.lugar}>{p.meta.lugar}</p> : null}
          {p.encuentro.length > 0 ? (
            <>
              <h3 className={s.subrotulo}>Puntos de encuentro</h3>
              <ul className={s.encuentro}>
                {p.encuentro.map((e) => (
                  <li key={`${e.letra ?? ""}-${e.lugar}`}>
                    {e.letra ? (
                      <span className={s.letra}>{e.letra}</span>
                    ) : null}
                    <span>{e.lugar}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {salidaMeta ? (
            <MapaDeLaCarrera
              plano={salidaMeta}
              titulo={tituloDelPlano(salidaMeta)}
              leyendaDePuestos={false}
            />
          ) : null}
        </TarjetaDeEntrada>
      ) : null}

      {p.hechos.length > 0 || p.carrera.web ? (
        <TarjetaDeEntrada className={s.tarjeta}>
          <h2 className={s.rotulo}>Para llegar y seguirle</h2>
          {p.hechos.length > 0 ? (
            <ul className={s.hechos}>
              {p.hechos.map((h) => (
                <li key={h.texto}>
                  {h.texto}{" "}
                  <a
                    href={h.url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className={s.fuente}
                  >
                    Fuente
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {p.carrera.web ? (
            <a
              href={p.carrera.web}
              rel="noopener noreferrer"
              target="_blank"
              className={s.oficial}
            >
              Web oficial de la carrera
              <span className={s.oficialNota}>
                Si hay seguimiento en directo, está ahí
              </span>
            </a>
          ) : null}
        </TarjetaDeEntrada>
      ) : null}

      <p className={s.pie}>
        Enlace creado por quien corre. Deja de funcionar el{" "}
        {fmtCaduca(p.caduca)}. <span className={s.marca}>Nexo</span>
      </p>
    </>
  );
}
