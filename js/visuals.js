import { seeded } from "./utils.js";

const iconPaths = {
  logo: '<path d="M12 2 22 8v8l-10 6L2 16V8zM2 8l10 6 10-6M12 14v8M6 10l6-4 6 4"/>',
  galaxy: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-35 12 12)"/><path d="M20 3v4m-2-2h4"/>',
  crew: '<circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3M5 8a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 21v-2m20 2v-2"/>',
  ship: '<path d="m12 2 5 9 4 5v4l-9-3-9 3v-4l4-5zM10 22l2-2 2 2"/>',
  contracts: '<path d="M8 5H5v16h14V5h-3M8 3h8v4H8zM8 11h8m-8 4h8m-8 3h5"/>',
  inventory: '<path d="M3 7l9-4 9 4v11l-9 4-9-4zM3 7l9 4 9-4M12 11v11M7 5l9 4"/>',
  market: '<path d="M4 10v11h16V10M2 10l2-6h16l2 6M2 10a3 3 0 0 0 5 2 3 3 0 0 0 5 0 3 3 0 0 0 5 0 3 3 0 0 0 5-2M9 21v-5h6v5"/>',
  factions: '<path d="M5 22V3m0 1 6-2 8 3v11l-8-3-6 2"/>',
  journal: '<path d="M4 4h7v16H4zm9 0h7v16h-7zM7 8h2m-2 4h2m6-4h2m-2 4h2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="m10 3 4 0 1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2l-2-2 2-4 3 1 2-1z" transform="translate(0 -1)"/>',
  save: '<path d="M3 3h15l3 3v15H3zm4 0v6h10V3M7 21v-8h10v8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v7l4 2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>',
  random: '<path d="M3 7h3c6 0 6 10 12 10h3M3 17h3c6 0 6-10 12-10h3m-3-3 3 3-3 3m0 4 3 3-3 3"/>'
};
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] ?? iconPaths.target}</svg>`;

export function starField(seed, width = 900, height = 560, count = 220) {
  const rng = seeded(seed);
  return Array.from({ length: count }, () =>
    `<circle cx="${(rng() * width).toFixed(1)}" cy="${(rng() * height).toFixed(1)}" r="${(.35 + rng() * 1.18).toFixed(2)}" opacity="${(.15 + rng() * .68).toFixed(2)}"/>`).join("");
}

export function titleArt() {
  return `<svg class="title-art" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="space"><stop stop-color="#133244"/><stop offset=".52" stop-color="#0b1c2a"/><stop offset="1" stop-color="#050a13"/></radialGradient>
      <radialGradient id="planet" cx=".23" cy=".21" r=".75"><stop stop-color="#a8d1d1"/><stop offset=".25" stop-color="#477d8c"/><stop offset=".57" stop-color="#183b50"/><stop offset=".81" stop-color="#0a1a2a"/><stop offset="1" stop-color="#070d18"/></radialGradient>
      <radialGradient id="shadow" cx=".22" cy=".21" r=".73"><stop offset=".12" stop-color="#020612" stop-opacity="0"/><stop offset=".58" stop-color="#020612" stop-opacity=".16"/><stop offset="1" stop-color="#020612" stop-opacity=".95"/></radialGradient>
      <linearGradient id="limb" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#b3f3ff"/><stop offset=".42" stop-color="#6acbe4" stop-opacity=".5"/><stop offset=".73" stop-color="#193751" stop-opacity=".4"/><stop offset="1" stop-color="#152a44" stop-opacity=".08"/></linearGradient>
      <filter id="atmosphere"><feGaussianBlur stdDeviation="13"/></filter>
      <filter id="surface"><feTurbulence type="fractalNoise" baseFrequency=".009 .024" numOctaves="5" seed="12"/>
        <feColorMatrix type="matrix" values=".65 0 0 0 .11 0 .85 0 0 .24 0 0 1 0 .27 0 0 0 1 0"/>
      </filter>
      <clipPath id="globe"><circle cx="1095" cy="435" r="309"/></clipPath>
    </defs>
    <rect width="1440" height="900" fill="url(#space)"/>
    <g fill="#bcdeef" class="stars">${starField(402, 1440, 900, 410)}</g>
    <g transform="rotate(-23 1095 435)" fill="none" stroke="#92d7ed">
      <ellipse cx="1095" cy="435" rx="456" ry="320" opacity=".14" stroke-dasharray="3 9"/>
      <ellipse cx="1095" cy="435" rx="423" ry="307" opacity=".28"/>
      <ellipse cx="1095" cy="435" rx="483" ry="111" opacity=".17"/>
      <path d="M1454 653h43M726 223h43" opacity=".40"/>
    </g>
    <circle cx="1095" cy="435" r="312" fill="none" stroke="url(#limb)" stroke-width="18" filter="url(#atmosphere)"/>
    <circle cx="1095" cy="435" r="309" fill="url(#planet)"/>
    <g clip-path="url(#globe)">
      <rect x="775" y="115" width="650" height="650" filter="url(#surface)" opacity=".67" style="mix-blend-mode:overlay"/>
      <path d="M770 348Q995 280 1162 151M758 384Q934 365 1237 185M769 430Q957 405 1317 219M808 481Q1065 453 1390 275M853 546Q1086 514 1396 366M890 608Q1098 590 1418 436" fill="none" stroke="#c3e8ec" stroke-opacity=".13" stroke-width="12" filter="url(#atmosphere)"/>
      <circle cx="1095" cy="435" r="309" fill="url(#shadow)"/>
    </g>
    <circle cx="1095" cy="435" r="309" fill="none" stroke="url(#limb)" stroke-width="1.7"/>
    <g fill="none" stroke="#9cdef0" stroke-opacity=".42"><path d="M828 252h-28l-46-46h-60M1280 661h25l53 53h45"/><circle cx="827" cy="252" r="4"/><circle cx="1280" cy="661" r="4"/></g>
    <g fill="#8bdcf3"><circle cx="741" cy="594" r="3"/><circle cx="878" cy="140" r="2"/><circle cx="1319" cy="129" r="2"/><circle cx="1372" cy="690" r="2"/></g>
  </svg>`;
}

export function portrait(color, variant) {
  const marks = [
    '<path d="M30 33h12l3 7-5 5H30l-5-5zM48 33h12l5 7-5 5H50l-5-5z"/>',
    '<path d="m25 39 15-3 5 7 5-7 15 3-8 6H33z"/>',
    '<path d="M24 37h42v8H24zM31 34v14m28-14v14"/>',
    '<path d="M25 36h40v9H25zM45 34v13m-7-7h14"/>'
  ];
  return `<svg class="portrait" viewBox="0 0 90 83" aria-hidden="true" style="--role:${color}">
    <path d="M7 20V7h13m50 0h13v13M7 64v12h13m50 0h13V64" fill="none" stroke="currentColor" opacity=".42"/>
    <path d="M16 79l4-15 14-9-7-13 2-18 10-9h12l10 9 2 18-7 13 14 9 4 15z" fill="#121e2c" stroke="currentColor" stroke-opacity=".55"/>
    <path d="M29 27l16-7 16 7m-26 27 10 7 10-7m-10 7v18M20 64l13 8m37-8-13 8" stroke="currentColor" stroke-opacity=".45" fill="none"/>
    <g stroke="currentColor" fill="currentColor" fill-opacity=".26">${marks[variant % 4]}</g>
  </svg>`;
}
