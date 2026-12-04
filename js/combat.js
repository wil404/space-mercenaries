import { balance } from "../data/balance.js";
import { classes } from "../data/crew.js";
import { items } from "../data/items.js";
import { contractTypes } from "../data/world.js";
import { cellKey, distance, lineOfSight, reachable } from "./pathfinding.js";
import { clamp, integer, seeded } from "./utils.js";

const pirateWeapons = [
  { damage: 8, range: 6, magazine: 4 },
  { damage: 10, range: 5, magazine: 4 },
  { damage: 12, range: 8, magazine: 4 }
];
const costs = balance.costs;
const friendlyPositions = [[3, 5], [3, 7], [2, 6], [3, 9], [2, 4], [2, 10], [3, 11], [3, 3], [2, 8], [2, 12]];
const enemyPositions = [[11, 5], [11, 8], [10, 10], [12, 4], [12, 11]];
const encounterBuilders = { pirates: pirateEncounter };

function pirateEncounter(state, contract, rng) {
  const terrain = {};
  for (const x of [6, 8]) {
    const gap = integer(rng, 6, 8);
    for (let y = 4; y <= 10; y++) {
      if (Math.abs(y - gap) >= 2 && rng() < .72) terrain[cellKey(x, y)] = "wall";
    }
  }
  for (const [x, y] of [[4, 5], [4, 8], [5, 10], [6, 3], [7, 6], [9, 4], [9, 9], [10, 5], [10, 8], [11, 11]]) {
    terrain[cellKey(x, y)] = "cover";
  }
  for (const [x, y] of [[5, 3], [5, 11], [9, 6], [10, 12]]) terrain[cellKey(x, y)] = "obstacle";
  const units = state.crew.map((member, index) => {
    const role = classes[member.classId];
    const weapon = items[member.equipment.primary]?.stats ?? items[member.equipment.secondary]?.stats ?? null;
    const equipment = Object.values(member.equipment).map(id => items[id].stats);
    return {
      id: member.id, name: member.name, side: "crew", x: friendlyPositions[index][0], y: friendlyPositions[index][1],
      ap: balance.actions, hp: member.hp, maxHp: member.maxHp, armor: equipment.reduce((sum, stats) => sum + (stats.armor || 0), 0),
      aim: role.aim + member.attributes.perception - 7 + equipment.reduce((sum, stats) => sum + (stats.aim || 0), 0),
      melee: role.melee + Math.floor(member.attributes.strength / 5), heal: role.heal,
      color: role.color, weapon, ammo: weapon?.magazine ?? 0, kills: 0
    };
  });
  for (let index = 0; index < contract.difficulty + 2; index++) {
    const weapon = pirateWeapons[contract.difficulty - 1];
    const hp = 13 + 4 * contract.difficulty + (index === 0 ? 3 : 0);
    units.push({
      id: "pirate-" + index, name: index === 0 ? "Вожак налётчиков" : "Налётчик " + index,
      side: "enemy", x: enemyPositions[index][0], y: enemyPositions[index][1], ap: 0,
      hp, maxHp: hp, armor: contract.difficulty - 1, aim: 49 + contract.difficulty * 5,
      melee: 6 + contract.difficulty, heal: 0, color: "#ff8497", weapon, ammo: weapon.magazine, kills: 0
    });
  }
  return { terrain, units };
}

export function startBattle(state, contract) {
  const builder = encounterBuilders[contractTypes[contract?.type]?.encounter];
  if (!builder || contract.status !== "accepted" || state.location !== contract.system || state.battle || !state.crew.length) {
    throw new Error("Высадка недоступна.");
  }
  const layout = builder(state, contract, seeded(state.seed + state.day + contract.system));
  return {
    ...layout, contractId: contract.id, round: 1, turn: "crew", result: null,
    log: ["Высадка завершена. Выберите бойца и займите укрытие."]
  };
}

export const liveUnits = (battle, side) => battle.units.filter(unit => unit.hp > 0 && unit.side === side);

export function battleLog(battle, text) {
  battle.log.unshift(text);
  battle.log.length = Math.min(60, battle.log.length);
}

export function checkOutcome(battle) {
  if (!liveUnits(battle, "enemy").length) battle.result = "victory";
  if (!liveUnits(battle, "crew").length) battle.result = "defeat";
  return battle.result;
}

export function shotChance(battle, unit, target) {
  const range = distance(unit, target);
  if (!unit.weapon || range > unit.weapon.range || !lineOfSight(battle, unit, target)) return 0;
  const cover = battle.terrain[cellKey(target.x, target.y)] === "cover" ? 22 : 0;
  return clamp(unit.aim - Math.max(0, range - 2) * 3 - cover, 15, 97);
}

export function moveUnit(battle, unit, x, y) {
  if (battle.result || unit?.side !== battle.turn || unit.hp <= 0) return null;
  const node = reachable(battle, unit, Math.floor(unit.ap / costs.move)).get(cellKey(x, y));
  if (!node?.cost || node.x !== x || node.y !== y) return null;
  unit.x = x;
  unit.y = y;
  unit.ap -= node.cost * costs.move;
  battleLog(battle, `${unit.name} · перемещение (−${node.cost * costs.move} ОД).`);
  return { kind: "move", to: { x, y } };
}

export function useAction(battle, unit, action, target = null, rng = Math.random) {
  const cost = costs[action];
  if (!cost || action === "move" || battle.result || unit?.side !== battle.turn || unit.hp <= 0 || unit.ap < cost) return null;
  if (action === "reload") {
    if (!unit.weapon || unit.ammo >= unit.weapon.magazine) return null;
    unit.ammo = unit.weapon.magazine;
    unit.ap -= cost;
    battleLog(battle, `${unit.name} перезаряжает оружие.`);
    return { kind: action };
  }
  if (!target || target.hp <= 0) return null;
  const range = distance(unit, target);
  if (action === "heal") {
    if (!unit.heal || target.side !== unit.side || range > 2 || target.hp >= target.maxHp || !lineOfSight(battle, unit, target)) return null;
    const amount = Math.min(unit.heal, target.maxHp - target.hp);
    target.hp += amount;
    unit.ap -= cost;
    battleLog(battle, `${unit.name} лечит бойца «${target.name}»: +${amount} ОЗ.`);
    return { kind: "heal", to: { x: target.x, y: target.y }, label: "+" + amount };
  }
  if (target.side === unit.side) return null;
  const melee = action === "melee";
  const chance = melee ? (range === 1 ? 93 : 0) : shotChance(battle, unit, target);
  if (!chance || (!melee && unit.ammo === 0)) return null;
  if (!melee) unit.ammo--;
  unit.ap -= cost;
  let damage = 0;
  if (integer(rng, 1, 100) <= chance) {
    damage = Math.max(1, (melee ? unit.melee : unit.weapon.damage) + integer(rng, -2, 2) - target.armor);
    target.hp = Math.max(0, target.hp - damage);
    if (!target.hp) unit.kills++;
  }
  battleLog(battle, `${unit.name} → ${target.name} · ${damage ? "урон " + damage : "промах"}${target.hp ? "" : " · цель устранена"}.`);
  checkOutcome(battle);
  return { kind: action, from: { x: unit.x, y: unit.y }, to: { x: target.x, y: target.y }, label: damage ? "−" + damage : "Промах" };
}

export function beginTurn(battle, side) {
  battle.turn = side;
  if (side === "crew") battle.round++;
  for (const unit of liveUnits(battle, side)) unit.ap = balance.actions;
  battleLog(battle, side === "enemy" ? "Ход противника." : `Раунд ${battle.round}. Ход отряда.`);
}
