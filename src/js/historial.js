/**
 * Historial de partidas, récords locales del grupo y listas rápidas de
 * jugadores (Bloque 2). Todo se guarda solo en el dispositivo (localStorage),
 * sin cuentas ni servidor. Sin efectos al importar: apto para Node (pruebas).
 */

const KEY_HISTORIAL = "musical-showdown:historial";
const KEY_LISTAS = "musical-showdown:listas-jugadores";

export const MAX_HISTORIAL = 20;
export const MAX_LISTAS = 6;
export const MAX_NOMBRE_LISTA = 20;

function leerJson(clave, porDefecto, storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(clave);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : porDefecto;
  } catch {
    return porDefecto;
  }
}

function guardarJson(clave, valor, storage = globalThis.localStorage) {
  try {
    storage?.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

// ---------- Historial y récords ----------

/** Últimas partidas terminadas (la más reciente primero). */
export function leerHistorial(storage = globalThis.localStorage) {
  return leerJson(KEY_HISTORIAL, [], storage);
}

/** Agrega una partida terminada al historial (conserva como mucho MAX_HISTORIAL). */
export function registrarPartida(entrada, storage = globalThis.localStorage) {
  if (!entrada?.ganador) return leerHistorial(storage);
  const limpia = {
    fecha: entrada.fecha || new Date().toISOString().slice(0, 10),
    modo: entrada.modo || "clasico",
    batalla: entrada.batalla || "individual",
    ganador: String(entrada.ganador).trim(),
    puntos: Number(entrada.puntos) || 0,
    mvps: Array.isArray(entrada.mvps) ? entrada.mvps.filter(Boolean) : [],
    participantes: Number(entrada.participantes) || 2,
  };
  const next = [limpia, ...leerHistorial(storage)].slice(0, MAX_HISTORIAL);
  guardarJson(KEY_HISTORIAL, next, storage);
  return next;
}

/** Borra todo el historial local de partidas. */
export function borrarHistorial(storage = globalThis.localStorage) {
  try { storage?.removeItem(KEY_HISTORIAL); } catch { /* sin almacenamiento */ }
}

/** Calcula los récords acumulados del historial (función pura). */
export function calcularRecords(historial = []) {
  if (!historial.length) {
    return { totalPartidas: 0, puntajeMaximo: null, masVictorias: null, topMvp: null };
  }
  let puntajeMaximo = null;
  const victorias = new Map();
  const mvps = new Map();

  for (const p of historial) {
    if (!puntajeMaximo || p.puntos > puntajeMaximo.puntos) {
      puntajeMaximo = { nombre: p.ganador, puntos: p.puntos, modo: p.modo };
    }
    victorias.set(p.ganador, (victorias.get(p.ganador) || 0) + 1);
    for (const m of p.mvps || []) {
      mvps.set(m, (mvps.get(m) || 0) + 1);
    }
  }
  const mayor = (mapa) => {
    let best = null;
    for (const [nombre, cuenta] of mapa.entries()) {
      if (!best || cuenta > best.cuenta) best = { nombre, cuenta };
    }
    return best;
  };
  const v = mayor(victorias);
  const m = mayor(mvps);
  return {
    totalPartidas: historial.length,
    puntajeMaximo,
    masVictorias: v ? { nombre: v.nombre, victorias: v.cuenta } : null,
    topMvp: m ? { nombre: m.nombre, veces: m.cuenta } : null,
  };
}

// ---------- Listas rápidas de jugadores ("Familia", "Amigos"…) ----------

/** Listas de jugadores guardadas en el dispositivo: [{ nombre, jugadores }]. */
export function leerListasJugadores(storage = globalThis.localStorage) {
  return leerJson(KEY_LISTAS, [], storage)
    .filter((l) => l && typeof l.nombre === "string" && Array.isArray(l.jugadores) && l.jugadores.length >= 2);
}

/** Guarda o actualiza una lista de jugadores (mínimo 2 nombres únicos; máximo MAX_LISTAS). */
export function guardarListaJugadores(nombre, jugadores, storage = globalThis.localStorage) {
  const titulo = String(nombre || "").trim().replace(/\s+/g, " ").slice(0, MAX_NOMBRE_LISTA);
  const limpios = [...new Set((jugadores || []).map((j) => String(j || "").trim().replace(/\s+/g, " ")).filter(Boolean))];
  if (!titulo || limpios.length < 2) return null;
  const actuales = leerListasJugadores(storage).filter((l) => l.nombre.toLowerCase() !== titulo.toLowerCase());
  const next = [{ nombre: titulo, jugadores: limpios }, ...actuales].slice(0, MAX_LISTAS);
  guardarJson(KEY_LISTAS, next, storage);
  return next;
}

/** Elimina una lista guardada por su nombre. */
export function borrarListaJugadores(nombre, storage = globalThis.localStorage) {
  const objetivo = String(nombre || "").trim().toLowerCase();
  const next = leerListasJugadores(storage).filter((l) => l.nombre.toLowerCase() !== objetivo);
  guardarJson(KEY_LISTAS, next, storage);
  return next;
}
