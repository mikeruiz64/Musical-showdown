import test from "node:test";
import assert from "node:assert/strict";

import { umbralDinamico, acumularVoz, UMBRAL_VOZ, UMBRAL_MAX, MARGEN_RUIDO } from "../src/js/microfono.js";
import { hayVibracion, vibrar, PATRONES } from "../src/js/haptica.js";
import {
  registrarPartida, leerHistorial, borrarHistorial, calcularRecords, MAX_HISTORIAL,
  guardarListaJugadores, leerListasJugadores, borrarListaJugadores, MAX_LISTAS,
} from "../src/js/historial.js";
import { saveSetting } from "../src/js/settings.js";

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

// ---------- Calibrado dinámico de ruido ambiente (microfono.js) ----------

test("umbralDinamico conserva UMBRAL_VOZ en silencio y sube con ruido ambiente sin pasar UMBRAL_MAX", () => {
  assert.equal(umbralDinamico([]), UMBRAL_VOZ);
  assert.equal(umbralDinamico([0.004, 0.005, 0.006]), UMBRAL_VOZ);
  const enFiesta = umbralDinamico([0.04, 0.05, 0.12]); // mediana 0.05 -> 0.05*1.6 + 0.025 = 0.105
  assert.ok(Math.abs(enFiesta - (0.05 * 1.6 + MARGEN_RUIDO)) < 1e-9);
  assert.equal(umbralDinamico([0.5, 0.6, 0.7]), UMBRAL_MAX);
  // Con umbral dinámico alto, un ruido de fondo moderado no suma voz
  assert.equal(acumularVoz(0, 0.07, 50, enFiesta), 0);
  assert.equal(acumularVoz(0, enFiesta + 0.01, 50, enFiesta), 50);
});

// ---------- Respuesta háptica (haptica.js) ----------

test("vibrar respeta soporte del dispositivo y el ajuste haptics", () => {
  const st = memStorage();
  const llamadas = [];
  const navCon = { vibrate: (p) => { llamadas.push(p); return true; } };
  const navSin = {};

  assert.equal(hayVibracion(navCon), true);
  assert.equal(hayVibracion(navSin), false);
  assert.equal(vibrar("pulsar", { nav: navSin, storage: st }), false);
  assert.equal(vibrar("acertar", { nav: navCon, storage: st }), true);
  assert.deepEqual(llamadas[0], PATRONES.acertar);

  // Al apagar "Vibración" en Ajustes no vuelve a vibrar (mock de document para applySettings)
  globalThis.document = { documentElement: { dataset: {} } };
  saveSetting({ haptics: false }, st);
  assert.equal(vibrar("pulsar", { nav: navCon, storage: st }), false);
  assert.equal(llamadas.length, 1);
  delete globalThis.document;
});

// ---------- Historial y récords (historial.js) ----------

test("registrarPartida guarda hasta MAX_HISTORIAL y calcularRecords obtiene máximos correctos", () => {
  const st = memStorage();
  assert.deepEqual(calcularRecords([]), { totalPartidas: 0, puntajeMaximo: null, masVictorias: null, topMvp: null });

  registrarPartida({ modo: "clasico", batalla: "individual", ganador: "Ana", puntos: 2000, participantes: 4, fecha: "2026-12-01" }, st);
  registrarPartida({ modo: "alternativo1", batalla: "grupal", ganador: "Equipo 1", puntos: 2500, mvps: ["Luis"], participantes: 2, fecha: "2026-12-02" }, st);
  registrarPartida({ modo: "clasico", batalla: "individual", ganador: "Ana", puntos: 2100, participantes: 3, fecha: "2026-12-03" }, st);

  const h = leerHistorial(st);
  assert.equal(h.length, 3);
  assert.equal(h[0].ganador, "Ana");

  const rec = calcularRecords(h);
  assert.equal(rec.totalPartidas, 3);
  assert.deepEqual(rec.puntajeMaximo, { nombre: "Equipo 1", puntos: 2500, modo: "alternativo1" });
  assert.deepEqual(rec.masVictorias, { nombre: "Ana", victorias: 2 });
  assert.deepEqual(rec.topMvp, { nombre: "Luis", veces: 1 });

  for (let i = 0; i < MAX_HISTORIAL + 5; i++) {
    registrarPartida({ ganador: `J${i}`, puntos: 1000 }, st);
  }
  assert.equal(leerHistorial(st).length, MAX_HISTORIAL);

  borrarHistorial(st);
  assert.equal(leerHistorial(st).length, 0);
});

// ---------- Listas rápidas de jugadores (historial.js) ----------

test("guardarListaJugadores valida mínimo 2 nombres, reemplaza por nombre y limita a MAX_LISTAS", () => {
  const st = memStorage();
  assert.equal(guardarListaJugadores("", ["Ana", "Beto"], st), null);
  assert.equal(guardarListaJugadores("Sola", ["Ana", "  ", "Ana"], st), null);

  guardarListaJugadores("Familia", ["Ana", "Luis", "Sofía"], st);
  guardarListaJugadores("familia", ["Ana", "Luis", "Sofía", "Mateo"], st); // reemplaza sin duplicar
  let listas = leerListasJugadores(st);
  assert.equal(listas.length, 1);
  assert.deepEqual(listas[0].jugadores, ["Ana", "Luis", "Sofía", "Mateo"]);

  for (let i = 0; i < MAX_LISTAS + 3; i++) {
    guardarListaJugadores(`Grupo ${i}`, ["A", "B"], st);
  }
  assert.equal(leerListasJugadores(st).length, MAX_LISTAS);

  borrarListaJugadores("grupo 0", st);
  listas = leerListasJugadores(st);
  assert.equal(listas.some((l) => l.nombre === "Grupo 0"), false);
});
