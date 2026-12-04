export const slots = {
  primary: "Основное оружие", secondary: "Дополнительное оружие", armor: "Броня",
  helmet: "Шлем", shield: "Энергетический щит", implant: "Имплант"
};
export const categories = { ...slots, consumable: "Расходник", ammo: "Боеприпасы", resource: "Ресурс" };
export const rarities = { common: "Обычный", uncommon: "Необычный", rare: "Редкий", epic: "Эпический", legendary: "Легендарный" };
const definitions = {
  carbine: ["Карабин «Искра»", "Универсальное оружие для абордажных групп.", "primary", "common", 420, { damage: 12, range: 7, magazine: 5 }],
  scatter: ["Дробовик «Кварц»", "Мощный выстрел на короткой дистанции.", "primary", "common", 470, { damage: 17, range: 4, magazine: 3 }],
  longshot: ["Винтовка «Параллакс»", "Дальнобойная винтовка с оптическим модулем.", "primary", "uncommon", 670, { damage: 17, range: 10, magazine: 3 }],
  pulse: ["Импульсный ПП", "Компактное оружие для экипажей станций.", "primary", "common", 360, { damage: 10, range: 6, magazine: 6 }],
  ion: ["Копьё «Ион»", "Редкая винтовка с ускоренным плазменным зарядом.", "primary", "rare", 980, { damage: 21, range: 8, magazine: 4 }, 2],
  sidearm: ["Пистолет «Контур»", "Резервное оружие для ближнего боя.", "secondary", "common", 230, { damage: 9, range: 5, magazine: 5 }],
  vest: ["Бронежилет «Вектор»", "Композитная защита под скафандр.", "armor", "common", 235, { armor: 2 }],
  plate: ["Панцирь «Бастион»", "Тяжёлая абордажная броня.", "armor", "uncommon", 610, { armor: 5 }],
  helmet: ["Шлем «Сфера»", "Усиленный визор и защитная оболочка.", "helmet", "common", 280, { armor: 1, aim: 3 }],
  shield: ["Щит «Фаза»", "Полевой генератор гасит часть входящего урона.", "shield", "rare", 690, { armor: 3 }],
  implant: ["Узел «Синопсис»", "Нейроимплант стабилизирует наведение.", "implant", "epic", 940, { aim: 10 }, 2],
  medical: ["Медпакет", "Восстанавливает здоровье бойца вне боя.", "consumable", "common", 110, { heal: 12 }],
  cells: ["Импульсные ячейки", "Запечатанный ящик, ликвидный товар на станциях.", "ammo", "common", 55, { cells: 20 }],
  alloy: ["Титановый сплав", "Ценный материал из обломков кораблей.", "resource", "uncommon", 145, { purity: 98 }]
};
export const items = Object.fromEntries(Object.entries(definitions).map(([id, entry]) => {
  const [name, description, type, rarity, price, stats, level = 1] = entry;
  return [id, { id, name, description, type, rarity, price, stats, requirements: { level } }];
}));
export const statNames = { damage: "Урон", range: "Дальность", magazine: "Магазин", armor: "Защита", aim: "Точность", heal: "Лечение", cells: "Зарядов в ящике", purity: "Чистота, %" };
