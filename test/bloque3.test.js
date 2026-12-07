import test from "node:test";
import assert from "node:assert/strict";

import { SONG_DB, cancionesActivas } from "../src/js/data/songs.js";
import { puedeSinFiltro, modoSinFiltroActivo } from "../src/js/edicion.js";
import { _reiniciarPremium, tieneCompra } from "../src/js/compras.js";
import { saveSetting } from "../src/js/settings.js";
import { state, resetState } from "../src/js/state.js";
import { pickWeightedWord, resetMatchTracking } from "../src/js/gameLogic.js";
import { searchSongs } from "../src/js/screens/verify.js";

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

test("Modo sin filtro es exclusivo de Premium (y copia personal/desarrollo; nunca en demo)", () => {
  _reiniciarPremium(false);
  assert.equal(puedeSinFiltro("demo"), false);
  assert.equal(puedeSinFiltro("completa"), false);
  assert.equal(puedeSinFiltro("personal"), true);
  assert.equal(puedeSinFiltro(""), true);

  _reiniciarPremium(true);
  assert.equal(tieneCompra("sinFiltro"), true);
  assert.equal(puedeSinFiltro("completa"), true);
  assert.equal(puedeSinFiltro("demo"), false, "la demo nunca tiene Modo sin filtro");
  _reiniciarPremium(false);
});

test("modoSinFiltroActivo está apagado por defecto y respeta edición + ajuste", () => {
  const st = memStorage();
  _reiniciarPremium(true);
  assert.equal(modoSinFiltroActivo("completa", st), false, "apagado por defecto");
  globalThis.document = { documentElement: { dataset: {} } };
  saveSetting({ sinFiltro: true }, st);
  assert.equal(modoSinFiltroActivo("completa", st), true);
  assert.equal(modoSinFiltroActivo("demo", st), false);
  _reiniciarPremium(false);
  assert.equal(modoSinFiltroActivo("completa", st), false, "sin Premium no se activa aunque el ajuste esté en true");
  assert.equal(modoSinFiltroActivo("personal", st), true);
  delete globalThis.document;
});

test("cancionesActivas separa las 200 base limpias de las 11 de Modo sin filtro", () => {
  const base = cancionesActivas(false);
  const todas = cancionesActivas(true);
  assert.equal(base.length, 200);
  assert.equal(todas.length, SONG_DB.length);
  assert.equal(todas.length - base.length, 11);
  assert.ok(base.every((s) => !s.sinFiltro));
});

test("searchSongs y pickWeightedWord excluyen canciones sin filtro cuando el modo está apagado", () => {
  resetState();
  resetMatchTracking();
  state.config.genres = ["reggaeton", "pop", "urbano", "bachata"];

  // Con Modo sin filtro apagado: "Provenza" y "Despechá" no aparecen
  assert.equal(searchSongs("Provenza", "provenza", false).length, 0);
  assert.equal(searchSongs("Despechá", "despechá", false).length, 0);
  // Con Modo sin filtro encendido: sí aparecen
  assert.equal(searchSongs("Provenza", "provenza", true).length, 1);
  assert.equal(searchSongs("Despechá", "despechá", true).length, 1);

  // En pickWeightedWord con apagado nunca sale "provenza" ni "yonaguni"
  state.config.genres = ["reggaeton"];
  for (let i = 0; i < 200; i++) {
    const w = pickWeightedWord(Math.random, false);
    assert.notEqual(w, "provenza");
    assert.notEqual(w, "yonaguni");
  }
});
