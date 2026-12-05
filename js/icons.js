// ============================================================================
// icons.js — Icônes SVG au trait (héritent de la couleur du texte)
// ============================================================================

const Icons = (() => {
  const svg = (d, size = 20) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  return {
    svg,
    x: svg('<path d="M18 6 6 18M6 6l12 12"/>', 18),
    archive: svg('<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>'),
    up: svg('<path d="m6 15 6-6 6 6"/>', 18),
    down: svg('<path d="m6 9 6 6 6-6"/>', 18),
    left: svg('<path d="m15 6-6 6 6 6"/>', 18),
    right: svg('<path d="m9 6 6 6-6 6"/>', 18),
    swap: svg('<path d="M4 7h13l-3-3"/><path d="M20 17H7l3 3"/>', 18),
    replace: svg('<path d="M4 7h13l-3-3"/><path d="M20 17H7l3 3"/>', 18),
    trash: svg('<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>', 18),
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13 7 4 4"/>', 18),
    share: svg('<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', 18),
    download: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', 18),
    pin: svg('<path d="M12 17v5"/><path d="M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6Z"/>', 18),
    plus: svg('<path d="M12 5v14M5 12h14"/>', 18),
    check: svg('<path d="M5 12.5 10 17l9-10"/>', 20),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>', 20),
    play: svg('<path d="m10 8 6 4-6 4V8Z"/><rect x="2" y="4" width="20" height="16" rx="4"/>', 16),
    alert: svg('<path d="M12 9v4"/><path d="M12 17h.01"/><circle cx="12" cy="12" r="9"/>', 18),
    trend: svg('<path d="M3 17 9 11l4 4 8-8"/><path d="M14 7h7v7"/>', 18),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 18),
    // Onglets
    tabSessions: svg('<path d="M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12"/>', 22),
    tabWeek: svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>', 22),
    tabHistory: svg('<path d="M12 7v5l3 2"/><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', 22),
    tabStats: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 22),
    tabMeasures: svg('<path d="M3 17 17 3l4 4L7 21H3v-4Z"/><path d="m14 6 4 4M10 10l2 2M7 13l2 2"/>', 22),
    tabSettings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>', 22),
  };
})();

window.Icons = Icons;
