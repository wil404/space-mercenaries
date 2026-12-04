import { balance } from "../data/balance.js";
import { attributes, classes, races } from "../data/crew.js";
import { categories, items, rarities, slots, statNames } from "../data/items.js";
import { contractTypes, factions, shipModules } from "../data/world.js";
import { activeContract } from "./contracts.js";
import { liveUnits } from "./combat.js";
import { routeTo } from "./galaxy.js";
import { battleSvg, galaxySvg } from "./maps.js";
import { cargoUsed, getRecruits, price } from "./state.js";
import { escape, number } from "./utils.js";
import { icon, portrait, titleArt } from "./visuals.js";

export const sections = {
  galaxy: "Галактика", crew: "Отряд", ship: "Корабль", contracts: "Контракты",
  inventory: "Инвентарь", market: "Рынок", factions: "Фракции", journal: "Журнал"
};

const nf = number;
const safe = escape;
const disabled = reason => reason ? `disabled title="${safe(reason)}"` : "";
const insufficient = (state, cost) => state.credits < cost ? "Недостаточно кредитов" : "";
const itemStats = item => Object.entries(item.stats).map(([name, value]) => `${statNames[name]} ${value}`).join(" · ");

export function button(text, action, value = "", style = "", reason = "", label = "") {
  return `<button type="button" class="${style}" data-action="${action}" data-value="${safe(value)}" ${disabled(reason)} ${label && !reason ? `title="${safe(label)}"` : ""}>${text}</button>`;
}

function sectionHeader(title, subtitle = "", extra = "") {
  return `<header class="section-head"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div>${extra}</header>`;
}

function gauge(label, value, max, tone = "") {
  return `<div class="gauge ${tone}"><div><span>${label}</span><b>${nf(value)} / ${nf(max)}</b></div><progress value="${value}" max="${max}"></progress></div>`;
}

export function menuView(save) {
  return `<main class="title-screen">
    ${titleArt()}
    <div class="title-shade"></div>
    <header class="title-top"><div class="brand">${icon("logo")}<span>КОСМИЧЕСКИЕ НАЁМНИКИ</span></div><span class="mono">ПРОТОТИП 0.1</span></header>
    <div class="title-content">
      <div class="kicker"><span></span> БОРТОВОЙ ТЕРМИНАЛ</div>
      <h1>Космические<br><em>наёмники</em></h1>
      <p>Возглавьте независимую компанию и прокладывайте свой маршрут по галактике.</p>
      <nav class="title-actions" aria-label="Главное меню">
        ${button(`${icon("ship")} Новая игра`, "new", "", "primary")}
        ${button(`${icon("target")} Продолжить`, "continue", "", "", save.state ? "" : "Нет доступного сохранения")}
        ${button(`${icon("gear")} Настройки`, "settings")}
        ${button(`${icon("journal")} Об игре`, "about")}
      </nav>
      ${save.error ? `<p class="warning">${safe(save.error)}</p>` : ""}
    </div>
    <div class="planet-caption mono"><span>◈</span><div><b>ЭГИДА-ПРАЙМ</b><small>ВНУТРЕННИЙ РУБЕЖ</small></div></div>
    <footer class="title-foot"><span><i></i> ОДИНОЧНАЯ ПЕСОЧНИЦА</span><span>ТАКТИЧЕСКАЯ RPG</span></footer>
  </main>`;
}

export function newGameForm(identity, hasSave) {
  return `<form id="new-game" class="form-stack">
    <label>Название компании<input name="company" required maxlength="40" value="${safe(identity.company)}"></label>
    <label>Имя капитана<input name="captain" required maxlength="40" value="${safe(identity.captain)}"></label>
    <label>Название корабля<input name="ship" required maxlength="40" value="${safe(identity.ship)}"></label>
    <p class="danger" id="form-error" role="alert" hidden></p>
    ${hasSave ? '<p class="warning">Создание новой компании заменит текущее сохранение.</p>' : ""}
    <div class="actions">${button(`${icon("random")} Случайные названия`, "random")}<button class="primary" type="submit">Начать игру</button></div>
  </form>`;
}

function eventList(logs, limit = logs.length) {
  return logs.length ? `<ol class="events">${logs.slice(0, limit).map(entry => `<li class="${entry.tone}"><time>День ${entry.day}</time><span>${safe(entry.text)}</span></li>`).join("")}</ol>` : "<p>Записей пока нет.</p>";
}

