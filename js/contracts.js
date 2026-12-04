import { balance } from "../data/balance.js";
import { contractTypes } from "../data/world.js";
import { uid } from "./utils.js";

const titles = ["Разрыв блокады", "Налёт на «Корсар»", "Тихий коридор", "Последний сигнал", "Перехват у маяка"];
const briefings = [
  "Пираты перехватывают транспортники у навигационного маяка. Заказчик оплатит зачистку их укрепления.",
  "Перехваченный сигнал вывел патруль на абордажную группу. Высадитесь на её базе и устраните угрозу.",
  "Торговый коридор закрыт после серии налётов. Уничтожьте отряд, прикрывающий перевалочный пункт."
];

export function refreshContracts(state) {
  for (const system of state.galaxy) {
    system.contracts = system.contracts.filter(id => {
      const contract = state.contracts[id];
      if (contract?.status === "accepted") return true;
      if (contract?.status !== "open") return false;
      if (state.day - contract.postedDay < balance.contractLifetime) return true;
      delete state.contracts[id];
      return false;
    });
    const quota = system.id === 0 ? 2 : 1;
    while (system.contracts.length < quota) {
      const type = "pirates";
      const index = system.id + Math.floor(state.day / balance.contractRefresh) + system.contracts.length;
      const difficulty = system.id === 0 ? 1 : Math.ceil(system.danger / 2);
      const contract = {
        id: uid(), type, title: titles[index % titles.length], description: briefings[index % briefings.length],
        faction: system.faction, system: system.id, difficulty, postedDay: state.day,
        reward: balance.contractBaseReward + difficulty * balance.contractDifficultyReward,
        status: "open", objective: contractTypes[type].objective
      };
      state.contracts[contract.id] = contract;
      system.contracts.push(contract.id);
    }
  }
}

export function activeContract(state) {
  return Object.values(state.contracts).find(contract => contract.status === "accepted");
}
