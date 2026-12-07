/**
 * Respuesta háptica (vibración) en el celular: convierte los botones de la
 * ronda y el control vinculado en pulsadores físicos, con aviso suave en los
 * últimos 5 s del reloj y al marcar Correcta / Incorrecta. Se apaga desde
 * Ajustes ("Vibración: Sí / No"). Sin efectos al importar (apto para Node).
 */
import { loadSettings } from "./settings.js";

export const PATRONES = {
  pulsar: 35,
  acertar: [35, 45, 70],
  fallar: [65, 40, 65],
  urgente: 20,
  finTiempo: [90, 50, 120],
};

/** ¿Este dispositivo soporta vibración? (celulares Android / navegadores móviles; en PC suele ser false). */
export function hayVibracion(nav = typeof navigator !== "undefined" ? navigator : null) {
  return Boolean(nav && typeof nav.vibrate === "function");
}

/** Dispara una vibración breve si está disponible y activada en Ajustes. */
export function vibrar(tipo, { nav = typeof navigator !== "undefined" ? navigator : null, storage } = {}) {
  if (!hayVibracion(nav)) return false;
  if (!loadSettings(storage).haptics) return false;
  try {
    return Boolean(nav.vibrate(PATRONES[tipo] ?? 25));
  } catch {
    return false;
  }
}
