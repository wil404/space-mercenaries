import { attributes, classes, firstNames, lastNames, traits } from "../data/crew.js";
import { balance } from "../data/balance.js";
import { integer, pick, uid } from "./utils.js";

export function createMercenary(classId = pick(Math.random, Object.keys(classes))) {
  const role = classes[classId];
  return {
    id: uid(), name: pick(Math.random, firstNames) + " " + pick(Math.random, lastNames),
    race: "human", classId, specialty: role.specialty, level: 1, xp: 0,
    hp: role.hp, maxHp: role.hp, morale: 75, wage: role.wage,
    attributes: Object.fromEntries(Object.keys(attributes).map(key => [key, integer(Math.random, 5, 10)])),
    traits: [pick(Math.random, traits)], abilities: [role.ability],
    equipment: { primary: role.weapon, armor: role.armor }, injuries: [],
    stats: { missions: 0, kills: 0 }
  };
}

export function recruitPool(crew = [], count = 3, classIds = []) {
  const names = new Set(crew.map(member => member.name));
  return Array.from({ length: count }, (_, index) => {
    let member;
    do member = createMercenary(classIds[index]); while (names.has(member.name));
    names.add(member.name);
    return member;
  });
}

export function awardExperience(member, xp) {
  member.xp += xp;
  while (member.xp >= balance.xpPerLevel * member.level) {
    member.xp -= balance.xpPerLevel * member.level;
    member.level++;
    member.maxHp += 4;
    member.hp += 4;
    member.attributes.perception++;
  }
}
