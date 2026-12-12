// ============================================================================
// app.js — Logique principale : routing, rendu des 5 onglets, init
// ============================================================================

function confirmDialog(message, { title = 'Confirmation', confirmLabel = 'Supprimer', danger = true } = {}) {
  return new Promise(resolve => {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    const yesBtn = document.getElementById('confirm-yes');
    yesBtn.textContent = confirmLabel;
    yesBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
    modal.classList.add('open');
    function cleanup(val) {
      modal.classList.remove('open');
      document.getElementById('confirm-yes').removeEventListener('click', onYes);
      document.getElementById('confirm-no').removeEventListener('click', onNo);
      resolve(val);
    }
    function onYes() { cleanup(true); }
    function onNo() { cleanup(false); }
    document.getElementById('confirm-yes').addEventListener('click', onYes);
    document.getElementById('confirm-no').addEventListener('click', onNo);
  });
}

// Choix multiples : choices = [{ value, label, kind: 'primary'|'danger'|'ghost' }].
// Fermer (fond ou « Annuler ») renvoie null.
function choiceDialog({ title, message, choices }) {
  return new Promise(resolve => {
    const el = document.createElement('div');
    el.className = 'modal-overlay open';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    const box = document.createElement('div');
    box.className = 'dialog';
    const h = document.createElement('h3'); h.textContent = title;
    const p = document.createElement('p'); p.className = 'muted'; p.textContent = message;
    const actions = document.createElement('div'); actions.className = 'dialog-actions-vertical';
    const done = v => { el.remove(); resolve(v); };
    for (const c of [...choices, { value: null, label: 'Annuler', kind: 'ghost' }]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-' + (c.kind || 'ghost');
      b.textContent = c.label;
      b.addEventListener('click', () => done(c.value));
      actions.appendChild(b);
    }
    box.append(h, p, actions);
    el.appendChild(box);
    el.addEventListener('click', e => { if (e.target === el) done(null); });
    document.body.appendChild(el);
  });
}

