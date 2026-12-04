import { balance } from "../data/balance.js";
import { factions, objects, sectors, stars } from "../data/world.js";
import { integer, pick, seeded } from "./utils.js";

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const centers = [[250, 147], [253, 397], [472, 250], [659, 140], [687, 405]];

export function generateGalaxy(seed) {
  const rng = seeded(seed);
  const owners = Object.keys(factions);
  const systems = [];
  for (let index = 0; index < balance.systems; index++) {
    const owner = index % owners.length;
    const [cx, cy] = centers[owner];
    let position;
    do {
      position = { x: cx + integer(rng, -123, 123), y: cy + integer(rng, -87, 87) };
    } while (systems.some(system => distance(position, system) < 33));
    systems.push({
      id: index, name: index === 0 ? "Эгида-Прайм" : sectors[index % sectors.length] + " " + ["", "I", "II", "III"][1 + Math.floor(index / sectors.length)],
      ...position, star: pick(rng, stars), faction: owners[owner], danger: index === 0 ? 1 : integer(rng, 1, 5),
      development: index === 0 ? 4 : integer(rng, 1, 5),
      objects: [...new Set([objects[1], pick(rng, objects), pick(rng, objects)])],
      links: [], contracts: []
    });
  }
  function connect(a, b) {
    if (a.links.includes(b.id)) return;
    a.links.push(b.id);
    b.links.push(a.id);
  }
  const connected = [systems[0]];
  const remaining = systems.slice(1);
  while (remaining.length) {
    let edge = { length: Infinity };
    for (const a of connected) for (const b of remaining) {
      const length = distance(a, b);
      if (length < edge.length) edge = { a, b, length };
    }
    connect(edge.a, edge.b);
    connected.push(edge.b);
    remaining.splice(remaining.indexOf(edge.b), 1);
  }
  for (const a of systems) {
    const nearest = systems.filter(b => b !== a).sort((b, c) => distance(a, b) - distance(a, c));
    for (const b of nearest.slice(0, 2)) connect(a, b);
  }
  for (const id of systems[0].links) systems[id].danger = Math.min(systems[id].danger, 2);
  return systems;
}

export function legCost(a, b) {
  const length = distance(a, b);
  return { fuel: Math.max(4, Math.ceil(length / 11)), days: Math.max(1, Math.ceil(length / 140)) };
}

export function routeTo(systems, start, end) {
  if (!systems[start] || !systems[end]) return null;
  const costs = new Map([[start, 0]]);
  const parents = new Map();
  const open = new Set(systems.map(system => system.id));
  while (open.size) {
    const current = [...open].sort((a, b) => (costs.get(a) ?? Infinity) - (costs.get(b) ?? Infinity))[0];
    if (!costs.has(current)) return null;
    if (current === end) break;
    open.delete(current);
    for (const next of systems[current].links) {
      if (!open.has(next)) continue;
      const fuel = costs.get(current) + legCost(systems[current], systems[next]).fuel;
      if (fuel >= (costs.get(next) ?? Infinity)) continue;
      costs.set(next, fuel);
      parents.set(next, current);
    }
  }
  const path = [end];
  while (path[0] !== start) path.unshift(parents.get(path[0]));
  const days = path.slice(1).reduce((total, id, index) => total + legCost(systems[path[index]], systems[id]).days, 0);
  return { path, days, fuel: costs.get(end) };
}
