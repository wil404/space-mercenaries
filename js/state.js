import { balance } from "../data/balance.js";
import { classes, companyNames, firstNames, lastNames, shipNames } from "../data/crew.js";
import { factions, shipModules } from "../data/world.js";
import { refreshContracts } from "./contracts.js";
import { recruitPool } from "./characters.js";
import { generateGalaxy, routeTo } from "./galaxy.js";
import { clamp, pick } from "./utils.js";
import { items, slots } from "../data/items.js";

export function randomIdentity() {
  return {
    company: pick(Math.random, companyNames), captain: pick(Math.random, firstNames) + " " + pick(Math.random, lastNames),
    ship: pick(Math.random, shipNames)
  };
}

export function createState(identity, seed = Math.floor(Math.random() * 2 ** 32)) {
  const crew = recruitPool([], 4, Object.keys(classes));
  const state = {
    identity, seed, galaxy: generateGalaxy(seed), location: 0, day: 1, crew, credits: balance.credits, food: balance.food, fuel: balance.fuel,
    ship: { class: "Лёгкий транспорт", hull: 100, maxHull: 100, capacity: 100, berths: 6, cargo: 60, modules: Object.fromEntries(Object.keys(shipModules).map(key => [key, 1])) },
    inventory: { medical: 2, helmet: 1, cells: 2 },
    reputation: Object.fromEntries(Object.keys(factions).map(id => [id, 0])),
    recruits: { 0: recruitPool(crew) }, contracts: {}, logs: [], battle: null
  };
  refreshContracts(state);
  logEvent(state, "Компания зарегистрирована. Откройте контракты в соседних системах.");
  return state;
}

export function logEvent(state, text, tone = "info") {
  state.logs.unshift({ day: state.day, text, tone });
  state.logs.length = Math.min(state.logs.length, 100);
}

export function advanceDays(state, days) {
  for (let index = 0; index < days; index++) {
    state.day++;
    const shortage = state.food < state.crew.length;
    state.food = Math.max(0, state.food - state.crew.length);
    const wages = state.crew.reduce((total, member) => total + member.wage, 0);
    const unpaid = state.credits < wages;
    state.credits = Math.max(0, state.credits - wages);
    for (const member of state.crew) {
      member.hp = Math.min(member.maxHp, member.hp + (shortage ? 0 : state.ship.modules.medbay));
      member.morale = clamp(member.morale + (shortage || unpaid ? -5 : 1), 0, 100);
      if (member.hp === member.maxHp) member.injuries = [];
    }
    if (shortage) logEvent(state, "Запасы продовольствия истощены. Лечение замедлено, мораль падает.", "warning");
    if (unpaid) logEvent(state, "Кредитов не хватило на жалование. Мораль падает.", "warning");
    if (state.day % balance.contractRefresh === 0) {
      refreshContracts(state);
      state.recruits = {};
    }
  }
}

export function travel(state, destination) {
  const route = routeTo(state.galaxy, state.location, destination);
  if (!route || route.path.length < 2) throw new Error("Выберите другую систему.");
  if (state.fuel < route.fuel) throw new Error("Недостаточно топлива для маршрута.");
  state.location = destination;
  state.fuel -= route.fuel;
  advanceDays(state, route.days);
  logEvent(state, `Прибытие в систему «${state.galaxy[destination].name}». Топливо −${route.fuel}.`);
  return route;
}

export function getRecruits(state) {
  return state.recruits[state.location] ??= recruitPool(state.crew);
}

export const price = (state, itemId, selling = false) => Math.round(items[itemId].price * (1.22 - state.galaxy[state.location].development * 0.065) * (selling ? 0.55 : 1));
export const cargoUsed = state => Object.values(state.inventory).reduce((total, amount) => total + amount, 0);

function spend(state, cost) {
  if (state.credits < cost) throw new Error("Недостаточно кредитов.");
  state.credits -= cost;
}

function removeItem(state, id) {
  if (!state.inventory[id]) throw new Error("Предмет отсутствует в инвентаре.");
  state.inventory[id]--;
  if (!state.inventory[id]) delete state.inventory[id];
}

export function addItem(state, id) {
  if (cargoUsed(state) >= state.ship.cargo) return false;
  state.inventory[id] = (state.inventory[id] ?? 0) + 1;
  return true;
}

