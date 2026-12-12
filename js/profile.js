// ============================================================================
// profile.js — Profil de l'utilisateur (objectif, niveau, rythme, effort,
// zones fragiles, muscles prioritaires). Chaque téléphone = une personne :
// le profil est rangé dans le store « settings » (clé 'profile'), il voyage
// avec la sauvegarde et sert à adapter les conseils de progression.
// ============================================================================

const Profile = (() => {
  const KEY = 'profile';

  const QUESTIONS = [
    { key: 'goal', title: 'Ton objectif principal ?', options: [
      { v: 'hypertrophy', l: 'Prendre du muscle', d: 'Progresser surtout en répétitions, puis en charge' },
      { v: 'strength', l: 'Gagner en force', d: 'Monter la charge dès que possible' },
      { v: 'recomp', l: 'Perdre du gras sans perdre de muscle', d: 'Garder ses charges est déjà une réussite' },
      { v: 'health', l: 'Forme et santé', d: 'Progresser sans forcer, en douceur' },
    ] },
    { key: 'level', title: 'Depuis combien de temps tu t’entraînes sérieusement ?', options: [
      { v: 'beginner', l: 'Moins d’un an', d: 'Tu progresses vite : paliers plus gros' },
      { v: 'intermediate', l: '1 à 3 ans', d: 'Progression régulière' },
      { v: 'advanced', l: 'Plus de 3 ans', d: 'Petits paliers, chaque rep compte' },
    ] },
    { key: 'pace', title: 'Comment tu veux progresser ?', options: [
      { v: 'cautious', l: 'Prudemment', d: '+1 rep sur une seule série à la fois, petits paliers de charge' },
      { v: 'balanced', l: 'Normalement', d: '+1 rep sur chaque série' },
      { v: 'ambitious', l: 'Vite', d: 'Jusqu’à +2 reps par série, paliers de charge plus gros' },
    ] },
    { key: 'effort', title: 'Jusqu’où tu pousses tes séries ?', options: [
      { v: 'far', l: 'Je garde 3 reps ou plus en réserve', d: 'Confortable' },
      { v: 'close', l: '1 à 2 reps en réserve', d: 'Le meilleur compromis pour progresser' },
      { v: 'failure', l: 'Jusqu’à l’échec', d: 'Je ne peux plus faire une seule rep' },
    ] },
    { key: 'pain', multi: true, title: 'Des douleurs ou des zones fragiles ?', hint: 'Plusieurs choix possibles', options: [
      { v: 'elbows', l: 'Coudes' }, { v: 'shoulders', l: 'Épaules' }, { v: 'knees', l: 'Genoux' }, { v: 'back', l: 'Bas du dos' },
    ], none: 'Aucune' },
    { key: 'priority', multi: true, title: 'Des muscles à prioriser ?', hint: 'Leurs conseils seront un peu plus ambitieux', options: [
      { v: 'chest', l: 'Pecs' }, { v: 'back', l: 'Dos' }, { v: 'shoulders', l: 'Épaules' }, { v: 'arms', l: 'Bras' },
      { v: 'legs', l: 'Jambes' }, { v: 'glutes', l: 'Fessiers' }, { v: 'abs', l: 'Abdos' },
    ], none: 'Aucun en particulier' },
  ];

  const DEFAULTS = { goal: 'hypertrophy', level: 'intermediate', pace: 'balanced', effort: 'close', pain: [], priority: [] };

  // Muscles du catalogue → groupes prioritaires
  const GROUP = {
    pectorals: 'chest', lats: 'back', mid_back: 'back', traps: 'back', rear_delts: 'shoulders', front_delts: 'shoulders', side_delts: 'shoulders',
    biceps: 'arms', triceps: 'arms', forearms: 'arms', quads: 'legs', hamstrings: 'legs', calves: 'legs', glutes: 'glutes', abs: 'abs', obliques: 'abs', lower_back: 'back',
  };

  async function get() {
    const p = await DB.getSetting(KEY, null);
    return p ? { ...DEFAULTS, ...p } : null;
  }
  async function getOrDefault() { return (await get()) || { ...DEFAULTS, isDefault: true }; }

  function label(key, v) {
    const q = QUESTIONS.find(x => x.key === key);
    if (!q) return v;
    if (Array.isArray(v)) return v.length ? v.map(x => (q.options.find(o => o.v === x) || {}).l || x).join(', ') : q.none;
    return (q.options.find(o => o.v === v) || {}).l || v;
  }

  function summaryHtml(p) {
    const rows = [['Objectif', 'goal'], ['Expérience', 'level'], ['Rythme', 'pace'], ['Effort', 'effort'], ['Zones fragiles', 'pain'], ['Priorités', 'priority']];
    return `<dl class="profile-summary">${rows.map(([t, k]) => `<dt>${t}</dt><dd>${label(k, p[k])}</dd>`).join('')}</dl>`;
  }

  // Questionnaire en feuille, une question par écran
  function open({ initial = null, canLater = true } = {}) {
    return new Promise(resolve => {
      const ans = { ...DEFAULTS, ...(initial || {}) };
      const answered = new Set(initial ? QUESTIONS.map(q => q.key) : []);
      let step = 0;
      const overlay = document.createElement('div');
      overlay.className = 'sheet-overlay profile-overlay';
      overlay.innerHTML = '<div class="sheet profile-sheet" role="dialog" aria-modal="true" aria-label="Mon profil"></div>';
      const sheet = overlay.firstElementChild;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));

      const close = result => {
        overlay.classList.remove('open');
        setTimeout(() => overlay.remove(), 280);
        resolve(result);
      };

      const draw = () => {
        const q = QUESTIONS[step];
        const val = ans[q.key];
        const isSel = v => q.multi ? val.includes(v) : (answered.has(q.key) && val === v);
        const ready = q.multi || answered.has(q.key);
        sheet.innerHTML = `
          <div class="sheet-handle"></div>
          ${step === 0 && !initial ? `<p class="profile-intro">Quelques questions pour que les conseils de progression soient faits pour <strong>toi</strong>. Tu pourras tout changer dans Réglages → Mon profil.</p>` : ''}
          <div class="profile-dots">${QUESTIONS.map((_, i) => `<span class="${i === step ? 'on' : i < step ? 'done' : ''}"></span>`).join('')}</div>
          <h2 class="profile-q">${q.title}</h2>
          ${q.hint ? `<p class="muted small">${q.hint}</p>` : ''}
          <div class="profile-options">
            ${q.multi ? `<button type="button" class="profile-opt ${val.length === 0 ? 'active' : ''}" data-none="1"><span class="po-l">${q.none}</span></button>` : ''}
            ${q.options.map(o => `<button type="button" class="profile-opt ${isSel(o.v) ? 'active' : ''}" data-v="${o.v}"><span class="po-l">${o.l}</span>${o.d ? `<span class="po-d">${o.d}</span>` : ''}</button>`).join('')}
          </div>
          <div class="profile-nav">
            ${step > 0 ? '<button type="button" class="btn btn-ghost" data-nav="back">Retour</button>'
              : (canLater ? '<button type="button" class="btn btn-ghost" data-nav="later">Plus tard</button>' : '<button type="button" class="btn btn-ghost" data-nav="later">Annuler</button>')}
            <button type="button" class="btn btn-primary" data-nav="next" ${ready ? '' : 'disabled'}>${step === QUESTIONS.length - 1 ? 'Terminer' : 'Suivant'}</button>
          </div>`;
      };

      sheet.addEventListener('click', async e => {
        const q = QUESTIONS[step];
        const opt = e.target.closest('.profile-opt');
        if (opt) {
          if (opt.dataset.none) ans[q.key] = [];
          else if (q.multi) {
            const v = opt.dataset.v;
            ans[q.key] = ans[q.key].includes(v) ? ans[q.key].filter(x => x !== v) : [...ans[q.key], v];
          } else {
            ans[q.key] = opt.dataset.v;
            answered.add(q.key);
            draw();
            // Choix unique : on passe à la suite tout seul
            setTimeout(() => { if (QUESTIONS[step] === q && step < QUESTIONS.length - 1) { step++; draw(); } }, 220);
            return;
          }
          answered.add(q.key);
          draw();
          return;
        }
        const nav = e.target.closest('[data-nav]');
        if (!nav) return;
        if (nav.dataset.nav === 'later') return close(null);
        if (nav.dataset.nav === 'back') { step--; draw(); return; }
        if (step < QUESTIONS.length - 1) { step++; draw(); return; }
        const profile = { ...ans, answeredAt: new Date().toISOString() };
        await DB.setSetting(KEY, profile);
        close(profile);
      });
      draw();
    });
  }

  // ---- Lecture du profil pour un exercice ----
  function exerciseInfo(ex) {
    const cat = Exercises.getCatalogExercise(ex.id) || {};
    const muscles = cat.muscles || ex.muscles || [];
    const id = String(ex.id || '');
    const main = muscles[0];
    const joints = [];
    if (['biceps', 'triceps', 'forearms'].includes(main) || /dip|skull|pushdown|triceps/.test(id)) joints.push('elbows');
    if (['front_delts', 'side_delts', 'pectorals'].includes(main) || /press|dip|raise/.test(id) && muscles.some(m => /delts/.test(m))) joints.push('shoulders');
    if (main === 'quads' || /squat|lunge|leg_press|leg_extension|split/.test(id)) joints.push('knees');
    if (muscles.includes('lower_back') || /deadlift|good_morning|barbell_row|tbar_row|back_squat|front_squat|hyperextension|clean/.test(id)) joints.push('back');
    // Muscle principal seulement : le développé couché n'est pas un exercice « bras »
    const groups = GROUP[main] ? [GROUP[main]] : [];
    return { cat, joints, groups, compound: !!cat.isCompound };
  }

  return { QUESTIONS, DEFAULTS, get, getOrDefault, open, label, summaryHtml, exerciseInfo };
})();