export function dashboard(game, content) {
  const { state, section } = game;
  const system = state.galaxy[state.location];
  const metrics = [
    ["Кредиты", nf(state.credits) + " кр."], ["Топливо", state.fuel, state.fuel < 15],
    ["Провизия", state.food, state.food < state.crew.length * 3], ["Отряд", `${state.crew.length} / ${state.ship.berths}`],
    ["Игровой день", state.day]
  ];
  return `<div class="dashboard">
    <header class="topbar"><div class="brand">${icon("logo")}<div><strong>${safe(state.identity.company)}</strong><small>КОМАНДНЫЙ ТЕРМИНАЛ</small></div></div>
      <div class="metrics">${metrics.map(([label, value, low]) => `<div class="${low ? "warning" : ""}"><span>${label}</span><strong>${value}</strong></div>`).join("")}
        <div class="location" style="--faction:${factions[system.faction].color}"><span>Система</span><strong>${safe(system.name)}</strong></div></div>
      <div class="top-actions">${button(icon("save"), "save", "", "icon-button", "", "Сохранить")}${button(icon("gear"), "settings", "", "icon-button", "", "Настройки")}</div>
    </header>
    <div class="main-layout">
      <aside class="nav-rail">
        <nav aria-label="Командный терминал">${Object.entries(sections).map(([key, name]) =>
          `<button type="button" class="rail-button ${section === key ? "active" : ""}" data-action="section" data-value="${key}" ${section === key ? 'aria-current="page"' : ""}>${icon(key)}<span>${name}</span></button>`).join("")}</nav>
        <div class="nav-bottom">
          <div class="ship-signature">${icon("ship")}<div><strong>${safe(state.identity.ship)}</strong><small>${safe(state.ship.class)}</small></div></div>
          ${button("Главное меню", "menu", "", "ghost")}
        </div>
      </aside>
      <main class="workspace">${content}</main>
    </div>
    <footer class="statusbar"><span><i></i> ${state.battle ? "ТАКТИЧЕСКИЙ РЕЖИМ" : "ТЕРМИНАЛ АКТИВЕН"}</span><span>${safe(game.saveStatus)}</span><span>ВЕРСИЯ 0.1</span></footer>
  </div>`;
}

function systemDetails(state, selected, route) {
  const faction = factions[selected.faction];
  const local = selected.id === state.location;
  const contracted = activeContract(state)?.system === selected.id;
  return `<aside class="map-sidebar">
    <section class="panel system-panel" style="--faction:${faction.color}">
      <div class="panel-title"><span>${icon("target")} СИСТЕМА</span><small>${local ? "КОРАБЛЬ ЗДЕСЬ" : contracted ? "ЦЕЛЬ КОНТРАКТА" : "НАВИГАЦИЯ"}</small></div>
      <div class="system-image" aria-hidden="true"><div class="system-orbit"></div><div class="system-star"></div></div>
      <div class="panel-body"><h2>${safe(selected.name)}</h2><p>${selected.star}</p>
        <dl class="facts"><div><dt>Фракция</dt><dd class="faction-label">${faction.name}</dd></div><div><dt>Опасность</dt><dd class="${selected.danger > 2 ? "warning" : ""}">${selected.danger} / 5</dd></div>
          <div><dt>Развитие</dt><dd>${selected.development} / 5</dd></div><div><dt>Доступные контракты</dt><dd>${selected.contracts.filter(id => state.contracts[id]?.status === "open").length}</dd></div></dl>
        <p class="object-list">${selected.objects.join(" · ")}</p>
        ${local ? '<p class="accent local-info">◆ Текущая стоянка</p>' : `<div class="route-summary"><span><strong>${route.fuel}</strong> топливо</span><span><strong>${route.days}</strong> дн.</span><span><strong>${route.path.length - 1}</strong> прыж.</span></div>
        ${button("Выполнить перелёт", "travel", selected.id, "primary full", state.fuel < route.fuel ? "Недостаточно топлива" : "")}`}
        ${button("Контракты системы", "system-contracts", selected.id, "full")}
      </div>
    </section>
    <section class="panel brief-log"><div class="panel-title"><span>${icon("journal")} ПОСЛЕДНИЕ СОБЫТИЯ</span></div><div class="panel-body">${eventList(state.logs, 3)}</div></section>
  </aside>`;
}

