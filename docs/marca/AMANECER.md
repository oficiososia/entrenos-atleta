# Nexo · Amanecer: plan por fases (APROBADO 2-nov, empezar por la fase 0)

Dirección elegida por el usuario el 2-nov: **Amanecer**, con los colores de Nexo (crema `#f7f5f0`, azul noche `#121a26`, latón `#b08a4a`) y **Hoy en el centro de la barra, más grande** (la N de Nexo).
Bocetos: https://claude.ai/artifact/HrcooVnLheB3NEvFwjmGmG (el HTML de los bocetos está en `diseno/amanecer-bocetos.html`).

Cada fase: móvil primero a 390 px, después iPad 1366×1024 y 1024×1366 sin hover, claro y oscuro, reduced-motion, contraste AA, sin `tabular-nums`. Comprobada en pantalla por rondas, commit y push al cerrarla. Lo viejo se retira en el mismo paso (`git grep`).

## Fase 0: tokens (un solo sitio, `app/globals.css`) — HECHA 2-nov
- Cielo (`--cielo`, `--sol`), vidrio (`--vidrio`, `--vidrio-borde`), oro (`--oro`, `--oro-tx`), meta, medalla y coach como tokens nuevos, en claro y oscuro.
- Radios de tarjeta a 26 px y escala de display (32 / 40 px, peso 800–900).
- El cielo de «El tiempo» (otra sesión) debe usar ESTOS tokens: un concepto, un sitio. Hay que coordinarlo con esa sesión antes de tocar nada.
- Revisar con `git grep` los colores sueltos que queden fuera de los tokens.

## Fase 1: barra de abajo
- Orden Calendario · Grupo · **Hoy** · Analítica · Ajustes; Hoy como botón de 64 px con la N, en latón cuando estás en Hoy y con un aro que respira.
- Depende de la pestaña Grupo (rama `claude/grupo-social`), así que va después de su merge.
- La barra lateral de escritorio y de iPad no cambia de orden.

## Fase 2: Hoy
- Cielo, saludo grande, tarjeta de la sesión con el perfil por zonas, «Hecho» con sello y confeti, anillo de la semana, insignia nueva, Borja y el grupo.

## Fase 3: detalle del entreno
- Hero de vidrio, nota del entrenador, los pasos, la mejor hora, el esfuerzo del 1 al 10, quién del grupo entrena hoy.

## Fase 4: Calendario
- Tira de días, lista de la semana con la raya de disciplina, la semana pasada con lo cumplido.

## Fase 5: Coach y Grupo
- El chat sobre el cielo, con burbujas de vidrio y las tuyas en azul noche (o latón de noche). Meta común, tablón, feed con aplausos y vitrina de insignias.

## Fase 6: Analítica y el resto
- Forma, horas por semana y marcas. Después Ajustes, Zonas, Actividades, Objetivos y Dónde entrenar, para que no quede ninguna pantalla con el estilo viejo.

## Decisiones del usuario (2-nov)
- Dirección: Amanecer, tirada a los colores de Nexo; Hoy en el centro de la barra, más grande.
- Celebración MEDIA: sello y confeti dorado al marcar una sesión hecha y al ganar una insignia; el anillo de la semana se llena. Nada más.
- Conexión: Borja y el grupo en Hoy y en el detalle del entreno (último mensaje de Borja, su nota en la sesión, quién del grupo entrena hoy).
- Logo N y latón se quedan: el latón es el acento del sistema nuevo.
