import { balance } from "../data/balance.js";
import { factions } from "../data/world.js";
import { activeContract } from "./contracts.js";
import { beginTurn, liveUnits, moveUnit, startBattle, useAction } from "./combat.js";
import { enemyAction } from "./combat-ai.js";
import { initialCamera, bindGalaxy, travelAnimation } from "./maps.js";
import { resolveBattle } from "./mission.js";
import { Music } from "./music.js";
import { readSave, readSettings, removeSave, writeSave, writeSettings } from "./save.js";
import { advanceDays, createState, dismiss, equip, hire, logEvent, randomIdentity, serviceShip, supplies, trade, travel, treat, unequip } from "./state.js";
import { battleView, button, dashboard, menuView, newGameForm, sections, views } from "./ui.js";
import { escape } from "./utils.js";
import { icon } from "./visuals.js";

export class Game {
  constructor(root, dialog, notice) {
    this.root = root;
    this.dialog = dialog;
    this.notice = notice;
    this.settings = readSettings();
    this.music = new Music(this.settings);
    this.state = null;
    this.busy = false;
    this.confirmation = null;
    this.updateMotion();
    for (const type of ["click", "keydown"]) {
      document.addEventListener(type, event => {
        if (event.isTrusted) this.music.start();
      }, { capture: true });
    }
    for (const element of [root, dialog]) element.addEventListener("click", event => this.handleClick(event));
    root.addEventListener("keydown", event => {
      if (!["Enter", " "].includes(event.key) || !(event.target instanceof SVGElement)) return;
      event.preventDefault();
      this.handleClick(event);
    });
    dialog.addEventListener("submit", event => this.submit(event));
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  }

  updateMotion() {
    this.motion = this.settings.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.documentElement.classList.toggle("no-motion", !this.motion);
  }

  openMenu() {
    this.state = null;
    this.music.setBattle(false);
    this.save = readSave();
    this.root.innerHTML = menuView(this.save);
  }

  openCampaign(state) {
    this.state = state;
    this.section = "galaxy";
    this.system = state.location;
    this.contractSystem = null;
    this.camera = initialCamera();
    this.member = null;
    this.unit = null;
    this.mode = "move";
    this.fx = null;
    this.saveStatus = "Сохранение загружено";
    this.render();
    if (state.battle?.turn === "enemy" && !state.battle.result) void this.playEnemy();
  }

  get selectedUnit() {
    if (!this.state?.battle) return null;
    const units = liveUnits(this.state.battle, "crew");
    return units.find(unit => unit.id === this.unit) ?? units[0];
  }

  render(keepFocus = true) {
    this.music.setBattle(Boolean(this.state.battle && !this.state.battle.result));
    const focused = keepFocus && this.root.contains(document.activeElement) ? document.activeElement?.dataset : null;
    const content = this.state.battle ? battleView(this) : views[this.section](this);
    this.root.innerHTML = dashboard(this, content);
    const map = this.root.querySelector("#galaxy-map");
    if (map) bindGalaxy(map, this.camera);
    if (focused?.action) {
      const match = [...this.root.querySelectorAll("[data-action]")].find(element =>
        element.dataset.action === focused.action && element.dataset.value === focused.value && !element.disabled);
      match?.focus({ preventScroll: true });
    }
  }

  persist(manual = false) {
    try {
      writeSave(this.state);
      this.saveStatus = manual ? "Сохранено вручную" : "Автосохранение выполнено";
      if (manual) this.notify("Кампания сохранена.", "success");
      return true;
    } catch {
      this.saveStatus = "Ошибка сохранения";
      this.notify("Не удалось записать сохранение в браузере.", "danger");
      return false;
    }
  }

  commit() {
    if (this.persist()) {
      const event = this.state.logs[0];
      if (event) this.notify(event.text, event.tone);
    }
    this.render(false);
  }

  notify(text, tone = "info") {
    clearTimeout(this.noticeTimer);
    this.notice.textContent = text;
    this.notice.className = "visible " + tone;
    this.noticeTimer = setTimeout(() => this.notice.classList.remove("visible"), 3800);
  }