export function galaxyView(game) {
  const { state, camera } = game;
  const selected = state.galaxy[game.system];
  const route = routeTo(state.galaxy, state.location, selected.id);
  const contract = activeContract(state);
  return sectionHeader("Галактика", "Гиперпространственные маршруты и звёздные системы", button(`${icon("clock")} Ждать день`, "wait")) +
    (contract ? `<div class="mission-banner"><span>${icon("contracts")} <strong>${safe(contract.title)}</strong> · ${safe(state.galaxy[contract.system].name)}</span>
      ${button(contract.system === state.location ? "Открыть контракт" : "Показать цель", contract.system === state.location ? "section" : "system", contract.system === state.location ? "contracts" : contract.system)}</div>` : "") +
    `<div class="split galaxy-layout"><section class="panel galaxy-panel"><div class="panel-title"><span>${icon("galaxy")} ЗВЁЗДНАЯ КАРТА</span><small>${state.galaxy.length} СИСТЕМЫ</small></div>
      <div class="map-wrap">${galaxySvg(state, selected.id, route, camera)}${button("Сбросить вид", "reset-map", "", "map-reset")}</div>
      <div class="map-foot"><div class="legend">${Object.values(factions).map(faction => `<span title="${faction.name}"><i style="--faction:${faction.color}"></i>${faction.name}</span>`).join("")}</div><small>Колесо — масштаб · перетаскивание — обзор</small></div>
    </section>${systemDetails(state, selected, route)}</div>`;
}

function itemSummary(item) {
  return `<div class="item-info"><span class="mono rarity ${item.rarity}">${rarities[item.rarity]} · ${categories[item.type]}</span><h3>${item.name}</h3>
    <p>${item.description}</p><small>${itemStats(item)}${item.requirements.level > 1 ? ` · Уровень от ${item.requirements.level}` : ""}</small></div>`;
}

export function inventoryView({ state }) {
  const stock = Object.entries(state.inventory).filter(([, amount]) => amount > 0);
  return sectionHeader("Инвентарь", `Грузовой отсек · ${cargoUsed(state)} / ${state.ship.cargo} ед.`) +
    `<section class="panel list">${stock.length ? stock.map(([id, amount]) => `<article class="list-row">${itemSummary(items[id])}
      <strong class="mono">×${amount}</strong>${button("Открыть отряд", "section", "crew")}</article>`).join("") : '<p class="panel-body">Грузовой отсек пуст.</p>'}</section>`;
}

export function marketView({ state }) {
  const used = cargoUsed(state);
  return sectionHeader("Рынок", `Торговый терминал · ${safe(state.galaxy[state.location].name)}`) +
    `<div class="market-supplies"><article class="panel panel-body">${gauge("Топливо", state.fuel, state.ship.capacity)}
      ${button(`Пополнить · ${balance.fuelPrice} кр. / ед.`, "supplies", "fuel", "", state.fuel === state.ship.capacity ? "Бак полон" : insufficient(state, balance.fuelPrice), "До 20 единиц за операцию")}</article>
      <article class="panel panel-body">${gauge("Продовольствие", state.food, 200)}
      ${button(`Пополнить · ${balance.foodPrice} кр. / ед.`, "supplies", "food", "", state.food === 200 ? "Запас полон" : insufficient(state, balance.foodPrice), "До 20 единиц за операцию")}</article></div>
      <section class="panel list">${Object.values(items).map(item => {
        const cost = price(state, item.id);
        const amount = state.inventory[item.id] ?? 0;
        return `<article class="list-row">${itemSummary(item)}<small class="mono">НА СКЛАДЕ ${amount}</small><div class="actions">
          ${button(`Купить · ${nf(cost)} кр.`, "buy", item.id, "", used >= state.ship.cargo ? "Грузовой отсек заполнен" : insufficient(state, cost))}
          ${button(`Продать · ${nf(price(state, item.id, true))} кр.`, "sell", item.id, "", amount ? "" : "Предмета нет на складе")}</div></article>`;
      }).join("")}</section>`;
}

function crewCard(member, selected, action) {
  const role = classes[member.classId];
  return `<button type="button" class="crew-card ${selected ? "active" : ""}" data-action="${action}" data-value="${member.id}" aria-pressed="${selected}">
    ${portrait(role.color, Object.keys(classes).indexOf(member.classId))}
    <span><strong>${safe(member.name)}</strong><small>${role.name} · ур. ${member.level}</small><small>${member.hp} / ${member.maxHp} ОЗ</small></span>
  </button>`;
}

