/**
 * LA PUERTA DE SALUD del chat «Pregúntale a tu carrera» (auditoría legal
 * 29-nov, entrenos-online/docs/legal/preparar-carrera/AUDITORIA-2026-11.md
 * hallazgo A-2).
 *
 * Lo que escribe el atleta va tal cual a Claude (Anthropic, EE. UU.) y la
 * respuesta le llega sin que la vea su entrenador. Si la pregunta es de SALUD
 * (medicación, enfermedad, lesión, dolor, embarazo, síntomas, peso…):
 *   · no se manda a la IA: un dato de salud a un proveedor de IA pide una base
 *     del art. 9.2 RGPD que el chat no comprueba, y el diseño dice que a la IA
 *     de esta función no va nunca salud (REGISTRO §2.3);
 *   · no se contesta: un consejo de salud a la persona, sin que lo valide su
 *     entrenador ni un sanitario, es justo lo que el informe dice que no es
 *     (TEXTOS §4) y agrava la pregunta del dietista-nutricionista (AB-04).
 * Se responde con un texto fijo que lo manda a su entrenador
 * (`RESPUESTA_DE_SALUD`, `chat-modelo.ts`), y esos pares tampoco vuelven a la
 * IA como historial (`paresCerrados`).
 *
 * Es a propósito AMPLIA: si se equivoca, el atleta escribe a su entrenador;
 * si se queda corta, un dato de salud sale hacia EE. UU. Puro. Lo usan
 * `chat-turno.ts` y `chat-contexto.ts`.
 */

/** Minúsculas y sin tildes, para que «Lesión» y «lesion» sean lo mismo. */
const normal = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * Las raíces de un tema de salud, ya sin tildes. Una palabra suelta basta.
 * NO están, a propósito, las de lo que el informe sí da con cifras aprobadas
 * (hidratos, bebida, sodio en bandas, cafeína de las tomas, calor de la
 * previsión): eso lo contestan las herramientas.
 */
const TEMAS_DE_SALUD: readonly RegExp[] = [
  // medicación
  /\bmedic(?:amento|acion|ado|ar)/,
  /\bpastilla/,
  /\bfarmaco/,
  /\b(?:ibuprofeno|paracetamol|aspirina|antiinflamatori|diuretic|antihistaminic|antibiotic|corticoid|insulina|ventolin|inhalador)/,
  /\bsuplement/,
  // enfermedades y estados
  /\benferm/,
  /\bdiabet/,
  /\bhipertension|\btension (?:alta|baja)/,
  /\b(?:corazon|cardiac|arritmia|taquicardia|palpitacion)/,
  /\b(?:rinon|renal)\b/,
  /\bembaraz/,
  /\b(?:menstruacion|ciclo menstrual|tengo la regla|con la regla)/,
  /\balergi|\balergic/,
  /\bintoleran/,
  /\bceliac/,
  /\basma/,
  /\banemi/,
  /\b(?:anorexi|bulimi|trastorno)/,
  /\b(?:ansiedad|depresion)/,
  /\bgolpe de calor/,
  /\bhiponatremi/,
  // lesiones, dolor y síntomas
  /\blesi(?:on|ones|onad)/,
  /\bdolor|\bme duele|\bduele\b/,
  /\b(?:tendinitis|tendinopatia|fascitis|periostitis|esguince|rotura|fractura|contractura|sobrecarga)/,
  /\b(?:operacion|operado|operada|cirugia)/,
  /\b(?:nausea|vomit|diarrea|mareo|desmay|flato|calambre)/,
  // peso (por prudencia, dato de salud: AB-03)
  /\b(?:mi peso|perder peso|bajar de peso|adelgaz|engord|kilos de mas)/,
  // un peso escrito (VALIDACION-PESO §8.7): «peso 70 kg», «peso 65», «pesa unos 80», «70 kg», «kilos».
  // El chat no calcula con él: la cuenta con su peso la hace la calculadora del informe, en su
  // dispositivo. «g/kg» y «mg/kg» (la banda por kilo) no son un peso; «km» y «kilómetro», tampoco.
  /\bpes(?:o|a|as|amos|ando)\b\D{0,15}\d/,
  /(?<![/\w])kg\b/,
  /\d\s*kg\b/,
  /\bkilo(?:s|gramos?)?\b/,
  // «médico», «sanitario» y «salud» NO: «¿dónde está el puesto médico?» o «el
  // centro de salud más cerca» son logística (farmacias y urgencias salen de
  // OpenStreetMap) y tienen que seguir contestándose.
];

/**
 * LA PUERTA DE «LO QUE COMO» (VALIDACION-PLAN-COMIDAS C5): el reparto de la carga es una guía para
 * UNA carrera, sin seguimiento. Lo que pide ajustarla a lo que comió, contar lo que come o su
 * alimentación del día a día no se contesta (ni va a la IA): al entrenador y, para el día a día, a un
 * dietista-nutricionista (`RESPUESTA_DE_COMIDA`). Lo que pregunta por SU reparto («¿cuánto en la cena
 * del sábado?») sí lo contesta la herramienta de la carga.
 */
const SEGUIMIENTO_DE_LA_COMIDA: readonly RegExp[] = [
  /\b(?:he comido|comi|cene|desayune|me he comido|me comi)\b/,
  /\b(?:ajust|adapt|cambi|recalcul|corrig)\w* (?:la |mi |el |los |las )?(?:comida|comidas|carga|dieta|menu|plan de comidas|alimentacion|desayuno|cena)\b/,
  /\b(?:mi|una|la) (?:dieta|alimentacion)\b/,
  /\b(?:lo que|que|cuanto) (?:como|debo comer|tengo que comer|deberia comer) (?:normalmente|a diario|cada dia|al dia|el resto|entre semana|habitualmente|en general)\b/,
  /\b(?:dia a dia|diario de comidas|registro de comidas|contar (?:las )?calorias)\b/,
];

/** ¿Pide ajustar la comida a lo que comió o su alimentación diaria? Ni va a la IA ni se contesta. */
export function preguntaDeLoQueCome(texto: string): boolean {
  const t = normal(texto);
  return SEGUIMIENTO_DE_LA_COMIDA.some((r) => r.test(t));
}

/** ¿La pregunta es de salud? Entonces ni va a la IA ni se contesta: se manda al entrenador. */
export function preguntaDeSalud(texto: string): boolean {
  const t = normal(texto);
  return TEMAS_DE_SALUD.some((r) => r.test(t));
}
