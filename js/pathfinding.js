import { balance } from "../data/balance.js";

export const cellKey = (x, y) => y * balance.grid + x;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function reachable(battle, unit, limit = unit.ap) {
  const start = cellKey(unit.x, unit.y);
  const nodes = new Map([[start, { x: unit.x, y: unit.y, cost: 0, parent: null }]]);
  const blocked = new Set(battle.units.filter(other => other !== unit && other.hp > 0).map(other => cellKey(other.x, other.y)));
  const queue = [nodes.get(start)];
  for (const node of queue) {
    if (node.cost >= limit) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = node.x + dx;
      const y = node.y + dy;
      const key = cellKey(x, y);
      if (x < 0 || x >= balance.grid || y < 0 || y >= balance.grid || nodes.has(key) || blocked.has(key)) continue;
      if (["wall", "obstacle"].includes(battle.terrain[key])) continue;
      const next = { x, y, cost: node.cost + 1, parent: cellKey(node.x, node.y) };
      nodes.set(key, next);
      queue.push(next);
    }
  }
  return nodes;
}

export function lineOfSight(battle, from, to) {
  let x = from.x;
  let y = from.y;
  const dx = to.x - x;
  const dy = to.y - y;
  const width = Math.abs(dx);
  const height = Math.abs(dy);
  const stepX = Math.sign(dx);
  const stepY = Math.sign(dy);
  const blocked = (cx, cy) => ["wall", "obstacle"].includes(battle.terrain[cellKey(cx, cy)]);
  let crossedX = 0;
  let crossedY = 0;
  while (x !== to.x || y !== to.y) {
    const vertical = (1 + 2 * crossedX) * height;
    const horizontal = (1 + 2 * crossedY) * width;
    if (vertical === horizontal) {
      if (blocked(x + stepX, y) && blocked(x, y + stepY)) return false;
      x += stepX;
      y += stepY;
      crossedX++;
      crossedY++;
    } else if (vertical < horizontal) {
      x += stepX;
      crossedX++;
    } else {
      y += stepY;
      crossedY++;
    }
    if ((x !== to.x || y !== to.y) && blocked(x, y)) return false;
  }
  return true;
}