function memberDetails(state, member, candidate) {
  const role = classes[member.classId];
  const gear = Object.entries(state.inventory).filter(([id]) => (Object.hasOwn(slots, items[id].type) || items[id].type === "consumable"));
  return `<article class="panel"><div class="panel-title"><span>${icon("crew")} ${candidate ? "КАНДИДАТ" : "ЛИЧНОЕ ДЕЛО"}</span><small>${role.name}</small></div>
    <div class="panel-body member-detail"><div class="member-title">${portrait(role.color, Object.keys(classes).indexOf(member.classId))}<div><h2>${safe(member.name)}</h2>
      <p>${races[member.race].name} · ${safe(member.specialty)} · уровень ${member.level}</p><small>${safe(member.traits.join(" · "))} · ${safe(member.abilities.join(" · "))}</small></div></div>
      <div class="gauges">${gauge("Здоровье", member.hp, member.maxHp, member.hp < member.maxHp / 2 ? "danger" : "")}${gauge("Опыт", member.xp, member.level * balance.xpPerLevel)}${gauge("Мораль", member.morale, 100)}</div>
      <dl class="attributes">${Object.entries(attributes).map(([key, name]) => `<div><dt>${name}</dt><dd>${member.attributes[key]}</dd></div>`).join("")}</dl>
      <p>Жалование ${member.wage} кр. / день · Заданий ${member.stats.missions} · Устранено целей ${member.stats.kills}</p>
      ${member.injuries.length ? `<p class="danger">${safe(member.injuries.join(" · "))}</p>` : ""}
      <h3>Экипировка</h3><dl class="equipment">${Object.entries(slots).map(([slot, name]) => `<div><dt>${name}</dt><dd>${items[member.equipment[slot]]?.name ?? "—"}
        ${!candidate && member.equipment[slot] ? button("Снять", "unequip", slot, "ghost mini", cargoUsed(state) >= state.ship.cargo ? "Грузовой отсек заполнен" : "") : ""}</dd></div>`).join("")}</dl>
      ${candidate ? button(`Нанять · ${balance.hire} кр.`, "hire", member.id, "primary", state.crew.length >= state.ship.berths ? "Казармы заполнены" : insufficient(state, balance.hire)) :
      `<div class="actions">${button(`Лечение · ${balance.treatment} кр.`, "treat", member.id, "", member.hp === member.maxHp ? "Боец здоров" : insufficient(state, balance.treatment))}${button("Уволить", "dismiss", member.id, "danger")}</div>
        ${gear.length ? `<h3>Предметы на складе</h3><div class="actions">${gear.map(([id]) => button(items[id].name, "equip", id, "", member.level < items[id].requirements.level ? "Требуется более высокий уровень" :
          items[id].type === "consumable" && member.hp === member.maxHp ? "Боец здоров" : "", itemStats(items[id]))).join("")}</div>` : ""}`}
    </div></article>`;
}

export function crewView(game) {
  const { state } = game;
  const pool = getRecruits(state);
  const member = [...state.crew, ...pool].find(unit => unit.id === game.member) ?? state.crew[0] ?? pool[0];
  const candidate = member && pool.includes(member);
  return sectionHeader("Отряд", `Казармы · ${state.crew.length} / ${state.ship.berths} · Капитан ${safe(state.identity.captain)}`) +
    `<div class="split crew-layout"><div class="crew-list">
      <h2>Бойцы</h2>${state.crew.map(unit => crewCard(unit, unit === member, "member")).join("") || "<p>Отряд пуст. Наймите бойцов на станции.</p>"}
      <h2>Кандидаты на станции</h2>${pool.map(unit => crewCard(unit, unit === member, "member")).join("") || "<p>Новые кандидаты появятся при обновлении рынка найма.</p>"}
      </div>${member ? memberDetails(state, member, candidate) : ""}</div>`;
}