// Fenêtre ouverte (liste, formulaire, séance…) : la page derrière ne défile
// plus. Sur iPhone, overflow:hidden ne suffit pas : on fige le body.
(function lockBackgroundScroll() {
  const OPEN = '.picker-overlay, .sheet-overlay, .modal-overlay.open, .modal.open';
  let locked = false, savedY = 0, queued = false;
  const apply = () => {
    queued = false;
    const want = !!document.querySelector(OPEN);
    if (want === locked) return;
    locked = want;
    const b = document.body;
    if (want) {
      savedY = window.scrollY;
      b.style.position = 'fixed';
      b.style.top = `-${savedY}px`;
      b.style.left = '0';
      b.style.right = '0';
      document.documentElement.classList.add('scroll-locked');
    } else {
      b.style.position = b.style.top = b.style.left = b.style.right = '';
      document.documentElement.classList.remove('scroll-locked');
      window.scrollTo({ top: savedY, behavior: 'instant' });
    }
  };
  const start = () => new MutationObserver(() => {
    if (!queued) { queued = true; requestAnimationFrame(apply); }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

// Toast avec bouton « Annuler » (6 s)
function showUndoToast(message, onUndo, duration = 6000) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const toast = document.createElement('div');
  toast.className = 'toast toast-undo';
  const span = document.createElement('span'); span.textContent = message;
  const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Annuler';
  toast.append(span, btn);
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  const hide = () => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 300); };
  const timer = setTimeout(hide, duration);
  btn.addEventListener('click', async () => { clearTimeout(timer); hide(); await onUndo(); });
}

function abortChoiceDialog() {
  return new Promise(resolve => {
    const modal = document.getElementById('abort-choice-modal');
    modal.classList.add('open');
    function cleanup(val) {
      modal.classList.remove('open');
      saveBtn.removeEventListener('click', onSave);
      discardBtn.removeEventListener('click', onDiscard);
      cancelBtn.removeEventListener('click', onCancel);
      resolve(val);
    }
    const saveBtn = document.getElementById('abort-save');
    const discardBtn = document.getElementById('abort-discard');
    const cancelBtn = document.getElementById('abort-cancel');
    function onSave() { cleanup('save'); }
    function onDiscard() { cleanup('discard'); }
    function onCancel() { cleanup('cancel'); }
    saveBtn.addEventListener('click', onSave);
    discardBtn.addEventListener('click', onDiscard);
    cancelBtn.addEventListener('click', onCancel);
  });
}

function showToast(message, duration = 2000) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

const APP_VERSION = '4.8';

const App = (() => {
  let charts = {};

  async function init() {
    const theme = await DB.getSetting('theme', 'dark');
    document.documentElement.dataset.theme = theme;
    const units = await DB.getSetting('units', 'metric');
    document.documentElement.dataset.units = units;
    bindTabs();
    bindGlobal();
    try { await Program.migrateLegacySessions(); } catch (e) { console.error('Migration séances', e); }
    Activation.registerCustom(await DB.getAll('custom_exercises'));
    await renderSessions();
    registerServiceWorker();
    // Première ouverture depuis la v4.7 : questionnaire de profil (« Plus tard »
    // = redemandé à la prochaine ouverture)
    try {
      if (!(await Profile.get())) {
        const p = await Profile.open();
        if (p) showToast('Profil enregistré : conseils adaptés');
      }
    } catch (e) { console.error('Profil', e); }
    requestNotificationPermission();
    DB.requestPersistentStorage();
  }

  function bindTabs() {
    document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = Icons[el.dataset.icon] || ''; });
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.screen));
    });
  }

  function switchTab(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => { b.classList.remove('active'); b.removeAttribute('aria-current'); });
    document.getElementById('screen-' + name).classList.add('active');
    const tab = document.querySelector(`.tab-btn[data-screen="${name}"]`);
    tab.classList.add('active');
    tab.setAttribute('aria-current', 'page');
    window.scrollTo(0, 0);
    if (name === 'sessions') renderSessions();
    if (name === 'week') renderWeek();
    if (name === 'history') renderHistory();
    if (name === 'stats') renderStats();
    if (name === 'measurements') renderMeasurements();
    if (name === 'settings') renderSettings();
  }

  function bindGlobal() {
    document.getElementById('finish-confirm').addEventListener('click', async () => {
      const note = document.getElementById('finish-note').value;
      await Workout.finishSession(note);
      document.getElementById('finish-modal').classList.remove('open');
      document.getElementById('finish-note').value = '';
      switchTab('history');
      showToast('Séance enregistrée');
    });
    document.getElementById('finish-cancel').addEventListener('click', () => {
      document.getElementById('finish-modal').classList.remove('open');
    });
    document.getElementById('timer-skip').addEventListener('click', () => Workout.cancelTimer());
    document.getElementById('timer-minimize').addEventListener('click', () => Workout.minimizeTimer());
    document.getElementById('mini-timer').addEventListener('click', () => Workout.expandTimer());
    document.getElementById('timer-plus').addEventListener('click', () => Workout.adjustTimer(15));
    document.getElementById('timer-minus').addEventListener('click', () => Workout.adjustTimer(-15));
    document.getElementById('workout-abort').addEventListener('click', async () => {
      if (Workout.isActive()) {
        const choice = await abortChoiceDialog();
        if (choice === 'save') {
          await Workout.pauseSession();
          showToast('Séance en pause : reprends-la depuis Séances ou Historique', 3200);
          if (document.querySelector('#screen-history.active')) renderHistory();
          if (document.querySelector('#screen-sessions.active')) renderSessions();
        } else if (choice === 'discard') {
          await Workout.abortSession();
          if (document.querySelector('#screen-history.active')) renderHistory();
          if (document.querySelector('#screen-sessions.active')) renderSessions();
        }
      } else {
        document.getElementById('workout-modal').classList.remove('open');
      }
    });
  }

  // ======== Helpers ========
  function timeAgo(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const dStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if (dStr === todayStr) return "Aujourd'hui";
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth()+1).padStart(2,'0')}-${String(yesterday.getDate()).padStart(2,'0')}`;
    if (dStr === yStr) return 'Hier';
    const diff = Math.floor((now - d) / 86400000);
    if (diff < 7) return `Il y a ${diff}j`;
    if (diff < 30) return `Il y a ${Math.floor(diff / 7)} sem.`;
    return `Il y a ${Math.floor(diff / 30)} mois`;
  }

  function formatDuration(startISO, endISO) {
    if (!startISO || !endISO) return null;
    const ms = new Date(endISO) - new Date(startISO);
    const mins = Math.round(ms / 60000);
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`;
  }

  // ======== SÉANCES ========
  const DAY_NAMES = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const todayIdx = () => (new Date().getDay() || 7);
  const exMuscles = ex => {
    const cat = Exercises.getCatalogExercise(ex.id);
    return (cat && cat.muscles && cat.muscles.length) ? cat.muscles : (ex.muscles || []);
  };

  async function renderSessions() {
    const root = document.getElementById('screen-sessions');
    const allSessions = await Program.getAllSessions();
    const workouts = (await DB.getAll('workouts')).filter(w => w.finished);
    const weekPlan = await DB.getSetting('week_plan', {});
    const pinnedIds = await DB.getSetting('pinned_sessions', []);
    const hiddenIds = await DB.getSetting('hidden_sessions', []);

    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1));
    weekStart.setHours(0, 0, 0, 0);
    const thisWeekCount = workouts.filter(w => new Date(w.date) >= weekStart).length;
    const plannedPerWeek = Object.values(weekPlan).reduce((a, l) => a + (l || []).filter(id => allSessions[id] && !allSessions[id].archived && !hiddenIds.includes(id)).length, 0);

    const lastBackupAt = await DB.getSetting('lastBackupAt', null);
    const age = backupAgeDays(lastBackupAt);
    const needsBackup = workouts.length > 0 && (age === null || age >= 7);

    const isLive = sid => allSessions[sid] && !hiddenIds.includes(sid) && !allSessions[sid].archived;
    const todayIds = (weekPlan[todayIdx()] || []).filter(isLive);
    const archived = Object.values(allSessions).filter(s => s.archived)
      .sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || ''));
    const entries = Object.entries(allSessions)
      .filter(([sid]) => isLive(sid))
      .sort((a, b) => {
        const rank = sid => todayIds.includes(sid) ? 0 : pinnedIds.includes(sid) ? 1 : 2;
        return rank(a[0]) - rank(b[0]);
      });

    let html = `
      <header class="screen-head">
        <div>
          <p class="eyebrow">${DAY_NAMES[todayIdx()]} · ${todayIds.length ? 'séance prévue' : 'repos ou séance libre'}</p>
          <h1 class="screen-title">Séances</h1>
        </div>
        <label class="icon-btn" aria-label="Importer une séance" title="Importer une séance">${Icons.download}
          <input id="import-session" type="file" accept="application/json,.json" hidden>
        </label>
      </header>
      <div class="kpi-row">
        <div class="kpi-card"><span class="kpi-value">${thisWeekCount}${plannedPerWeek ? `<small>/${plannedPerWeek}</small>` : ''}</span><span class="kpi-label">Cette semaine</span></div>
        <div class="kpi-card"><span class="kpi-value">${workouts.length}</span><span class="kpi-label">Séances au total</span></div>
        <div class="kpi-card"><span class="kpi-value">${computeStreak(workouts)}<small> sem.</small></span><span class="kpi-label">Série en cours</span></div>
      </div>
      ${needsBackup ? `
      <div class="banner banner-warning backup-banner">
        ${Icons.alert}<span>${age === null ? 'Tes données ne sont sauvegardées nulle part.' : `Dernière sauvegarde il y a ${age} jours.`}</span>
        <button class="btn btn-small btn-warning" id="backup-now">Sauvegarder</button>
      </div>` : ''}
    `;

    const paused = (await DB.getAll('workouts')).filter(w => !w.finished)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    for (const pw of paused) {
      html += `
      <article class="card hist-pending resume-banner">
        <div class="hist-pending-main">
          <span class="tag tag-warning">En pause</span>
          <h3>${escapeHtml(pw.sessionName || pw.sessionId)}</h3>
          <p class="small muted">commencée ${timeAgo(pw.date).toLowerCase()}</p>
        </div>
        <div class="hist-pending-actions">
          <button class="btn btn-primary btn-small" data-resume="${pw.id}">Reprendre</button>
        </div>
      </article>`;
    }

    let sectionShown = null;
    for (const [sid, session] of entries) {
      const isToday = todayIds.includes(sid);
      const section = isToday ? "Prévu aujourd'hui" : 'Mes séances';
      if (section !== sectionShown) { html += `<p class="section-label">${section}</p>`; sectionShown = section; }
      const isPinned = pinnedIds.includes(sid);
      const exCount = session.exercises.length;
      const totalSets = session.exercises.reduce((a, e) => a + (e.sets || 0), 0);
      const minutes = Math.round(session.exercises.reduce((a, e) => a + (e.sets || 0) * (45 + (e.rest || 90)), 0) / 60);
      const muscleSet = new Set();
      session.exercises.forEach(ex => exMuscles(ex).slice(0, 2).forEach(m => muscleSet.add(m)));
      const muscleLabels = [...muscleSet].slice(0, 4).map(m => Stats.MUSCLE_LABELS[m] || m);
      const levels = Activation.forExercises(session.exercises);
      const lastWorkout = workouts.filter(w => w.sessionId === sid).sort((a, b) => b.date.localeCompare(a.date))[0];
      const focusType = (session.focus || session.name || '').toLowerCase().includes('force') ? 'force' : 'volume';
      const days = Object.entries(weekPlan).filter(([, l]) => (l || []).includes(sid)).map(([d]) => DAY_NAMES[d].slice(0, 3));

      html += `
        <article class="card session-card${isToday ? ' is-today' : ''}" data-stagger>
          <div class="session-main">
            <button class="session-figure" data-act="muscles" data-sid="${sid}" aria-label="Voir les muscles de ${session.name}">${Body.pair(levels, { label: false })}</button>
            <div class="session-info">
              <div class="session-top-row">
                <span class="session-type session-type-${focusType}">${focusType === 'force' ? 'Force' : 'Volume'}</span>
                <span class="small muted">${lastWorkout ? timeAgo(lastWorkout.date) : 'Jamais faite'}</span>
              </div>
              <h2 class="session-name">${session.name}</h2>
              <p class="small muted">${muscleLabels.join(' · ')}</p>
              <p class="small">${exCount} exos · ${totalSets} séries · ~${minutes} min${days.length ? ' · ' + days.join(', ') : ''}</p>
            </div>
          </div>
          <div class="session-actions-row">
            <button class="btn ${isToday ? 'btn-primary' : 'btn-secondary'} session-start" data-sid="${sid}">Commencer</button>
            <button class="icon-btn" data-act="edit" data-sid="${sid}" aria-label="Modifier ${session.name}">${Icons.edit}</button>
            <button class="icon-btn" data-act="share" data-sid="${sid}" aria-label="Partager ${session.name}">${Icons.share}</button>
            <button class="icon-btn${isPinned ? ' active' : ''}" data-act="pin" data-sid="${sid}" aria-label="${isPinned ? 'Désépingler' : 'Épingler'}">${Icons.pin}</button>
            <button class="icon-btn" data-act="archive" data-sid="${sid}" aria-label="Archiver ${session.name}">${Icons.archive}</button>
          </div>
        </article>`;
    }
    if (!entries.length) html += `<div class="empty-state"><p>Aucune séance active. Crée-en une, importe celle d'un ami ou restaure une séance archivée.</p></div>`;
    html += `<button class="btn btn-ghost btn-block" id="create-session-btn">${Icons.plus} Créer une séance</button>`;
    if (archived.length) {
      html += `
        <details class="archive-box">
          <summary>${Icons.archive}<span>Séances archivées</span><span class="archive-count">${archived.length}</span>${Icons.down}</summary>
          <p class="small muted archive-help">Ton historique reste rattaché à ces séances. Restaure-les pour les refaire.</p>
          ${archived.map(a => {
            const done = workouts.filter(w => w.sessionId === a.id);
            const last = done.sort((x, y) => y.date.localeCompare(x.date))[0];
            return `
              <div class="archive-row">
                <button class="archive-fig" data-act="muscles" data-sid="${a.id}" aria-label="Voir les muscles de ${a.name}">${Body.pair(Activation.forExercises(a.exercises), { label: false })}</button>
                <div class="archive-info">
                  <strong>${a.name}</strong>
                  <span class="small muted">${done.length} fois · ${last ? 'dernière ' + timeAgo(last.date).toLowerCase() : 'jamais faite'}${a.archivedAt ? ' · archivée le ' + new Date(a.archivedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</span>
                </div>
                <button class="btn btn-small btn-secondary" data-act="restore" data-sid="${a.id}">Restaurer</button>
                <button class="icon-btn danger" data-act="delete" data-sid="${a.id}" aria-label="Supprimer définitivement ${a.name}">${Icons.trash}</button>
              </div>`;
          }).join('')}
        </details>`;
    }
    root.innerHTML = html;

    root.querySelectorAll('.session-start').forEach(btn => btn.addEventListener('click', () => Workout.startSession(btn.dataset.sid)));
    root.querySelectorAll('[data-act]').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation();
      const sid = btn.dataset.sid;
      const act = btn.dataset.act;
      if (act === 'edit') Editor.open(sid, { onDone: renderSessions });
      if (act === 'share') shareSession(sid);
      if (act === 'muscles') openSessionMuscles(allSessions[sid]);
      if (act === 'pin') {
        const pins = await DB.getSetting('pinned_sessions', []);
        await DB.setSetting('pinned_sessions', pins.includes(sid) ? pins.filter(p => p !== sid) : [...pins, sid]);
        renderSessions();
      }
      if (act === 'archive' || act === 'restore') {
        const archive = act === 'archive';
        if (archive && !await confirmDialog('Elle quitte ta liste et ta semaine type, mais reste dans « Séances archivées » avec tout son historique. Tu pourras la restaurer.', { title: 'Archiver la séance ?', confirmLabel: 'Archiver', danger: false })) return;
        const session = { ...allSessions[sid], archived: archive, archivedAt: archive ? new Date().toISOString() : null };
        if (!archive) delete session.archivedAt;
        await Program.saveCustomSession(session);
        await DB.logEvent(archive ? 'session_archived' : 'session_restored', { sessionId: sid, sessionName: session.name });
        if (archive) {
          const pins = await DB.getSetting('pinned_sessions', []);
          await DB.setSetting('pinned_sessions', pins.filter(p => p !== sid));
          const plan = await DB.getSetting('week_plan', {});
          for (const d in plan) plan[d] = (plan[d] || []).filter(x => x !== sid);
          await DB.setSetting('week_plan', plan);
        }
        showToast(archive ? 'Séance archivée' : 'Séance restaurée');
        renderSessions();
      }
      if (act === 'delete') {
        if (!await confirmDialog('La séance sera supprimée définitivement. Ton historique (séances faites, séries, stats) est conservé, mais il ne sera plus rattaché à une séance existante. Archiver suffit dans la plupart des cas.', { title: 'Supprimer définitivement ?', confirmLabel: 'Supprimer' })) return;
        await DB.logEvent('session_deleted', { sessionId: sid, sessionName: allSessions[sid].name, before: allSessions[sid] });
        await Program.deleteCustomSession(sid);
        const pins = await DB.getSetting('pinned_sessions', []);
        await DB.setSetting('pinned_sessions', pins.filter(p => p !== sid));
        const plan = await DB.getSetting('week_plan', {});
        for (const d in plan) plan[d] = (plan[d] || []).filter(x => x !== sid);
        await DB.setSetting('week_plan', plan);
        renderSessions();
      }
    }));
    root.querySelectorAll('[data-resume]').forEach(b => b.addEventListener('click', () => Workout.resumeSession(parseInt(b.dataset.resume, 10))));
    document.getElementById('create-session-btn').addEventListener('click', () => Editor.open(null, { onDone: renderSessions }));
    document.getElementById('import-session').addEventListener('change', importSession);
    const backupNow = document.getElementById('backup-now');
    if (backupNow) backupNow.addEventListener('click', async () => { if (await shareBackup()) renderSessions(); });
  }

  // Grand personnage + jauges pour une séance entière (cumul des exercices)
  function openSessionMuscles(session) {
    Body.openSheet(session.name, Activation.forExercises(session.exercises), {
      eyebrow: 'Muscles de la séance',
      note: "Pour chaque muscle : le pourcentage le plus élevé atteint sur l'ensemble des exercices.",
    });
  }

  function computeStreak(workouts) {
    if (!workouts.length) return 0;
    const weekSet = new Set();
    for (const w of workouts) {
      const d = new Date(w.date);
      const monday = new Date(d);
      const day = monday.getDay() || 7;
      if (day !== 1) monday.setDate(monday.getDate() - (day - 1));
      weekSet.add(monday.toISOString().slice(0, 10));
    }
    const sorted = [...weekSet].sort().reverse();
    let streak = 0;
    const now = new Date();
    const curMonday = new Date(now);
    const cd = curMonday.getDay() || 7;
    if (cd !== 1) curMonday.setDate(curMonday.getDate() - (cd - 1));

    for (let i = 0; i < 200; i++) {
      const check = new Date(curMonday);
      check.setDate(check.getDate() - i * 7);
      const key = check.toISOString().slice(0, 10);
      if (sorted.includes(key)) streak++;
      else break;
    }
    return streak;
  }

  // ======== SEMAINE TYPE ========
  async function renderWeek() {
    const root = document.getElementById('screen-week');
    const allSessions = await Program.getAllSessions();
    const plan = await DB.getSetting('week_plan', {});
    const today = todayIdx();
    const hiddenW = await DB.getSetting('hidden_sessions', []);
    const isLiveW = id => allSessions[id] && !allSessions[id].archived && !hiddenW.includes(id);

    // Séries par muscle et par semaine (principal = 1, secondaire = 0,5)
    const vol = {};
    for (let d = 1; d <= 7; d++) {
      for (const sid of plan[d] || []) {
        const s = allSessions[sid];
        if (!s || !isLiveW(sid)) continue;
        for (const ex of s.exercises) {
          const m = exMuscles(ex);
          if (m[0]) vol[m[0]] = (vol[m[0]] || 0) + (ex.sets || 0);
          if (m[1]) vol[m[1]] = (vol[m[1]] || 0) + (ex.sets || 0) * 0.5;
        }
      }
    }
    const volRows = Object.entries(vol).sort((a, b) => b[1] - a[1]);
    const maxVol = Math.max(20, ...volRows.map(r => r[1]));
    const sessionsCount = Object.values(plan).reduce((a, l) => a + (l || []).filter(isLiveW).length, 0);

    let html = `
      <header class="screen-head">
        <div><p class="eyebrow">${sessionsCount} séance${sessionsCount > 1 ? 's' : ''} par semaine</p><h1 class="screen-title">Semaine type</h1></div>
      </header>
      <div class="week-list">`;
    for (let d = 1; d <= 7; d++) {
      const ids = (plan[d] || []).filter(isLiveW);
      html += `
        <div class="card week-day${d === today ? ' is-today' : ''}">
          <div class="week-day-name"><strong>${DAY_NAMES[d]}</strong>${d === today ? '<span class="tag tag-accent">Aujourd\'hui</span>' : ''}</div>
          <div class="week-day-items">
            ${ids.length ? ids.map(id => `
              <span class="week-chip">${allSessions[id].name}
                <button type="button" class="week-chip-x" data-day="${d}" data-del="${id}" aria-label="Retirer ${allSessions[id].name} du ${DAY_NAMES[d]}">${Icons.x}</button>
              </span>`).join('') : '<span class="small muted">Repos</span>'}
          </div>
          <button type="button" class="icon-btn" data-day="${d}" data-add aria-label="Ajouter une séance le ${DAY_NAMES[d]}">${Icons.plus}</button>
        </div>`;
    }
    html += `</div>`;
    if (volRows.length) {
      html += `
        <p class="section-label">Séries par muscle et par semaine</p>
        <div class="card vol-card">
          ${volRows.map(([m, v]) => `
            <div class="vol-row">
              <span class="vol-name">${Stats.MUSCLE_LABELS[m] || m}</span>
              <div class="vol-bar"><span style="width:${Math.round(v / maxVol * 100)}%" class="${v < 10 ? 'low' : v > 22 ? 'high' : ''}"></span></div>
              <span class="vol-val">${String(Math.round(v * 2) / 2).replace('.', ',')}</span>
            </div>`).join('')}
          <p class="small muted">Repère hypertrophie : environ 10 à 20 séries dures par muscle et par semaine. Un muscle secondaire compte pour une demi-série.</p>
        </div>`;
    } else {
      html += `<div class="empty-state"><p>Place tes séances sur les jours où tu t'entraînes. Elles apparaîtront en haut de l'écran Séances le jour venu.</p></div>`;
    }
    root.innerHTML = html;

    const save = async (next, change) => {
      await DB.logEvent('week_plan_changed', { before: plan, after: next, ...change });
      await DB.setSetting('week_plan', next);
      renderWeek();
    };
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      const d = b.dataset.day;
      const next = JSON.parse(JSON.stringify(plan));
      next[d] = (next[d] || []).filter(x => x !== b.dataset.del);
      save(next, { action: 'remove', day: +d, sessionId: b.dataset.del });
    }));
    root.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', async () => {
      const d = b.dataset.day;
      const sid = await pickSessionForDay(allSessions, DAY_NAMES[d], plan[d] || []);
      if (!sid) return;
      const next = JSON.parse(JSON.stringify(plan));
      next[d] = [...(next[d] || []), sid];
      save(next, { action: 'add', day: +d, sessionId: sid });
    }));
  }

  function pickSessionForDay(allSessions, dayName, already) {
    return new Promise(resolve => {
      const list = Object.values(allSessions).filter(s => !already.includes(s.id) && !s.archived);
      const overlay = document.createElement('div');
      overlay.className = 'sheet-overlay';
      overlay.innerHTML = `
        <div class="sheet" role="dialog" aria-modal="true" aria-label="Séance du ${dayName}">
          <div class="sheet-handle"></div>
          <div class="sheet-bar"><h2>${dayName}</h2>
            <button type="button" class="icon-btn" data-close aria-label="Fermer">${Icons.x}</button></div>
          <div class="sheet-body">
            ${list.length ? list.map(s => `
              <button type="button" class="picker-item" data-id="${s.id}">
                <span class="picker-item-name">${s.name}</span>
                <span class="picker-item-muscles">${s.exercises.length} exercices</span>
              </button>`).join('') : '<p class="muted">Aucune autre séance. Crée-en une dans l\'onglet Séances.</p>'}
          </div>
        </div>`;
      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add('open'));
      overlay.addEventListener('click', e => {
        if (e.target === overlay || e.target.closest('[data-close]')) { overlay.remove(); return resolve(null); }
        const b = e.target.closest('.picker-item');
        if (b) { overlay.remove(); resolve(b.dataset.id); }
      });
    });
  }

  // ======== HISTORIQUE ========
  async function renderHistory() {
    const root = document.getElementById('screen-history');
    const allWorkouts = (await DB.getAll('workouts')).sort((a, b) => b.date.localeCompare(a.date));
    const pending = allWorkouts.filter(w => !w.finished);
    const workouts = allWorkouts.filter(w => w.finished);
    const allSets = await DB.getAll('sets');
    const setsByWorkout = {};
    for (const s of allSets) (setsByWorkout[s.workoutId] = setsByWorkout[s.workoutId] || []).push(s);

    const totalVol = workouts.reduce((a, w) => a + (w.totalVolume || 0), 0);
    const totalSets = workouts.reduce((a, w) => a + (w.totalSets || 0), 0);
    const fmtT = v => v >= 1000 ? `${Math.round(v / 1000).toLocaleString('fr-FR')}<small> t</small>` : `${Math.round(v)}<small> kg</small>`;

    let html = `
      <header class="screen-head">
        <div><p class="eyebrow">${workouts.length ? `${workouts.length} séance${workouts.length > 1 ? 's' : ''} terminée${workouts.length > 1 ? 's' : ''}` : 'Aucune séance'}</p>
        <h1 class="screen-title">Historique</h1></div>
      </header>`;

    for (const pw of pending) {
      const n = (setsByWorkout[pw.id] || []).length;
      html += `
        <article class="card hist-pending">
          <div class="hist-pending-main">
            <span class="tag tag-warning">En cours</span>
            <h3>${escapeHtml(pw.sessionName || pw.sessionId)}</h3>
            <p class="small muted">${n} série${n > 1 ? 's' : ''} · commencée ${timeAgo(pw.date).toLowerCase()}</p>
          </div>
          <div class="hist-pending-actions">
            <button class="btn btn-primary btn-small resume-workout" data-wid="${pw.id}">Reprendre</button>
            <button class="icon-btn danger history-delete" data-wid="${pw.id}" aria-label="Supprimer la séance en cours">${Icons.trash}</button>
          </div>
        </article>`;
    }

    if (!workouts.length) {
      if (!pending.length) html += `<div class="empty-state"><p>Aucune séance enregistrée.<br>Commence une séance pour la voir apparaître ici.</p></div>`;
      root.innerHTML = html;
      bindHistoryListeners(root);
      return;
    }

    html += `
      <div class="kpi-row">
        <div class="kpi-card"><span class="kpi-value">${workouts.length}</span><span class="kpi-label">Séances</span></div>
        <div class="kpi-card"><span class="kpi-value">${totalSets.toLocaleString('fr-FR')}</span><span class="kpi-label">Séries</span></div>
        <div class="kpi-card"><span class="kpi-value">${fmtT(totalVol)}</span><span class="kpi-label">Volume total</span></div>
      </div>`;

    let lastMonth = '';
    for (const w of workouts) {
      const d = new Date(w.date);
      const month = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      if (month !== lastMonth) {
        const n = workouts.filter(x => new Date(x.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) === month).length;
        html += `<p class="section-label hist-month">${month}<span>${n} séance${n > 1 ? 's' : ''}</span></p>`;
        lastMonth = month;
      }
      const sets = setsByWorkout[w.id] || [];
      const exIds = [...new Set(sets.map(s => s.exerciseId))];
      const act = Activation.forExercises(exIds.map(id => ({ id })));
      const duration = formatDuration(w.date, w.finishedAt);
      const vol = w.totalVolume ? Math.round(w.totalVolume).toLocaleString('fr-FR') + ' kg' : '—';
      const swaps = (w.swaps || []).length;
      html += `
        <button type="button" class="card hist-card history-view" data-wid="${w.id}" aria-label="Voir la séance ${escapeHtml(w.sessionName || '')} du ${d.toLocaleDateString('fr-FR')}">
          <span class="hist-date"><b>${d.getDate()}</b><small>${d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</small></span>
          <span class="hist-main">
            <span class="hist-title">${escapeHtml(w.sessionName || w.sessionId)}</span>
            <span class="hist-stats">
              <span>${exIds.length} exos</span><span>${w.totalSets || sets.length} séries</span><span>${vol}</span>${duration ? `<span>${duration}</span>` : ''}
            </span>
            ${swaps ? `<span class="hist-flag">${Icons.swap} ${swaps} remplacement${swaps > 1 ? 's' : ''}</span>` : ''}
            ${w.note ? `<span class="hist-note">« ${escapeHtml(w.note)} »</span>` : ''}
          </span>
          <span class="hist-fig">${Body.pair(act, { label: false })}</span>
        </button>`;
    }
    root.innerHTML = html;
    bindHistoryListeners(root);
  }

  async function deleteWorkoutFull(wid) {
    const workout = await DB.get('workouts', wid);
    const sets = await DB.getByIndex('sets', 'workoutId', wid);
    await DB.logEvent('workout_deleted', { workoutId: wid, sessionId: workout && workout.sessionId, sessionName: workout && workout.sessionName, date: workout && workout.date, sets: sets.length });
    const deletedExIds = new Set(sets.map(s => s.exerciseId));
    for (const s of sets) await DB.del('sets', s.id);
    await DB.del('workouts', wid);
    const remainingSets = await DB.getAll('sets');
    for (const exId of deletedExIds) await DB.rebuildExerciseHistory(exId, remainingSets);
  }

  function bindHistoryListeners(root) {
    root.querySelectorAll('.resume-workout').forEach(btn => btn.addEventListener('click', () => Workout.resumeSession(parseInt(btn.dataset.wid))));
    root.querySelectorAll('.history-view').forEach(btn => btn.addEventListener('click', () => openWorkoutDetail(parseInt(btn.dataset.wid))));
    root.querySelectorAll('.history-delete').forEach(btn => btn.addEventListener('click', async e => {
      e.stopPropagation();
      if (await confirmDialog('Cette séance et toutes ses séries seront supprimées.', { title: 'Supprimer de l\'historique ?' })) {
        await deleteWorkoutFull(parseInt(btn.dataset.wid));
        renderHistory();
      }
    }));
  }

  // Fiche d'une séance passée : lecture, puis mode « Modifier » pour corriger
  // charges, reps, supprimer une série, la note. Chaque correction est
  // journalisée (events) pour l'export JSON.
  async function openWorkoutDetail(workoutId) {
    const workout = await DB.get('workouts', workoutId);
    if (!workout) return;
    let sets = await DB.getByIndex('sets', 'workoutId', workoutId);
    const fmt = n => String(n).replace('.', ',');
    const d = new Date(workout.date);

    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay editor-overlay detail-overlay';
    document.body.appendChild(overlay);
    let editing = false;

    const order = () => {
      const seen = [];
      const planned = (workout.performedOrder || []).concat((workout.exercises || []).map(e => e.id));
      for (const id of planned) if (!seen.includes(id) && sets.some(s => s.exerciseId === id)) seen.push(id);
      for (const s of sets.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''))) if (!seen.includes(s.exerciseId)) seen.push(s.exerciseId);
      for (const w of workout.warmups || []) if (!seen.includes(w.exerciseId)) seen.push(w.exerciseId);
      return seen;
    };

    function draw() {
      const ids = order();
      const vol = sets.reduce((a, s) => a + setVolume(s), 0);
      const repsOf = s => (s.repsL != null && s.repsR != null) ? (s.repsL === s.repsR ? `${s.repsL}` : `${s.repsL}/${s.repsR}`) : `${s.reps}`;
      const duration = formatDuration(workout.date, workout.finishedAt);
      const act = Activation.forExercises(ids.map(id => ({ id })));
      const swapOf = {};
      for (const sw of workout.swaps || []) swapOf[sw.toId] = sw;
      overlay.innerHTML = `
        <div class="sheet editor-sheet detail-sheet" role="dialog" aria-modal="true" aria-label="Séance du ${d.toLocaleDateString('fr-FR')}">
          <div class="sheet-bar">
            <button type="button" class="icon-btn" data-act="close" aria-label="Fermer">${Icons.left}</button>
            <div class="detail-title"><p class="eyebrow">${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h2>${escapeHtml(workout.sessionName || workout.sessionId)}</h2></div>
            <button type="button" class="btn btn-small ${editing ? 'btn-primary' : 'btn-secondary'}" data-act="edit">${editing ? `${Icons.check} Terminé` : `${Icons.edit} Modifier`}</button>
          </div>
          <div class="detail-summary">
            <button type="button" class="detail-fig" data-act="muscles" aria-label="Voir les muscles travaillés">${Body.pair(act, { label: false })}</button>
            <div class="detail-kpis">
              <div><b>${duration || '—'}</b><span>Durée</span></div>
              <div><b>${sets.length}</b><span>Séries</span></div>
              <div><b>${Math.round(vol).toLocaleString('fr-FR')}<small> kg</small></b><span>Volume</span></div>
              <div><b>${ids.length}</b><span>Exercices</span></div>
            </div>
          </div>
          ${editing ? `<p class="banner banner-info">${Icons.edit}<span>Mode modification : chaque changement est enregistré tout de suite.</span></p>` : ''}
          ${ids.map(id => {
            const list = sets.filter(s => s.exerciseId === id).sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0));
            const warm = (workout.warmups || []).filter(w => w.exerciseId === id);
            const cat = Exercises.getCatalogExercise(id);
            const name = list[0] ? list[0].exerciseName : (warm[0] && warm[0].exerciseName) || (cat && cat.name) || id;
            const best = list.reduce((b, s) => (s.weight || 0) * (1 + (s.reps || 0) / 30) > ((b && (b.weight || 0) * (1 + (b.reps || 0) / 30)) || 0) ? s : b, null);
            const e1rm = best && best.weight ? Math.round(best.weight * (1 + best.reps / 30)) : null;
            const sw = swapOf[id];
            return `
              <section class="card detail-ex">
                <div class="detail-ex-top">
                  <span class="detail-ex-fig">${Body.pair(Activation.forExercise({ id }), { label: false })}</span>
                  <div>
                    <h3>${escapeHtml(name)}</h3>
                    ${sw ? `<p class="small accent">${Icons.swap} À la place de ${escapeHtml(sw.fromName)}</p>` : ''}
                    ${best ? `<p class="small muted">Meilleure série ${fmt(best.weight)} kg × ${best.reps}${e1rm ? ` · 1RM estimé ${e1rm} kg` : ''}</p>` : ''}
                  </div>
                </div>
                ${warm.length ? `
                <p class="detail-warm-title">Échauffement <span>· hors stats</span></p>
                <div class="detail-sets detail-warm">
                  ${warm.map((w, k) => `
                    <div class="dset warm${editing ? ' editing' : ''}" data-warm-id="${w.id}">
                      <span class="set-num">É${k + 1}</span>
                      ${editing
                        ? `<input type="number" class="edit-warm-weight" value="${w.weight}" step="0.25" inputmode="decimal" aria-label="Charge en kg, échauffement ${k + 1}">
                           <span class="dset-x">×</span>
                           <input type="number" class="edit-warm-reps" value="${w.reps}" inputmode="numeric" aria-label="Répétitions, échauffement ${k + 1}">
                           <button type="button" class="icon-btn danger warm-del" aria-label="Supprimer l'échauffement ${k + 1}">${Icons.trash}</button>`
                        : `<span class="dset-val"><b>${fmt(w.weight)}</b> kg</span><span class="dset-x">×</span><span class="dset-val"><b>${w.reps}</b> reps</span>`}
                    </div>`).join('')}
                </div>
                ${list.length ? '<p class="detail-warm-title">Séries</p>' : ''}` : ''}
                <div class="detail-sets">
                  ${list.map((s, k) => {
                    const lr = s.repsL != null && s.repsR != null;
                    return `
                    <div class="dset${editing ? ' editing' : ''}${editing && lr ? ' lr' : ''}" data-set-id="${s.id}">
                      <span class="set-num">${k + 1}</span>
                      ${editing
                        ? `<input type="number" class="edit-weight" value="${s.weight}" step="0.25" inputmode="decimal" aria-label="Charge en kg, série ${k + 1}">
                           <span class="dset-x">×</span>
                           ${lr
                             ? `<input type="number" class="edit-reps-l" value="${s.repsL}" inputmode="numeric" aria-label="Reps gauche, série ${k + 1}"><input type="number" class="edit-reps-r" value="${s.repsR}" inputmode="numeric" aria-label="Reps droite, série ${k + 1}">`
                             : `<input type="number" class="edit-reps" value="${s.reps}" inputmode="numeric" aria-label="Répétitions, série ${k + 1}">`}
                           <button type="button" class="icon-btn danger dset-del" aria-label="Supprimer la série ${k + 1}">${Icons.trash}</button>`
                        : `<span class="dset-val"><b>${fmt(s.weight)}</b> kg</span><span class="dset-x">×</span><span class="dset-val"><b>${repsOf(s)}</b> ${lr ? 'G/D' : 'reps'}</span>`}
                    </div>
                    ${(s.drops || []).map((dd, j) => `
                    <div class="dset-drop" data-set-id="${s.id}" data-drop="${j}">
                      <span>↘ Dégressif <b>${fmt(dd.weight)}</b> kg × <b>${repsOf(dd)}</b></span>
                      ${editing ? `<button type="button" class="icon-btn danger ddrop-del" aria-label="Supprimer ce dégressif">${Icons.x}</button>` : ''}
                    </div>`).join('')}`;
                  }).join('')}
                </div>
              </section>`;
          }).join('')}
          <section class="card">
            <label class="field">Note de séance
              <textarea id="detail-note" rows="3" placeholder="Sensations, douleurs, matériel…">${escapeHtml(workout.note || '')}</textarea>
            </label>
          </section>
          <button type="button" class="btn btn-ghost btn-block danger" data-act="delete">${Icons.trash} Supprimer cette séance</button>
        </div>`;
      requestAnimationFrame(() => overlay.classList.add('open'));
    }

    async function afterChange(exId) {
      await recalcWorkoutVolume(workoutId);
      await DB.rebuildExerciseHistory(exId);
      showToast('Enregistré');
    }

    overlay.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]');
      const wdel = e.target.closest('.warm-del');
      if (wdel) {
        const wid = wdel.closest('.dset').dataset.warmId;
        const fresh = await DB.get('workouts', workoutId);
        const w = fresh && (fresh.warmups || []).find(x => x.id === wid);
        if (!w || !await confirmDialog(`Échauffement ${fmt(w.weight)} kg × ${w.reps} de « ${w.exerciseName} ».`, { title: 'Supprimer cet échauffement ?' })) return;
        fresh.warmups = fresh.warmups.filter(x => x.id !== wid);
        await DB.put('workouts', fresh);
        workout.warmups = fresh.warmups;
        await DB.logEvent('past_warmup_deleted', { workoutId, warmup: w });
        showToast('Enregistré');
        draw();
        return;
      }
      const del = e.target.closest('.dset-del');
      const ddel = e.target.closest('.ddrop-del');
      if (ddel) {
        const line = ddel.closest('.dset-drop');
        const set = sets.find(s => s.id === parseInt(line.dataset.setId));
        const j = parseInt(line.dataset.drop);
        if (!set || !set.drops || !set.drops[j]) return;
        const removed = set.drops.splice(j, 1)[0];
        if (!set.drops.length) delete set.drops;
        await DB.put('sets', set);
        await DB.logEvent('past_drop_deleted', { workoutId, setId: set.id, exerciseId: set.exerciseId, drop: removed });
        await afterChange(set.exerciseId);
        draw();
        return;
      }
      if (b && b.dataset.act === 'close') { overlay.remove(); renderHistory(); return; }
      if (b && b.dataset.act === 'edit') { editing = !editing; draw(); return; }
      if (b && b.dataset.act === 'muscles') {
        Body.openSheet(workout.sessionName || 'Séance', Activation.forExercises(order().map(id => ({ id }))), { eyebrow: 'Muscles travaillés' });
        return;
      }
      if (b && b.dataset.act === 'delete') {
        if (!await confirmDialog('Cette séance et toutes ses séries seront supprimées de l\'historique et des stats.', { title: 'Supprimer la séance ?' })) return;
        await deleteWorkoutFull(workoutId);
        overlay.remove();
        renderHistory();
        return;
      }
      if (del) {
        const id = parseInt(del.closest('.dset').dataset.setId);
        const set = sets.find(s => s.id === id);
        if (!set || !await confirmDialog(`Série ${fmt(set.weight)} kg × ${set.reps} de « ${set.exerciseName} ».`, { title: 'Supprimer cette série ?' })) return;
        await DB.del('sets', id);
        await DB.logEvent('past_set_deleted', { workoutId, setId: id, exerciseId: set.exerciseId, weight: set.weight, reps: set.reps });
        sets = sets.filter(s => s.id !== id);
        await afterChange(set.exerciseId);
        draw();
      }
    });

    overlay.addEventListener('change', async e => {
      const input = e.target;
      const wrow = input.closest('.dset.warm');
      if (wrow) {
        const fresh = await DB.get('workouts', workoutId);
        const w = fresh && (fresh.warmups || []).find(x => x.id === wrow.dataset.warmId);
        if (!w) return;
        const before = { weight: w.weight, reps: w.reps };
        if (input.classList.contains('edit-warm-weight')) w.weight = parseFloat(String(input.value).replace(',', '.')) || 0;
        if (input.classList.contains('edit-warm-reps')) w.reps = parseInt(input.value, 10) || 0;
        await DB.put('workouts', fresh);
        workout.warmups = fresh.warmups;
        await DB.logEvent('past_warmup_edited', { workoutId, warmupId: w.id, before, after: { weight: w.weight, reps: w.reps } });
        showToast('Enregistré');
        return;
      }
      if (input.id === 'detail-note') {
        const fresh = await DB.get('workouts', workoutId);
        if (!fresh) return;
        const before = fresh.note || '';
        fresh.note = cleanText(input.value);
        workout.note = fresh.note;
        await DB.put('workouts', fresh);
        await DB.logEvent('past_note_edited', { workoutId, before, after: workout.note });
        showToast('Note enregistrée');
        return;
      }
      const row = input.closest('.dset');
      if (!row) return;
      const set = sets.find(s => s.id === parseInt(row.dataset.setId));
      if (!set) return;
      const before = { weight: set.weight, reps: set.reps, repsL: set.repsL, repsR: set.repsR };
      if (input.classList.contains('edit-weight')) set.weight = parseFloat(String(input.value).replace(',', '.')) || 0;
      if (input.classList.contains('edit-reps')) set.reps = parseInt(input.value, 10) || 0;
      if (input.classList.contains('edit-reps-l')) set.repsL = parseInt(input.value, 10) || 0;
      if (input.classList.contains('edit-reps-r')) set.repsR = parseInt(input.value, 10) || 0;
      if (set.repsL != null && set.repsR != null) set.reps = Math.min(set.repsL, set.repsR);
      await DB.put('sets', set);
      await DB.logEvent('past_set_edited', { workoutId, setId: set.id, exerciseId: set.exerciseId, before, after: { weight: set.weight, reps: set.reps } });
      await afterChange(set.exerciseId);
    });

    draw();
  }

  async function recalcWorkoutVolume(workoutId) {
    const workout = await DB.get('workouts', workoutId);
    if (!workout) return;
    const sets = await DB.getByIndex('sets', 'workoutId', workoutId);
    workout.totalSets = sets.length;
    workout.totalVolume = sets.reduce((a, s) => a + setVolume(s), 0);
    await DB.put('workouts', workout);
  }

  function flashEl(el, text) {
    const orig = el.textContent;
    el.textContent = text || '✓';
    el.classList.add('flash-success');
    setTimeout(() => { el.textContent = orig; el.classList.remove('flash-success'); }, 800);
  }

  // ======== STATS ========
  // ======== STATISTIQUES ========
  // 4 onglets (Exercices, Records, Volume, Poids) + une période commune.
  // Exercices : on choisit un muscle, (option) on cherche, puis on touche
  // l'exercice : courbe par séance, axe resserré, résumé et dernières séances.
  const STAT_GROUPS = [
    ['pecs', 'Pecs', ['pectorals']],
    ['dos', 'Dos', ['lats', 'mid_back', 'traps', 'lower_back']],
    ['epaules', 'Épaules', ['front_delts', 'side_delts', 'rear_delts']],
    ['biceps', 'Biceps', ['biceps', 'forearms']],
    ['triceps', 'Triceps', ['triceps']],
    ['quads', 'Quadriceps', ['quads']],
    ['ischios', 'Ischios', ['hamstrings']],
    ['fessiers', 'Fessiers', ['glutes']],
    ['mollets', 'Mollets', ['calves']],
    ['abdos', 'Abdos', ['abs', 'obliques']],
  ];
  const PERIODS = [['1m', '1 mois', 31], ['3m', '3 mois', 92], ['6m', '6 mois', 183], ['1a', '1 an', 366], ['all', 'Tout', null]];
  const statsState = { tab: 'exos', period: 'all', group: null, q: '', exId: null, metric: null };

  // « 80 × 6 », avec G/D et dégressifs
  const statReps = s => (s.repsL != null && s.repsR != null && s.repsL !== s.repsR) ? `${s.repsL}/${s.repsR}` : `${s.reps}`;
  const fmtSet = s => s ? `${s.weight ? fmtKg(s.weight) + ' × ' : ''}${statReps(s)}${s.weight ? '' : ' reps'}` + (s.drops && s.drops.length ? ' ' + s.drops.map(d => `↘ ${fmtKg(d.weight)} × ${statReps(d)}`).join(' ') : '') : '—';
  const fmtKg = n => String(Math.round(n * 10) / 10).replace('.', ',');
  const shortDate = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const longDate = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  function agoTxt(d) {
    const days = Math.round((Date.now() - new Date(d + 'T12:00:00').getTime()) / 86400000);
    if (days <= 0) return "aujourd'hui";
    if (days === 1) return 'hier';
    if (days < 31) return `il y a ${days} j`;
    return `il y a ${Math.round(days / 30)} mois`;
  }
  function periodStart() {
    const p = PERIODS.find(x => x[0] === statsState.period);
    if (!p || !p[2]) return '';
    const d = new Date(); d.setDate(d.getDate() - p[2]);
    return localDay(d);
  }
  function localDay(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const dayOf = iso => { const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 10) : localDay(d); };

  // Axe Y resserré autour des valeurs (même principe que la courbe du poids)
  function tightAxis(opts, values, unit) {
    const ys = values.filter(v => v != null && isFinite(v));
    if (!ys.length) return opts;
    const min = Math.min(...ys), max = Math.max(...ys);
    const pad = Math.max(unit === 'kg' ? 1 : 0.5, (max - min) * 0.15);
    opts.scales.y.beginAtZero = false;
    opts.scales.y.suggestedMin = Math.max(0, Math.floor(min - pad));
    opts.scales.y.suggestedMax = Math.ceil(max + pad);
    opts.scales.y.ticks.callback = v => `${fmtKg(v)}${unit ? ' ' + unit : ''}`;
    opts.scales.x.ticks.maxTicksLimit = 5;
    return opts;
  }
  function deltaHtml(diff, unit, sinceDate) {
    const r = Math.round(diff * 10) / 10;
    const cls = r > 0 ? 'up' : r < 0 ? 'down' : 'flat';
    return `<span class="delta ${cls}">${r > 0 ? '+' : r < 0 ? '−' : '='}${r ? fmtKg(Math.abs(r)) + (unit ? ' ' + unit : '') : ''}</span>${sinceDate ? ` depuis le ${longDate(sinceDate)}` : ''}`;
  }

  // Toutes les données d'exercices, regroupées par exercice puis par séance
  async function loadExerciseStats() {
    const sets = await DB.getAll('sets');
    const custom = Object.fromEntries((await DB.getAll('custom_exercises')).map(e => [e.id, e]));
    const map = {};
    for (const s of sets) {
      if (!s.exerciseId) continue;
      const ex = map[s.exerciseId] || (map[s.exerciseId] = { id: s.exerciseId, name: s.exerciseName || s.exerciseId, days: {} });
      const day = dayOf(s.date);
      (ex.days[day] || (ex.days[day] = [])).push(s);
    }
    const list = Object.values(map).map(ex => {
      const cat = Exercises.getCatalogExercise(ex.id) || custom[ex.id] || {};
      const muscles = cat.muscles || [];
      const group = (STAT_GROUPS.find(g => g[2].includes(muscles[0])) || ['autres'])[0];
      const sessions = Object.keys(ex.days).sort().map(date => {
        const ss = ex.days[date].slice().sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0));
        const top = ss.reduce((b, s) => (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps)) ? s : b, null);
        return {
          date, sets: ss, top,
          weight: top.weight || 0,
          e1rm: Math.max(...ss.map(s => Stats.estimate1RM(s.weight || 0, s.reps || 0))),
          volume: ss.reduce((a, s) => a + setVolume(s), 0),
          reps: Math.max(...ss.map(s => s.reps || 0)),
        };
      });
      const bodyweight = sessions.every(x => !x.weight);
      return { id: ex.id, name: cat.name || ex.name, muscles, group, sessions, bodyweight, count: sessions.length };
    });
    return list;
  }

  const METRICS = {
    weight: { label: 'Charge max', unit: 'kg', get: s => s.weight },
    e1rm: { label: '1RM estimé', unit: 'kg', get: s => Math.round(s.e1rm * 2) / 2 },
    volume: { label: 'Volume', unit: 'kg', get: s => Math.round(s.volume) },
    reps: { label: 'Reps max', unit: 'reps', get: s => s.reps },
  };

  async function renderStats() {
    const root = document.getElementById('screen-stats');
    destroyCharts();
    const workouts = (await DB.getAll('workouts')).filter(w => w.finished);
    const exList = await loadExerciseStats();
    const from = periodStart();
    const inPeriod = d => !from || d >= from;
    const periodWorkouts = workouts.filter(w => inPeriod(dayOf(w.date)));
    let pVol = 0, pSets = 0;
    exList.forEach(ex => ex.sessions.filter(s => inPeriod(s.date)).forEach(s => { pVol += s.volume; pSets += s.sets.length; }));

    const TABS = [['exos', 'Exercices'], ['records', 'Records'], ['volume', 'Volume'], ['corps', 'Poids']];
    root.innerHTML = `
      <h1 class="screen-title">Statistiques</h1>
      <div class="stats-top">
        <div class="seg stats-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-stab="${k}" class="${statsState.tab === k ? 'active' : ''}" aria-selected="${statsState.tab === k}">${l}</button>`).join('')}</div>
        <div class="period-chips" role="group" aria-label="Période">${PERIODS.map(([k, l]) => `<button type="button" data-period="${k}" class="${statsState.period === k ? 'active' : ''}">${l}</button>`).join('')}</div>
      </div>
      <div class="kpi-row">
        <div class="kpi-card"><span class="kpi-value">${periodWorkouts.length}</span><span class="kpi-label">Séances</span></div>
        <div class="kpi-card"><span class="kpi-value">${pVol >= 1000 ? fmtKg(pVol / 1000) + 'T' : Math.round(pVol)}</span><span class="kpi-label">Volume</span></div>
        <div class="kpi-card"><span class="kpi-value">${pSets}</span><span class="kpi-label">Séries</span></div>
      </div>
      <div id="stats-body"></div>`;

    root.querySelector('.stats-tabs').addEventListener('click', e => {
      const b = e.target.closest('[data-stab]'); if (!b) return;
      statsState.tab = b.dataset.stab; renderStats();
    });
    root.querySelector('.period-chips').addEventListener('click', e => {
      const b = e.target.closest('[data-period]'); if (!b) return;
      statsState.period = b.dataset.period; renderStats();
    });

    const body = root.querySelector('#stats-body');
    if (statsState.tab === 'exos') renderStatsExercises(body, exList, inPeriod);
    else if (statsState.tab === 'records') renderStatsRecords(body, exList, inPeriod);
    else if (statsState.tab === 'volume') await renderStatsVolume(body, exList, inPeriod);
    else await renderStatsBody(body);
  }

  function groupChips(exList, inPeriod) {
    const counts = {};
    exList.forEach(ex => { if (ex.sessions.some(s => inPeriod(s.date))) counts[ex.group] = (counts[ex.group] || 0) + 1; });
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const groups = [...STAT_GROUPS.filter(g => counts[g[0]]), ...(counts.autres ? [['autres', 'Autres']] : [])];
    if (statsState.group && statsState.group !== 'all' && !counts[statsState.group]) statsState.group = 'all';
    return `<div class="exercise-selector scroll-chips muscle-chips">
      <button type="button" class="exercise-toggle ${statsState.group === 'all' ? 'active' : ''}" data-group="all">Tous <b>${total}</b></button>
      ${groups.map(g => `<button type="button" class="exercise-toggle ${statsState.group === g[0] ? 'active' : ''}" data-group="${g[0]}">${g[1]} <b>${counts[g[0]]}</b></button>`).join('')}
    </div>`;
  }

  function renderStatsExercises(body, exList, inPeriod) {
    if (!exList.length) { body.innerHTML = '<div class="empty-state"><p>Fais une séance pour voir tes stats.</p></div>'; return; }
    const active = exList.filter(ex => ex.sessions.some(s => inPeriod(s.date)));
    if (!statsState.exId || !exList.some(e => e.id === statsState.exId)) {
      const pool = active.length ? active : exList;
      statsState.exId = pool.slice().sort((a, b) => b.count - a.count)[0].id;
    }
    // 1re ouverture : on se place sur le muscle de l'exercice affiché
    if (!statsState.group) statsState.group = exList.find(e => e.id === statsState.exId).group;
    body.innerHTML = `
      <section class="card stat-picker" id="stat-picker">
        <p class="section-label">1. Muscle</p>
        ${groupChips(exList, inPeriod)}
        <p class="section-label">2. Exercice</p>
        <div class="exercise-selector ex-chips" id="ex-chips"></div>
        <input type="search" class="stat-search" placeholder="Ou rechercher un exercice…" value="${escapeHtml(statsState.q)}" aria-label="Rechercher un exercice">
      </section>
      <section class="card stat-detail" id="stat-detail"></section>
      <section class="card">
        <h3>Tendance de chaque exercice</h3>
        <p class="muted small">Charge max entre la 1re et la dernière séance de la période.</p>
        <div class="stat-list" id="stat-list"></div>
      </section>`;

    const drawList = () => {
      const q = statsState.q.trim();
      const items = exList
        // Une recherche cherche dans tous les muscles
        .filter(ex => q || statsState.group === 'all' || ex.group === statsState.group)
        .filter(ex => !q || Exercises.matchesSearch({ name: ex.name, aliases: (Exercises.getCatalogExercise(ex.id) || {}).aliases }, q))
        .sort((a, b) => {
          const la = a.sessions[a.sessions.length - 1].date, lb = b.sessions[b.sessions.length - 1].date;
          return lb.localeCompare(la) || b.count - a.count;
        });
      body.querySelector('#ex-chips').innerHTML = items.length ? items.map(ex =>
        `<button type="button" class="exercise-toggle ${ex.id === statsState.exId ? 'active' : ''}" data-exid="${escapeHtml(ex.id)}">${escapeHtml(ex.name)}</button>`).join('')
        : '<span class="muted small">Aucun exercice ne correspond.</span>';
      body.querySelector('#stat-list').innerHTML = items.length ? items.map(ex => {
        const ps = ex.sessions.filter(s => inPeriod(s.date));
        const last = ex.sessions[ex.sessions.length - 1];
        const m = ex.bodyweight ? METRICS.reps : METRICS.weight;
        const trend = ps.length > 1 ? deltaHtml(m.get(ps[ps.length - 1]) - m.get(ps[0]), m.unit === 'kg' ? 'kg' : '') : '<span class="delta flat">—</span>';
        return `<button type="button" class="stat-row ${ex.id === statsState.exId ? 'active' : ''}" data-exid="${escapeHtml(ex.id)}">
          <span class="stat-row-main"><span class="stat-row-name">${escapeHtml(ex.name)}</span>
          <span class="stat-row-sub">${fmtSet(last.top)} · ${agoTxt(last.date)} · ${ex.count} séance${ex.count > 1 ? 's' : ''}</span></span>
          <span class="stat-row-trend">${trend}</span></button>`;
      }).join('') : '<p class="muted small">Aucun exercice ne correspond.</p>';
    };

    body.querySelector('.muscle-chips').addEventListener('click', e => {
      const b = e.target.closest('[data-group]'); if (!b) return;
      statsState.group = b.dataset.group;
      body.querySelectorAll('.muscle-chips .exercise-toggle').forEach(x => x.classList.toggle('active', x === b));
      drawList();
      // Nouveau muscle : on affiche directement son exercice le plus récent
      const first = body.querySelector('#ex-chips [data-exid]');
      if (first && !body.querySelector(`#ex-chips [data-exid="${CSS.escape(statsState.exId)}"]`)) pick(first.dataset.exid, false);
    });
    body.querySelector('.stat-search').addEventListener('input', e => { statsState.q = e.target.value; drawList(); });
    const pick = (id, scroll) => {
      statsState.exId = id; statsState.metric = null;
      body.querySelectorAll('[data-exid]').forEach(x => x.classList.toggle('active', x.dataset.exid === id));
      drawDetail();
      if (scroll) body.querySelector('#stat-picker').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    body.querySelector('#ex-chips').addEventListener('click', e => { const b = e.target.closest('[data-exid]'); if (b) pick(b.dataset.exid, false); });
    body.querySelector('#stat-list').addEventListener('click', e => { const b = e.target.closest('[data-exid]'); if (b) pick(b.dataset.exid, true); });

    const drawDetail = () => {
      const ex = exList.find(e => e.id === statsState.exId);
      const el = body.querySelector('#stat-detail');
      const metricKeys = ex.bodyweight ? ['reps', 'volume'] : ['weight', 'e1rm', 'volume', 'reps'];
      if (!metricKeys.includes(statsState.metric)) statsState.metric = metricKeys[0];
      const M = METRICS[statsState.metric];
      const ps = ex.sessions.filter(s => inPeriod(s.date));
      const best = ex.sessions.reduce((b, s) => (!b || s.e1rm > b.e1rm) ? s : b, null);
      const unit = M.unit === 'kg' ? 'kg' : '';
      let summary = '';
      if (ps.length) {
        const last = ps[ps.length - 1];
        summary = `<strong>${fmtKg(M.get(last))} ${M.unit}</strong>`
          + (ps.length > 1 ? ` · ${deltaHtml(M.get(last) - M.get(ps[0]), unit, ps[0].date)}` : '');
      }
      el.innerHTML = `
        <p class="eyebrow">${(STAT_GROUPS.find(g => g[0] === ex.group) || [0, 'Autres'])[1]}</p>
        <h3 class="stat-detail-name">${escapeHtml(ex.name)}</h3>
        <div class="seg seg-small metric-seg">${metricKeys.map(k => `<button type="button" data-metric="${k}" class="${k === statsState.metric ? 'active' : ''}">${METRICS[k].label}</button>`).join('')}</div>
        ${ps.length ? `<p class="stat-summary">${summary}</p>
        <div class="chart-wrap" style="height:210px"><canvas id="chart-ex-prog"></canvas></div>` : '<p class="muted small">Pas de séance sur cette période : élargis la période.</p>'}
        <div class="stat-facts">
          <div><span>Record</span><b>${fmtSet(best.top)}</b><small>${shortDate(best.date)}</small></div>
          ${ex.bodyweight ? '' : `<div><span>1RM estimé</span><b>${fmtKg(Math.round(best.e1rm * 2) / 2)} kg</b><small>meilleur</small></div>`}
          <div><span>Séances</span><b>${ex.count}</b><small>depuis le ${shortDate(ex.sessions[0].date)}</small></div>
        </div>
        <p class="section-label">Dernières séances</p>
        <div class="stat-last">${ex.sessions.slice(-5).reverse().map(s => `
          <div class="stat-last-row"><span class="stat-last-date">${shortDate(s.date)}</span><span class="stat-last-sets">${s.sets.map(fmtSet).join(' · ')}</span></div>`).join('')}
        </div>`;
      el.querySelector('.metric-seg').addEventListener('click', e => {
        const b = e.target.closest('[data-metric]'); if (!b) return;
        statsState.metric = b.dataset.metric; drawDetail();
      });
      if (charts.exProg) { charts.exProg.destroy(); delete charts.exProg; }
      if (!ps.length) return;
      const vals = ps.map(M.get);
      const opts = tightAxis(chartOptions({ beginAtZero: false }), vals, M.unit);
      opts.plugins.legend = { display: false };
      opts.plugins.tooltip = { callbacks: {
        title: items => longDate(ps[items[0].dataIndex].date),
        label: item => `${M.label} : ${fmtKg(item.raw)} ${M.unit}`,
        afterLabel: item => ps[item.dataIndex].sets.map(fmtSet).join(' · '),
      } };
      charts.exProg = new Chart(el.querySelector('#chart-ex-prog'), {
        type: 'line',
        data: { labels: ps.map(s => s.date), datasets: [{
          label: M.label, data: vals, borderColor: '#FF4B26', backgroundColor: '#FF4B2622', fill: true,
          borderWidth: 2.5, tension: 0.3, pointRadius: ps.length > 30 ? 2 : 4, pointHoverRadius: 6,
        }] },
        options: opts,
      });
    };

    drawList();
    drawDetail();
  }

  function renderStatsRecords(body, exList, inPeriod) {
    if (!exList.length) { body.innerHTML = '<div class="empty-state"><p>Fais une séance pour voir tes records.</p></div>'; return; }
    body.innerHTML = `<section class="card">
      <h3>Records</h3>
      <p class="muted small">Meilleure série de chaque exercice (1RM estimé). Touche un exercice pour voir sa courbe.</p>
      ${groupChips(exList, () => true)}
      <div class="stat-list" id="rec-list"></div></section>`;
    const draw = () => {
      const now = Date.now();
      const rows = exList.filter(ex => statsState.group === 'all' || ex.group === statsState.group).map(ex => {
        const best = ex.sessions.reduce((b, s) => (!b || s.e1rm > b.e1rm || (ex.bodyweight && s.reps > b.reps)) ? s : b, null);
        const recent = ex.sessions.filter(s => inPeriod(s.date)).length;
        const stale = ex.count >= 3 && (now - new Date(best.date + 'T12:00:00').getTime()) > 21 * 86400000
          && (now - new Date(ex.sessions[ex.sessions.length - 1].date + 'T12:00:00').getTime()) < 30 * 86400000;
        return { ex, best, recent, stale };
      }).sort((a, b) => b.best.e1rm - a.best.e1rm);
      body.querySelector('#rec-list').innerHTML = rows.map(({ ex, best, stale }) => `
        <button type="button" class="stat-row" data-exid="${escapeHtml(ex.id)}">
          <span class="stat-row-main"><span class="stat-row-name">${escapeHtml(ex.name)}</span>
          <span class="stat-row-sub">${fmtSet(best.top)} · ${shortDate(best.date)}${stale ? ' · <span class="tag-stale">pas de record depuis 3 sem.</span>' : ''}</span></span>
          <span class="stat-row-trend"><b>${ex.bodyweight ? best.reps + ' reps' : fmtKg(Math.round(best.e1rm * 2) / 2) + ' kg'}</b><small>${ex.bodyweight ? 'max' : '1RM est.'}</small></span>
        </button>`).join('');
    };
    body.querySelector('.muscle-chips').addEventListener('click', e => {
      const b = e.target.closest('[data-group]'); if (!b) return;
      statsState.group = b.dataset.group;
      body.querySelectorAll('.muscle-chips .exercise-toggle').forEach(x => x.classList.toggle('active', x === b));
      draw();
    });
    body.querySelector('#rec-list').addEventListener('click', e => {
      const b = e.target.closest('[data-exid]'); if (!b) return;
      statsState.exId = b.dataset.exid; statsState.metric = null; statsState.tab = 'exos';
      statsState.group = exList.find(x => x.id === b.dataset.exid).group; statsState.q = '';
      renderStats().then(() => window.scrollTo(0, 0));
    });
    draw();
  }

  async function renderStatsVolume(body, exList, inPeriod) {
    // Séries par muscle et par semaine sur la période (muscle principal = 1,
    // secondaires = ½), en moyenne sur les semaines écoulées de la période
    const per = {};
    let firstDay = null;
    exList.forEach(ex => ex.sessions.filter(s => inPeriod(s.date)).forEach(s => {
      if (!firstDay || s.date < firstDay) firstDay = s.date;
      ex.muscles.forEach((m, i) => { per[m] = (per[m] || 0) + s.sets.length * (i === 0 ? 1 : 0.5); });
    }));
    const weeks = firstDay ? Math.max(1, Math.ceil((Date.now() - new Date(firstDay + 'T12:00:00').getTime()) / (7 * 86400000))) : 1;
    const rows = Object.entries(per).map(([m, v]) => [m, v / weeks]).sort((a, b) => b[1] - a[1]);
    const maxV = Math.max(20, ...rows.map(r => r[1]));
    body.innerHTML = `
      <section class="card">
        <h3>Séries par muscle et par semaine</h3>
        <p class="muted small">Moyenne sur ${weeks} semaine${weeks > 1 ? 's' : ''}. Repère hypertrophie : environ 10 à 20 séries par muscle et par semaine (muscle secondaire = ½ série).</p>
        ${rows.length ? `<div class="vol-card">${rows.map(([m, v]) => `
          <div class="vol-row">
            <span class="vol-name">${Stats.MUSCLE_LABELS[m] || m}</span>
            <div class="vol-bar"><span style="width:${Math.round(v / maxV * 100)}%" class="${v < 10 ? 'low' : v > 22 ? 'high' : ''}"></span></div>
            <span class="vol-val">${fmtKg(Math.round(v * 2) / 2)}</span>
          </div>`).join('')}</div>` : '<p class="muted small">Pas de séance sur cette période.</p>'}
      </section>
      <section class="card">
        <h3>Séances par semaine</h3>
        <div class="chart-wrap" style="height:200px"><canvas id="chart-activity"></canvas></div>
      </section>`;
    await renderActivityChart(inPeriod);
  }

  async function renderStatsBody(body) {
    body.innerHTML = `
      <section class="card">
        <h3>Poids corporel</h3>
        <p class="small muted" id="bw-summary"></p>
        <div class="chart-wrap" style="height:220px"><canvas id="chart-bodyweight"></canvas></div>
        <button type="button" class="btn btn-ghost btn-block" id="go-measures" style="margin-top:8px;">Toutes les mesures (tour de taille, bras…)</button>
      </section>`;
    body.querySelector('#go-measures').addEventListener('click', () => switchTab('measurements'));
    await renderChartBodyweight();
  }

  async function renderActivityChart(inPeriod = () => true) {
    const { weeks: allWeeks, sessions: allSessions } = await Stats.getWeeklyActivityData();
    // Semaine gardée si son dimanche tombe dans la période
    const sunday = w => { const d = new Date(w + 'T12:00:00'); d.setDate(d.getDate() + 6); return localDay(d); };
    const keep = allWeeks.map((w, i) => inPeriod(sunday(w)) ? i : -1).filter(i => i >= 0);
    const weeks = keep.map(i => allWeeks[i]);
    const sessions = Object.fromEntries(Object.entries(allSessions).map(([n, d]) => [n, keep.map(i => d[i])]).filter(([, d]) => d.some(x => x.count)));
    if (!weeks.length) { noDataMessage('chart-activity'); return; }

    const colors = ['#FF4B26', '#2F8CFF', '#FFC21A', '#14C8B4', '#8B5CFF', '#FF8A00', '#E8112D', '#2EE07A'];
    let ci = 0;
    const datasets = Object.entries(sessions).map(([name, data]) => {
      const color = colors[ci++ % colors.length];
      return { label: name, data: data.map(d => d.count), backgroundColor: color, borderColor: color, borderWidth: 1, borderRadius: 6 };
    });
    const base = chartOptions({ stacked: true });
    charts.activity = new Chart(document.getElementById('chart-activity'), {
      type: 'bar',
      data: { labels: weeks, datasets },
      options: {
        ...base,
        plugins: {
          ...base.plugins,
          tooltip: {
            callbacks: {
              title: items => 'Semaine du ' + longDate(weeks[items[0].dataIndex]),
              afterBody: (items) => {
                const weekIdx = items[0]?.dataIndex;
                if (weekIdx == null) return '';
                const lines = [];
                for (const [name, data] of Object.entries(sessions)) {
                  const d = data[weekIdx];
                  if (d && d.count > 0) lines.push(`${name}: ${d.dates.join(', ')}`);
                }
                return lines.join('\n');
              }
            }
          }
        }
      },
    });
  }

  async function renderChartBodyweight() {
    const from = periodStart();
    const all = await Stats.getMeasurementSeries('weight');
    const ma = Stats.movingAverage(all, 7).filter(p => !from || p.x >= from);
    const raw = all.filter(p => !from || p.x >= from);
    if (!raw.length) {
      const s = document.getElementById('bw-summary');
      if (s) s.textContent = all.length ? 'Pas de pesée sur cette période.' : 'Ajoute ton poids dans Mesures pour voir la courbe.';
      noDataMessage('chart-bodyweight'); return;
    }
    const opts = tightAxis(chartOptions({ beginAtZero: false }), raw.map(p => p.y), 'kg');
    opts.scales.x.ticks.autoSkip = true;
    const first = raw[0], last = raw[raw.length - 1];
    const summary = document.getElementById('bw-summary');
    if (summary) summary.innerHTML = `<strong>${fmtKg(last.y)} kg</strong>` + (raw.length > 1 ? ` · ${deltaHtml(last.y - first.y, 'kg', first.x)}` : '');
    charts.bw = new Chart(document.getElementById('chart-bodyweight'), {
      type: 'line',
      data: {
        datasets: [
          { label: 'Poids brut', data: raw, borderWidth: 1, pointRadius: 2, borderDash: [3, 3], borderColor: '#9a9aa3' },
          { label: 'Moyenne 7 mesures', data: ma, borderWidth: 2.5, tension: 0.3, borderColor: '#4a8eff', pointRadius: 3 },
        ],
      },
      options: opts,
    });
  }

  function destroyCharts() {
    Object.values(charts).forEach(c => { try { c.destroy(); } catch (e) {} });
    charts = {};
  }

  function noDataMessage(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (canvas) canvas.replaceWith(Object.assign(document.createElement('div'),
      { innerHTML: '<div class="empty-state"><p>Pas encore de données.</p></div>', className: '' }).firstChild);
  }

  const CHART_FONT = "Inter, -apple-system, 'Segoe UI', sans-serif";
  function chartOptions({ xType, stacked, beginAtZero = true } = {}) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: getCSSVar('--text'), padding: 14, usePointStyle: true, font: { family: CHART_FONT, size: 12 } }
        }
      },
      scales: {
        x: {
          type: 'category',
          stacked: !!stacked,
          ticks: {
            color: getCSSVar('--text-muted'), maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { size: 11, family: CHART_FONT },
            // Semaines « 2026-05-18 » → « 18 mai »
            callback(v) {
              const l = this.getLabelForValue(v);
              return /^\d{4}-\d{2}-\d{2}$/.test(l) ? new Date(l + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : l;
            },
          },
          grid: { color: getCSSVar('--border') + '33' },
        },
        y: {
          stacked: !!stacked,
          beginAtZero,
          ticks: { color: getCSSVar('--text-muted'), font: { family: CHART_FONT }, precision: stacked ? 0 : undefined },
          grid: { color: getCSSVar('--border') + '33' },
        },
      },
    };
  }

  function getCSSVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // ======== MENSURATIONS ========
  async function renderMeasurements() {
    const root = document.getElementById('screen-measurements');
    const items = (await DB.getAll('measurements')).sort((a, b) => a.date.localeCompare(b.date));
    const latest = items.length ? items[items.length - 1] : null;
    const lastWith = k => [...items].reverse().find(m => m[k] != null && m[k] !== '');
    const lw = lastWith('weight'), ls = lastWith('sleep');
    const latestWeight = lw ? `${String(Math.round(parseFloat(lw.weight) * 10) / 10).replace('.', ',')}<small> kg</small>` : '—';
    const latestSleep = ls ? `${String(Math.round(parseFloat(ls.sleep) * 10) / 10).replace('.', ',')}<small> h</small>` : '—';

    root.innerHTML = `<h1 class="screen-title">Mensurations</h1>
      <div class="kpi-row">
        <div class="kpi-card">
          <span class="kpi-value">${latestWeight}</span>
          <span class="kpi-label">Poids actuel</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-value">${latestSleep}</span>
          <span class="kpi-label">Dernier sommeil</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-value">${items.length}</span>
          <span class="kpi-label">Saisies</span>
        </div>
      </div>
      <section class="card">
        <h3>Nouvelle saisie</h3>
        <form id="measure-form" class="measure-form">
          <label>Date <input type="date" name="date" required></label>
          <label>Poids (kg) <input type="number" step="0.1" name="weight" inputmode="decimal"></label>
          <label>Sommeil (h) <input type="number" step="0.1" name="sleep" inputmode="decimal"></label>
          <label>Bras G (cm) <input type="number" step="0.1" name="armL" inputmode="decimal"></label>
          <label>Bras D (cm) <input type="number" step="0.1" name="armR" inputmode="decimal"></label>
          <label>Poitrine (cm) <input type="number" step="0.1" name="chest" inputmode="decimal"></label>
          <label>Taille (cm) <input type="number" step="0.1" name="waist" inputmode="decimal"></label>
          <label>Cuisse G (cm) <input type="number" step="0.1" name="thighL" inputmode="decimal"></label>
          <label>Cuisse D (cm) <input type="number" step="0.1" name="thighR" inputmode="decimal"></label>
          <label>Mollet G (cm) <input type="number" step="0.1" name="calfL" inputmode="decimal"></label>
          <label>Mollet D (cm) <input type="number" step="0.1" name="calfR" inputmode="decimal"></label>
          <label class="full">Note <input type="text" name="note"></label>
          <button type="submit" class="btn btn-primary btn-block">Enregistrer</button>
        </form>
      </section>
      <section class="card">
        <h3>Courbes</h3>
        <div class="exercise-selector scroll-chips" id="measure-toggles"></div>
        <p class="stat-summary" id="measure-summary"></p>
        <div class="chart-wrap" style="height:220px" hidden><canvas id="chart-measures"></canvas></div>
        <p id="measure-chart-empty" class="muted small">Sélectionne au moins une mesure.</p>
      </section>
      <section class="card">
        <h3>Évolution</h3>
        <div id="measure-delta"></div>
      </section>
      <section class="card">
        <h3>Historique</h3>
        <div id="measure-history"></div>
      </section>
    `;
    document.querySelector('[name="date"]').valueAsDate = new Date();
    document.getElementById('measure-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const obj = { date: new Date(fd.get('date')).toISOString() };
      for (const [k, v] of fd.entries()) {
        if (k === 'date') continue;
        obj[k] = v === '' ? null : v;
      }
      await DB.add('measurements', obj);
      showToast('Mesure enregistrée !');
      renderMeasurements();
    });
    await initMeasureChart(items);
    await renderMeasurementDelta();
    await renderMeasurementHistory();
  }

  // « 2026-11-16… » → « 16 nov. 2026 » ; 83.3 → « 83,3 »
  const fmtDay = iso => new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtNum = v => String(Math.round(parseFloat(v) * 10) / 10).replace('.', ',');

  async function renderMeasurementDelta() {
    const root = document.getElementById('measure-delta');
    const items = (await DB.getAll('measurements')).sort((a, b) => a.date.localeCompare(b.date));
    if (items.length < 2) { root.innerHTML = '<div class="empty-state"><p>Au moins 2 saisies nécessaires.</p></div>'; return; }
    const first = items[0], last = items[items.length - 1];
    const fields = [
      ['weight', 'Poids', 'kg'], ['armL', 'Bras G', 'cm'], ['armR', 'Bras D', 'cm'],
      ['chest', 'Poitrine', 'cm'], ['waist', 'Taille', 'cm'],
      ['thighL', 'Cuisse G', 'cm'], ['thighR', 'Cuisse D', 'cm'],
      ['calfL', 'Mollet G', 'cm'], ['calfR', 'Mollet D', 'cm'],
    ];
    let html = `<p class="small muted" style="margin-bottom:10px;">Du ${fmtDay(first.date)} au ${fmtDay(last.date)}</p><table class="delta-table"><tbody>`;
    for (const [k, label, u] of fields) {
      if (first[k] == null || last[k] == null || first[k] === '' || last[k] === '') continue;
      const d = parseFloat(last[k]) - parseFloat(first[k]);
      const sign = d > 0 ? '+' : '';
      const cls = d > 0 ? 'up' : (d < 0 ? 'down' : '');
      html += `<tr><td>${label}</td><td class="muted">${fmtNum(first[k])} → ${fmtNum(last[k])} ${u}</td><td class="delta ${cls}">${sign}${fmtNum(d)}</td></tr>`;
    }
    html += '</tbody></table>';
    root.innerHTML = html;
  }

  async function renderMeasurementHistory() {
    const root = document.getElementById('measure-history');
    const items = (await DB.getAll('measurements')).sort((a, b) => b.date.localeCompare(a.date));
    if (!items.length) { root.innerHTML = '<div class="empty-state"><p>Aucune saisie.</p></div>'; return; }
    const LIMIT = 8;
    const row = (m, i) => {
      const parts = [m.weight ? fmtNum(m.weight) + ' kg' : '', m.sleep ? fmtNum(m.sleep) + ' h de sommeil' : '',
        m.note ? '« ' + escapeHtml(m.note) + ' »' : ''].filter(Boolean);
      return `
      <li${i >= LIMIT ? ' class="is-extra" hidden' : ''}>
        <span class="mh-main"><strong>${fmtDay(m.date)}</strong><span class="small muted">${parts.join(' · ') || 'Mensurations'}</span></span>
        <button class="icon-btn danger" data-del="${m.id}" aria-label="Supprimer la saisie du ${fmtDay(m.date)}">${Icons.trash}</button>
      </li>`;
    };
    root.innerHTML = `<ul class="history-list measure-history">${items.map(row).join('')}</ul>`
      + (items.length > LIMIT ? `<button type="button" class="btn btn-ghost btn-block" id="mh-more">Voir les ${items.length - LIMIT} plus anciennes</button>` : '');
    const more = document.getElementById('mh-more');
    if (more) more.addEventListener('click', () => { root.querySelectorAll('.is-extra').forEach(li => li.hidden = false); more.remove(); });
    root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (await confirmDialog('Cette mesure sera définitivement supprimée.', { title: 'Supprimer cette saisie ?' })) {
        await DB.del('measurements', parseInt(b.dataset.del, 10));
        renderMeasurements();
      }
    }));
  }

  const MEASURE_FIELDS = [
    { key: 'weight', label: 'Poids (kg)', color: '#4a8eff' },
    { key: 'sleep', label: 'Sommeil (h)', color: '#2dd47a' },
    { key: 'armL', label: 'Bras G', color: '#ff6384' },
    { key: 'armR', label: 'Bras D', color: '#ff9f40' },
    { key: 'chest', label: 'Poitrine', color: '#9966ff' },
    { key: 'waist', label: 'Taille', color: '#ffcd56' },
    { key: 'thighL', label: 'Cuisse G', color: '#4bc0c0' },
    { key: 'thighR', label: 'Cuisse D', color: '#36a2eb' },
    { key: 'calfL', label: 'Mollet G', color: '#c9cbcf' },
    { key: 'calfR', label: 'Mollet D', color: '#ff453a' },
  ];

  async function initMeasureChart(items) {
    const togglesEl = document.getElementById('measure-toggles');
    const emptyEl = document.getElementById('measure-chart-empty');
    const availableFields = MEASURE_FIELDS.filter(f => items.some(m => m[f.key] != null && m[f.key] !== ''));
    if (!availableFields.length) {
      togglesEl.innerHTML = '';
      emptyEl.textContent = 'Enregistre des mesures pour voir les courbes.';
      return;
    }
    let selected = availableFields[0].key;
    const draw = () => {
      togglesEl.innerHTML = availableFields.map(f =>
        `<button type="button" class="exercise-toggle ${f.key === selected ? 'active' : ''}" data-field="${f.key}">${f.label}</button>`).join('');
      renderMeasureChart(items, selected, availableFields);
    };
    togglesEl.addEventListener('click', e => {
      const b = e.target.closest('[data-field]'); if (!b) return;
      selected = b.dataset.field; draw();
    });
    draw();
  }

  function renderMeasureChart(items, key, availableFields) {
    const emptyEl = document.getElementById('measure-chart-empty');
    const wrap = document.getElementById('chart-measures').parentElement;
    const summary = document.getElementById('measure-summary');
    const field = availableFields.find(f => f.key === key);
    const unit = key === 'weight' ? 'kg' : key === 'sleep' ? 'h' : 'cm';
    const pts = [...items].filter(m => m[key] != null && m[key] !== '')
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(m => ({ x: m.date.slice(0, 10), y: parseFloat(m[key]) }));
    emptyEl.style.display = 'none';
    wrap.hidden = false;
    const first = pts[0], last = pts[pts.length - 1];
    if (summary) summary.innerHTML = `<strong>${fmtKg(last.y)} ${unit}</strong>` + (pts.length > 1 ? ` · ${deltaHtml(last.y - first.y, unit, first.x)}` : '');
    const opts = tightAxis(chartOptions({ beginAtZero: false }), pts.map(p => p.y), unit);
    opts.plugins.legend = { display: false };
    if (charts.measures) charts.measures.destroy();
    charts.measures = new Chart(document.getElementById('chart-measures'), {
      type: 'line',
      data: { labels: pts.map(p => p.x), datasets: [{
        label: field.label, data: pts.map(p => p.y), borderColor: field.color, backgroundColor: field.color + '22', fill: true,
        borderWidth: 2.5, tension: 0.3, pointRadius: 4, pointHoverRadius: 6,
      }] },
      options: opts,
    });
  }

  // ======== SETTINGS ========
  async function renderSettings() {
    const root = document.getElementById('screen-settings');
    const theme = await DB.getSetting('theme', 'dark');
    const units = await DB.getSetting('units', 'metric');
    const sound = await DB.getSetting('soundEnabled', true);
    const vibration = await DB.getSetting('vibrationEnabled', true);
    const soundVolume = Number(await DB.getSetting('soundVolume', 60));
    const myGym = await DB.getSetting('myGym', 'all');
    const warn10 = await DB.getSetting('soundWarn10', true);
    const lastBackupAt = await DB.getSetting('lastBackupAt', null);
    const profile = await Profile.get();
    const hasPreImport = !!localStorage.getItem(PRE_IMPORT_KEY);

    root.innerHTML = `<h1 class="screen-title">Réglages</h1>
      <section class="card">
        <h3>Apparence</h3>
        <label class="toggle-row"><span>Mode sombre</span>
          <input type="checkbox" id="set-theme" ${theme === 'dark' ? 'checked' : ''}></label>
        <label class="toggle-row"><span>Unités : kg / cm</span>
          <input type="checkbox" id="set-units" ${units === 'metric' ? 'checked' : ''}></label>
      </section>
      <section class="card">
        <h3>Mon profil</h3>
        <p class="muted small">Tes réponses règlent les conseils de progression pendant la séance (paliers de charge, objectif de reps, prudence). Chaque téléphone a son propre profil.</p>
        ${profile ? Profile.summaryHtml(profile) : '<p class="small"><strong>Pas encore rempli : conseils standards.</strong></p>'}
        <button class="btn btn-secondary btn-block" id="set-profile">${profile ? 'Modifier mes réponses' : 'Répondre aux questions'}</button>
      </section>
      <section class="card">
        <h3>Ma salle</h3>
        <p class="muted small">Filtre les exercices et les remplacements proposés selon le matériel qu'on trouve en général dans ta salle (il varie un peu d'un club à l'autre).</p>
        <div class="gym-filter" id="set-gym" role="group" aria-label="Ma salle">
          <button type="button" data-gym="all" class="${myGym === 'all' ? 'active' : ''}">Toutes</button>
          ${Object.entries(Exercises.GYMS).map(([k, v]) => `<button type="button" data-gym="${k}" class="${myGym === k ? 'active' : ''}">${v}</button>`).join('')}
        </div>
      </section>
      <section class="card">
        <h3>Notifications</h3>
        <label class="toggle-row"><span>Sons du timer</span>
          <input type="checkbox" id="set-sound" ${sound ? 'checked' : ''}></label>
        <div class="volume-row">
          <label for="set-volume">Volume de la sonnerie <b id="set-volume-val">${soundVolume} %</b></label>
          <div class="volume-ctl">
            <input type="range" id="set-volume" min="5" max="100" step="5" value="${soundVolume}">
            <button type="button" class="btn btn-secondary btn-small" id="set-volume-test">Tester</button>
          </div>
        </div>
        <label class="toggle-row"><span>Petit bip 10 s avant la fin</span>
          <input type="checkbox" id="set-warn10" ${warn10 ? 'checked' : ''}></label>
        <p class="small muted">Sur iPhone, le son suit le volume du téléphone : rien ne sort en mode silencieux.</p>
        <label class="toggle-row"><span>Vibration</span>
          <input type="checkbox" id="set-vib" ${vibration ? 'checked' : ''}></label>
      </section>
      <section class="card">
        <h3>Données</h3>
        <p class="muted small">Tes données ne sont que sur ce téléphone. Sauvegarde régulièrement et envoie le fichier ailleurs (mail, Drive, à ton frère…).</p>
        <p class="small" id="backup-status"><strong>${backupLabel(lastBackupAt)}</strong></p>
        <button class="btn btn-primary btn-block" id="export">${Icons.share} Sauvegarder mes données</button>
        <label class="btn btn-ghost btn-block" style="margin-top:8px;">
          ${Icons.download} Restaurer une sauvegarde
          <input id="import" type="file" accept="application/json,.json" hidden>
        </label>
        ${hasPreImport ? `<button class="btn btn-ghost btn-block" id="undo-import" style="margin-top:8px;">${Icons.left} Annuler le dernier import</button>` : ''}
        <button class="btn btn-danger btn-block" id="reset" style="margin-top:8px;">${Icons.alert} Reset complet</button>
      </section>
      <section class="card center">
        <p class="muted small">Tracker Muscu · 100% offline · v${APP_VERSION}</p>
      </section>
    `;

    document.getElementById('set-theme').addEventListener('change', async e => {
      const t = e.target.checked ? 'dark' : 'light';
      document.documentElement.dataset.theme = t;
      await DB.setSetting('theme', t);
    });
    document.getElementById('set-units').addEventListener('change', async e => {
      const u = e.target.checked ? 'metric' : 'imperial';
      document.documentElement.dataset.units = u;
      await DB.setSetting('units', u);
    });
    document.getElementById('set-sound').addEventListener('change', async e => { await DB.setSetting('soundEnabled', e.target.checked); });
    document.getElementById('set-vib').addEventListener('change', async e => { await DB.setSetting('vibrationEnabled', e.target.checked); });
    document.getElementById('set-profile').addEventListener('click', async () => {
      const p = await Profile.open({ initial: profile, canLater: !profile });
      if (p) { showToast('Profil mis à jour'); renderSettings(); }
    });
    document.getElementById('set-gym').addEventListener('click', async e => {
      const b = e.target.closest('[data-gym]');
      if (!b) return;
      await DB.setSetting('myGym', b.dataset.gym);
      document.querySelectorAll('#set-gym button').forEach(x => x.classList.toggle('active', x === b));
      showToast(b.dataset.gym === 'all' ? 'Toutes les salles' : 'Salle : ' + Exercises.GYMS[b.dataset.gym]);
    });
    const volIn = document.getElementById('set-volume');
    volIn.addEventListener('input', () => { document.getElementById('set-volume-val').textContent = volIn.value + ' %'; });
    volIn.addEventListener('change', async () => { await DB.setSetting('soundVolume', Number(volIn.value)); Workout.testSound('beep', Number(volIn.value)); });
    document.getElementById('set-volume-test').addEventListener('click', () => {
      Workout.testSound('tick', Number(volIn.value));
      setTimeout(() => Workout.testSound('beep', Number(volIn.value)), 700);
    });
    document.getElementById('set-warn10').addEventListener('change', async e => { await DB.setSetting('soundWarn10', e.target.checked); });
    document.getElementById('export').addEventListener('click', async () => {
      if (await shareBackup()) renderSettings();
    });
    document.getElementById('import').addEventListener('change', importData);
    const undoBtn = document.getElementById('undo-import');
    if (undoBtn) undoBtn.addEventListener('click', undoImport);
    document.getElementById('reset').addEventListener('click', async () => {
      if (!await confirmDialog('Toutes tes données seront effacées. Cette action est irréversible. As-tu fait une sauvegarde récente ?', { title: 'Reset complet ?', confirmLabel: 'Continuer' })) return;
      if (await confirmDialog('Dernière confirmation : tout effacer définitivement ?', { title: 'Vraiment tout effacer ?', confirmLabel: 'Tout effacer' })) {
        await DB.resetAll();
        location.reload();
      }
    });
  }

  // ======== SAUVEGARDE ========
  const PRE_IMPORT_KEY = 'tracker-before-import';

  // Crée le fichier de sauvegarde et ouvre le menu de partage (mail, Drive,
  // WhatsApp, frère…). Repli : téléchargement classique. Renvoie true si fait.
  // Ouvre le menu de partage avec un fichier JSON (repli : téléchargement).
  // Renvoie true si partagé, false si annulé ou impossible.
  async function shareJsonFile(json, name, title) {
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title });
        } catch (err) {
          // Safari peut refuser si la préparation du fichier a pris trop de temps
          // après le clic : on redemande un clic, le fichier étant déjà prêt.
          if (!err || err.name !== 'NotAllowedError') throw err;
          if (!await confirmDialog('Le fichier est prêt.', { title, confirmLabel: 'Partager', danger: false })) return false;
          await navigator.share({ files: [file], title });
        }
      } else {
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false; // partage annulé
      alert('Partage impossible : ' + err.message);
      return false;
    }
  }

  async function shareBackup() {
    const data = await DB.exportAll();
    // Contexte pour l'analyse : version de l'app et programme tel qu'affiché
    data.appVersion = APP_VERSION;
    data.program = await Program.getAllSessions();
    const json = JSON.stringify(data, null, 2);
    const name = `tracker-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    if (!await shareJsonFile(json, name, 'Sauvegarde Tracker')) return false;
    await DB.setSetting('lastBackupAt', new Date().toISOString());
    showToast('Sauvegarde créée');
    return true;
  }

  // ======== PARTAGE DE SÉANCES ========
  // Nettoie un texte venant d'un fichier partagé (retire < > " pour empêcher
  // toute injection HTML, garde les apostrophes courantes en français)
  // Affichage : échappe le HTML
  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Stockage (imports, saisies) : neutralise les caractères HTML sans perdre le sens
  const cleanText = s => String(s ?? '').replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”');
  const SAFE_ID = /^[A-Za-z0-9_\-]{1,80}$/;
  // Nettoie récursivement toutes les chaînes d'un objet importé
  const deepClean = v => Array.isArray(v) ? v.map(deepClean)
    : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepClean(x)]))
    : typeof v === 'string' ? cleanText(v) : v;
  const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

  // Exporte UNE séance (avec les réglages perso appliqués et les exercices
  // perso qu'elle utilise) dans un fichier à envoyer à quelqu'un.
  async function shareSession(sid) {
    const all = await Program.getAllSessions();
    const session = all[sid];
    if (!session) return;
    const overrides = Object.fromEntries((await DB.getAll('program_overrides')).map(o => [o.exerciseId, o]));
    const exercises = session.exercises.map(ex => {
      const ov = overrides[ex.id] || {};
      return { ...ex, rest: ov.rest ?? ex.rest, name: ov.name ?? ex.name };
    });
    const customs = await DB.getAll('custom_exercises');
    const usedIds = new Set(exercises.map(e => e.id));
    const payload = {
      type: 'tracker-session',
      formatVersion: 1,
      sharedAt: new Date().toISOString(),
      session: { name: session.name, focus: session.focus || '', restBetweenExercises: session.restBetweenExercises, exercises },
      customExercises: customs.filter(c => usedIds.has(c.id)),
    };
    await shareJsonFile(JSON.stringify(payload, null, 2), `seance-${slug(session.name) || 'tracker'}.json`, `Séance : ${session.name}`);
  }

  // Importe une séance partagée : AJOUTE une nouvelle séance perso, ne
  // remplace ni ne supprime jamais rien de l'existant.
  async function importSession(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let payload;
    try {
      payload = JSON.parse(await file.text());
      if (!payload || payload.type !== 'tracker-session' || !payload.session || !Array.isArray(payload.session.exercises)) {
        throw new Error(payload && payload.workouts ? "C'est une sauvegarde complète : utilise Réglages → Restaurer." : "Ce fichier n'est pas une séance partagée.");
      }
      for (const ex of payload.session.exercises) {
        if (!ex || !SAFE_ID.test(String(ex.id)) || !ex.name || !(ex.sets > 0)) throw new Error('Exercice invalide dans la séance.');
      }
      payload = deepClean(payload);
    } catch (err) {
      alert('Import refusé, rien n\'a été modifié.\n' + err.message);
      return;
    }
    const src = payload.session;
    const all = await Program.getAllSessions();
    const names = new Set(Object.values(all).map(s => s.name));
    let name = String(src.name || 'Séance importée').slice(0, 60);
    if (names.has(name)) name += ' (importée)';
    if (!await confirmDialog(`« ${name} » : ${src.exercises.length} exercices. Elle sera ajoutée à tes séances.`,
        { title: 'Importer cette séance ?', confirmLabel: 'Ajouter', danger: false })) return;

    // Exercices perso : ajoutés seulement s'ils n'existent pas déjà chez toi
    const existingCustom = new Set((await DB.getAll('custom_exercises')).map(c => c.id));
    for (const c of (payload.customExercises || [])) {
      if (!c || !SAFE_ID.test(String(c.id)) || existingCustom.has(c.id) || Exercises.getCatalogExercise(c.id)) continue;
      const clean = { ...c, muscles: (c.muscles || []).filter(m => SAFE_ID.test(String(m))) };
      await DB.put('custom_exercises', clean);
      Activation.registerCustom([clean]);
    }
    const num = v => (Number.isFinite(+v) ? +v : undefined);
    await Program.saveCustomSession({
      id: Program.generateId(),
      name,
      focus: src.focus || '',
      restBetweenExercises: num(src.restBetweenExercises) || 150,
      importedAt: new Date().toISOString(),
      exercises: src.exercises.map(ex => ({
        ...ex,
        muscles: Array.isArray(ex.muscles) ? ex.muscles.filter(m => SAFE_ID.test(String(m))) : ex.muscles,
        alternatives: Array.isArray(ex.alternatives) ? ex.alternatives.filter(a => SAFE_ID.test(String(a && a.id || a))) : ex.alternatives,
        sets: num(ex.sets), repsMin: num(ex.repsMin), repsMax: num(ex.repsMax), rest: num(ex.rest),
      })),
    });
    showToast('Séance ajoutée');
    renderSessions();
  }

  function backupAgeDays(lastBackupAt) {
    if (!lastBackupAt) return null;
    return Math.floor((Date.now() - new Date(lastBackupAt)) / 86400000);
  }

  function backupLabel(lastBackupAt) {
    const d = backupAgeDays(lastBackupAt);
    if (d === null) return 'Jamais sauvegardé';
    if (d === 0) return "Dernière sauvegarde : aujourd'hui";
    if (d === 1) return 'Dernière sauvegarde : hier';
    return `Dernière sauvegarde : il y a ${d} jours`;
  }

  async function importData(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try {
      data = deepClean(JSON.parse(await file.text()));
      DB.validateBackup(data); // vérifie AVANT de toucher quoi que ce soit
    } catch (err) {
      alert('Import refusé, rien n\'a été modifié.\n' + err.message);
      return;
    }
    const nbWorkouts = data.workouts.filter(w => w.finished).length;
    const date = data.exportedAt ? new Date(data.exportedAt).toLocaleDateString('fr-FR') : 'date inconnue';
    const ok = await confirmDialog(
      `Sauvegarde du ${date} : ${nbWorkouts} séance(s). Tes données actuelles seront remplacées. Une copie de l'état actuel est gardée pour pouvoir annuler.`,
      { title: 'Restaurer cette sauvegarde ?', confirmLabel: 'Remplacer', danger: true });
    if (!ok) return;
    // Copie de secours de l'état actuel (best effort : localStorage peut être plein)
    try {
      localStorage.setItem(PRE_IMPORT_KEY, JSON.stringify(await DB.exportAll()));
    } catch (err) {
      const go = await confirmDialog(
        "Impossible de garder une copie de l'état actuel (stockage plein). Continuer quand même ? Fais d'abord une sauvegarde si besoin.",
        { title: 'Pas de copie de secours', confirmLabel: 'Continuer', danger: true });
      if (!go) return;
    }
    try {
      await DB.importAll(data);
    } catch (err) {
      alert('Import échoué, tes données n\'ont pas été modifiées.\n' + err.message);
      return;
    }
    alert('Restauration réussie.');
    location.reload();
  }

  async function undoImport() {
    const raw = localStorage.getItem(PRE_IMPORT_KEY);
    if (!raw) return;
    if (!await confirmDialog("Revenir à l'état d'avant le dernier import ?", { title: 'Annuler l\'import ?', confirmLabel: 'Revenir', danger: true })) return;
    try {
      await DB.importAll(JSON.parse(raw));
    } catch (err) {
      alert('Échec, rien n\'a été modifié.\n' + err.message);
      return;
    }
    localStorage.removeItem(PRE_IMPORT_KEY);
    alert('État d\'avant import restauré.');
    location.reload();
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // Nouvelle version installée : on recharge pour ne pas faire tourner
        // l'ancien code avec les nouveaux fichiers. Jamais en pleine séance.
        if (!hadController || reloading) return;
        if (document.getElementById('workout-modal').classList.contains('open')) return;
        reloading = true;
        location.reload();
      });
      navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' }).catch(err => console.warn('SW non enregistré', err));
    }
  }

  function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      document.addEventListener('click', () => {
        try { Notification.requestPermission(); } catch (e) {}
      }, { once: true });
    }
  }

  return { init, switchTab, renderSessions };
})();

window.App = App;
document.addEventListener('DOMContentLoaded', () => App.init());
