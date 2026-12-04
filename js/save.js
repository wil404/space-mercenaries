import { balance } from "../data/balance.js";
import { attributes, classes, races } from "../data/crew.js";
import { items, slots } from "../data/items.js";
import { contractTypes, factions, shipModules } from "../data/world.js";

const key = "space-mercenaries-campaign";
const settingsKey = "space-mercenaries-settings";
const version = 1;

export function readSave() {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { state: null };
    const envelope = JSON.parse(raw);
    if (envelope?.version !== version) return { error: "Версия сохранения не поддерживается." };
    if (!isCampaign(envelope.state)) return { error: "Сохранение повреждено." };
    return { state: envelope.state };
  } catch {
    return { error: "Не удалось прочитать сохранение." };
  }
}

function isCampaign(state) {
  const record = value => Boolean(value && typeof value === "object" && !Array.isArray(value));
  const nonNegative = value => Number.isInteger(value) && value >= 0;
  const strings = values => Array.isArray(values) && values.every(value => typeof value === "string");
  const known = (collection, key) => typeof key === "string" && Object.hasOwn(collection, key);
  if (!state || !Array.isArray(state.galaxy) || !state.galaxy.length ||
      !nonNegative(state.location) || !state.galaxy[state.location] ||
      !["day", "credits", "fuel", "food", "seed"].every(key => nonNegative(state[key])) ||
      !["company", "ship", "captain"].every(key => typeof state.identity?.[key] === "string") ||
      !["inventory", "reputation", "contracts", "recruits"].every(key => record(state[key])) ||
      !Array.isArray(state.logs) || !Array.isArray(state.crew) ||
      !record(state.ship?.modules) || !["hull", "maxHull", "capacity", "berths", "cargo"].every(key => nonNegative(state.ship[key]))) return false;
  const validMercenary = member => Boolean(member && ["id", "name", "specialty"].every(key => typeof member[key] === "string") &&
    known(classes, member.classId) && known(races, member.race) &&
    ["hp", "maxHp", "wage", "level", "xp", "morale"].every(key => nonNegative(member[key])) &&
    member.hp > 0 && member.hp <= member.maxHp && member.level > 0 && member.morale <= 100 &&
    record(member.attributes) && Object.keys(attributes).every(key => nonNegative(member.attributes[key])) &&
    record(member.equipment) && Object.entries(member.equipment).every(([slot, id]) => known(slots, slot) && known(items, id) && items[id].type === slot) &&
    record(member.stats) && ["missions", "kills"].every(key => nonNegative(member.stats[key])) &&
    [member.traits, member.abilities, member.injuries].every(strings));
  const validContract = (contract, id) => Boolean(contract?.id === id && known(contractTypes, contract.type) &&
    contractTypes[contract.type].encounter && known(factions, contract.faction) && nonNegative(contract.system) &&
    state.galaxy[contract.system] && [1, 2, 3].includes(contract.difficulty) && nonNegative(contract.reward) &&
    nonNegative(contract.postedDay) &&
    ["open", "accepted", "completed", "failed"].includes(contract.status) &&
    ["title", "description", "objective"].every(key => typeof contract[key] === "string"));
  const validUnit = unit => Boolean(unit && typeof unit.id === "string" && typeof unit.name === "string" &&
    typeof unit.color === "string" && ["crew", "enemy"].includes(unit.side) &&
    ["hp", "maxHp", "ap", "x", "y", "ammo", "armor", "aim", "melee", "heal", "kills"].every(key => nonNegative(unit[key])) &&
    unit.maxHp > 0 && unit.hp <= unit.maxHp && unit.ap <= balance.actions && unit.x < balance.grid && unit.y < balance.grid &&
    (unit.weapon === null || (record(unit.weapon) && ["damage", "range", "magazine"].every(key => nonNegative(unit.weapon[key])))));
  const battle = state.battle;
  return state.crew.every(validMercenary) && Object.values(state.recruits).every(pool => Array.isArray(pool) && pool.every(validMercenary)) &&
    state.crew.length <= state.ship.berths && state.ship.berths <= 10 && state.fuel <= state.ship.capacity &&
    Object.keys(shipModules).every(key => [1, 2, 3].includes(state.ship.modules[key])) &&
    Object.keys(factions).every(key => Number.isInteger(state.reputation[key]) && Math.abs(state.reputation[key]) <= 100) &&
    Object.entries(state.inventory).every(([id, amount]) => known(items, id) && nonNegative(amount)) &&
    Object.entries(state.contracts).every(([id, contract]) => validContract(contract, id)) &&
    state.logs.every(entry => typeof entry?.text === "string" && nonNegative(entry.day) && ["info", "warning", "danger", "success"].includes(entry.tone)) &&
    state.galaxy.every((system, index) => system?.id === index && typeof system.name === "string" &&
      typeof system.star === "string" && known(factions, system.faction) &&
      [system.danger, system.development].every(level => [1, 2, 3, 4, 5].includes(level)) &&
      Number.isFinite(system.x) && Number.isFinite(system.y) && strings(system.objects) &&
      Array.isArray(system.links) && system.links.every(id => nonNegative(id) && state.galaxy[id]?.links?.includes?.(index)) &&
      strings(system.contracts) && system.contracts.every(id => state.contracts[id]?.system === index)) &&
    (battle === null || (record(battle?.terrain) && Array.isArray(battle.units) && battle.units.every(validUnit) &&
      state.crew.every(member => battle.units.some(unit => unit.side === "crew" && unit.id === member.id)) &&
      strings(battle.log) && nonNegative(battle.round) && [null, "victory", "defeat"].includes(battle.result) &&
      state.contracts[battle.contractId]?.status === "accepted" && ["crew", "enemy"].includes(battle.turn)));
}

export const writeSave = state => localStorage.setItem(key, JSON.stringify({ version, state }));
export const removeSave = () => localStorage.removeItem(key);

export function readSettings() {
  const defaults = { motion: true, music: true, musicVolume: 35 };
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey));
    const volume = saved?.musicVolume;
    return {
      motion: saved?.motion !== false,
      music: saved?.music !== false,
      musicVolume: Number.isInteger(volume) && volume >= 0 && volume <= 100 ? volume : defaults.musicVolume
    };
  } catch {
    return defaults;
  }
}

export const writeSettings = settings => localStorage.setItem(settingsKey, JSON.stringify(settings));
