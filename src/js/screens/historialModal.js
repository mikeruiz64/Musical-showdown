/**
 * Panel "Historial y récords" (Bloque 2): muestra los récords locales del grupo
 * y las últimas partidas terminadas en este dispositivo, con opción de borrar.
 */
import { el, escapeHtml } from "../utils.js";
import { ICONS } from "../icons.js";
import { openSheet } from "./sheet.js";
import { showConfirm } from "./modals.js";
import { leerHistorial, calcularRecords, borrarHistorial } from "../historial.js";
import { modeName } from "./config/modes.js";
import { formatPoints } from "../scoring.js";
import { fechaRelativa } from "../avisos.js";

function construirContenido() {
  const historial = leerHistorial();
  if (!historial.length) {
    return el(`<div class="home-empty">
      <div class="home-empty-icon">${ICONS.history(44)}</div>
      <p>Todavía no hay partidas guardadas.</p>
      <p class="home-empty-note">Cuando terminen una partida, aquí verán los récords del grupo y el historial de ganadores.</p>
    </div>`);
  }
  const rec = calcularRecords(historial);
  const body = el(`<div class="historial-panel">
    <div class="records-grid">
      <article class="record-card">
        <span class="record-label">Partidas</span>
        <strong class="record-val">${rec.totalPartidas}</strong>
      </article>
      ${rec.puntajeMaximo ? `<article class="record-card">
        <span class="record-label">Puntaje récord</span>
        <strong class="record-val">${formatPoints(rec.puntajeMaximo.puntos)} pts</strong>
        <span class="record-sub">${escapeHtml(rec.puntajeMaximo.nombre)}</span>
      </article>` : ""}
      ${rec.masVictorias ? `<article class="record-card">
        <span class="record-label">Más victorias</span>
        <strong class="record-val">${escapeHtml(rec.masVictorias.nombre)}</strong>
        <span class="record-sub">${rec.masVictorias.victorias} ${rec.masVictorias.victorias === 1 ? "victoria" : "victorias"}</span>
      </article>` : ""}
      ${rec.topMvp ? `<article class="record-card">
        <span class="record-label">Top MVP</span>
        <strong class="record-val">${escapeHtml(rec.topMvp.nombre)}</strong>
        <span class="record-sub">${rec.topMvp.veces} ${rec.topMvp.veces === 1 ? "vez" : "veces"}</span>
      </article>` : ""}
    </div>
    <p class="home-settings-group">Últimas partidas</p>
    <div class="history-list">
      ${historial.map((p) => `<article class="history-item">
        <div class="history-main">
          <strong>🏆 ${escapeHtml(p.ganador)}</strong>
          <span class="history-pts">${formatPoints(p.puntos)} pts</span>
        </div>
        <p class="history-meta">${modeName(p.modo)} · ${p.batalla === "grupal" ? "Grupal" : "Individual"} · ${escapeHtml(fechaRelativa(p.fecha))}${p.mvps?.length ? ` · ⭐ MVP: ${p.mvps.map(escapeHtml).join(", ")}` : ""}</p>
      </article>`).join("")}
    </div>
    <button type="button" class="avisos-borrar" id="btn-borrar-historial">🗑 Borrar historial</button>
  </div>`);

  body.querySelector("#btn-borrar-historial").onclick = () => showConfirm({
    title: "¿Borrar el historial y los récords?",
    message: "Se eliminarán las partidas guardadas en este dispositivo.",
    yesText: "Sí, borrar",
    noText: "No",
    onYes: () => {
      borrarHistorial();
      body.replaceWith(construirContenido());
    },
  });
  return body;
}

export function abrirHistorial() {
  openSheet({ title: "Historial y récords", body: construirContenido() });
}
