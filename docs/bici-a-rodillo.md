# De la bici en la calle a la bici en rodillo

Encargo del 21-dic-2026. El atleta podrá elegir «Hacerlo en rodillo» en una sesión de bici, y más adelante el entrenador podrá dejarlo por defecto. Aquí están las reglas con las que el entreno de la calle se convierte en uno de rodillo, cada una con su fuente. El código que las aplica es `lib/workouts/bici-a-rodillo.ts`, y las cifras discutibles son constantes con nombre en `REGLAS_DEL_RODILLO`.

Los artículos con DOI se comprobaron en PubMed.

Cada regla lleva una de estas tres marcas:

- **[E] Evidencia**: un estudio publicado o el dato medido de una plataforma.
- **[C] Consenso**: la práctica documentada de entrenadores y plataformas (Coggan/Allen, TrainerRoad, Zwift, CTS), sin un estudio que la mida.
- **[D] Decisión nuestra**: razonable y coherente con lo anterior, pero la cifra la elegimos nosotros. **Estas son las que tiene que aprobar el entrenador.**

## 0. De qué partimos

- La sesión ya es un árbol de pasos (`WorkoutStructure`, `lib/workouts/structure.ts`): `interval`, `rest`, `ramp` y `repeat`, con zona Z1–Z8 y a veces un % del umbral. La conversión trabaja sobre ese árbol. No vuelve a leer el texto del entrenador; solo mira sus notas (`executionNotes`, `note`, `modifier`) para saber si hay cuesta, bajada o grupo.
- Las zonas son las 8 de Nexo (Cejuela-Anta y Esteve-Lanao, 2011, Tabla 2; `lib/zones.ts`). En bici son % de la potencia umbral: Z1 60–73 %, **Z2 73–78 % (VT1)**, Z3 78–98 %, **Z4 98–102 % (VT2)**, Z5 102–123 %, **Z6 123–129 % (PAM)**, Z7 129–150 % y Z8 150–200 %. La conversión **no cambia nunca la zona de un paso**. Como mucho, mueve el objetivo dentro de su propia banda (§2.4).
- La carga se mide como la mide ya la app: TSS = Σ duración · IF² / 36, con el IF del centro de la banda de cada zona (`ifDeLaZona`, `estimatePlannedTss` en `lib/actividades/metrics.ts`). Es la definición de Coggan (Allen y Coggan, *Training and Racing with a Power Meter*, 3.ª ed., 2019). **[E/C]**

## 1. Por qué una hora de rodillo no es una hora de calle

En la calle hay tramos sin pedalear: bajadas, curvas, cruces, semáforos y ruedas. En rodillo se pedalea todo el tiempo y sin viento que refresque.

