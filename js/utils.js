export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const integer = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
export const pick = (rng, values) => values[integer(rng, 0, values.length - 1)];
export const uid = () => globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
export const number = value => new Intl.NumberFormat("ru-RU").format(value);
export const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
export function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
