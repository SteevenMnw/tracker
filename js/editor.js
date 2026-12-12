// ============================================================================
// editor.js — Création / modification de séance, choix d'exercice,
// exercices de remplacement et exercices similaires.
// Chaque changement est journalisé (DB.logEvent) pour l'export JSON.
// ============================================================================

const Editor = (() => {
  const EQUIP_LABELS = { barbell: 'Barre', dumbbell: 'Haltères', cable: 'Poulie', machine: 'Machine', bodyweight: 'Poids du corps' };
  const label = m => (Stats.MUSCLE_LABELS && Stats.MUSCLE_LABELS[m]) || m;
  const clean = s => String(s ?? '').replace(/[<>"]/g, '');

  async function catalogMap() {
    const all = await Exercises.getFullCatalog();
    return Object.fromEntries(all.map(e => [e.id, e]));
  }

  // ---- Exercices similaires (machine prise, pas de banc, etc.) ----
  // Score : même muscle principal (+6), muscles en commun (+1 chacun),
  // même type poly/mono-articulaire (+1). On propose surtout du matériel différent.
  async function findSimilar(exId, limit = 8) {
    const all = await Exercises.getFullCatalog();
    const ref = all.find(e => e.id === exId);
    if (!ref || !(ref.muscles || []).length) return [];
    const [main, ...others] = ref.muscles;
    return all
      .filter(e => e.id !== exId && (e.muscles || []).length)
      .map(e => {
        let score = 0;
        if (e.muscles[0] === main) score += 6;
        else if (e.muscles.includes(main)) score += 3;
        for (const m of others) if (e.muscles.includes(m)) score += 1;
        if (!!e.isCompound === !!ref.isCompound) score += 1;
        return { ex: e, score };
      })
      .filter(x => x.score >= 6)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(x => x.ex);
  }

  // ---- Sélecteur d'exercice générique : renvoie une Promise<exercice|null> ----
  function pickExercise({ title = 'Choisir un exercice', exclude = [], suggestions = [] } = {}) {
    return new Promise(async resolve => {
      const allExercises = await Exercises.getFullCatalog();
      let gym = await DB.getSetting('myGym', 'all');
      const overlay = document.createElement('div');
      overlay.className = 'picker-overlay';
      overlay.innerHTML = `
        <div class="picker-dialog" role="dialog" aria-modal="true" aria-label="${clean(title)}">
          <div class="picker-header">
            <h3>${clean(title)}</h3>
            <button type="button" class="icon-btn picker-close" aria-label="Fermer">${Icons.x}</button>
          </div>
          <input type="search" class="picker-search" placeholder="Rechercher un exercice…" aria-label="Rechercher">
          <div class="gym-filter" role="group" aria-label="Salle de sport">
            <button type="button" data-gym="all">Toutes</button>
            ${Object.entries(Exercises.GYMS).map(([k, v]) => `<button type="button" data-gym="${k}">${v}</button>`).join('')}
          </div>
          <div class="picker-list"></div>
          <div class="picker-footer">
            <button type="button" class="btn btn-ghost btn-block picker-create">+ Créer un nouvel exercice</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));
      const listEl = overlay.querySelector('.picker-list');
      const searchEl = overlay.querySelector('.picker-search');
      const done = val => { overlay.remove(); resolve(val); };

      const itemHtml = ex => `
        <button type="button" class="picker-item" data-id="${ex.id}">
          <span class="picker-item-name">${ex.name}</span>
          <span class="picker-item-muscles">${(ex.muscles || []).slice(0, 3).map(label).join(' · ')}${ex.equipment ? ' · ' + (EQUIP_LABELS[ex.equipment] || '') : ''}</span>
          ${ex.aliases && ex.aliases.length ? `<span class="picker-item-alias">Aussi : ${ex.aliases.slice(0, 3).join(' · ')}</span>` : ''}
          <span class="gym-chips">${Exercises.gymChips(ex)}</span>
        </button>`;
      const inGym = e => gym === 'all' || Exercises.gymAvail(e, gym) !== 0;
      const syncGym = () => overlay.querySelectorAll('.gym-filter button').forEach(b => b.classList.toggle('active', b.dataset.gym === gym));
      overlay.querySelector('.gym-filter').addEventListener('click', e => {
        const b = e.target.closest('[data-gym]');
        if (!b) return;
        gym = b.dataset.gym;
        syncGym();
        render(searchEl.value);
      });

      function render(filter = '') {
        const q = filter.trim().toLowerCase();
        const visible = allExercises.filter(e => !exclude.includes(e.id) && inGym(e) && Exercises.matchesSearch(e, q));
        let html = '';
        if (!q && suggestions.length) {
          const sug = suggestions.filter(s => !exclude.includes(s.id));
          if (sug.length) html += `<div class="picker-category">Suggestions</div>` + sug.map(itemHtml).join('');
        }
        for (const cat of [...Exercises.CATEGORIES, 'Autre']) {
          const exs = visible.filter(e => (Exercises.CATEGORIES.includes(e.category) ? e.category : 'Autre') === cat);
          if (exs.length) html += `<div class="picker-category">${cat}</div>` + exs.map(itemHtml).join('');
        }
        listEl.innerHTML = html || '<div class="empty-state"><p>Aucun exercice trouvé.</p></div>';
        listEl.querySelectorAll('.picker-item').forEach(btn => btn.addEventListener('click', () => {
          done(allExercises.find(e => e.id === btn.dataset.id) || null);
        }));
      }
      syncGym();
      render();
      searchEl.addEventListener('input', () => render(searchEl.value));
      overlay.querySelector('.picker-close').addEventListener('click', () => done(null));
      overlay.addEventListener('click', e => { if (e.target === overlay) done(null); });
      overlay.querySelector('.picker-create').addEventListener('click', async () => {
        overlay.remove();
        resolve(await createExercise());
      });
    });
  }

  function createExercise() {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'picker-overlay';
      const muscleOptions = Object.entries(Stats.MUSCLE_LABELS)
        .map(([k, v]) => `<label class="muscle-check"><input type="checkbox" value="${k}"> ${v}</label>`).join('');
      overlay.innerHTML = `
        <div class="picker-dialog" role="dialog" aria-modal="true" aria-label="Nouvel exercice">
          <div class="picker-header">
            <h3>Nouvel exercice</h3>
            <button type="button" class="icon-btn picker-close" aria-label="Fermer">${Icons.x}</button>
          </div>
          <form class="create-form" style="padding:0 16px 16px;">
            <label>Nom de l'exercice <input type="text" name="name" required placeholder="Ex : Curl poulie prise large"></label>
            <label>Catégorie
              <select name="category">${Exercises.CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
            </label>
            <label>Matériel
              <select name="equipment">${Object.entries(EQUIP_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
            </label>
            <p class="small muted">Muscles ciblés (le premier coché = principal) :</p>
            <div class="muscle-grid">${muscleOptions}</div>
            <label class="toggle-row"><span>Exercice polyarticulaire</span><input type="checkbox" name="compound"></label>
            <button type="submit" class="btn btn-primary btn-block">Créer</button>
          </form>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));
      const done = v => { overlay.remove(); resolve(v); };
      overlay.querySelector('.picker-close').addEventListener('click', () => done(null));
      overlay.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const f = e.target;
        const name = clean(f.name.value.trim());
        if (!name) return;
        const exercise = {
          id: 'user_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
          name,
          category: f.category.value,
          equipment: f.equipment.value,
          muscles: [...f.querySelectorAll('.muscle-check input:checked')].map(c => c.value),
          isCompound: f.compound.checked,
        };
        await Exercises.addCustomExercise(exercise);
        await DB.logEvent('exercise_created', { exercise });
        done(exercise);
      });
    });
  }

  // ---- Normalisation d'un exercice de séance ----
  function toSessionExercise(ex, prev = {}) {
    return {
      id: ex.id,
      name: prev.name || ex.name,
      sets: prev.sets ?? 3,
      repsMin: prev.repsMin ?? 8,
      repsMax: prev.repsMax ?? 12,
      rest: prev.rest ?? 120,
      ...(prev.warmupRest != null ? { warmupRest: prev.warmupRest } : {}),
      muscles: ex.muscles || prev.muscles || [],
      note: prev.note || '',
      isCompound: !!(ex.isCompound ?? prev.isCompound),
      ezBarOnly: !!(ex.ezBarOnly ?? prev.ezBarOnly),
      perSide: prev.perSideSet ? !!prev.perSide : !!(ex.perSide || prev.perSide),
      ...(prev.perSideSet ? { perSideSet: true } : {}),
      isTime: !!(ex.isTime ?? prev.isTime),
      alternatives: prev.alternatives || [],
    };
  }

  // ---- Différences entre deux versions d'une séance (pour le journal) ----
  function diffSessions(before, after) {
    if (!before) return { created: true };
    const bIds = before.exercises.map(e => e.id);
    const aIds = after.exercises.map(e => e.id);
    const changes = {
      added: aIds.filter(id => !bIds.includes(id)),
      removed: bIds.filter(id => !aIds.includes(id)),
      modified: [],
      reordered: JSON.stringify(bIds.filter(id => aIds.includes(id))) !== JSON.stringify(aIds.filter(id => bIds.includes(id))),
    };
    for (const a of after.exercises) {
      const b = before.exercises.find(e => e.id === a.id);
      if (!b) continue;
      const fields = {};
      for (const k of ['sets', 'repsMin', 'repsMax', 'rest', 'warmupRest', 'note']) {
        if ((b[k] ?? null) !== (a[k] ?? null)) fields[k] = { from: b[k] ?? null, to: a[k] ?? null };
      }
      const ba = JSON.stringify(b.alternatives || []), aa = JSON.stringify(a.alternatives || []);
      if (ba !== aa) fields.alternatives = { from: b.alternatives || [], to: a.alternatives || [] };
      if (Object.keys(fields).length) changes.modified.push({ id: a.id, fields });
    }
    for (const k of ['name', 'focus', 'restBetweenExercises']) {
      if ((before[k] ?? null) !== (after[k] ?? null)) changes[k] = { from: before[k] ?? null, to: after[k] ?? null };
    }
    return changes;
  }

  // Enregistre une séance (création ou modification) + journal.
  // Une séance du programme pré-chargé modifiée est enregistrée avec le
  // MÊME id : elle remplace la version d'origine sans casser l'historique.
  async function saveSession(session, { reason = 'editor', workoutId = null } = {}) {
    const all = await Program.getAllSessions();
    const before = all[session.id] ? JSON.parse(JSON.stringify(all[session.id])) : null;
    session.updatedAt = new Date().toISOString();
    await Program.saveCustomSession(session);
    const changes = diffSessions(before, session);
    await DB.logEvent(before ? 'session_edited' : 'session_created', {
      sessionId: session.id, sessionName: session.name, reason, workoutId, changes,
      before, after: JSON.parse(JSON.stringify(session)),
    });
  }

  // ---- Éditeur plein écran ----
  async function open(sid = null, { onDone } = {}) {
    const all = await Program.getAllSessions();
    const original = sid ? all[sid] : null;
    const cmap = await catalogMap();
    const state = {
      name: original?.name || '',
      focus: original?.focus || '',
      restBetween: original?.restBetweenExercises ?? 150,
      exercises: (original?.exercises || []).map(e => toSessionExercise(cmap[e.id] || e, e)),
    };

    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay editor-overlay';
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('open'));
    const close = () => { overlay.remove(); onDone && onDone(); };

    function exRow(ex, i) {
      const alts = (ex.alternatives || []).map(id => `
        <span class="chip">${(cmap[id] && cmap[id].name) || id}
          <button type="button" class="chip-x" data-act="alt-del" data-i="${i}" data-alt="${id}" aria-label="Retirer ce remplacement">${Icons.x}</button>
        </span>`).join('');
      return `
        <div class="ed-ex card" data-i="${i}">
          <div class="ed-ex-head">
            <span class="ed-ex-num">${i + 1}</span>
            <div class="ed-ex-title">
              <strong>${ex.name}</strong>
              <span class="small muted">${(ex.muscles || []).slice(0, 3).map(label).join(' · ')}</span>
            </div>
            <div class="ed-ex-tools">
              <button type="button" class="icon-btn" data-act="up" data-i="${i}" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${Icons.up}</button>
              <button type="button" class="icon-btn" data-act="down" data-i="${i}" aria-label="Descendre" ${i === state.exercises.length - 1 ? 'disabled' : ''}>${Icons.down}</button>
              <button type="button" class="icon-btn" data-act="swap" data-i="${i}" aria-label="Changer d'exercice">${Icons.swap}</button>
              <button type="button" class="icon-btn danger" data-act="del" data-i="${i}" aria-label="Supprimer">${Icons.trash}</button>
            </div>
          </div>
          <div class="ed-grid">
            <label>Séries<input type="number" inputmode="numeric" min="1" data-f="sets" data-i="${i}" value="${ex.sets}"></label>
            <label>Reps min<input type="number" inputmode="numeric" min="1" data-f="repsMin" data-i="${i}" value="${ex.repsMin}"></label>
            <label>Reps max<input type="number" inputmode="numeric" min="1" data-f="repsMax" data-i="${i}" value="${ex.repsMax}"></label>
            <label>Repos (s)<input type="number" inputmode="numeric" min="0" step="15" data-f="rest" data-i="${i}" value="${ex.rest}"></label>
            <label>Repos échauff. (s)<input type="number" inputmode="numeric" min="0" step="15" data-f="warmupRest" data-i="${i}" value="${ex.warmupRest ?? ''}" placeholder="${ex.rest} (idem)"></label>
          </div>
          <label class="ed-note">Note<input type="text" data-f="note" data-i="${i}" value="${clean(ex.note)}" placeholder="Consigne, prise, réglage machine…"></label>
          <div class="ed-alts">
            <span class="small muted">Remplacements si c'est pris :</span>
            <div class="chips">${alts}
              <button type="button" class="chip chip-add" data-act="alt-add" data-i="${i}">+ Ajouter</button>
            </div>
          </div>
        </div>`;
    }

    // move = { from, to } : garde l'exercice déplacé au même endroit de l'écran
    function render(move = null) {
      const oldSheet = overlay.querySelector('.sheet');
      const oldTop = oldSheet ? oldSheet.scrollTop : 0;
      const oldRow = move && overlay.querySelector(`.ed-ex[data-i="${move.from}"]`);
      const oldY = oldRow ? oldRow.getBoundingClientRect().top : null;
      draw();
      const sheet = overlay.querySelector('.sheet');
      if (!sheet || !oldSheet) return;
      sheet.scrollTop = oldTop;
      const newRow = move && overlay.querySelector(`.ed-ex[data-i="${move.to}"]`);
      if (newRow && oldY != null) sheet.scrollTop += newRow.getBoundingClientRect().top - oldY;
    }

    function draw() {
      overlay.innerHTML = `
        <div class="sheet editor-sheet" role="dialog" aria-modal="true" aria-label="${original ? 'Modifier la séance' : 'Nouvelle séance'}">
          <div class="sheet-bar">
            <button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${Icons.x}</button>
            <h2>${original ? 'Modifier la séance' : 'Nouvelle séance'}</h2>
            <button type="button" class="btn btn-primary btn-small" data-act="save">Enregistrer</button>
          </div>
          <div class="sheet-body">
            <label class="field">Nom<input type="text" data-top="name" value="${clean(state.name)}" placeholder="Ex : Upper A — Force"></label>
            <label class="field">Description<input type="text" data-top="focus" value="${clean(state.focus)}" placeholder="Ex : Pecs, dos, épaules"></label>
            <label class="field">Repos entre exercices (s)<input type="number" inputmode="numeric" step="15" data-top="restBetween" value="${state.restBetween}"></label>
            <h3 class="section-label">Exercices</h3>
            ${state.exercises.map(exRow).join('') || '<p class="muted small">Aucun exercice pour l\'instant.</p>'}
            <button type="button" class="btn btn-ghost btn-block" data-act="add">+ Ajouter un exercice</button>
          </div>
        </div>`;
    }

    // Sauvegarde des champs tapés dans l'état (avant tout re-rendu)
    overlay.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.top) {
        state[t.dataset.top] = t.dataset.top === 'restBetween' ? (parseInt(t.value, 10) || 0) : t.value;
      } else if (t.dataset.f) {
        const ex = state.exercises[+t.dataset.i];
        const n = parseInt(t.value, 10) || 0;
        // Repos d'échauffement vide = même repos que les séries
        if (t.dataset.f === 'warmupRest') {
          if (t.value === '') delete ex.warmupRest; else ex.warmupRest = n;
          return;
        }
        if (t.dataset.f === 'rest') {
          const w = overlay.querySelector(`[data-f="warmupRest"][data-i="${t.dataset.i}"]`);
          if (w) w.placeholder = `${n} (idem)`;
        }
        ex[t.dataset.f] = t.dataset.f === 'note' ? t.value : (t.dataset.f === 'sets' ? Math.max(1, n) : n);
      }
    });

    overlay.addEventListener('click', async e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const i = +btn.dataset.i;
      const act = btn.dataset.act;
      if (act === 'close') {
        if (await confirmDialog('Les modifications non enregistrées seront perdues.', { title: 'Fermer ?', confirmLabel: 'Fermer' })) close();
        return;
      }
      if (act === 'save') {
        const name = clean(state.name.trim());
        if (!name) { alert('Donne un nom à la séance.'); return; }
        if (!state.exercises.length) { alert('Ajoute au moins un exercice.'); return; }
        const session = {
          ...(original || {}),
          id: original ? original.id : Program.generateId(),
          name, focus: clean(state.focus.trim()),
          restBetweenExercises: state.restBetween || 150,
          exercises: state.exercises.map(ex => ({ ...ex, note: clean(ex.note) })),
        };
        await saveSession(session);
        showToast(original ? 'Séance modifiée' : 'Séance créée');
        close();
        return;
      }
      if (act === 'add') {
        const ex = await pickExercise({ title: 'Ajouter un exercice', exclude: state.exercises.map(x => x.id) });
        if (ex) { cmap[ex.id] = ex; state.exercises.push(toSessionExercise(ex)); render(); }
        return;
      }
      if (act === 'up' && i > 0) { [state.exercises[i - 1], state.exercises[i]] = [state.exercises[i], state.exercises[i - 1]]; render({ from: i, to: i - 1 }); return; }
      if (act === 'down' && i < state.exercises.length - 1) { [state.exercises[i + 1], state.exercises[i]] = [state.exercises[i], state.exercises[i + 1]]; render({ from: i, to: i + 1 }); return; }
      if (act === 'del') { state.exercises.splice(i, 1); render(); return; }
      if (act === 'swap') {
        const cur = state.exercises[i];
        const ex = await pickExercise({ title: `Remplacer « ${cur.name} »`, exclude: state.exercises.map(x => x.id), suggestions: await findSimilar(cur.id) });
        if (ex) {
          cmap[ex.id] = ex;
          // Garde séries/reps/repos ; l'ancien exercice devient un remplacement possible
          const alts = [cur.id, ...(cur.alternatives || [])].filter(id => id !== ex.id);
          state.exercises[i] = toSessionExercise(ex, { ...cur, name: ex.name, muscles: ex.muscles, alternatives: alts, note: '', perSide: undefined, perSideSet: undefined });
          render();
        }
        return;
      }
      if (act === 'alt-add') {
        const cur = state.exercises[i];
        const ex = await pickExercise({ title: `Remplacement pour « ${cur.name} »`, exclude: [cur.id, ...(cur.alternatives || [])], suggestions: await findSimilar(cur.id) });
        if (ex) { cmap[ex.id] = ex; cur.alternatives = [...(cur.alternatives || []), ex.id]; render(); }
        return;
      }
      if (act === 'alt-del') {
        const cur = state.exercises[i];
        cur.alternatives = (cur.alternatives || []).filter(id => id !== btn.dataset.alt);
        render();
      }
    });

    render();
  }

  return { open, pickExercise, createExercise, findSimilar, saveSession, toSessionExercise, catalogMap, EQUIP_LABELS };
})();

window.Editor = Editor;
