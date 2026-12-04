import { balance } from "../data/balance.js";
import { awardExperience } from "./characters.js";
import { addItem, advanceDays, logEvent } from "./state.js";
import { clamp } from "./utils.js";

export function resolveBattle(state) {
  const battle = state.battle;
  const contract = state.contracts[battle?.contractId];
  if (!battle?.result || contract?.status !== "accepted") throw new Error("Бой ещё продолжается.");
  const victory = battle.result === "victory";
  const fallen = [];
  state.crew = state.crew.filter(member => {
    const unit = battle.units.find(candidate => candidate.id === member.id);
    if (!unit.hp) {
      fallen.push(member.name);
      return false;
    }
    member.hp = unit.hp;
    member.stats.missions++;
    member.stats.kills += unit.kills;
    if (member.hp < member.maxHp / 2) member.injuries = ["Боевые ранения"];
    if (victory) awardExperience(member, balance.xpPerMission);
    return true;
  });
  contract.status = victory ? "completed" : "failed";
  state.reputation[contract.faction] = clamp(state.reputation[contract.faction] + (victory ? 9 : -6), -100, 100);
  if (victory) {
    state.credits += contract.reward;
    const loot = addItem(state, "alloy");
    addItem(state, contract.difficulty >= 2 ? "shield" : "medical");
    logEvent(state, `Контракт выполнен · +${contract.reward} кр. · +${balance.xpPerMission} опыта выжившим${loot ? " · трофеи на складе" : " · склад заполнен"}.`, "success");
  } else {
    state.ship.hull = Math.max(1, state.ship.hull - 24);
    logEvent(state, "Контракт провален. Корпус повреждён при эвакуации.", "danger");
  }
  for (const name of fallen) logEvent(state, `Погиб в бою · ${name}.`, "danger");
  state.battle = null;
  advanceDays(state, 1);
  return victory;
}