export function shipView({ state }) {
  const ship = state.ship;
  const cost = (ship.maxHull - ship.hull) * balance.repair;
  return sectionHeader("Корабль", `${safe(state.identity.ship)} · ${safe(ship.class)}`) +
    `<div class="split ship-layout"><section class="panel panel-body ship-stats">
      <div class="ship-outline" aria-hidden="true">${icon("ship")}</div>
      ${gauge("Корпус", ship.hull, ship.maxHull, ship.hull < 50 ? "danger" : "")}
      ${gauge("Топливный бак", state.fuel, ship.capacity)}${gauge("Грузовой отсек", cargoUsed(state), ship.cargo)}
      ${gauge("Казармы", state.crew.length, ship.berths)}
      ${button(`Ремонт · ${cost} кр.`, "service", "repair", "", !cost ? "Корпус цел" : insufficient(state, cost))}
      </section><section class="panel list"><div class="panel-title"><span>${icon("gear")} МОДУЛИ КОРАБЛЯ</span></div>
      ${Object.entries(shipModules).map(([id, module]) => `<article class="list-row"><div><h3>${module.name}</h3><small>Уровень ${ship.modules[id]}</small></div>
        ${module.price ? button(`Улучшить · ${nf(module.price * ship.modules[id])} кр.`, "service", id, "", ship.modules[id] >= 3 ? "Максимальный уровень" : insufficient(state, module.price * ship.modules[id])) : '<small>Улучшение в разработке</small>'}</article>`).join("")}</section></div>`;
}

function missionCard(state, contract) {
  const system = state.galaxy[contract.system];
  const active = contract.status === "accepted";
  const here = contract.system === state.location;
  const status = { open: "Доступен", accepted: "Принят", completed: "Выполнен", failed: "Провален", cancelled: "Отменён" };
  return `<article class="panel mission-card ${active ? "current" : ""}"><div class="panel-title"><span>${icon("contracts")} ${contractTypes[contract.type].name}</span><small>${status[contract.status]}</small></div>
    <div class="panel-body"><h3>${safe(contract.title)}</h3><p>${safe(contract.description)}</p><dl class="facts">
      <div><dt>Заказчик</dt><dd>${factions[contract.faction].name}</dd></div><div><dt>Система</dt><dd>${safe(system.name)}</dd></div>
      <div><dt>Сложность</dt><dd>${contract.difficulty} / 3</dd></div><div><dt>Награда</dt><dd class="accent">${nf(contract.reward)} кр.</dd></div></dl>
      <p class="objective">${safe(contract.objective)}</p><div class="actions">
        ${active ? here ? button("Начать высадку", "deploy", contract.id, "primary", !state.crew.length ? "Сначала наймите отряд" : "") : button("Показать маршрут", "navigate", system.id, "primary") :
        contract.status === "open" ? button("Принять контракт", "accept", contract.id, "primary", activeContract(state) ? "Сначала завершите или отмените активный контракт" : "") : ""}
        ${active ? button("Отменить", "cancel-contract", contract.id, "ghost") : ""}</div>
    </div></article>`;
}

export function contractsView(game) {
  const { state } = game;
  const selected = state.galaxy[game.contractSystem];
  const active = activeContract(state);
  const offered = selected ? selected.contracts.map(id => state.contracts[id]).filter(contract => contract.status === "open") :
    Object.values(state.contracts).filter(contract => contract.status === "open" &&
      [state.location, ...state.galaxy[state.location].links].includes(contract.system)).sort((a, b) => Number(a.system === state.location) - Number(b.system === state.location) || a.difficulty - b.difficulty);
  return sectionHeader("Контракты", selected ? `Доска объявлений · ${safe(selected.name)}` : "Заказы в текущей и соседних системах",
    selected ? button("Ближайшие системы", "all-contracts") : "") +
    `${active ? `<section class="current-mission">${missionCard(state, active)}</section>` : ""}
      <div class="card-grid">${offered.map(contract => missionCard(state, contract)).join("") || '<p>Новых заказов нет. Доска обновляется каждые пять дней.</p>'}</div>`;
}

export function factionsView({ state }) {
  return sectionHeader("Фракции", "Влияние и отношения с компанией") +
    `<div class="card-grid">${Object.entries(factions).map(([id, faction]) => {
      const rep = state.reputation[id];
      return `<article class="panel panel-body faction-card" style="--faction:${faction.color}">
        <div class="faction-label mono">${faction.type}</div><h2>${faction.name}</h2><p>${faction.description}</p>
        <dl class="facts"><div><dt>Репутация</dt><dd>${rep > 0 ? "+" : ""}${rep} / 100</dd></div>
        <div><dt>Контролируемые системы</dt><dd>${state.galaxy.filter(system => system.faction === id).length}</dd></div></dl></article>`;
    }).join("")}</div>`;
}

