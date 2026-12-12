// ============================================================================
// workout.js — Mode "séance en cours" : un exercice à la fois, ordre libre,
// remplacement / ajout / retrait d'exercices (journalisés pour l'export)
// ============================================================================

const Workout = (() => {
  let current = null;
  let timerInterval = null;
  let timerEndsAt = 0;
  let audioCtx = null;

  // ---- Timer ----
  let warned10 = false;
  function startTimer(seconds) {
    cancelTimer();
    ensureAudio(); // appelé depuis un appui : déverrouille le son sur iPhone
    timerEndsAt = Date.now() + seconds * 1000;
    warned10 = seconds <= 10;
    document.getElementById('timer-modal').classList.add('open');
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      updateTimerDisplay();
      const rem = Math.max(0, Math.round((timerEndsAt - Date.now()) / 1000));
      if (rem <= 0) finishTimer();
      else if (!warned10 && rem <= 10) { warned10 = true; warnSoon(); }
    }, 250);
  }

  function adjustTimer(deltaSec) {
    timerEndsAt += deltaSec * 1000;
    if (timerEndsAt < Date.now()) timerEndsAt = Date.now();
    if ((timerEndsAt - Date.now()) / 1000 > 10.5) warned10 = false;
    updateTimerDisplay();
  }

  function cancelTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    document.getElementById('timer-modal').classList.remove('open');
    document.getElementById('mini-timer').classList.remove('show');
  }

  function minimizeTimer() {
    document.getElementById('timer-modal').classList.remove('open');
    document.getElementById('mini-timer').classList.add('show');
  }

  function expandTimer() {
    if (!timerInterval) return;
    document.getElementById('mini-timer').classList.remove('show');
    document.getElementById('timer-modal').classList.add('open');
  }

  async function soundPrefs() {
    return {
      on: await DB.getSetting('soundEnabled', true),
      volume: Number(await DB.getSetting('soundVolume', 60)),
      warn: await DB.getSetting('soundWarn10', true),
      vibrate: await DB.getSetting('vibrationEnabled', true),
    };
  }

  // 10 s avant la fin : un petit bip discret
  async function warnSoon() {
    const p = await soundPrefs();
    if (!p.warn) return;
    if (p.on) playTick(p.volume);
    if (p.vibrate && navigator.vibrate) { try { navigator.vibrate(60); } catch (e) {} }
  }

  async function finishTimer() {
    cancelTimer();
    const p = await soundPrefs();
    if (p.on) playBeep(p.volume);
    if (p.vibrate && navigator.vibrate) {
      try { navigator.vibrate([200, 100, 200, 100, 400]); } catch (e) {}
    }
    flashBody();
  }

  function updateTimerDisplay() {
    const remaining = Math.max(0, Math.round((timerEndsAt - Date.now()) / 1000));
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    const txt = `${m}:${String(s).padStart(2, '0')}`;
    document.getElementById('timer-display').textContent = txt;
    const mini = document.getElementById('mini-timer-text');
    if (mini) mini.textContent = txt;
  }

  function ensureAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) { console.warn('Audio non disponible', e); }
    return audioCtx;
  }

  // Volume 0-100 → gain (courbe proche de l'oreille ; 100 = plein volume)
  const gainOf = v => Math.pow(Math.max(0, Math.min(100, Number(v) || 0)) / 100, 1.6);

  function tone(freq, start, duration, peak) {
    const ctx = ensureAudio();
    if (!ctx || !(peak > 0)) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const t0 = ctx.currentTime + start;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.02);
      gain.gain.linearRampToValueAtTime(0, t0 + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (e) { console.warn('Audio non disponible', e); }
  }

  function playBeep(volume = 60) {
    const g = gainOf(volume);
    tone(880, 0, 0.18, g);
    tone(880, 0.22, 0.18, g);
    tone(1320, 0.44, 0.35, g);
  }

  function playTick(volume = 60) {
    tone(660, 0, 0.12, gainOf(volume) * 0.45);
  }

  function flashBody() {
    document.body.classList.add('flash');
    setTimeout(() => document.body.classList.remove('flash'), 400);
  }

  // Reprend le timer quand l'app revient au premier plan
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && timerInterval) {
      const remaining = Math.max(0, Math.round((timerEndsAt - Date.now()) / 1000));
      if (remaining <= 0) {
        finishTimer();
      } else {
        updateTimerDisplay();
      }
    }
  });

  // ---- Démarrage / fin de séance ----
  const exMuscles = ex => {
    const cat = Exercises.getCatalogExercise(ex.id);
    return (cat && cat.muscles && cat.muscles.length) ? cat.muscles : (ex.muscles || []);
  };
  // G/D : choix fait à la main (perSideSet) sinon défaut du catalogue
  const resolvePerSide = ex => {
    if (ex.perSideSet) return !!ex.perSide;
    const cat = Exercises.getCatalogExercise(ex.id);
    return !!ex.perSide || !!(cat && cat.perSide);
  };
  const setsDoneFor = ex => current.completedSets.filter(s => s.exerciseId === ex.id).length;
  const isExDone = ex => setsDoneFor(ex) >= (ex.sets || 0);

  // Enregistre l'état de la séance (ordre, remplacements…) dans le workout
  // pour pouvoir la reprendre et pour l'export JSON.
  async function persistWorkoutState() {
    if (!current || !current.workoutId) return;
    const id = current.workoutId;
    const w = await DB.get('workouts', id);
    if (!w || w.finished || !current || current.workoutId !== id) return;
    w.exercises = current.exercises.map(e => ({ ...e }));
    w.plannedExercises = current.plannedExercises;
    w.swaps = current.swaps;
    w.activeIndex = current.activeIndex;
    w.warmups = current.warmups || [];
    await DB.put('workouts', w);
  }

  async function startSession(sessionId) {
    const allSessions = await Program.getAllSessions();
    const session = allSessions[sessionId];
    if (!session || session.archived) return;

    const overrides = await DB.getAll('program_overrides');
    const ovMap = Object.fromEntries(overrides.map(o => [o.exerciseId, o]));
    const exercises = session.exercises.map(ex => {
      const ov = ovMap[ex.id] || {};
      return { ...ex, rest: ov.rest ?? ex.rest, name: ov.name ?? ex.name, plannedId: ex.id, perSide: resolvePerSide(ex) };
    });

    current = {
      workoutId: null,
      sessionId,
      sessionName: session.name,
      exercises,
      plannedExercises: exercises.map(e => e.id),
      swaps: [],
      activeIndex: 0,
      restBetweenExercises: session.restBetweenExercises || 150,
      startedAt: new Date().toISOString(),
      completedSets: [],
      warmups: [],
    };

    current.workoutId = await DB.add('workouts', {
      sessionId,
      sessionName: session.name,
      date: current.startedAt,
      finished: false,
      plannedExercises: current.plannedExercises,
      exercises: current.exercises,
      swaps: [],
    });

    renderWorkout();
    openModal('workout-modal');
  }

  async function logSet(exercise, setIndex, weight, reps, extra = {}) {
    const ex = exercise;
    const record = {
      workoutId: current.workoutId,
      exerciseId: ex.id,
      exerciseName: ex.name,
      exerciseIndex: current.exercises.indexOf(ex),
      setIndex,
      weight: parseFloat(weight) || 0,
      reps: parseInt(reps, 10) || 0,
      date: new Date().toISOString(),
    };
    if (ex.plannedId && ex.plannedId !== ex.id) record.plannedExerciseId = ex.plannedId;
    if (extra.repsL != null) { record.repsL = extra.repsL; record.repsR = extra.repsR; }
    if (extra.drops && extra.drops.length) record.drops = extra.drops;
    const id = await DB.add('sets', record);
    record.id = id;
    current.completedSets.push(record);
    await DB.rebuildExerciseHistory(ex.id);
    updateProgressBar();
    return id;
  }

  // Série déjà validée modifiée (ajout / retrait d'un dégressif)
  async function updateSetRecord(rec) {
    await DB.put('sets', rec);
    const k = current.completedSets.findIndex(x => x.id === rec.id);
    if (k >= 0) current.completedSets[k] = rec;
    await DB.rebuildExerciseHistory(rec.exerciseId);
    updateProgressBar();
  }

  async function unlogSet(exerciseId, setRecordId) {
    await DB.del('sets', setRecordId);
    current.completedSets = current.completedSets.filter(s => s.id !== setRecordId);
    await DB.rebuildExerciseHistory(exerciseId);
    updateProgressBar();
  }

  async function finishSession(note) {
    if (!current) return;
    const workout = await DB.get('workouts', current.workoutId);
    workout.finished = true;
    workout.finishedAt = new Date().toISOString();
    workout.note = note;
    workout.totalSets = current.completedSets.length;
    workout.totalVolume = current.completedSets.reduce((a, s) => a + setVolume(s), 0);
    workout.warmups = current.warmups || [];
    workout.exercises = current.exercises.map(e => ({ ...e }));
    workout.plannedExercises = current.plannedExercises;
    workout.swaps = current.swaps;
    // Ordre réellement suivi (premier set validé de chaque exercice)
    const firstAt = {};
    for (const s of current.completedSets) if (!firstAt[s.exerciseId] || s.date < firstAt[s.exerciseId]) firstAt[s.exerciseId] = s.date;
    workout.performedOrder = Object.entries(firstAt).sort((a, b) => a[1].localeCompare(b[1])).map(([id]) => id);
    await DB.put('workouts', workout);
    cancelTimer();
    clearInterval(elapsedTimer);
    document.getElementById('bravo-modal').classList.remove('open');
    document.querySelectorAll('.toast-undo').forEach(t => t.remove());
    closeModal('workout-modal');
    current = null;
  }

  async function resumeSession(workoutId) {
    const workout = await DB.get('workouts', workoutId);
    if (!workout || workout.finished) return;
    const allSessions = await Program.getAllSessions();
    const session = allSessions[workout.sessionId];
    let exercises = workout.exercises;
    if (!exercises || !exercises.length) {
      if (!session) return;
      const overrides = await DB.getAll('program_overrides');
      const ovMap = Object.fromEntries(overrides.map(o => [o.exerciseId, o]));
      exercises = session.exercises.map(ex => {
        const ov = ovMap[ex.id] || {};
        return { ...ex, rest: ov.rest ?? ex.rest, name: ov.name ?? ex.name, plannedId: ex.id };
      });
    }
    const existingSets = await DB.getByIndex('sets', 'workoutId', workoutId);
    current = {
      workoutId,
      sessionId: workout.sessionId,
      sessionName: workout.sessionName,
      exercises,
      plannedExercises: workout.plannedExercises || exercises.map(e => e.plannedId || e.id),
      swaps: workout.swaps || [],
      activeIndex: Math.min(workout.activeIndex || 0, exercises.length - 1),
      restBetweenExercises: (session && session.restBetweenExercises) || 150,
      startedAt: workout.date,
      completedSets: existingSets.map(s => ({ ...s })),
      warmups: Array.isArray(workout.warmups) ? workout.warmups : [],
    };
    renderWorkout();
    openModal('workout-modal');
  }

  async function pauseSession() {
    if (!current) return;
    await persistWorkoutState();
    cancelTimer();
    clearInterval(elapsedTimer);
    document.getElementById('bravo-modal').classList.remove('open');
    document.querySelectorAll('.toast-undo').forEach(t => t.remove());
    closeModal('workout-modal');
    current = null;
  }

  async function abortSession() {
    if (current && current.workoutId) {
      const allSetsForWorkout = await DB.getByIndex('sets', 'workoutId', current.workoutId);
      const deletedExIds = new Set(allSetsForWorkout.map(s => s.exerciseId));
      for (const s of allSetsForWorkout) await DB.del('sets', s.id);
      await DB.del('workouts', current.workoutId);
      const remainingSets = await DB.getAll('sets');
      for (const exId of deletedExIds) await DB.rebuildExerciseHistory(exId, remainingSets);
    }
    current = null;
    cancelTimer();
    clearInterval(elapsedTimer);
    document.getElementById('bravo-modal').classList.remove('open');
    document.querySelectorAll('.toast-undo').forEach(t => t.remove());
    closeModal('workout-modal');
  }

  // ---- Modifications pendant la séance ----
  // Propose d'appliquer aussi le changement à la séance (prochaines fois)
  async function applyToSession(mutate, reason) {
    const all = await Program.getAllSessions();
    const session = all[current.sessionId];
    if (!session) return;
    const copy = JSON.parse(JSON.stringify(session));
    mutate(copy);
    await Editor.saveSession(copy, { reason, workoutId: current.workoutId });
  }

  async function replaceExercise(i) {
    const cur = current.exercises[i];
    const cmap = await Editor.catalogMap();
    const inSession = new Set(current.exercises.map(e => e.id));
    const planned = (cur.alternatives || []).map(id => cmap[id]).filter(e => e && !inSession.has(e.id));
    const gym = await DB.getSetting('myGym', 'all');
    const similar = (await Editor.findSimilar(cur.id, 20))
      .filter(e => !inSession.has(e.id) && !planned.some(p => p.id === e.id) && (gym === 'all' || Exercises.gymAvail(e, gym) !== 0))
      .slice(0, 8);
    const choice = await chooseReplacement(cur, planned, similar);
    if (!choice) return;
    const { ex, permanent } = choice;
    if (setsDoneFor(cur) > 0 && !await confirmDialog(`Les séries déjà faites restent enregistrées sur « ${cur.name} ».`, { title: 'Remplacer ?', confirmLabel: 'Remplacer', danger: false })) return;
    const plannedId = cur.plannedId || cur.id;
    current.exercises[i] = {
      ...cur,
      id: ex.id, name: ex.name, muscles: ex.muscles || [],
      isCompound: !!ex.isCompound, ezBarOnly: !!ex.ezBarOnly, perSide: !!ex.perSide, isTime: !!ex.isTime,
      note: '', plannedId,
      alternatives: [cur.id, ...(cur.alternatives || [])].filter(id => id !== ex.id),
    };
    const swap = { at: new Date().toISOString(), index: i, fromId: cur.id, fromName: cur.name, toId: ex.id, toName: ex.name, plannedId, permanent };
    current.swaps.push(swap);
    await DB.logEvent('exercise_swapped', { workoutId: current.workoutId, sessionId: current.sessionId, ...swap });
    if (permanent) {
      await applyToSession(s => {
        const k = s.exercises.findIndex(e => e.id === cur.id || e.id === plannedId);
        if (k >= 0) s.exercises[k] = { ...current.exercises[i], plannedId: undefined };
      }, 'workout_swap');
    }
    await persistWorkoutState();
    showToast(`Remplacé par ${ex.name}`);
    renderWorkout();
  }

  function chooseReplacement(cur, planned, similar) {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'sheet-overlay';
      const item = e => `
        <button type="button" class="picker-item" data-id="${e.id}">
          <span class="picker-item-name">${e.name}</span>
          <span class="picker-item-muscles">${(e.muscles || []).slice(0, 3).map(m => Stats.MUSCLE_LABELS[m] || m).join(' · ')}${e.equipment ? ' · ' + (Editor.EQUIP_LABELS[e.equipment] || '') : ''}</span>
          <span class="gym-chips">${Exercises.gymChips(e)}</span>
        </button>`;
      overlay.innerHTML = `
        <div class="sheet" role="dialog" aria-modal="true" aria-label="Remplacer ${cur.name}">
          <div class="sheet-handle"></div>
          <div class="sheet-bar">
            <div><p class="eyebrow">Machine prise, pas de banc ?</p><h2>Remplacer ${cur.name}</h2></div>
            <button type="button" class="icon-btn" data-close aria-label="Fermer">${Icons.x}</button>
          </div>
          <div class="sheet-body">
            <label class="toggle-row"><span>Garder ce changement dans la séance</span><input type="checkbox" id="rp-perm"></label>
            ${planned.length ? `<p class="section-label">Tes remplacements prévus</p>${planned.map(item).join('')}` : ''}
            ${similar.length ? `<p class="section-label">Exercices similaires</p>${similar.map(item).join('')}` : ''}
            <button type="button" class="btn btn-ghost btn-block" data-search>Chercher dans tout le catalogue</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));
      const all = [...planned, ...similar];
      const done = v => { overlay.remove(); resolve(v); };
      overlay.addEventListener('click', async e => {
        if (e.target === overlay || e.target.closest('[data-close]')) return done(null);
        const permanent = overlay.querySelector('#rp-perm').checked;
        if (e.target.closest('[data-search]')) {
          overlay.style.display = 'none';
          const ex = await Editor.pickExercise({ title: `Remplacer ${cur.name}`, exclude: current.exercises.map(x => x.id) });
          return done(ex ? { ex, permanent } : null);
        }
        const b = e.target.closest('.picker-item');
        if (b) done({ ex: all.find(x => x.id === b.dataset.id), permanent });
      });
    });
  }

  async function addExercise() {
    const ex = await Editor.pickExercise({ title: 'Ajouter un exercice', exclude: current.exercises.map(x => x.id) });
    if (!ex) return;
    const permanent = await confirmDialog('Ajouter aussi cet exercice à la séance pour les prochaines fois ?', { title: 'Garder dans la séance ?', confirmLabel: 'Oui, garder', danger: false });
    const item = Editor.toSessionExercise(ex);
    current.exercises.push({ ...item, addedDuringWorkout: true });
    current.activeIndex = current.exercises.length - 1;
    await DB.logEvent('exercise_added', { workoutId: current.workoutId, sessionId: current.sessionId, exerciseId: ex.id, exerciseName: ex.name, permanent });
    if (permanent) await applyToSession(s => { s.exercises.push(item); }, 'workout_add');
    await persistWorkoutState();
    renderWorkout();
  }

  async function removeExercise(i) {
    const cur = current.exercises[i];
    const choice = await choiceDialog({
      title: `Retirer « ${cur.name} » ?`,
      message: setsDoneFor(cur) ? 'Les séries déjà validées restent enregistrées.' : 'Tu pourras annuler juste après.',
      choices: [
        { value: 'today', label: 'Seulement aujourd\'hui', kind: 'primary' },
        { value: 'always', label: 'Aussi des prochaines séances', kind: 'danger' },
      ],
    });
    if (!choice) return;
    const permanent = choice === 'always';
    const snapshot = { exercises: current.exercises.slice(), plannedExercises: current.plannedExercises && current.plannedExercises.slice(), activeIndex: current.activeIndex };
    const sessionBefore = permanent ? JSON.parse(JSON.stringify((await Program.getAllSessions())[current.sessionId] || null)) : null;
    current.exercises.splice(i, 1);
    current.activeIndex = Math.max(0, Math.min(current.activeIndex, current.exercises.length - 1));
    await DB.logEvent('exercise_removed', { workoutId: current.workoutId, sessionId: current.sessionId, exerciseId: cur.id, exerciseName: cur.name, setsDone: setsDoneFor(cur), permanent });
    if (permanent) await applyToSession(s => { s.exercises = s.exercises.filter(e => e.id !== cur.id && e.id !== cur.plannedId); }, 'workout_remove');
    await persistWorkoutState();
    renderWorkout();
    const wid = current.workoutId;
    showUndoToast(permanent ? 'Exercice retiré de la séance' : 'Exercice retiré pour aujourd\'hui', async () => {
      if (!current || current.workoutId !== wid) return;
      current.exercises = snapshot.exercises;
      if (snapshot.plannedExercises) current.plannedExercises = snapshot.plannedExercises;
      current.activeIndex = snapshot.activeIndex;
      if (sessionBefore) await Editor.saveSession(sessionBefore, { reason: 'undo_workout_remove', workoutId: wid });
      await DB.logEvent('exercise_restored', { workoutId: wid, sessionId: current.sessionId, exerciseId: cur.id, exerciseName: cur.name, permanent });
      await persistWorkoutState();
      renderWorkout();
      showToast('Exercice remis');
    });
  }

  // Changement d'exercice sans tout reconstruire : la nouvelle carte est
  // préparée hors écran puis échangée d'un coup (plus de flash).
  let switchToken = 0;
  async function goTo(i) {
    if (!current) return;
    current.activeIndex = Math.max(0, Math.min(i, current.exercises.length - 1));
    persistWorkoutState();
    const root = document.getElementById('workout-content');
    const slot = root.querySelector('#wk-card');
    const chips = root.querySelectorAll('.ex-chip');
    if (!slot || chips.length !== current.exercises.length) return renderWorkout();
    const token = ++switchToken;
    const k = current.activeIndex;
    const card = await renderExerciseCard(current.exercises[k], k);
    if (token !== switchToken || !current) return;
    chips.forEach(c => {
      const on = +c.dataset.i === k;
      c.classList.toggle('active', on);
      c.setAttribute('aria-selected', on);
    });
    root.querySelector('#wk-prev').disabled = k === 0;
    root.querySelector('#wk-next').disabled = k === current.exercises.length - 1;
    card.classList.add('card-enter');
    slot.replaceChildren(card);
    centerChip(root);
    const scroller = root.closest('.modal') || root;
    if (scroller.scrollTop > 0) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    updateProgressBar();
  }

  // Centre la puce active dans la bande, sans faire défiler l'écran
  function centerChip(root) {
    const strip = root.querySelector('.ex-strip');
    const chip = strip && strip.querySelector('.ex-chip.active');
    if (!chip) return;
    strip.scrollTo({ left: chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }

  function nextIncomplete(from) {
    const n = current.exercises.length;
    for (let k = 1; k <= n; k++) {
      const i = (from + k) % n;
      if (!isExDone(current.exercises[i])) return i;
    }
    return -1;
  }

  // ---- Rendu DOM ----
  const fmtKg = n => n >= 1000 ? (Math.round(n / 100) / 10).toString().replace('.', ',') + ' t' : Math.round(n) + ' kg';
  function updateProgressBar() {
    if (!current) return;
    const totalSets = current.exercises.reduce((a, e) => a + (e.sets || 0), 0);
    const doneSets = current.exercises.reduce((a, e) => a + Math.min(setsDoneFor(e), e.sets || 0), 0);
    const pct = totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0;
    const bar = document.getElementById('workout-progress-fill');
    if (bar) bar.style.width = pct + '%';
    const sets = document.getElementById('wk-sets-val');
    if (sets) sets.innerHTML = `${doneSets}<small>/${totalSets}</small>`;
    const vol = document.getElementById('wk-vol-val');
    if (vol) vol.textContent = fmtKg(current.completedSets.reduce((a, s) => a + setVolume(s), 0));
    document.querySelectorAll('.ex-chip').forEach(chip => {
      const ex = current.exercises[+chip.dataset.i];
      if (ex) chip.classList.toggle('done', isExDone(ex));
    });
    updateElapsed();
  }

  // Durée de la séance (rafraîchie toutes les 15 s)
  let elapsedTimer = null;
  function updateElapsed() {
    const el = document.getElementById('wk-elapsed');
    if (!el || !current) return;
    const min = Math.max(0, Math.floor((Date.now() - new Date(current.startedAt).getTime()) / 60000));
    el.textContent = min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`;
  }
  function startElapsed() {
    clearInterval(elapsedTimer);
    elapsedTimer = setInterval(() => { if (current) updateElapsed(); else clearInterval(elapsedTimer); }, 15000);
  }

  async function renderWorkout() {
    const root = document.getElementById('workout-content');
    if (!current) return;
    const i = current.activeIndex;
    const ex = current.exercises[i];
    document.querySelector('#workout-modal .modal-bar h2').textContent = current.sessionName;
    // Carte préparée avant d'écrire le DOM : l'écran n'est jamais vide
    const card = ex ? await renderExerciseCard(ex, i) : null;
    if (!current) return;

    root.innerHTML = `
      <div class="workout-top">
        <div class="wk-stats">
          <div class="wk-stat"><span class="wk-stat-val" id="wk-elapsed">0 min</span><span class="wk-stat-lbl">Durée</span></div>
          <div class="wk-stat"><span class="wk-stat-val" id="wk-sets-val">0</span><span class="wk-stat-lbl">Séries</span></div>
          <div class="wk-stat"><span class="wk-stat-val" id="wk-vol-val">0 kg</span><span class="wk-stat-lbl">Volume</span></div>
          <button type="button" class="icon-btn" id="wk-list" aria-label="Voir tous les exercices">${Icons.list}</button>
        </div>
        <div class="workout-progress"><div class="workout-progress-fill" id="workout-progress-fill"></div></div>
        <div class="ex-strip" role="tablist" aria-label="Exercices de la séance">
          ${current.exercises.map((e, k) => `
            <button type="button" role="tab" class="ex-chip${k === i ? ' active' : ''}${isExDone(e) ? ' done' : ''}" data-i="${k}" aria-selected="${k === i}" aria-label="Exercice ${k + 1} : ${e.name}">
              <span class="ex-chip-num">${k + 1}</span><span class="ex-chip-name">${e.name}</span>
            </button>`).join('')}
        </div>
      </div>
      <div id="wk-card"></div>
      <button type="button" class="btn btn-ghost btn-block wk-add" id="wk-add">${Icons.plus} Ajouter un exercice</button>
      <div class="wk-footer">
        <button type="button" class="icon-btn" id="wk-prev" aria-label="Exercice précédent" ${i === 0 ? 'disabled' : ''}>${Icons.left}</button>
        <button type="button" class="btn btn-primary" id="wk-finish">Terminer la séance</button>
        <button type="button" class="icon-btn" id="wk-next" aria-label="Exercice suivant" ${i === current.exercises.length - 1 ? 'disabled' : ''}>${Icons.right}</button>
      </div>
    `;
    if (card) root.querySelector('#wk-card').appendChild(card);
    else root.querySelector('#wk-card').innerHTML = '<div class="empty-state"><p>Aucun exercice. Ajoute-en un.</p></div>';
    root.querySelectorAll('.ex-chip').forEach(c => c.addEventListener('click', () => goTo(+c.dataset.i)));
    root.querySelector('#wk-prev').addEventListener('click', () => goTo(current.activeIndex - 1));
    root.querySelector('#wk-next').addEventListener('click', () => goTo(current.activeIndex + 1));
    root.querySelector('#wk-add').addEventListener('click', addExercise);
    root.querySelector('#wk-finish').addEventListener('click', promptFinish);
    root.querySelector('#wk-list').addEventListener('click', openExerciseList);
    startElapsed();
    centerChip(root);
    updateProgressBar();
  }

  // Liste complète : voir les prochains exercices, commencer par n'importe lequel
  function openExerciseList() {
    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';
    overlay.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Exercices de la séance">
        <div class="sheet-handle"></div>
        <div class="sheet-bar"><h2>Exercices de la séance</h2>
          <button type="button" class="icon-btn" data-close aria-label="Fermer">${Icons.x}</button></div>
        <div class="sheet-body">
          ${current.exercises.map((e, k) => {
            const done = setsDoneFor(e);
            const status = done >= e.sets ? 'Terminé' : done > 0 ? `${done}/${e.sets} séries` : 'À faire';
            return `
              <button type="button" class="list-ex${k === current.activeIndex ? ' active' : ''}${done >= e.sets ? ' done' : ''}" data-i="${k}">
                <span class="list-ex-num">${k + 1}</span>
                <span class="list-ex-main"><strong>${e.name}</strong><span class="small muted">${e.sets} × ${e.repsMin}-${e.repsMax}${e.isTime ? ' s' : ''} · ${status}</span></span>
                ${Icons.right}
              </button>`;
          }).join('')}
        </div>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('open'));
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('[data-close]')) return overlay.remove();
      const b = e.target.closest('.list-ex');
      if (b) { overlay.remove(); goTo(+b.dataset.i); }
    });
  }

  // Dernière séance terminée (hors séance en cours) pour un exercice
  async function priorHistory(exId) {
    const list = (await DB.getByIndex('sets', 'exerciseId', exId))
      .filter(s => s.workoutId !== current.workoutId)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!list.length) return null;
    const wid = list[0].workoutId;
    const byIndex = new Map();
    for (const s of list) {
      if (s.workoutId !== wid) continue;
      const k = s.setIndex ?? ('id' + s.id);
      if (!byIndex.has(k)) byIndex.set(k, s);
    }
    return { exerciseId: exId, lastDate: list[0].date, lastSets: [...byIndex.values()].sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0)) };
  }

  // Repos après un échauffement : celui réglé pour l'échauffement, sinon le même que les séries
  const warmupRestOf = ex => (Number.isFinite(ex.warmupRest) && ex.warmupRest >= 0) ? ex.warmupRest : (ex.rest || 90);

  // Échauffements faits la dernière fois sur cet exercice
  async function priorWarmups(exId) {
    const ws = (await DB.getAll('workouts'))
      .filter(w => w.id !== current.workoutId && Array.isArray(w.warmups) && w.warmups.some(x => x.exerciseId === exId))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return ws.length ? ws[0].warmups.filter(x => x.exerciseId === exId) : [];
  }

  async function renderExerciseCard(ex, index) {
    const card = document.createElement('section');
    card.className = 'card exercise-card';
    const lastSession = await priorHistory(ex.id);
    const prevWarm = await priorWarmups(ex.id);
    const hasPrior = !!lastSession;
    const suggestion = hasPrior ? computeSuggestion(ex, lastSession, await Profile.getOrDefault()) : null;
    const levels = Activation.forExercise(ex);
    const repsTarget = ex.isTime ? `${ex.repsMin}-${ex.repsMax} s` : `${ex.repsMin}-${ex.repsMax}`;
    const swapped = ex.plannedId && ex.plannedId !== ex.id;
    const uni = !!ex.perSide;
    const myGym = await DB.getSetting('myGym', 'all');
    const gymWarn = myGym !== 'all' && Exercises.gymAvail(ex, myGym) === 0
      ? ` · <span class="gym-warn">pas à ${Exercises.GYMS[myGym]} en général</span>` : '';

    const top = Body.rowsFrom(levels).slice(0, 3);
    const lastSets = hasPrior ? lastSession.lastSets.slice().sort((x, y) => (x.setIndex ?? 0) - (y.setIndex ?? 0)) : [];
    card.innerHTML = `
      <div class="ex-head">
        <button type="button" class="ex-figure" aria-label="Voir les muscles de ${ex.name} en grand">${Body.pair(levels, { label: false })}</button>
        <div class="ex-info">
          <p class="eyebrow">Exercice ${index + 1}/${current.exercises.length}${swapped ? ' · <span class="accent">remplacé</span>' : ''}${gymWarn}</p>
          <h3 class="ex-name">${ex.name}${uni ? ' <span class="muted small">/ côté</span>' : ''}</h3>
          <div class="target-chips">
            <span class="tchip"><b>${ex.sets}</b> séries</span>
            <span class="tchip"><b>${repsTarget}</b>${ex.isTime ? '' : ' reps'}</span>
            <span class="tchip">${Icons.clock}<b>${formatRest(ex.rest)}</b></span>
          </div>
          <ul class="top-muscles">${top.map(r => `<li><i class="dot h${r.level}"></i><span class="tm-name">${r.name}</span><span class="tm-pct">${r.pct} %</span></li>`).join('')}</ul>
        </div>
      </div>
      ${ex.note ? `<p class="ex-note">${ex.note}</p>` : ''}
      ${suggestion ? `<div class="hint">${Icons.trend}<div><p class="hint-title">Conseil de progression</p><p class="hint-text">${suggestion}</p></div></div>` : ''}
      <div class="warm-block" hidden>
        <p class="warm-title">Échauffement <span>· hors stats</span></p>
        <div class="warm-list"></div>
      </div>
      <div class="sets-table" role="table" aria-label="Séries de ${ex.name}">
        <div class="sets-head${uni ? ' uni' : ''}" role="row"><span aria-label="Série">#</span><span title="Ta série de la dernière fois">Avant</span><span>kg</span>${uni ? '<span title="Gauche">G</span><span title="Droite">D</span>' : `<span>${ex.isTime ? 'Sec.' : 'Reps'}</span>`}<span></span></div>
        <div class="sets-list"></div>
      </div>
      <div class="set-tools">
        <button type="button" class="add-set" data-ex="add-set">${Icons.plus} Ajouter une série</button>
        <button type="button" class="add-set remove-set" data-ex="remove-set" title="Retire la dernière série" ${ex.sets > 1 ? '' : 'hidden'}>${Icons.trash} Retirer une série</button>
        <button type="button" class="add-set" data-ex="add-warm">${Icons.plus} Échauffement</button>
        <button type="button" class="add-set" data-ex="add-drop" title="Charge baissée en fin de série">${Icons.down} Dégressif</button>
      </div>
      <div class="ex-actions">
        <button type="button" class="act" data-ex="replace">${Icons.swap}<span>Remplacer</span></button>
        <button type="button" class="act" data-ex="muscles">${Icons.tabSessions}<span>Muscles</span></button>
        <a class="act" href="${Exercises.buildYouTubeUrl(ex.name)}" target="_blank" rel="noopener">${Icons.play}<span>Technique</span></a>
        <button type="button" class="act${uni ? ' on' : ''}" data-ex="uni" aria-pressed="${uni}" title="Reps gauche et droite séparées"><span class="gd-ico">G|D</span><span>Unilatéral</span></button>
        <button type="button" class="act danger" data-ex="remove">${Icons.trash}<span>Retirer</span></button>
      </div>
      <p class="small muted last-line">${hasPrior ? 'Dernier passage le ' + new Date(lastSets[0].date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : 'Premier passage sur cet exercice.'}</p>
    `;
    const openMuscles = () => Body.openSheet(ex.name, levels);
    card.querySelector('.ex-figure').addEventListener('click', openMuscles);
    card.querySelector('[data-ex="muscles"]').addEventListener('click', openMuscles);
    card.querySelector('[data-ex="replace"]').addEventListener('click', () => replaceExercise(index));
    card.querySelector('[data-ex="remove"]').addEventListener('click', () => removeExercise(index));
    const setsList = card.querySelector('.sets-list');
    const groups = () => [...setsList.querySelectorAll('.set-group')];

    card.querySelector('[data-ex="add-set"]').addEventListener('click', async () => {
      ex.sets = (ex.sets || 0) + 1;
      await DB.logEvent('set_added', { workoutId: current.workoutId, sessionId: current.sessionId, exerciseId: ex.id, sets: ex.sets });
      await persistWorkoutState();
      setsList.appendChild(buildSetGroup(ex, ex.sets - 1, lastSets[lastSets.length - 1], lastSets[ex.sets - 1] || null));
      card.querySelector('.tchip b').textContent = ex.sets;
      card.querySelector('[data-ex="remove-set"]').hidden = ex.sets <= 1;
      updateProgressBar();
    });
    // Retire la dernière série (celle ajoutée en trop, ou une série prévue non faite)
    card.querySelector('[data-ex="remove-set"]').addEventListener('click', async () => {
      if ((ex.sets || 0) <= 1) return;
      const last = ex.sets - 1;
      const done = current.completedSets.find(s => s.exerciseId === ex.id && s.setIndex === last);
      if (done && !await confirmDialog(`La série ${last + 1} (${fmtSet(done)}) est déjà validée. Elle sera supprimée.`, { title: 'Retirer cette série ?', confirmLabel: 'Retirer' })) return;
      if (done) await unlogSet(ex.id, done.id);
      ex.sets = last;
      await DB.logEvent('set_removed', { workoutId: current.workoutId, sessionId: current.sessionId, exerciseId: ex.id, sets: ex.sets, hadData: !!done });
      await persistWorkoutState();
      const gs = groups();
      if (gs.length) gs[gs.length - 1].remove();
      card.querySelector('.tchip b').textContent = ex.sets;
      card.querySelector('[data-ex="remove-set"]').hidden = ex.sets <= 1;
      updateProgressBar();
    });
    // Dégressif : sur la série en cours (la 1re non validée), sinon la dernière
    card.querySelector('[data-ex="add-drop"]').addEventListener('click', () => {
      const gs = groups();
      if (!gs.length) return;
      const g = gs.find(x => !x.isDone()) || gs[gs.length - 1];
      g.addDrop();
    });
    // Unilatéral : reps gauche / droite séparées (gardé pour les prochaines fois)
    card.querySelector('[data-ex="uni"]').addEventListener('click', async () => {
      ex.perSide = !ex.perSide;
      ex.perSideSet = true;
      await DB.logEvent('exercise_perside', { workoutId: current.workoutId, sessionId: current.sessionId, exerciseId: ex.id, perSide: ex.perSide });
      await applyToSession(sess => {
        const t = sess.exercises.find(e => e.id === ex.id || e.id === ex.plannedId);
        if (t) { t.perSide = ex.perSide; t.perSideSet = true; }
      }, 'workout_perside');
      await persistWorkoutState();
      showToast(ex.perSide ? 'Unilatéral : reps gauche et droite' : 'Reps des deux côtés ensemble');
      goTo(index);
    });

    // ---- Échauffement (gardé dans la séance, hors séries / volume / stats)
    const warmList = card.querySelector('.warm-list');
    const warmBlock = card.querySelector('.warm-block');
    const addWarm = (rec = null) => {
      const k = warmList.children.length;
      const ph = prevWarm[k] || null;
      const r = document.createElement('div');
      r.className = 'set-row warm';
      r.innerHTML = `
        <button type="button" class="row-del" aria-label="Supprimer l'échauffement ${k + 1}">${Icons.trash}</button>
        <span class="set-prev">${ph ? `${fmtN(ph.weight)} × ${ph.reps}` : '—'}</span>
        <input type="number" inputmode="decimal" step="0.25" class="in-w" placeholder="${ph ? ph.weight : 'kg'}" aria-label="Charge en kg, échauffement ${k + 1}">
        <input type="number" inputmode="numeric" class="in-reps" placeholder="${ph ? ph.reps : 'reps'}" aria-label="Répétitions, échauffement ${k + 1}">
        <button type="button" class="validate-set" aria-label="Valider l'échauffement ${k + 1}">${Icons.check}</button>`;
      const wIn = r.querySelector('.in-w');
      const rIn = r.querySelector('.in-reps');
      let wrec = rec;
      const setDone = on => { r.classList.toggle('done', on); wIn.disabled = rIn.disabled = on; };
      if (rec) { wIn.value = rec.weight; rIn.value = rec.reps; setDone(true); }
      let busy = false;
      r.querySelector('.validate-set').addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        try { await toggleWarm(); } finally { busy = false; }
      });
      async function toggleWarm() {
        if (wrec) {
          current.warmups = current.warmups.filter(x => x.id !== wrec.id);
          wrec = null;
          setDone(false);
          await persistWorkoutState();
          return;
        }
        const w = wIn.value !== '' ? parseFloat(wIn.value) || 0 : (ph ? ph.weight : 0);
        const reps = rIn.value !== '' ? parseInt(rIn.value, 10) : (ph ? ph.reps : null);
        if (!(reps > 0)) { alert('Indique les reps.'); rIn.focus(); return; }
        wIn.value = w; rIn.value = reps;
        wrec = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), exerciseId: ex.id, exerciseName: ex.name, weight: w, reps, date: new Date().toISOString() };
        current.warmups.push(wrec);
        setDone(true);
        await persistWorkoutState();
        if (warmupRestOf(ex) > 0) startTimer(warmupRestOf(ex));
      }
      r.querySelector('.row-del').addEventListener('click', async () => {
        const removed = wrec;
        if (removed) { current.warmups = current.warmups.filter(x => x.id !== removed.id); await persistWorkoutState(); }
        r.remove();
        if (!warmList.children.length) warmBlock.hidden = true;
        const wid = current.workoutId;
        showUndoToast('Échauffement supprimé', async () => {
          if (!current || current.workoutId !== wid || !warmList.isConnected) return;
          if (removed) { current.warmups.push(removed); await persistWorkoutState(); }
          addWarm(removed || null);
        }, 5000);
      });
      warmBlock.hidden = false;
      warmList.appendChild(r);
      return r;
    };
    current.warmups.filter(x => x.exerciseId === ex.id).forEach(w => addWarm(w));
    card.querySelector('[data-ex="add-warm"]').addEventListener('click', () => addWarm());

    for (let s = 0; s < ex.sets; s++) setsList.appendChild(buildSetGroup(ex, s, lastSets[s] || lastSets[lastSets.length - 1], lastSets[s] || null));
    return card;
  }

  // Double progression, série par série, réglée sur le profil de la personne
  // (Réglages → Mon profil) :
  // - Charge de travail W = la plus lourde de la dernière fois. Les séries
  //   plus légères AVANT la première à W = montée en charge (ignorées).
  // - Charge montée quand toutes les séries prévues atteignent le haut de la
  //   fourchette à W. Palier selon objectif, niveau, rythme, zones fragiles.
  // - Sinon, objectif concret par série : prudent = +1 sur une seule série,
  //   normal = +1 sur chaque série, ambitieux = jusqu'à +2.
  // - Jamais de reproche sur le nombre de séries.
  const PAIN_TXT = { elbows: 'coudes', shoulders: 'épaules', knees: 'genoux', back: 'bas du dos' };
  function computeSuggestion(ex, lastSession, profile) {
    if (!lastSession || !lastSession.lastSets || !lastSession.lastSets.length) return null;
    const P = profile || Profile.DEFAULTS;
    const info = Profile.exerciseInfo(ex);
    const all = lastSession.lastSets.slice().sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0));
    const N = Math.max(ex.sets || 1, 1);
    const unit = ex.isTime ? ' s' : '';
    const fmt = n => String(n).replace('.', ',');
    const W = Math.max(...all.map(s => s.weight || 0));
    const firstW = all.findIndex(s => (s.weight || 0) >= W);
    const work = all.slice(firstW);                       // sans la montée en charge
    const atW = work.filter(s => (s.weight || 0) >= W).slice(0, N);
    const backoff = work.filter(s => (s.weight || 0) < W);
    const lastReps = all.map(s => s.reps).join('/');
    const max = ex.repsMax || 12, min = ex.repsMin || 1;
    const kg = W > 0 ? `${fmt(W)} kg × ` : '';

    // Zones fragiles touchées par cet exercice, muscle prioritaire ?
    const sore = info.joints.filter(j => (P.pain || []).includes(j));
    const prio = info.groups.some(g => (P.priority || []).includes(g));
    // Rythme : 0 prudent, 1 normal, 2 ambitieux (+1 si muscle prioritaire,
    // −1 si zone fragile, plafonné à normal pour « forme et santé »)
    let pace = { cautious: 0, balanced: 1, ambitious: 2 }[P.pace] ?? 1;
    if (prio) pace++;
    if (sore.length) pace--;
    if (P.goal === 'health') pace = Math.min(pace, 1);
    pace = Math.max(0, Math.min(2, pace));

    const minInc = { barbell: 2.5, dumbbell: 2, cable: 1.25, machine: 2.5 }[info.cat.equipment || 'barbell'] || 2.5;
    // Palier : % de la charge selon objectif et niveau, ajusté par le rythme
    let pct = { strength: 0.05, hypertrophy: 0.025, recomp: 0.025, health: 0.02 }[P.goal] ?? 0.025;
    pct *= { beginner: 1.6, intermediate: 1, advanced: 0.6 }[P.level] ?? 1;
    pct *= [0.5, 1, 1.4][pace];
    if (!info.compound) pct *= 0.7;                       // isolation : paliers plus fins
    pct = Math.min(pct, 0.05);                            // jamais plus de +5 % d'un coup
    const inc = sore.length ? minInc : Math.max(minInc, Math.round(W * pct / minInc) * minInc);

    const notes = [];
    if (sore.length) notes.push(`Zone fragile (${sore.map(j => PAIN_TXT[j]).join(', ')}) : progresse seulement si aucune douleur, sinon garde la charge.`);
    const effortTxt = {
      far: 'Garde environ 3 reps en réserve.',
      close: 'Arrête-toi à 1-2 reps de l’échec.',
      failure: info.compound ? 'Échec seulement sur la dernière série (exercice lourd) ; 1 rep en réserve avant.' : 'Tu peux aller à l’échec sur la dernière série.',
    }[P.effort];
    if (effortTxt) notes.push(effortTxt);
    if (prio) notes.push('Muscle prioritaire : objectif un peu plus ambitieux.');
    const sub = () => notes.length ? `<span class="hint-sub">${notes.join(' ')}</span>` : '';

    // Toutes les séries de travail sous le bas de la fourchette : trop lourd
    if (W > 0 && atW.length && atW.every(s => s.reps < min)) {
      const down = Math.floor((W * 0.9) / minInc) * minInc;
      return `Dernière fois ${lastReps}${unit}, sous ta cible de ${min}. Charge trop lourde : essaie <strong>${fmt(down)} kg</strong> et vise ${N} × ${min}+.${sub()}`;
    }

    // Toutes les séries prévues au haut de la fourchette à W → on monte
    if (atW.length >= N && atW.every(s => s.reps >= max)) {
      if (W === 0) return `${N} × ${max}${unit} au poids du corps validé (${lastReps}) → ajoute du lest ou passe à une variante plus dure.${sub()}`;
      const next = Math.round((W + inc) * 4) / 4;
      const restart = P.goal === 'strength' ? Math.max(min, max - 2) : min;
      return `${N} × ${max}${unit} à ${fmt(W)} kg validé → monte à <strong>${fmt(next)} kg</strong> (+${fmt(inc)}) et vise ${N} × ${restart}+${unit}.${sub()}`;
    }

    // Objectif par série
    const base = atW.length ? atW : work;
    const prev = [];
    for (let k = 0; k < N; k++) { const r = base[k] || base[base.length - 1]; prev.push(r ? r.reps : min); }
    let targets;
    if (pace === 0) {
      // Une seule série à la fois : la première qui n'est pas au max
      const i = prev.findIndex(r => r < max);
      targets = prev.map((r, k) => k === i ? r + 1 : r);
    } else {
      targets = prev.map(r => Math.min(max, r + (pace === 2 && r <= max - 2 ? 2 : 1)));
    }
    targets = targets.map(r => Math.min(max, r));
    const keep = backoff.length ? ` Garde ${fmt(W)} kg sur toutes les séries.` : '';
    if (P.goal === 'recomp') notes.unshift('En sèche, refaire pareil est déjà une réussite.');
    return `Objectif : <strong>${kg}${targets.join(' / ')}${unit}</strong> (dernière fois ${lastReps}).${keep} À ${max} partout, la charge montera.${sub()}`;
  }

  const fmtN = n => String(n).replace('.', ',');
  const repsTxt = s => (s.repsL != null && s.repsR != null && s.repsL !== s.repsR) ? `${s.repsL}/${s.repsR}` : `${s.reps}`;
  const fmtSet = s => `${fmtN(s.weight)} × ${repsTxt(s)}` + (s.drops && s.drops.length ? ' ' + s.drops.map(d => `↘ ${fmtN(d.weight)} × ${repsTxt(d)}`).join(' ') : '');

  // Champs de reps : un seul, ou gauche + droite en mode unilatéral
  function repsCells(ex, label, ph) {
    if (ex.perSide) {
      const l = ph ? (ph.repsL ?? ph.reps) : 'G';
      const r = ph ? (ph.repsR ?? ph.reps) : 'D';
      return `<input type="number" inputmode="numeric" class="in-l" placeholder="${l}" aria-label="Gauche, ${label}">`
        + `<input type="number" inputmode="numeric" class="in-r" placeholder="${r}" aria-label="Droite, ${label}">`;
    }
    return `<input type="number" inputmode="numeric" class="in-reps" placeholder="${ph ? ph.reps : (ex.isTime ? 's' : 'reps')}" aria-label="${ex.isTime ? 'Secondes' : 'Répétitions'}, ${label}">`;
  }

  // Lit une ligne. Champ vide = valeur grisée (fb). En unilatéral, un seul
  // côté rempli vaut pour les deux. Renvoie null s'il manque les reps ;
  // weight vaut null si aucune charge n'est connue.
  function readRow(row, ex, fb) {
    const wIn = row.querySelector('.in-w');
    const w = wIn.value !== '' ? (parseFloat(wIn.value) || 0) : (fb ? fb.weight : null);
    if (ex.perSide) {
      const lv = row.querySelector('.in-l').value, rv = row.querySelector('.in-r').value;
      let l = lv !== '' ? parseInt(lv, 10) : null;
      let r = rv !== '' ? parseInt(rv, 10) : null;
      if (l == null && r != null) l = r;
      else if (r == null && l != null) r = l;
      if (l == null && fb) { l = fb.repsL ?? fb.reps; r = fb.repsR ?? fb.reps; }
      if (l == null || r == null || !(l > 0 || r > 0)) return null;
      return { weight: w, reps: Math.min(l, r), repsL: l, repsR: r };
    }
    const rv = row.querySelector('.in-reps').value;
    const r = rv !== '' ? parseInt(rv, 10) : (fb ? fb.reps : null);
    if (!(r > 0)) return null;
    return { weight: w, reps: r };
  }

  function fillRow(row, ex, v) {
    row.querySelector('.in-w').value = v.weight;
    if (ex.perSide) {
      row.querySelector('.in-l').value = v.repsL ?? v.reps;
      row.querySelector('.in-r').value = v.repsR ?? v.reps;
    } else {
      row.querySelector('.in-reps').value = v.reps;
    }
  }

  // Une série = sa ligne + ses éventuels dégressifs (même série, charge baissée).
  // Les dégressifs sont rangés DANS la série (record.drops) : ils comptent
  // dans le volume mais pas comme des séries en plus.
  function buildSetGroup(ex, setIndex, prev, sameSet = prev) {
    const group = document.createElement('div');
    group.className = 'set-group';
    const row = document.createElement('div');
    row.className = 'set-row' + (ex.perSide ? ' uni' : '');
    row.setAttribute('role', 'row');
    const label = `série ${setIndex + 1}`;
    const prevTxt = sameSet ? fmtSet(sameSet) : '—';
    row.innerHTML = `
      <span class="set-num">${setIndex + 1}</span>
      <span class="set-prev" title="${prevTxt}">${prevTxt}</span>
      <input type="number" inputmode="decimal" step="0.25" class="in-w" placeholder="${prev ? prev.weight : 'kg'}" aria-label="Charge en kg, ${label}">
      ${repsCells(ex, label, prev)}
      <button type="button" class="validate-set" aria-label="Valider la ${label}">${Icons.check}</button>
    `;
    group.appendChild(row);
    const btn = row.querySelector('.validate-set');
    const inputs = row.querySelectorAll('input');
    let rec = current.completedSets.find(s => s.exerciseId === ex.id && s.setIndex === setIndex) || null;
    const markDone = (on) => {
      row.classList.toggle('done', on);
      inputs.forEach(i => i.disabled = on);
      btn.setAttribute('aria-label', on ? `Série ${setIndex + 1} validée, toucher pour corriger` : `Valider la ${label}`);
    };

    const once = fn => { let busy = false; return async () => { if (busy) return; busy = true; try { await fn(); } finally { busy = false; } }; };
    const drops = [];
    const prevDrops = (sameSet && sameSet.drops) || [];
    async function syncDrops() {
      if (!rec) return;
      const list = drops.filter(x => x.done).map(x => x.data);
      if (list.length) rec.drops = list; else delete rec.drops;
      await updateSetRecord(rec);
    }
    function addDrop(data = null) {
      const k = drops.length;
      const ph = prevDrops[k] || null;
      const dl = `dégressif ${k + 1}, ${label}`;
      const d = document.createElement('div');
      d.className = 'set-row drop' + (ex.perSide ? ' uni' : '');
      d.innerHTML = `
        <button type="button" class="row-del" aria-label="Supprimer le ${dl}">${Icons.trash}</button>
        <span class="set-prev drop-tag" title="Dégressif">↘${ph ? ' ' + fmtSet(ph) : ''}</span>
        <input type="number" inputmode="decimal" step="0.25" class="in-w" placeholder="${ph ? ph.weight : 'kg'}" aria-label="Charge en kg, ${dl}">
        ${repsCells(ex, dl, ph)}
        <button type="button" class="validate-set" aria-label="Valider le ${dl}">${Icons.check}</button>`;
      const item = { row: d, ph, done: false, data: null };
      item.setDone = on => { item.done = on; d.classList.toggle('done', on); d.querySelectorAll('input').forEach(i => i.disabled = on); };
      if (data) { fillRow(d, ex, data); item.data = data; item.setDone(true); }
      d.querySelector('.validate-set').addEventListener('click', once(async () => {
        if (item.done) { item.setDone(false); item.data = null; await syncDrops(); return; }
        if (!rec) { await onValidate(); return; } // valide la série et ses dégressifs remplis
        const v = readRow(d, ex, item.ph);
        if (!v || v.weight == null) { alert('Indique la charge et les reps du dégressif.'); return; }
        fillRow(d, ex, v);
        item.data = v;
        item.setDone(true);
        await syncDrops();
      }));
      d.querySelector('.row-del').addEventListener('click', once(async () => {
        drops.splice(drops.indexOf(item), 1);
        d.remove();
        if (item.done) await syncDrops();
        const data = item.done ? item.data : null;
        const wid = current.workoutId;
        showUndoToast('Dégressif supprimé', async () => {
          if (!current || current.workoutId !== wid || !group.isConnected) return;
          if (data && !rec) return; // la série a été dévalidée entre-temps
          addDrop(data);
          if (data) await syncDrops();
        }, 5000);
      }));
      group.appendChild(d);
      drops.push(item);
      return d;
    }
    group.addDrop = () => { const d = addDrop(); d.classList.add('flash-new'); d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    group.isDone = () => !!rec;

    if (rec) {
      fillRow(row, ex, rec);
      markDone(true);
      (rec.drops || []).forEach(dd => addDrop(dd));
    }

    btn.addEventListener('click', once(onValidate));
    async function onValidate() {
      if (rec) {
        await unlogSet(ex.id, rec.id);
        rec = null;
        markDone(false);
        drops.forEach(x => { x.setDone(false); x.data = null; });
        return;
      }
      // Champ vide = même valeur que la dernière fois (affichée en grisé)
      const v = readRow(row, ex, prev);
      if (!v) {
        alert(`Indique ${ex.isTime ? 'les secondes' : 'les reps'}.`);
        (row.querySelector('.in-reps') || row.querySelector('.in-l')).focus();
        return;
      }
      if (v.weight == null) v.weight = 0; // 0 = poids du corps
      const dropList = [];
      for (const x of drops) {
        if (![...x.row.querySelectorAll('input')].some(i => i.value !== '')) continue;
        const dv = readRow(x.row, ex, x.ph);
        if (!dv || dv.weight == null) { alert('Complète le dégressif (charge et reps) ou supprime-le avec la croix.'); return; }
        x.data = dv;
        dropList.push(dv);
      }
      fillRow(row, ex, v);
      const extra = {};
      if (v.repsL != null) { extra.repsL = v.repsL; extra.repsR = v.repsR; }
      if (dropList.length) extra.drops = dropList;
      const id = await logSet(ex, setIndex, v.weight, v.reps, extra);
      rec = current.completedSets.find(s => s.id === id) || null;
      markDone(true);
      drops.forEach(x => { if (x.data) { fillRow(x.row, ex, x.data); x.setDone(true); } });

      const allDone = current.exercises.every(isExDone);
      if (allDone) { checkAllSetsCompleted(); return; }
      if (isExDone(ex)) {
        startTimer(current.restBetweenExercises || 150);
        const next = nextIncomplete(current.exercises.indexOf(ex));
        if (next >= 0) { showToast('Exercice terminé'); setTimeout(() => goTo(next), 600); }
      } else {
        startTimer(ex.rest);
      }
    }
    return group;
  }

  function formatRest(sec) {
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s ? `${m}'${s}` : `${m} min`;
  }


  function checkAllSetsCompleted() {
    if (!current) return;
    if (current.exercises.length && current.exercises.every(isExDone)) {
      cancelTimer();
      showBravoModal();
    }
  }

  function showBravoModal() {
    const modal = document.getElementById('bravo-modal');
    modal.classList.add('open');
    // onclick (et non addEventListener) : jamais de gestionnaires en double
    document.getElementById('bravo-continue').onclick = () => modal.classList.remove('open');
    document.getElementById('bravo-finish').onclick = () => { modal.classList.remove('open'); promptFinish(); };
  }

  function promptFinish() {
    document.getElementById('finish-modal').classList.add('open');
  }

  function openModal(id) { document.getElementById(id).classList.add('open'); }
  function closeModal(id) { document.getElementById(id).classList.remove('open'); }

  return {
    startSession,
    resumeSession,
    pauseSession,
    finishSession,
    abortSession,
    startTimer,
    adjustTimer,
    cancelTimer,
    minimizeTimer,
    expandTimer,
    finishTimer,
    isActive: () => current !== null,
    testSound: (kind, volume) => (kind === 'tick' ? playTick(volume) : playBeep(volume)),
  };
})();

window.Workout = Workout;
