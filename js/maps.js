import { factions } from "../data/world.js";
import { balance } from "../data/balance.js";
import { shotChance } from "./combat.js";
import { cellKey, distance, lineOfSight, reachable } from "./pathfinding.js";
import { escape, clamp } from "./utils.js";
import { starField } from "./visuals.js";

const mapBox = { x: 82, y: 30, width: 756, height: 494 };
const mapStars = starField(220, 920, 580);
const point = system => `${system.x},${system.y}`;

export function galaxySvg(state, selected, route, camera, travelPoint) {
  const local = state.galaxy[state.location];
  const ship = travelPoint ?? local;
  const lines = state.galaxy.flatMap(system => system.links.filter(id => id > system.id).map(id => {
    const next = state.galaxy[id];
    return `<path d="M${point(system)}L${point(next)}"/>`;
  })).join("");
  const names = state.galaxy.map(system => {
    const faction = factions[system.faction];
    const active = system.id === selected;
    const here = system.id === local.id;
    return `<g class="star-node ${active ? "selected" : ""}" data-action="system" data-value="${system.id}" role="button" tabindex="0" aria-label="${escape(system.name)}" style="--star:${faction.color}">
      <title>${escape(system.name)} · ${faction.name} · риск ${system.danger}/5</title>
      <circle cx="${system.x}" cy="${system.y}" r="14" class="star-hit"/>
      <circle cx="${system.x}" cy="${system.y}" r="9" class="star-halo"/>
      <circle cx="${system.x}" cy="${system.y}" r="${active || here ? 4.5 : 3.2}" class="star-core"/>
      ${active ? `<circle cx="${system.x}" cy="${system.y}" r="14" class="star-ring"/>` : ""}
      <text x="${system.x + 10}" y="${system.y + 13}" class="star-label">${escape(system.name)}</text>
    </g>`;
  }).join("");
  return `<svg id="galaxy-map" class="galaxy-map" viewBox="${camera.x} ${camera.y} ${camera.width} ${camera.height}" aria-label="Интерактивная карта галактики">
    <defs>
      <pattern id="grid" width="31" height="31" patternUnits="userSpaceOnUse"><path d="M31 0H0V31" fill="none" stroke="#548caa" stroke-opacity=".14" stroke-width=".8"/></pattern>
      <radialGradient id="nebula"><stop stop-color="#1b4260" stop-opacity=".47"/><stop offset="1" stop-color="#0a1120" stop-opacity="0"/></radialGradient>
      <marker id="route-end" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="#6ff3dc"/></marker>
    </defs>
    <rect x="-2000" y="-2000" width="5000" height="5000" fill="#080f1c"/>
    <ellipse cx="470" cy="266" rx="390" ry="265" fill="url(#nebula)"/>
    <rect x="-2000" y="-2000" width="5000" height="5000" fill="url(#grid)"/>
    <g class="map-stars" fill="#a5d9f5">${mapStars}</g>
    <g class="orbits" fill="none"><ellipse cx="460" cy="270" rx="260" ry="179"/><ellipse cx="460" cy="270" rx="340" ry="231"/><path d="M90 270h745M460 40v462"/></g>
    <g class="hyperlanes">${lines}</g>
    ${route?.path.length > 1 ? `<polyline class="route-line" points="${route.path.map(id => point(state.galaxy[id])).join(" ")}" marker-end="url(#route-end)"/>` : ""}
    ${names}
    <g id="ship-marker" transform="translate(${ship.x} ${ship.y})" pointer-events="none">
      <path d="M0-15 9-6 0 3-9-6z" fill="#0c2532" stroke="#7cf6e1" stroke-width="1.2"/><path d="m0-12 4 7-4-1-4 1z" fill="#9dffeb"/>
    </g>
  </svg>`;
}

export const initialCamera = () => ({ ...mapBox });

export function bindGalaxy(svg, camera) {
  let drag;
  let suppressClick = false;
  function refresh() {
    svg.setAttribute("viewBox", `${camera.x} ${camera.y} ${camera.width} ${camera.height}`);
  }
  function position(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  svg.addEventListener("wheel", event => {
    event.preventDefault();
    const cursor = position(event);
    const width = clamp(camera.width * (event.deltaY < 0 ? .87 : 1.15), 260, 1450);
    const scale = width / camera.width;
    camera.x = cursor.x - (cursor.x - camera.x) * scale;
    camera.y = cursor.y - (cursor.y - camera.y) * scale;
    camera.width = width;
    camera.height *= scale;
    refresh();
  }, { passive: false });
  svg.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    drag = { x: event.clientX, y: event.clientY, inverse: svg.getScreenCTM().inverse(), left: camera.x, top: camera.y, active: false };
    suppressClick = false;
  });
  svg.addEventListener("pointermove", event => {
    if (!drag || (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5)) return;
    if (!drag.active) svg.setPointerCapture(event.pointerId);
    drag.active = true;
    suppressClick = true;
    svg.classList.add("dragging");
    camera.x = clamp(drag.left - (event.clientX - drag.x) * drag.inverse.a, -700, 1200);
    camera.y = clamp(drag.top - (event.clientY - drag.y) * drag.inverse.d, -600, 900);
    refresh();
  });
  function stop() {
    drag = undefined;
    svg.classList.remove("dragging");
  }
  svg.addEventListener("pointerup", stop);
  svg.addEventListener("pointercancel", stop);
  svg.addEventListener("pointerleave", () => { if (!drag?.active) stop(); });
  svg.addEventListener("click", event => {
    if (suppressClick) event.stopPropagation();
    suppressClick = false;
  });
}