export function journalView({ state }) {
  return sectionHeader("Журнал", "Полётные записи и операции компании") + `<section class="panel panel-body journal">${eventList(state.logs)}</section>`;
}

const modes = { move: "Перемещение", fire: "Выстрел", melee: "Удар", heal: "Лечение" };

export function battleView(game) {
  const { state, mode, fx } = game;
  const battle = state.battle;
  const selected = game.selectedUnit;
  const ended = battle.result;
  const enemyTurn = battle.turn === "enemy";
  const inputLocked = enemyTurn || Boolean(ended);
  const hint = { move: "Выберите подсвеченную клетку. Один шаг стоит 1 ОД.", fire: "Выберите противника в радиусе оружия и прямой видимости.", melee: "Выберите противника на соседней клетке.", heal: "Выберите раненого союзника в пределах двух клеток или медика." };
  return sectionHeader("Тактическая высадка", `${safe(state.contracts[battle.contractId].title)} · Раунд ${battle.round}`,
    `<span class="turn-badge ${enemyTurn ? "danger" : ""}">${ended ? (ended === "victory" ? "ПОБЕДА" : "ПОРАЖЕНИЕ") : enemyTurn ? "ХОД ПРОТИВНИКА" : "ХОД ОТРЯДА"}</span>`) +
    `<div class="split battle-layout"><section class="panel battle-panel"><div class="panel-title"><span>${icon("target")} ЗОНА ВЫСАДКИ</span><small>${liveUnits(battle, "enemy").length} ЦЕЛЕЙ</small></div>
      <div class="battle-wrap">${battleSvg(battle, selected, mode, fx)}</div>
      <div class="map-foot"><span>Бирюзовый контур · доступный ход</span><span>Угловые метки · укрытие</span></div>
    </section><aside class="battle-side">
      <section class="panel panel-body battle-controls">
        ${ended ? `<h2>${ended === "victory" ? "Угроза устранена" : "Отряд потерян"}</h2><p>${ended === "victory" ? `Награда ${nf(state.contracts[battle.contractId].reward)} кр. и ${balance.xpPerMission} опыта выжившим.` : "Погибшие бойцы потеряны. Компания может нанять новый отряд."}</p>${button("Завершить операцию", "resolve", "", "primary full")}` :
        `<div class="unit-tabs">${liveUnits(battle, "crew").map(unit => button(`${safe(unit.name)} <b>${unit.ap} ОД</b>`, "unit", unit.id, unit === selected ? "active" : "", inputLocked ? "Ход противника" : "")).join("")}</div>
        ${selected ? `${gauge("Здоровье", selected.hp, selected.maxHp)}<p class="mono">${selected.ap} / 6 ОД · ${selected.ammo} / ${selected.weapon?.magazine ?? 0} зарядов</p>` : ""}
        <div class="action-grid">${Object.entries(modes).map(([key, name]) => {
          let reason = inputLocked ? "Ход противника" : !selected || selected.ap < balance.costs[key] ? "Недостаточно ОД" : "";
          if (!reason && key === "heal" && !selected.heal) reason = "Действие доступно медику";
          if (!reason && key === "fire" && !selected.ammo) reason = "Нужно зарядить оружие";
          return button(`${name} <small>${balance.costs[key]} ОД</small>`, "mode", key, mode === key ? "active" : "", reason);
        }).join("")}
        ${button("Перезарядка <small>2 ОД</small>", "reload", "", "", inputLocked || !selected?.weapon || selected.ap < balance.costs.reload || selected.ammo === selected.weapon.magazine ? "Перезарядка недоступна" : "")}</div>
        <p>${enemyTurn ? "Противники выполняют действия." : hint[mode]}</p>${button("Завершить ход", "end-turn", "", "primary full", inputLocked ? "Ход противника" : "")}`}
      </section>
      <section class="panel"><div class="panel-title"><span>${icon("journal")} БОЕВОЙ ЖУРНАЛ</span></div>
        <ol class="combat-log">${battle.log.map(text => `<li>${safe(text)}</li>`).join("")}</ol></section>
    </aside></div>`;
}

export const views = { galaxy: galaxyView, crew: crewView, ship: shipView, contracts: contractsView, inventory: inventoryView, market: marketView, factions: factionsView, journal: journalView };
