import { balance } from "../data/balance.js";
import { liveUnits, moveUnit, shotChance, useAction } from "./combat.js";
import { distance, reachable } from "./pathfinding.js";

export function enemyAction(battle, unit) {
  const targets = liveUnits(battle, "crew");
  const costs = balance.costs;
  if (!targets.length || battle.result) return null;
  const adjacent = targets.find(target => distance(unit, target) === 1);
  if (adjacent && unit.ap >= costs.melee) return useAction(battle, unit, "melee", adjacent);
  if (unit.ap >= costs.fire && unit.ammo) {
    const best = targets.map(target => ({ target, chance: shotChance(battle, unit, target) }))
      .filter(option => option.chance).sort((a, b) => b.chance - a.chance || a.target.hp - b.target.hp)[0];
    if (best) return useAction(battle, unit, "fire", best.target);
  }
  if (!unit.ammo && unit.ap >= costs.reload) return useAction(battle, unit, "reload");
  if (unit.ap < costs.move) return null;
  const paths = reachable(battle, unit, balance.grid ** 2);
  let best;
  for (const node of paths.values()) {
    if (!node.cost) continue;
    const canShoot = unit.ammo && unit.ap - node.cost * costs.move >= costs.fire;
    const chance = canShoot ? Math.max(...targets.map(target => shotChance(battle, { ...unit, x: node.x, y: node.y }, target))) : 0;
    const nearest = Math.min(...targets.map(target => distance(node, target)));
    if (!chance && nearest !== 1) continue;
    const score = chance ? node.cost - chance / 15 : node.cost;
    if (!best || score < best.score) best = { node, score };
  }
  if (!best) return null;
  let step = best.node;
  while (step.cost * costs.move > unit.ap) step = paths.get(step.parent);
  return moveUnit(battle, unit, step.x, step.y);
}
