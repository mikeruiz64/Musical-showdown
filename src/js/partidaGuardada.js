/**
 * Auto-guardado de la partida en curso en el dispositivo: si en Android el
 * sistema cierra la app en segundo plano (por ejemplo, al abrir YouTube desde
 * "Buscar canción") o se recarga la página en la web, el inicio ofrece
 * "Continuar partida" con los puntajes, emparejamientos y relevos intactos.
 * Sin efectos secundarios al importar: se puede probar desde Node.
 */
import { modoBloqueado, modoOculto } from "./edicion.js";
import { EDICION } from "./version.js";
import { modeName } from "./screens/config/modes.js";

const STORAGE_KEY = "musical-showdown:partida-en-curso";
/** Vigencia máxima de una partida guardada (24 horas). */
export const VIGENCIA_PARTIDA_MS = 24 * 60 * 60 * 1000;
/** Pantallas que representan una partida en curso recuperable. */
export const PANTALLAS_EN_CURSO = ["round", "round-intro", "verify", "round-result", "round-result-incorrect"];

/** Guarda una copia serializable del estado actual si hay una partida en curso. */
export function guardarPartida(estado, storage = globalThis.localStorage, ahora = Date.now()) {
  if (!estado || !PANTALLAS_EN_CURSO.includes(estado.screen)) return false;
  try {
    const copia = JSON.parse(JSON.stringify(estado));
    if (copia.round) {
      copia.round.timerId = null;
      copia.round.paused = false;
      copia.round.escuchando = false;
      // Si se cerró durante la cuenta inicial, al volver entra directo a la ronda
      if (copia.screen === "round-intro") copia.screen = "round";
      if (copia.screen === "round" && copia.round.phase === "intro") copia.round.phase = "counting";
    }
    copia.verify = { query: "", results: [], selectedSong: null };
    storage?.setItem(STORAGE_KEY, JSON.stringify({ guardadoEn: ahora, estado: copia }));
    return true;
  } catch {
    return false;
  }
}

/** Lee la partida guardada si existe, sigue vigente y es compatible con esta edición. */
export function cargarPartida(storage = globalThis.localStorage, { edicion = EDICION, ahora = Date.now() } = {}) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const datos = JSON.parse(raw);
    const s = datos?.estado;
    if (!s || !PANTALLAS_EN_CURSO.includes(s.screen) || !s.config || !s.round || !s.scores) return null;
    if (typeof datos.guardadoEn === "number" && ahora - datos.guardadoEn > VIGENCIA_PARTIDA_MS) {
      borrarPartidaGuardada(storage);
      return null;
    }
    if (modoBloqueado(s.config.mode, edicion) || modoOculto(s.config.mode, edicion)) return null;
    return datos;
  } catch {
    return null;
  }
}

/** Borra la partida guardada (al terminar con ganador, salir o descartarla). */
export function borrarPartidaGuardada(storage = globalThis.localStorage) {
  try { storage?.removeItem(STORAGE_KEY); } catch { /* sin almacenamiento */ }
}

/** Vuelca el estado guardado sobre `destino` listo para renderizar. */
export function restaurarPartida(destino, guardada) {
  if (!guardada?.estado) return false;
  const copia = JSON.parse(JSON.stringify(guardada.estado));
  if (copia.round) {
    copia.round.timerId = null;
    copia.round.paused = false;
    copia.round.escuchando = false;
  }
  Object.assign(destino, copia);
  return true;
}

/** Subtítulo breve para el botón "Continuar partida" del inicio. */
export function resumenPartida(guardada) {
  const s = guardada?.estado;
  if (!s?.config) return "";
  const modo = modeName(s.config.mode);
  if (s.config.battleType === "grupal" && Array.isArray(s.groups) && s.groups.length) {
    const termino = s.config.groupTerm === "grupo" ? "grupos" : "equipos";
    return `${modo} · ${s.groups.length} ${termino}`;
  }
  const cant = Object.keys(s.scores || {}).length || (s.config.players || []).filter(Boolean).length;
  return `${modo} · ${cant} jugadores`;
}