export function trade(state, id, selling = false) {
  if (!Object.hasOwn(items, id)) throw new Error("Неизвестный предмет.");
  const cost = price(state, id, selling);
  if (selling) {
    removeItem(state, id);
    state.credits += cost;
  } else {
    if (cargoUsed(state) >= state.ship.cargo) throw new Error("Грузовой отсек заполнен.");
    spend(state, cost);
    addItem(state, id);
  }
  logEvent(state, `${selling ? "Продажа" : "Покупка"} · ${items[id].name} · ${selling ? "+" : "−"}${cost} кр.`);
}

export function supplies(state, key) {
  const options = { fuel: [state.ship.capacity, balance.fuelPrice], food: [200, balance.foodPrice] };
  if (!Object.hasOwn(options, key)) throw new Error("Неизвестный ресурс.");
  const [cap, cost] = options[key];
  const amount = Math.min(20, cap - state[key], Math.floor(state.credits / cost));
  if (amount < 1) throw new Error(state[key] >= cap ? "Запас уже заполнен." : "Недостаточно кредитов.");
  spend(state, amount * cost);
  state[key] += amount;
  logEvent(state, `${key === "fuel" ? "Топливо" : "Продовольствие"} +${amount}, −${amount * cost} кр.`);
}

export function hire(state, memberId) {
  const pool = getRecruits(state);
  const index = pool.findIndex(member => member.id === memberId);
  if (index < 0 || state.crew.length >= state.ship.berths) throw new Error("Кандидат недоступен или нет свободного места.");
  spend(state, balance.hire);
  const [member] = pool.splice(index, 1);
  state.crew.push(member);
  logEvent(state, `${member.name} принят в отряд.`);
}

export function dismiss(state, memberId) {
  const index = state.crew.findIndex(member => member.id === memberId);
  if (index < 0) throw new Error("Боец не найден.");
  const [member] = state.crew.splice(index, 1);
  logEvent(state, `${member.name} покинул отряд со своим снаряжением.`);
}

export function equip(state, member, id) {
  const item = Object.hasOwn(items, id) ? items[id] : null;
  if (!item || !state.inventory[id]) throw new Error("Предмет отсутствует.");
  if (item.type === "consumable") {
    if (member.hp >= member.maxHp) throw new Error("Боец уже здоров.");
    removeItem(state, id);
    member.hp = Math.min(member.maxHp, member.hp + item.stats.heal);
    if (member.hp === member.maxHp) member.injuries = [];
  } else {
    if (!Object.hasOwn(slots, item.type) || member.level < item.requirements.level) throw new Error("Предмет не подходит бойцу.");
    removeItem(state, id);
    const previous = member.equipment[item.type];
    member.equipment[item.type] = id;
    if (previous) addItem(state, previous);
  }
  logEvent(state, `${member.name} · ${item.name}`);
}

export function unequip(state, member, slot) {
  if (!Object.hasOwn(slots, slot) || !member.equipment[slot]) throw new Error("Слот пуст.");
  if (!addItem(state, member.equipment[slot])) throw new Error("Грузовой отсек заполнен.");
  delete member.equipment[slot];
  logEvent(state, `${member.name} возвращает снаряжение на склад.`);
}

export function serviceShip(state, action) {
  const ship = state.ship;
  if (action === "repair") {
    if (ship.hull === ship.maxHull) throw new Error("Корпус не повреждён.");
    spend(state, (ship.maxHull - ship.hull) * balance.repair);
    ship.hull = ship.maxHull;
    advanceDays(state, 1);
    logEvent(state, "Корпус отремонтирован.");
  } else {
    const module = Object.hasOwn(shipModules, action) ? shipModules[action] : null;
    if (!module?.price || ship.modules[action] >= 3) throw new Error("Улучшение недоступно.");
    spend(state, module.price * ship.modules[action]);
    ship.modules[action]++;
    if (action === "barracks") ship.berths += 2;
    if (action === "tank") ship.capacity += 35;
    logEvent(state, `${module.name} улучшен до уровня ${ship.modules[action]}.`);
  }
}

export function treat(state, member) {
  if (member.hp >= member.maxHp) throw new Error("Боец уже здоров.");
  spend(state, balance.treatment);
  member.hp = member.maxHp;
  member.injuries = [];
  advanceDays(state, 1);
  logEvent(state, `${member.name} восстановил здоровье в медотсеке.`);
}
