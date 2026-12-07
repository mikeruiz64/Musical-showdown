/**
 * Escuchar si alguien canta (usuario, 12-10-2026; ver voz.js). Solo mide el
 * volumen de lo que entra por el micrófono: no graba, no guarda ni manda el
 * sonido a ningún lado, y no se escucha por los parlantes.
 * Solo se usa dentro de funciones: se puede importar desde Node (pruebas).
 */

/** Volumen mínimo base (0 a 1) desde el que se considera voz, y cuánto tiempo seguido tiene que durar. */
export const UMBRAL_VOZ = 0.04;
export const VOZ_MINIMA_MS = 250;
/** Calibrado dinámico de ruido ambiente: los primeros 150 ms miden el ruido base del lugar. */
export const CALIBRADO_MS = 150;
export const MARGEN_RUIDO = 0.025;
export const UMBRAL_MAX = 0.22;

let contexto = null;

/** Volumen de un pedazo de sonido (raíz cuadrática media de las muestras). */
export function volumenDe(muestras) {
  let suma = 0;
  for (const m of muestras) suma += m * m;
  return muestras.length ? Math.sqrt(suma / muestras.length) : 0;
}

/**
 * Calcula un umbral adaptado al ruido ambiente a partir de las primeras lecturas:
 * en silencio queda en UMBRAL_VOZ; en una fiesta con ruido de fondo sube lo
 * necesario para no dispararse solo, sin superar UMBRAL_MAX.
 */
export function umbralDinamico(lecturasBase = []) {
  if (!lecturasBase.length) return UMBRAL_VOZ;
  const ordenadas = [...lecturasBase].sort((a, b) => a - b);
  const mediana = ordenadas[Math.floor(ordenadas.length / 2)];
  return Math.min(UMBRAL_MAX, Math.max(UMBRAL_VOZ, mediana * 1.6 + MARGEN_RUIDO));
}

/**
 * Cuenta la voz que se va oyendo: suma el tiempo con volumen alto y, en el
 * silencio, va restando la mitad (así un ruido corto no cuenta como voz).
 * Devuelve el acumulado nuevo.
 */
export function acumularVoz(acumulado, volumen, pasoMs, umbral = UMBRAL_VOZ) {
  return volumen >= umbral ? acumulado + pasoMs : Math.max(0, acumulado - pasoMs / 2);
}

/**
 * Escucha durante `segundos` (desde que el micrófono está listo). Resuelve con
 * "voz" apenas oye a alguien, "silencio" si no oye nada y "sin-microfono" si no
 * hay micrófono o no se dio el permiso. `cancelado()` corta antes.
 */
export async function escucharVoz(segundos = 3, cancelado = () => false) {
  let flujo;
  try {
    flujo = await window.navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    return "sin-microfono";
  }
  try {
    contexto ??= new window.AudioContext();
    if (contexto.state === "suspended") await contexto.resume().catch(() => {});
    const fuente = contexto.createMediaStreamSource(flujo);
    const analizador = contexto.createAnalyser();
    analizador.fftSize = 1024;
    fuente.connect(analizador); // no se conecta a los parlantes
    const muestras = new Float32Array(analizador.fftSize);
    const PASO = 50;
    const pasosCalibrado = Math.max(1, Math.round(CALIBRADO_MS / PASO));
    const fin = Date.now() + segundos * 1000;
    const base = [];
    let umbral = UMBRAL_VOZ;
    let acumulado = 0;
    const resultado = await new Promise((resolve) => {
      const mirar = () => {
        if (cancelado()) { resolve("cancelado"); return; }
        analizador.getFloatTimeDomainData(muestras);
        const vol = volumenDe(muestras);
        if (base.length < pasosCalibrado) {
          base.push(vol);
          if (base.length === pasosCalibrado) umbral = umbralDinamico(base);
        } else {
          acumulado = acumularVoz(acumulado, vol, PASO, umbral);
          if (acumulado >= VOZ_MINIMA_MS) { resolve("voz"); return; }
        }
        if (Date.now() >= fin) { resolve("silencio"); return; }
        setTimeout(mirar, PASO);
      };
      mirar();
    });
    fuente.disconnect();
    return resultado;
  } catch {
    return "sin-microfono";
  } finally {
    flujo.getTracks().forEach((t) => t.stop());
  }
}