- **[E] Cuánto se va sin pedalear.** TrainerRoad midió los datos de sus usuarios en salidas de 90′ o más con potenciómetro y sin entreno estructurado. Los de menos de 2,5 W/kg estuvieron el **18,4 %** del tiempo a 0 W, y los de más de 5 W/kg el **10,5 %** ([TrainerRoad, cómo hacer Z2 en la calle](https://www.trainerroad.com/blog/how-to-ride-zone-2-outside-what-the-fastest-riders-do-differently/)). Un caso de triatleta da el 14,5 % en 2 h 40 ([CTS/TrainRight](https://trainright.com/triathlon-training-stop-coasting-to-shave-minutes-off-your-bike-split/)).
- **[C] Lo que hacen los entrenadores.** CTS recorta los entrenos de interior un **20 %** frente a los de la calle ([foro TrainerRoad, resumen](https://www.trainerroad.com/forum/t/valuing-time-on-trainer-vs-riding-outside/68502)). La regla del «1,5×» (1 h de rodillo = 1 h 30 de calle) circula mucho, pero nadie la mide, y en llano sin paradas la equivalencia es casi 1:1 ([foro TrainerRoad](https://www.trainerroad.com/forum/t/trainer-time-tss-be-outdoor-time-tss/20322)). **Rechazamos el 1,5× fijo.**

## 2. Duración y carga

### 2.1 Se iguala el trabajo, no se aplica un porcentaje fijo

- **Regla.** Un tramo continuo de rodaje (Z1–Z2, y también un `interval` sin zona) de **más de** `TRAMO_LARGO_S` (20′) dura en rodillo `t · (1 − f)`, donde `f` es la fracción sin pedalear de su terreno. Las series, los descansos marcados y los tramos cortos no se tocan, porque en la calle también se hacen pedaleando.
- **Por qué esto iguala kJ y TSS a la vez.** En la calle, el trabajo del tramo es P·t·(1−f), porque los segundos a 0 W no suman. En rodillo se mantiene la misma zona (la misma P) durante t·(1−f). Salen los mismos kJ. Y como la zona es la misma, el IF también, así que sale el mismo TSS de pedaleo. **[E/C]**
- **[D] Cuánto vale `f` (`FRACCION_SIN_PEDALEAR`).** Llano 0,10, mixto 0,15 y montaña 0,20. Es la horquilla medida por TrainerRoad (10,5–18,4 %) estirada un poco hacia arriba en montaña, por las bajadas largas. El terreno se saca de las notas de la sesión: «puerto», «cuesta», «subida» o «bajada» es montaña; «llano» es llano; y si no dice nada, mixto.

Ejemplo: `120' continuo Z2` dura **1 h 42** en rodillo (×0,85), con el mismo trabajo en Z2. `180' continuo Z2` daría 2 h 33 y choca con el techo (§2.2).

### 2.2 Techo para los rodajes largos

- **[C]** En interior, las plataformas casi nunca programan rodajes de más de 2–3 h. El calor, el sillín y la monotonía hacen que la sesión se abandone o se haga peor. Ver §3.1 y §4.4.
- **[D] `TECHO_RODILLO_S` = 2 h 30.** Si, después de quitar lo que no se pedalea, la sesión pasa de 2 h 30, se recortan los tramos de rodaje (de la última hacia atrás) hasta caber. Las series, el calentamiento corto y la vuelta a la calma no se tocan.

### 2.3 Lo que se pierde se dice

- **[D]** Si el techo recorta, la sesión se queda en menos trabajo que en la calle, y eso se le dice al atleta en el resumen («el 86 % del trabajo de la calle»). No se inventa una serie para rellenar lo que falta.

### 2.4 Subir dentro de la zona, sin cambiar de zona

- **[D] `SUBIR_DENTRO_DE_LA_ZONA` = sí.** Cuando el techo recorta, el rodaje se hace en la **mitad alta de su misma banda**: Z2 al 75,5–78 % y Z1 al 66,5–73 %. Así se recupera parte del TSS (en Z1, hasta un 20 % más por minuto). Nunca se pasa del borde de la zona. Z2 es el umbral aeróbico (VT1), y subir de zona cambiaría el estímulo: un rodaje de Z2 no se vuelve un tempo de Z3. Esto respeta el reparto de intensidades del entrenador ([Seiler, 2010](https://doi.org/10.1123/ijspp.5.3.276)).

## 3. Intensidad

### 3.1 Potencia en rodillo: el calor y el FTP de interior

- **[E] Con el mismo esfuerzo, en rodillo sale menos potencia.** Con la misma percepción de esfuerzo en 40 km, la potencia fue de 208 W en la calle frente a 163 W en el laboratorio, con la piel más caliente dentro (33,0 frente a 31,4 °C) y el mismo RPE ([Mieras et al., 2014](https://doi.org/10.1519/JSC.0000000000000384)).
- **[E] El aire es lo que más cuenta.** Pedaleando 2 h en calor, sin aire (0–10 km/h) se acumula más calor, sube la temperatura y el RPE es más alto. Con 33 km/h de aire de cara eso desaparece ([Saunders et al., 2005](https://doi.org/10.1111/j.1365-201X.2004.01400.x)).
- **[C]** Muchos ciclistas tienen el FTP de interior entre un 5 y un 12 % por debajo del de la calle. La recomendación más extendida es **usar el FTP de interior en el rodillo**, en vez de un factor de conversión ([TrainerRoad, FTP interior y exterior](https://trainerroad.com/blog/indoor-ftp-vs-outdoor-ftp-why-they-feel-different-but-arent), [TrainRight](https://trainright.com/are-ftp-and-power-training-zones-different-for-outdoor-and-indoor-cycling/), [Roadman](https://roadmancycling.com/answers/indoor-vs-outdoor-ftp)).
- **[D] `AJUSTE_POTENCIA_RODILLO` = 1,00.** No se tocan los % del umbral. Si el atleta tiene un FTP medido en rodillo, sus vatios salen de ese FTP (es su umbral, no un cambio de la sesión). A todos se les dice que pongan un ventilador de cara. La constante existe por si el entrenador prefiere, por ejemplo, un −3 %: se aplica a los % y la zona no cambia.

### 3.2 Sin potenciómetro: pulso, con su deriva

- **[E] Deriva cardiaca.** Con esfuerzo constante, el pulso sube y el volumen sistólico baja a partir de unos 10′, y más con calor. Esa subida refleja una **intensidad relativa mayor**, porque baja el VO2max ([Wingo, Ganio y Cureton, 2012](https://doi.org/10.1097/JES.0b013e31824c43af); [Wingo y Cureton, 2006](https://pubmed.ncbi.nlm.nih.gov/16856352/)). Por eso, en rodillo y sin potencia, **se manda el pulso**. Si el pulso sube, se baja el esfuerzo para no salirse de la zona. **[E]**
- **[E] El pulso llega tarde.** En los esfuerzos cortos tarda 2–3′ en estabilizarse, así que no sirve para series de menos de 3′ ([Achten y Jeukendrup, 2003](https://doi.org/10.2165/00007256-200333070-00004)).
- **Regla.** Sin potencia (ni potenciómetro ni rodillo inteligente que la mida), los pasos de **3′ o más** (`PASO_MIN_PULSO_S`) pasan a pulso en la misma zona. Los más cortos, y todos los de Z7–Z8, van **por sensación** de su zona. A los rodajes largos se les añade un aviso de deriva. **[E/D]**
- **Con potencia**, en los rodajes largos el aviso es el contrario: si el pulso pasa del techo de la zona, se bajan unos vatios (la misma lógica de Wingo). **[E/D]**

### 3.3 Las 8 zonas

- Ningún paso cambia de zona. Z1–Z2 solo cambian de duración (§2). Z3–Z6 se quedan como están (series de umbral, VO2 y supraumbral: duración, zona y recuperación iguales). Z7–Z8 y los «al 100 %» o «all out» son sprints (§4.3). **[D, coherente con Cejuela]**

## 4. Estructura

### 4.1 Terreno variable: cuestas y puertos son series en su zona

- La cuesta («cuesta 5–7 %», «subiendo puerto») se convierte en un intervalo en la misma zona y con la misma duración. **[C]**
- **[E] La cadencia de la cuesta.** En subida, los profesionales pedalean a unas 70 rpm, frente a unas 90 en llano ([Lucía, Hoyos y Chicharro, 2001](https://doi.org/10.1097/00005768-200108000-00018)). **[D] `CADENCIA_DE_CUESTA` = «70–80 rpm».** La cuesta conserva su carácter de fuerza con la cadencia, no con la pendiente, que no todos los rodillos tienen.
- **La bajada es la recuperación.** El descanso «bajada», sin medida, se convierte en una recuperación en Z1 que dura lo mismo que el esfuerzo de antes, entre 1′ y 5′ (`RECUPERACION_DE_BAJADA_*`). **[D]** En la calle esa bajada dura lo que dure. En rodillo hace falta un número, y no puede ser un descanso sin pedalear.
- **[D]** Si las notas dicen que se sube un puerto y el `repeat` no tiene descanso (por ejemplo, `6x8' PZ4, subiendo puerto`), se le **añade** esa recuperación de bajada. Sin ella, serían 48′ seguidos de Z4, que no es lo que escribió el entrenador.
- **[D]** Los tramos medidos en metros pasan a tiempo con las velocidades típicas de `lib/donde-hacerlo/sesion.ts`: 14 km/h en subida y la de cada zona en llano. Se marcan como estimados.

### 4.2 Por sensaciones o en texto libre

- **[D]** Si la sesión no tiene estructura y su texto o su título hablan de intensidad (Z3 o más, «series», «tempo», «fuerte», «umbral»…), **no se convierte**, porque inventaríamos la sesión. Se le dice al atleta: «Esta sesión va por sensaciones. Pregúntale a tu entrenador cómo hacerla en rodillo».
- **[D]** Si no tiene estructura pero sí una duración planificada y no habla de intensidad (`2h por sensaciones`, `rodaje`), se le da una estructura de rodaje: 10′ de Z1 para empezar, el cuerpo en Z1 (o en Z2 si el texto dice Z2) con variedad (§4.4) y 5′ suaves al final. Se aplica lo que no se pedalea (terreno mixto) y el techo. Se marca como «estructura propuesta».

### 4.3 Sprints, fuerza y cadencia baja

- **[C] Sprints (Z7, Z8, «al 100 %», «all out»).** Se mantienen con la misma duración y la misma recuperación, pero **sin ERG**, en modo nivel o pendiente. En ERG el rodillo sujeta los vatios y no deja hacer un esfuerzo máximo, y la inercia del volante no es la de la bici ([Cyclingnews, cuándo quitar el ERG](https://www.cyclingnews.com/features/erg-mode-explained-what-is-it-how-should-you-train-with-it-and-when-should-you-turn-it-off); [Zwift, SIM o ERG](https://www.zwift.com/video/how-to-cycling/sim-vs-erg)). Se añade al `modifier`.
- **[C] Fuerza a cadencia baja** (las notas dicen «fuerza», «cadencia baja» o rpm ≤ 60). Se conserva tal cual. En ERG, a cadencia baja el rodillo sube el par solo, que es justo el estímulo.
- **«De pie» y «sentado»** se conservan.

### 4.4 Rodajes largos sin monotonía

- **[C]** Los entrenos de resistencia de interior de TrainerRoad y Zwift meten cambios de cadencia y ratos de pie. Así se rompe la monotonía y se alivia la presión del sillín, que en rodillo no se mueve.
- **[D] `VARIEDAD_EN_RODAJES`.** Un tramo de rodaje de **40′ o más** en rodillo se parte en bloques de 10′ (`BLOQUE_DE_VARIEDAD_S`). Cada bloque son 9′ en su zona y 1′ en la **misma zona** con un cambio: cadencia alta (100–110 rpm) o de pie, alternando. La duración y la zona no cambian, así que el TSS tampoco.
- Si el entrenador ya metió cadencia en la sesión («cadencia», «rpm»), no se añade nada: se respeta la suya.

### 4.5 Calentamiento y vuelta a la calma

- Se conservan. Un calentamiento o una vuelta a la calma de hasta 20′ no se acorta. Si son tramos largos de Z1, se tratan como rodaje (§2.1). **[D]**

## 5. Cuándo no se convierte

**[D]** No se convierte, y se le dice al atleta por qué, cuando la sesión es:

| Caso | Se detecta por | Lo que lee el atleta |
|---|---|---|
| Técnica de calle | «técnica de bajada/descenso/curvas/conducción», «descenso técnico», «trazar» | «Es una sesión de técnica en la calle: en rodillo no se entrena. Si no puedes salir, habla con tu entrenador.» |
| Salida en grupo | «grupeta», «salida en grupo», «en grupo», «con el club», «a rueda», «drafting» | «Es una salida en grupo: lo que se entrena es ir en grupo. En rodillo sería otra sesión: pregúntale a tu entrenador.» |
| Simulación de carrera con bajadas | «simulación/simulacro» con «bajada/descenso» | «Es una simulación de carrera con bajadas: en rodillo se pierde lo que se ensaya.» |
| Fuera de carretera | «BTT», «MTB», «gravel» | «Es una sesión fuera de carretera: no se pasa a rodillo.» |
| Por sensaciones con intensidad | §4.2 | «Esta sesión va por sensaciones: pregúntale a tu entrenador cómo hacerla en rodillo.» |
| Nada que convertir | sin estructura ni duración | «No hay pasos que pasar a rodillo.» |

## 6. Encadenados (brick)

- **[D]** En Nexo, un encadenado es una bici seguida de una carrera el mismo día (`tramosDeTransicion`, `lib/previsualizacion/previsualizacion.ts`). Solo se convierte la bici y **la carrera no se toca**: ni duración, ni zonas, ni orden. Al atleta se le dice que deje las zapatillas junto al rodillo para que la transición sea igual de corta.

## 7. Lo que ve el atleta

Una o dos líneas, por ejemplo:

- `2 h en calle → 1 h 42 en rodillo, mismo trabajo en Z2.`
- `3 h en calle → 2 h 30 en rodillo (el techo): mismo trabajo, con la Z2 en su parte alta.`
- `3 h 28 en calle → 2 h 30 en rodillo (el techo): el 88 % del trabajo, con la Z2 en su parte alta.`
- `48′ en calle → 1 h 18 en rodillo: las mismas series y 5′ suaves en lugar de cada bajada.` (`6x8’ PZ4, subiendo puerto`)
- `8′ + bajadas en calle → 16′ en rodillo: las mismas series y 2′ suaves en lugar de cada bajada.` (`4x2’ progresivo PZ5 a PZ6 cuesta 5-7% r= bajada`)

## 8. Lo que tiene que aprobar el entrenador

| Constante | Valor | Qué decide |
|---|---|---|
| `FRACCION_SIN_PEDALEAR` | llano 0,10 · mixto 0,15 · montaña 0,20 | Cuánto se acorta un rodaje |
| `TRAMO_LARGO_S` | 20′ | Desde qué duración se acorta un tramo de rodaje |
| `TECHO_RODILLO_S` | 2 h 30 | El máximo de una sesión en rodillo |
| `SUBIR_DENTRO_DE_LA_ZONA` | sí | Con techo, el rodaje en la mitad alta de su zona |
| `AJUSTE_POTENCIA_RODILLO` | 1,00 | Si se bajan los % en rodillo (ahora no) |
| `PASO_MIN_PULSO_S` | 3′ | Sin potencia, desde qué duración se va por pulso |
| `RECUPERACION_DE_BAJADA_*` | igual al esfuerzo, entre 1′ y 5′ | Cuánto dura la «bajada» en rodillo |
| `CADENCIA_DE_CUESTA` | 70–80 rpm | Cómo se hace una cuesta en llano |
| `VARIEDAD_EN_RODAJES` / `BLOQUE_DE_VARIEDAD_S` / `RODAJE_CON_VARIEDAD_DESDE_S` | sí · 10′ · 40′ | Cambios de cadencia o de pie en los rodajes |
| Lista de §5 | — | Qué sesiones no se convierten |
