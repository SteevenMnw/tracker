// ============================================================================
// body.js — Personnage anatomique face / dos, style « contour ».
// Une quarantaine de zones musculaires ; chaque zone est colorée selon son
// pourcentage d'utilisation (6 niveaux, voir activation.js). Demi-corps
// dessiné une fois puis symétrisé. Couleurs : variables CSS --fig-* / --heat-*.
// ============================================================================

const Body = (() => {
  const SIL = 'M100 60 L90 60 Q89 72 87 78 Q76 82 64 84 Q44 87 38 104 Q36 120 37 136 Q36 160 36 184 Q29 204 30 224 Q31 244 33 262 Q26 272 26 286 Q27 300 35 304 Q42 302 43 288 L43 262 Q45 244 50 222 Q55 200 54 186 Q57 170 59 154 Q60 140 61 134 Q63 150 65 166 Q68 182 70 200 Q70 212 68 222 Q62 236 61 256 Q60 280 62 304 Q64 326 68 346 Q63 366 64 386 Q67 410 72 432 Q69 444 71 454 L93 454 Q92 442 89 432 Q93 410 93 386 Q93 366 90 346 Q94 320 96 292 Q98 274 100 268 Z';
  const OUTLINE = SIL.replace(' Z', '').replace('M100 60 L90 60', 'M90 55');

  // [zone, nom, forme, angle des fibres]
  const FRONT = [
    ['neck', 'Sterno-cléido-mastoïdien', 'M89 58 Q93 70 98 82 L95 84 Q90 73 87 62 Z', 70],
    ['traps_upper', 'Trapèze supérieur', 'M88 66 Q87 75 84 79 Q74 83 65 85 Q75 88 86 86 Q91 84 92 79 Z', 20],
    ['delt_side', 'Deltoïde latéral', 'M63 85 Q45 88 39 104 Q36 122 43 140 Q46 121 50 105 Q54 93 64 87 Z', 95],
    ['delt_front', 'Deltoïde antérieur', 'M66 86 Q56 92 52 105 Q47 122 45 141 L49 142 Q56 130 62 112 Q68 96 77 89 Q72 85 66 86 Z', 110],
    ['pec_upper', 'Pectoral, faisceau claviculaire', 'M99 88 Q88 86 79 90 Q70 98 64 111 Q60 119 58 126 Q77 112 99 110 Z', 20],
    ['pec_lower', 'Pectoral, faisceau sternal', 'M99 113 Q77 115 59 129 Q65 144 78 148 Q90 150 99 147 Z', 0],
    ['serratus', 'Dentelé antérieur', 'M64 148 Q69 149 72 153 L67 157 Q64 153 64 148 Z M65 159 Q70 160 73 164 L68 168 Q65 164 65 159 Z M66 170 Q70 171 73 175 L69 178 Q66 175 66 170 Z', 150],
    ['obliques', 'Obliques', 'M75 151 Q84 155 86 163 L86 211 Q80 223 70 227 Q67 211 69 195 Q70 178 75 151 Z', 125],
    ['abs', 'Grand droit (abdos)', 'M87 151 Q93 149 98.6 150 L98.6 166 L87 166 Z M87 169 L98.6 169 L98.6 185 L87 185 Z M87 188 L98.6 188 L98.6 204 L87 204 Z M87 207 L98.6 207 L98.6 248 Q92 242 88 224 Z', 90],
    ['biceps', 'Biceps', 'M49 144 Q56 141 58 153 Q59 170 52 184 Q46 187 43 182 Q41 164 49 144 Z', 95],
    ['brachialis', 'Brachial', 'M44 143 Q38 153 37 168 Q37 178 39 184 L42 184 Q40 166 46 146 Z', 95],
    ['brachioradialis', 'Brachio-radial', 'M39 187 Q30 201 30 220 Q31 236 34 248 Q38 226 42 208 Q45 195 46 189 Z', 100],
    ['forearm_flex', 'Fléchisseurs de l\'avant-bras', 'M48 189 Q54 191 53 203 Q50 226 43 261 L36 261 Q35 250 37 238 Q41 214 48 189 Z', 100],
    ['tfl', 'Tenseur du fascia lata', 'M64 229 Q69 227 72 233 Q70 247 65 257 Q61 245 64 229 Z', 105],
    ['sartorius', 'Couturier', 'M73 229 Q77 229 78 235 Q84 270 91 318 Q92 334 90 343 L87 343 Q86 322 82 298 Q76 264 73 229 Z', 70],
    ['quads_rf', 'Droit fémoral (quadriceps)', 'M72 245 Q79 259 79 287 Q78 313 76 334 Q70 313 68 289 Q67 263 72 245 Z', 90],
    ['quads_vl', 'Vaste externe (quadriceps)', 'M65 260 Q62 276 62 296 Q63 319 68 339 L72 341 Q70 324 67 305 Q66 283 66 263 Z', 95],
    ['quads_vm', 'Vaste interne (quadriceps)', 'M81 301 Q88 309 88 325 Q87 338 81 344 Q75 336 76 320 Q77 308 81 301 Z', 60],
    ['adductors', 'Adducteurs', 'M88 247 Q96 253 98 263 Q96 283 90 303 Q86 283 84 267 Q84 253 88 247 Z', 60],
    ['tibialis', 'Tibial antérieur', 'M72 359 Q79 363 80 379 Q79 403 77 428 L74 428 Q73 403 71 381 Q70 367 72 359 Z', 92],
    ['calves', 'Mollets (jumeaux)', 'M84 359 Q92 369 92 389 Q90 405 86 410 Q82 392 82 376 Q82 365 84 359 Z M69 361 Q65 377 66 396 L70 398 Q69 378 70 361 Z', 90],
  ];

  const BACK = [
    ['infraspinatus', 'Infra-épineux', 'M71 96 Q81 104 86 118 Q88 130 83 138 Q73 134 67 124 Q65 110 71 96 Z', 30],
    ['teres', 'Grand rond', 'M64 126 Q72 134 81 140 Q77 146 68 146 Q62 140 64 126 Z', 20],
    ['lats', 'Grand dorsal', 'M62 137 Q72 147 84 151 Q90 155 91 169 L90 199 Q84 209 76 211 Q69 203 68 187 Q65 165 62 149 Z', 50],
    ['lower_back', 'Lombaires (érecteurs)', 'M92 171 L99 175 L99 231 Q93 229 88 221 Q90 199 92 171 Z', 90],
    ['traps_upper', 'Trapèze supérieur', 'M100 50 L91 58 Q89 72 87 78 Q76 82 64 84 Q74 88 86 92 Q93 92 100 94 Z', 160],
    ['traps_mid', 'Trapèze moyen et rhomboïdes', 'M100 96 Q92 94 86 94 Q76 91 67 88 Q76 102 86 114 Q92 120 100 122 Z', 0],
    ['traps_lower', 'Trapèze inférieur', 'M100 124 Q93 122 88 118 Q92 140 95 158 L100 172 Z', 70],
    ['delt_side', 'Deltoïde latéral', 'M62 85 Q44 88 39 104 Q36 122 43 140 Q46 122 49 108 Q53 95 63 87 Z', 95],
    ['delt_rear', 'Deltoïde postérieur', 'M65 87 Q56 91 52 103 Q49 117 47 132 Q55 120 61 108 Q66 98 72 92 Z', 160],
    ['triceps_lat', 'Triceps, vaste externe', 'M45 134 Q38 147 38 163 Q39 175 43 181 Q48 165 50 149 Q49 139 45 134 Z', 95],
    ['triceps_long', 'Triceps, longue portion', 'M51 137 Q58 147 59 161 Q57 175 50 185 Q46 183 45 179 Q50 163 51 147 Z', 95],
    ['forearm_ext', 'Extenseurs de l\'avant-bras', 'M38 187 Q30 201 30 222 Q31 244 33 261 L39 261 Q42 236 48 210 Q51 197 50 187 Z', 100],
    ['forearm_flex', 'Fléchisseurs de l\'avant-bras', 'M52 189 Q54 201 50 223 L45 247 Q46 223 49 207 Z', 100],
    ['glutes_med', 'Moyen fessier', 'M66 219 Q76 215 88 219 Q81 229 70 235 Q63 231 66 219 Z', 30],
    ['glutes', 'Grand fessier', 'M99 223 Q86 221 74 233 Q63 245 62 259 Q69 275 86 277 Q96 277 99 273 Z', 40],
    ['quads_vl', 'Vaste externe (quadriceps)', 'M62 271 Q61 301 64 331 L67 331 Q64 301 64 273 Z', 95],
    ['hams_bf', 'Biceps fémoral (ischios)', 'M65 279 Q68 305 70 329 Q72 341 70 348 L76 348 Q79 325 79 301 Q79 286 77 279 Z', 92],
    ['hams_st', 'Semi-tendineux (ischios)', 'M80 281 Q85 305 84 329 Q83 343 86 348 L90 348 Q94 327 93 303 Q91 287 89 281 Z', 88],
    ['adductors', 'Grand adducteur', 'M90 279 Q97 281 98 287 Q96 303 93 313 Q91 295 90 279 Z', 80],
    ['calves', 'Mollets (jumeaux)', 'M69 359 Q62 377 64 399 Q68 411 77 409 Q80 385 79 363 Z M81 361 Q92 369 93 391 Q91 411 81 415 Q80 389 81 361 Z', 90],
    ['soleus', 'Soléaire', 'M67 409 Q71 423 75 432 L85 432 Q89 421 90 409 Q80 421 67 409 Z', 90],
  ];

  const MIRROR = 'translate(200 0) scale(-1 1)';
  const esc = s => String(s ?? '').replace(/[<>"&]/g, '');

  // act : { zone: pourcentage 0-100 }
  function svg(side = 'front', act = {}, { label = true, className = '' } = {}) {
    const isFront = side === 'front';
    const list = isFront ? FRONT : BACK;
    const paths = list.map(([k, name, d]) => {
      const v = act[k] || 0;
      const lv = Activation.level(v);
      return `<path class="mu${lv ? ' h' + lv : ''}" data-m="${k}" d="${d}"><title>${name}${v ? ' · ' + v + ' %' : ''}</title></path>`;
    }).join('');
    const details = isFront
      ? '<ellipse class="fig-detail" cx="79" cy="351" rx="5" ry="6"/>'
      : '<path class="fig-detail" d="M100 94 L100 234"/>';
    const worked = Object.entries(act).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      .slice(0, 5).map(([k]) => Activation.NAMES[k] || k);
    const aria = `Personnage vu ${isFront ? 'de face' : 'de dos'}` + (worked.length ? ` : ${worked.join(', ')}` : '');
    const face = isFront
      ? '<path class="fig-detail" d="M93.5 32 h4 M102.5 32 h4 M97 46 Q100 47.5 103 46"/><ellipse class="fig-dot" cx="100" cy="214" rx="1.4" ry="2"/>'
      : '<path class="fig-detail" d="M87 28 Q100 18 113 28"/>';
    return `
      <svg class="body-svg ${className}" viewBox="0 0 200 460" role="img" aria-label="${esc(aria)}">
        <ellipse class="fig-body fig-line" cx="85" cy="36" rx="2.6" ry="5.5"/>
        <ellipse class="fig-body fig-line" cx="115" cy="36" rx="2.6" ry="5.5"/>
        <ellipse class="fig-body fig-line" cx="100" cy="34" rx="15" ry="23"/>
        <path class="fig-body" d="${SIL}"/>
        <path class="fig-body" d="${SIL}" transform="${MIRROR}"/>
        <path class="fig-body" d="M90 54 L110 54 L110 70 L90 70 Z"/>
        <g>${paths}${details}</g>
        <g transform="${MIRROR}">${paths}${details}</g>
        <path class="fig-outline" d="${OUTLINE}"/>
        <path class="fig-outline" d="${OUTLINE}" transform="${MIRROR}"/>
        ${face}
        ${label ? `<text class="body-label" x="100" y="458" text-anchor="middle">${isFront ? 'FACE' : 'DOS'}</text>` : ''}
      </svg>`;
  }

  function pair(act, opts = {}) {
    return `<div class="body-pair">${svg('front', act, opts)}${svg('back', act, opts)}</div>`;
  }

  // Lignes de jauge triées (zone, %, niveau)
  function rowsFrom(act) {
    return Object.entries(act).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ key: k, name: Activation.NAMES[k] || k, pct: v, level: Activation.level(v) }));
  }

  function meter(pct, level) {
    const on = Math.max(1, Math.round(pct / 10));
    return `<span class="meter" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < on ? 'h' + level : ''}"></i>`).join('')}</span>`;
  }

  // Feuille : grand personnage face/dos + jauge 10 crans et % par zone
  function openSheet(title, act, { eyebrow = 'Muscles sollicités', note = '' } = {}) {
    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';
    const rows = rowsFrom(act);
    overlay.innerHTML = `
      <div class="sheet muscles-sheet" role="dialog" aria-modal="true" aria-label="${esc(eyebrow)} : ${esc(title)}">
        <div class="sheet-handle"></div>
        <div class="sheet-bar">
          <div><p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(title)}</h2></div>
          <button type="button" class="icon-btn" data-close aria-label="Fermer">${Icons.x}</button>
        </div>
        <div class="muscles-figures">
          <div class="figure-box">${svg('front', act)}</div>
          <div class="figure-box">${svg('back', act)}</div>
        </div>
        <p class="tap-hint small muted" aria-live="polite">Touche un muscle ou une ligne pour le situer.</p>
        <div class="gauges">${rows.map(r => `
          <div class="gauge-row" data-m="${r.key}" role="button" tabindex="0" aria-label="Situer ${esc(r.name)} sur le personnage">
            <span class="gauge-name">${r.name}<small>${Activation.LEVEL_NAMES[r.level - 1]}</small></span>
            ${meter(r.pct, r.level)}
            <span class="gauge-pct">${r.pct} %</span>
          </div>`).join('') || '<p class="muted small">Muscles non renseignés pour cet exercice.</p>'}</div>
        ${note ? `<p class="small muted sheet-note">${note}</p>` : ''}
        <div class="legend">${Activation.LEVEL_NAMES.map((n, i) => `<span><i class="h${i + 1}"></i>${n}</span>`).join('')}</div>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('open'));
    const close = () => { overlay.classList.remove('open'); setTimeout(() => overlay.remove(), 250); };
    const hint = overlay.querySelector('.tap-hint');
    const sheet = overlay.querySelector('.sheet');
    let selected = null;
    // Met en évidence un muscle à la fois sur le personnage et dans la liste
    const select = (k, fromList) => {
      if (selected === k) k = null; // second appui = désélection
      selected = k;
      sheet.classList.toggle('has-sel', !!k);
      overlay.querySelectorAll('.gauge-row').forEach(r => r.classList.toggle('hl', r.dataset.m === k));
      overlay.querySelectorAll('path.mu').forEach(x => x.classList.toggle('sel', x.dataset.m === k));
      if (!k) { hint.textContent = 'Touche un muscle ou une ligne pour le situer.'; return; }
      const v = act[k] || 0;
      hint.innerHTML = `<strong>${Activation.NAMES[k] || k}</strong> · ${v ? v + ' % · ' + Activation.levelName(v) : 'non sollicité'}`;
      if (fromList) sheet.scrollTo({ top: 0, behavior: 'smooth' }); // remonte voir le personnage
    };
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-close]')) return close();
      const p = e.target.closest('path.mu');
      if (p) return select(p.dataset.m, false);
      const row = e.target.closest('.gauge-row[data-m]');
      if (row) select(row.dataset.m, true);
    });
    overlay.addEventListener('keydown', e => {
      const row = e.target.closest && e.target.closest('.gauge-row[data-m]');
      if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(row.dataset.m, true); }
    });
  }

  return { svg, pair, rowsFrom, meter, openSheet };
})();

window.Body = Body;
