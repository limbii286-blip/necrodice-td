// ============================================================================
// RIFTWARD — Crafted Hextech SVG Icon Library
// Crisp, scalable vector icons replacing generic Unicode emojis in HUD/UI.
// ============================================================================

const svg = (paths, vb = '0 0 24 24', cls = 'hx-ico') =>
  `<svg class="${cls}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  heart: svg(
    `<path d="M12 20.5s-7.5-4.7-9.3-9.3C1.4 7.8 3.6 4.5 7 4.5c2 0 3.7 1 5 2.7 1.3-1.7 3-2.7 5-2.7 3.4 0 5.6 3.3 4.3 6.7-1.8 4.6-9.3 9.3-9.3 9.3z" fill="currentColor" fill-opacity="0.22"/>`
  ),
  coin: svg(
    `<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.18"/><path d="M12 7v10M9.5 10c0-1.1 1.1-2 2.5-2s2.5.7 2.5 1.8c0 1.3-1.4 1.8-2.5 2.2-1.1.4-2.5.9-2.5 2.2 0 1.1 1.1 1.8 2.5 1.8s2.5-.9 2.5-2"/>`
  ),
  mana: svg(
    `<path d="M12 2.5 19.5 12 12 21.5 4.5 12 12 2.5z" fill="currentColor" fill-opacity="0.22"/><path d="M12 7v10M8.5 12h7"/>`
  ),
  wave: svg(
    `<path d="M4 18V5l13 4.5L4 14" fill="currentColor" fill-opacity="0.2"/><path d="M4 20V4M17 9.5l3-1v7l-3-1"/>`
  ),
  relic: svg(
    `<path d="M8 4h8l1 4-2 2v7a3 3 0 0 1-6 0v-7L7 8l1-4z" fill="currentColor" fill-opacity="0.2"/><path d="M9 4v3m6-3v3M7 8h10"/>`
  ),
  speed: svg(
    `<path d="M5 6l6 6-6 6M13 6l6 6-6 6"/>`
  ),
  pause: svg(
    `<rect x="6.5" y="5" width="3.5" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="3.5" height="14" rx="1" fill="currentColor"/>`
  ),
  play: svg(
    `<path d="M7 5l12 7-12 7V5z" fill="currentColor"/>`
  ),
  soundOn: svg(
    `<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" fill-opacity="0.2"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>`
  ),
  soundOff: svg(
    `<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor" fill-opacity="0.18"/><path d="M16 9l5 6m0-6l-5 6"/>`
  ),
  codex: svg(
    `<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16.5H6.5A2.5 2.5 0 0 0 4 22V5.5z" fill="currentColor" fill-opacity="0.16"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20M9 8h6M9 12h4"/>`
  ),
  home: svg(
    `<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" fill="currentColor" fill-opacity="0.16"/>`
  ),
  flame: svg(
    `<path d="M12 2.5c2.5 3.5 6 6.2 6 10.5a6 6 0 1 1-12 0c0-2.4 1.1-4.5 2.6-6.2.2 1.7 1.3 2.7 2.4 2.7 0-2.7.5-5 1-7z" fill="currentColor" fill-opacity="0.24"/>`
  ),
  comet: svg(
    `<path d="M19.5 4.5L11 13m8.5-8.5-4.5 1m4.5-1-1 4.5" /><circle cx="8.5" cy="15.5" r="4.5" fill="currentColor" fill-opacity="0.28"/>`
  ),
  glacial: svg(
    `<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>`
  ),
  overdrive: svg(
    `<path d="M13 2.5 5 13h6l-1 8.5L19 11h-6l0-8.5z" fill="currentColor" fill-opacity="0.25"/>`
  ),
  smite: svg(
    `<path d="M14.5 3.5 20.5 9.5 10 20H4v-6L14.5 3.5z" fill="currentColor" fill-opacity="0.2"/><path d="M12 6l6 6M4 20l4-4"/>`
  ),
  cleave: svg(
    `<circle cx="12" cy="12" r="8" stroke-dasharray="4 3"/><path d="M15.5 4.5 19.5 8.5 9.5 18.5H5.5v-4L15.5 4.5z" fill="currentColor" fill-opacity="0.24"/>`
  ),
  rally: svg(
    `<path d="M6 21V4m0 1h12l-2.5 4L18 13H6" fill="currentColor" fill-opacity="0.24"/>`
  ),
  sell: svg(
    `<circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity="0.16"/><path d="M9 12h6M12 9v6" transform="rotate(45 12 12)"/>`
  ),
  upgrade: svg(
    `<path d="M12 4l6 6h-4v9h-4v-9H6l6-6z" fill="currentColor" fill-opacity="0.25"/>`
  ),
  target: svg(
    `<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>`
  ),
  trophy: svg(
    `<path d="M7 4h10v5a5 5 0 0 1-10 0V4z" fill="currentColor" fill-opacity="0.22"/><path d="M7 6H4v2a3 3 0 0 0 3 3m10-5h3v2a3 3 0 0 1-3 3m-5 3v4m-4 2h8"/>`
  ),
  shield: svg(
    `<path d="M12 3l7.5 3v6c0 4.8-3.2 8.2-7.5 9.5C7.7 20.2 4.5 16.8 4.5 12V6L12 3z" fill="currentColor" fill-opacity="0.22"/>`
  ),
  scales: svg(
    `<path d="M12 3v18M6 7h12M6 7l-3 6h6L6 7zm12 0l-3 6h6l-3-6zM8 21h8"/>`
  ),
  star: svg(
    `<path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9L12 3z" fill="currentColor" fill-opacity="0.28"/>`
  ),
  sword: svg(
    `<path d="M19 4l-9 9m0 0-3-1-3 3 4 4 3-3-1-3zm4-8 2 2-8 8"/>`
  ),
  close: svg(
    `<path d="M6 6l12 12M18 6L6 18"/>`
  ),
  dice: svg(
    `<polygon points="12,2.5 20.5,7.2 20.5,16.8 12,21.5 3.5,16.8 3.5,7.2" fill="currentColor" fill-opacity="0.18"/><polygon points="12,6.5 17,14.5 7,14.5"/><path d="M12 2.5v4m8.5.7-3.5 7.3m-13.5-7.3 3.5 7.3M12 21.5l-5-7m5 7 5-7"/>`
  ),
};