const size = 32;
const center = cell => ({ x: cell.x * size + size / 2, y: cell.y * size + size / 2 });

export function battleSvg(battle, selected, mode, fx) {
  const units = new Map(battle.units.filter(unit => unit.hp > 0).map(unit => [cellKey(unit.x, unit.y), unit]));
  const canAct = selected && battle.turn === "crew" && !battle.result && selected.ap >= balance.costs[mode];
  const reachableCells = canAct && mode === "move" ? reachable(battle, selected) : new Map();
  const cells = Array.from({ length: balance.grid ** 2 }, (_, index) => {
    const x = index % balance.grid;
    const y = Math.floor(index / balance.grid);
    const terrain = battle.terrain[index] || "floor";
    const unit = units.get(index);
    const moveCost = reachableCells.get(index)?.cost;
    let targetChance = 0;
    let healable = false;
    if (canAct && unit) {
      if (mode === "fire" && unit.side === "enemy" && selected.ammo) targetChance = shotChance(battle, selected, unit);
      if (mode === "melee" && unit.side === "enemy" && distance(selected, unit) === 1) targetChance = 93;
      healable = mode === "heal" && selected.heal > 0 && unit.side === "crew" &&
        unit.hp < unit.maxHp && distance(selected, unit) <= 2 && lineOfSight(battle, selected, unit);
    }
    const label = unit ? `${unit.name}, ${unit.hp} ОЗ${targetChance ? " · попадание " + targetChance + "%" : ""}` :
      `Клетка ${x + 1}, ${y + 1}${moveCost ? " · " + moveCost + " ОД" : ""}`;
    const highlight = moveCost || healable ? "reachable" : targetChance ? "targetable" : "";
    return `<g class="cell ${terrain} ${highlight}" data-action="cell" data-value="${index}" ${unit || moveCost ? 'tabindex="0" role="button"' : ""} aria-label="${escape(label)}" transform="translate(${x * size} ${y * size})">
      <rect class="tile" width="32" height="32"/><title>${escape(label)}${terrain === "cover" ? " · укрытие" : terrain === "wall" ? " · стена" : terrain === "obstacle" ? " · препятствие" : ""}</title>
      ${terrain === "cover" ? '<path class="cover-mark" d="M4 13V4h9m6 24h9v-9M4 19v9h9m6-24h9v9"/>' : ""}
      ${terrain === "obstacle" ? '<path class="obstacle-mark" d="M6 6h20v20H6zM7 7l18 18m0-18L7 25"/>' : ""}
      ${unit ? `<g style="--unit:${unit.color}" class="unit ${unit.id === selected?.id ? "unit-selected" : ""}">
        <circle cx="16" cy="15" r="11"/><path d="${unit.side === "crew" ? "m16 8 6 7-6 6-6-6z" : "m16 8 7 11H9z"}"/>
        <rect x="5" y="27" width="22" height="2" fill="#060c16"/><rect x="5" y="27" width="${22 * unit.hp / unit.maxHp}" height="2" fill="currentColor"/>
      </g>` : ""}
    </g>`;
  }).join("");
  const origin = fx?.from && center(fx.from);
  const target = fx?.to && center(fx.to);
  const extent = balance.grid * size;
  return `<svg class="battle-map" viewBox="0 0 ${extent} ${extent}" aria-label="Тактическое поле ${balance.grid} на ${balance.grid} клеток">
    ${cells}
    ${origin && target ? `<path class="combat-trace" d="M${origin.x} ${origin.y}L${target.x} ${target.y}"/>` : ""}
    ${target && fx.label ? `<circle class="combat-hit" cx="${target.x}" cy="${target.y}" r="12"/><text class="damage-fx ${fx.kind}" x="${target.x}" y="${target.y - 7}">${escape(fx.label)}</text>` : ""}
  </svg>`;
}

export function travelAnimation(path, galaxy, svg, enabled) {
  if (!enabled || !svg) return Promise.resolve();
  const marker = svg.querySelector("#ship-marker");
  svg.classList.add("in-transit");
  return new Promise(resolve => {
    const duration = Math.min(3000, (path.length - 1) * balance.travelFrame);
    const start = performance.now();
    function draw(now) {
      const progress = clamp((now - start) / duration, 0, 1) * (path.length - 1);
      const index = Math.min(path.length - 2, Math.floor(progress));
      const from = galaxy[path[index]];
      const to = galaxy[path[index + 1]];
      const offset = progress - index;
      marker.setAttribute("transform", `translate(${from.x + (to.x - from.x) * offset} ${from.y + (to.y - from.y) * offset})`);
      if (progress === path.length - 1) {
        svg.classList.remove("in-transit");
        resolve();
      } else requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  });
}
