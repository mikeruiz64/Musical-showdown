import test from "node:test";
import assert from "node:assert/strict";

import { state, resetState } from "../src/js/state.js";
import { pickWeightedWord, resetMatchTracking } from "../src/js/gameLogic.js";
import {
  guardarPartida, cargarPartida, borrarPartidaGuardada,
  restaurarPartida, resumenPartida, VIGENCIA_PARTIDA_MS,
} from "../src/js/partidaGuardada.js";

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

test("guardarPartida guarda una partida en curso y limpia reloj/pausa/intro", () => {
  resetState();
  const st = memStorage();
  state.screen = "round-intro";
  state.config.mode = "clasico";
  state.config.players = ["Ana", "Beto"];
  state.scores = { Ana: 200, Beto: 100 };
  state.round.phase = "intro";
  state.round.paused = true;
  state.round.timerId = 99;
  state.round.word = "amor";

  assert.equal(guardarPartida(state, st, 1000), true);
  const cargada = cargarPartida(st, { edicion: "", ahora: 2000 });
  assert.ok(cargada);
  assert.equal(cargada.estado.screen, "round");
  assert.equal(cargada.estado.round.phase, "counting");
  assert.equal(cargada.estado.round.timerId, null);
  assert.equal(cargada.estado.round.paused, false);
  assert.deepEqual(cargada.estado.scores, { Ana: 200, Beto: 100 });
});

test("guardarPartida ignora pantallas fuera de partida (menu, config, results)", () => {
  resetState();
  const st = memStorage();
  for (const screen of ["menu", "config", "results"]) {
    state.screen = screen;
    assert.equal(guardarPartida(state, st, 1000), false);
  }
  assert.equal(cargarPartida(st, { edicion: "", ahora: 1500 }), null);
});

test("cargarPartida descarta partidas vencidas (> 24 h) o de modos bloqueados en la demo", () => {
  resetState();
  const st = memStorage();
  state.screen = "verify";
  state.config.mode = "alternativo1";
  state.scores = { Ana: 300, Beto: 0 };
  guardarPartida(state, st, 1000);

  // En la demo Alternativo 1 está bloqueado: no debe ofrecer continuar esa partida
  assert.equal(cargarPartida(st, { edicion: "demo", ahora: 2000 }), null);
  // En versión personal sí es válida
  assert.ok(cargarPartida(st, { edicion: "personal", ahora: 2000 }));
  // Pasadas 24 h se descarta sola
  assert.equal(cargarPartida(st, { edicion: "personal", ahora: 1000 + VIGENCIA_PARTIDA_MS + 1 }), null);
});

test("resumenPartida, restaurarPartida y borrarPartidaGuardada funcionan en Individual y Grupal", () => {
  resetState();
  const st = memStorage();
  state.screen = "round";
  state.config.mode = "clasico";
  state.config.battleType = "grupal";
  state.config.groupTerm = "equipo";
  state.groups = [{ players: ["A", "B"] }, { players: ["C", "D"] }];
  state.scores = { "Equipo 1": 500, "Equipo 2": 300 };
  guardarPartida(state, st, 1000);

  const guardada = cargarPartida(st, { edicion: "", ahora: 1500 });
  assert.equal(resumenPartida(guardada), "Clásico · 2 equipos");

  resetState();
  assert.equal(restaurarPartida(state, guardada), true);
  assert.equal(state.scores["Equipo 1"], 500);

  borrarPartidaGuardada(st);
  assert.equal(cargarPartida(st, { edicion: "", ahora: 1500 }), null);
});

test("pickWeightedWord no repite palabras en las últimas 8 rondas seguidas", () => {
  resetState();
  resetMatchTracking();
  state.config.genres = ["pop"];
  const historial = [];
  for (let i = 0; i < 40; i++) {
    const w = pickWeightedWord(() => (i % 2 === 0 ? 0.1 : 0.9));
    assert.ok(w, "siempre devuelve una palabra");
    const ultimas8 = historial.slice(-8);
    assert.equal(ultimas8.includes(w), false, `repitió "${w}" dentro de las últimas 8 rondas`);
    historial.push(w);
  }
});