  showDialog(title, body) {
    this.dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${button(icon("close"), "close", "", "icon-button", "", "Закрыть")}</div><div class="dialog-body">${body}</div>`;
    if (!this.dialog.open) this.dialog.showModal();
  }

  showSettings() {
    this.showDialog("Настройки", `<div class="form-stack">
      <label class="checkbox"><input type="checkbox" id="motion" ${this.settings.motion ? "checked" : ""}> Анимации звёзд и перелётов</label>
      <label class="checkbox"><input type="checkbox" id="music" ${this.settings.music ? "checked" : ""}> Фоновая музыка</label>
      <label for="music-volume"><span class="volume-label">Громкость музыки <output id="music-volume-value" for="music-volume">${this.settings.musicVolume}%</output></span>
        <input type="range" id="music-volume" min="0" max="100" step="1" value="${this.settings.musicVolume}"></label>
      <p>Прогресс хранится в браузере на этом устройстве.</p>
      <div class="actions">
        ${this.state ? button("Сохранить игру", "save") : ""}
        ${button("Загрузить сохранение", "load", "", "", readSave().state ? "" : "Нет доступного сохранения")}
        ${!this.state ? button("Удалить сохранение", "delete-save", "", "danger", this.save.state || this.save.error ? "" : "Нет сохранения") : ""}
      </div>
    </div>`);
    this.dialog.querySelector("#motion").addEventListener("change", event => {
      this.settings.motion = event.target.checked;
      this.updateMotion();
      this.saveSettings();
    });
    this.dialog.querySelector("#music").addEventListener("change", event => {
      this.settings.music = event.target.checked;
      this.music.update();
      this.saveSettings();
    });
    const volume = this.dialog.querySelector("#music-volume");
    const volumeValue = this.dialog.querySelector("#music-volume-value");
    volume.addEventListener("input", () => {
      this.settings.musicVolume = volume.valueAsNumber;
      volumeValue.value = `${this.settings.musicVolume}%`;
      this.music.update();
    });
    volume.addEventListener("change", () => this.saveSettings());
  }

  saveSettings() {
    try { writeSettings(this.settings); }
    catch { this.notify("Настройки не удалось сохранить.", "warning"); }
  }

  confirm(title, text, label, action) {
    this.confirmation = action;
    this.showDialog(title, `<div class="form-stack"><p>${escape(text)}</p><div class="actions">${button("Назад", "close")}${button(label, "confirm", "", "danger")}</div></div>`);
  }

  submit(event) {
    if (event.target.id !== "new-game") return;
    event.preventDefault();
    const identity = Object.fromEntries([...new FormData(event.target)].map(([key, value]) => [key, String(value).trim()]));
    if (Object.values(identity).some(value => !value || value.length > 40)) {
      const error = event.target.querySelector("#form-error");
      error.hidden = false;
      error.textContent = "Заполните все три поля (до 40 символов).";
      return;
    }
    this.dialog.close();
    this.openCampaign(createState(identity));
    this.commit();
  }

  async handleClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target || target.disabled || this.busy) return;
    const { action, value } = target.dataset;
    try {
      await this.dispatch(action, value);
    } catch (error) {
      this.notify(error.message, "warning");
    }
  }

  async dispatch(action, value) {
    const state = this.state;
    switch (action) {
      case "new":
        return this.showDialog("Регистрация компании", newGameForm(randomIdentity(), Boolean(this.save.state || this.save.error)));
      case "random": {
        const names = randomIdentity();
        for (const [key, name] of Object.entries(names)) this.dialog.querySelector(`[name="${key}"]`).value = name;
        this.dialog.querySelector("#form-error").hidden = true;
        return;
      }
      case "continue":
      case "load": {
        const { state: saved, error } = readSave();
        if (!saved) throw new Error(error || "Сохранение отсутствует.");
        this.dialog.close();
        this.openCampaign(saved);
        return;
      }
      case "settings": return this.showSettings();
      case "about":
        return this.showDialog("Об игре", '<p>«Космические наёмники» — одиночная тактическая RPG. Ищите контракты, путешествуйте между системами, нанимайте бойцов и управляйте кораблём.</p><p>В бою у каждого бойца 6 очков действий на раунд. Время в кампании идёт при перелётах, ожидании, обслуживании и вылазках.</p>');
      case "close": return this.dialog.close();
      case "confirm": {
        const confirm = this.confirmation;
        this.confirmation = null;
        this.dialog.close();
        return confirm?.();
      }
      case "delete-save":
        return this.confirm("Удалить сохранение?", "Сохранённая компания и весь её прогресс будут удалены.", "Удалить", () => {
          removeSave();
          this.openMenu();
          this.notify("Сохранение удалено.");
        });
      case "menu":
        if (!this.persist()) return;
        return this.openMenu();
      case "save":
        this.persist(true);
        return this.render();
      default:
        if (!state) return;
    }
    if (state.battle) return this.battleAction(action, value);
    return this.campaignAction(action, value);
  }

  async campaignAction(action, value) {
    const state = this.state;
    const member = id => state.crew.find(unit => unit.id === id) ?? state.crew[0];
    switch (action) {
      case "section":
        if (!Object.hasOwn(sections, value)) return;
        this.section = value;
        if (value === "contracts") this.contractSystem = null;
        return this.render(false);
      case "system":
        if (!state.galaxy[Number(value)]) return;
        this.system = Number(value);
        return this.render();
      case "navigate":
        this.section = "galaxy";
        this.system = Number(value);
        return this.render(false);
      case "reset-map":
        this.camera = initialCamera();
        return this.render();
      case "system-contracts":
        this.section = "contracts";
        this.contractSystem = Number(value);
        return this.render(false);
      case "all-contracts":
        this.contractSystem = null;
        return this.render();
      case "member":
        this.member = value;
        return this.render();
      case "travel": {
        const route = travel(state, Number(value));
        const saved = this.persist();
        this.busy = true;
        try {
          await travelAnimation(route.path, state.galaxy, this.root.querySelector("#galaxy-map"), this.motion);
        } finally {
          this.busy = false;
          this.render(false);
        }
        if (saved) this.notify(state.logs[0].text);
        return;
      }
      case "wait":
        advanceDays(state, 1);
        logEvent(state, "Компания провела день на стоянке.");
        break;
      case "buy": trade(state, value); break;
      case "sell": trade(state, value, true); break;
      case "supplies": supplies(state, value); break;
      case "service": serviceShip(state, value); break;
      case "hire": hire(state, value); this.member = value; break;
      case "treat": treat(state, member(value)); break;
      case "equip": equip(state, member(this.member), value); break;
      case "unequip": unequip(state, member(this.member), value); break;
      case "dismiss": {
        const selected = member(value);
        return this.confirm("Уволить бойца?", `${selected.name} покинет отряд вместе со своей экипировкой.`, "Уволить", () => {
          dismiss(state, value);
          this.member = null;
          this.commit();
        });
      }
      case "accept": {
        const contract = state.contracts[value];
        if (contract?.status !== "open" || activeContract(state)) throw new Error("Принять заказ сейчас нельзя.");
        contract.status = "accepted";
        logEvent(state, `Принят контракт «${contract.title}» · ${state.galaxy[contract.system].name}.`);
        break;
      }
      case "cancel-contract": {
        const contract = state.contracts[value];
        if (contract?.status !== "accepted") return;
        return this.confirm("Отменить контракт?", `Заказчик «${factions[contract.faction].name}» вернёт заказ на доску объявлений.`, "Отменить контракт", () => {
          contract.status = "open";
          logEvent(state, `Контракт «${contract.title}» отменён.`, "warning");
          this.commit();
        });
      }
      case "deploy":
        state.battle = startBattle(state, state.contracts[value]);
        this.mode = "move";
        this.unit = null;
        this.fx = null;
        logEvent(state, "Началась тактическая высадка.");
        break;
      default: return;
    }
    this.commit();
  }

  async battleAction(action, value) {
    const battle = this.state.battle;
    if (action === "section") return this.notify("Завершите операцию, чтобы вернуться к командному терминалу.");
    if (action === "resolve" && battle.result) {
      resolveBattle(this.state);
      this.fx = null;
      this.section = "contracts";
      this.contractSystem = null;
      const important = this.state.logs.find(entry => entry.text.startsWith("Контракт"));
      if (this.persist() && important) this.notify(important.text, important.tone);
      this.render(false);
      return;
    }
    if (battle.turn !== "crew" || battle.result) return;
    const unit = this.selectedUnit;
    switch (action) {
      case "unit":
        this.unit = value;
        this.mode = "move";
        this.fx = null;
        return this.render();
      case "mode":
        this.mode = value;
        this.fx = null;
        return this.render();
      case "end-turn":
        beginTurn(battle, "enemy");
        this.persist();
        return this.playEnemy();
      case "reload": this.fx = useAction(battle, unit, "reload"); break;
      case "cell": {
        const index = Number(value);
        const x = index % balance.grid;
        const y = Math.floor(index / balance.grid);
        const target = battle.units.find(candidate => candidate.hp > 0 && candidate.x === x && candidate.y === y);
        if (target?.side === "crew" && this.mode !== "heal") {
          this.unit = target.id;
          this.mode = "move";
          this.fx = null;
          return this.render();
        }
        this.fx = this.mode === "move" ? moveUnit(battle, unit, x, y) : useAction(battle, unit, this.mode, target);
        if (!this.fx) throw new Error("Действие недоступно. Проверьте ОД, дальность и линию видимости.");
        break;
      }
      default: return;
    }
    this.persist();
    this.render();
  }

  async playEnemy() {
    const battle = this.state.battle;
    this.busy = true;
    this.fx = null;
    this.render(false);
    try {
      for (const unit of liveUnits(battle, "enemy")) {
        while (!battle.result && unit.ap > 0) {
          this.fx = enemyAction(battle, unit);
          if (!this.fx) break;
          if (this.motion) {
            this.render(false);
            await new Promise(resolve => setTimeout(resolve, 245));
          }
        }
      }
      if (!battle.result) beginTurn(battle, "crew");
      this.mode = "move";
      this.persist();
    } finally {
      this.busy = false;
      this.render(false);
    }
  }
}
