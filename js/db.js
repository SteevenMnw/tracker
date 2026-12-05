// ============================================================================
// db.js — Wrapper IndexedDB basé sur des Promises
// Stores : workouts, sets, measurements, settings, exercise_history,
//          program_overrides, custom_sessions, custom_exercises, events
// RÈGLE : toute évolution de schéma est ADDITIVE (jamais de suppression ni
// de changement de keyPath) pour ne jamais perdre les données existantes.
// ============================================================================

const DB_NAME = 'TrackerDB';
const DB_VERSION = 4;
const STORES = ['workouts', 'sets', 'measurements', 'settings',
  'exercise_history', 'program_overrides', 'custom_sessions', 'custom_exercises', 'events'];
let _dbPromise = null;

function openDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('workouts')) {
        const s = db.createObjectStore('workouts', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date');
        s.createIndex('sessionId', 'sessionId');
      }
      if (!db.objectStoreNames.contains('sets')) {
        const s = db.createObjectStore('sets', { keyPath: 'id', autoIncrement: true });
        s.createIndex('workoutId', 'workoutId');
        s.createIndex('exerciseId', 'exerciseId');
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('measurements')) {
        const s = db.createObjectStore('measurements', { keyPath: 'id', autoIncrement: true });
        s.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('exercise_history')) {
        db.createObjectStore('exercise_history', { keyPath: 'exerciseId' });
      }
      if (!db.objectStoreNames.contains('program_overrides')) {
        db.createObjectStore('program_overrides', { keyPath: 'exerciseId' });
      }
      if (!db.objectStoreNames.contains('custom_sessions')) {
        db.createObjectStore('custom_sessions', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('custom_exercises')) {
        db.createObjectStore('custom_exercises', { keyPath: 'id' });
      }
      // v4 : journal des changements (séances modifiées, exos remplacés…)
      if (!db.objectStoreNames.contains('events')) {
        const s = db.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
        s.createIndex('at', 'at');
        s.createIndex('type', 'type');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

async function _tx(store, mode) {
  const db = await openDb();
  return db.transaction(store, mode).objectStore(store);
}

function _req(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function put(store, value) { return _req((await _tx(store, 'readwrite')).put(value)); }
async function add(store, value) { return _req((await _tx(store, 'readwrite')).add(value)); }
async function get(store, key)   { return _req((await _tx(store, 'readonly')).get(key)); }
async function del(store, key)   { return _req((await _tx(store, 'readwrite')).delete(key)); }
async function getAll(store)     { return _req((await _tx(store, 'readonly')).getAll()); }
async function clear(store)      { return _req((await _tx(store, 'readwrite')).clear()); }

async function getByIndex(store, indexName, value) {
  const os = await _tx(store, 'readonly');
  return _req(os.index(indexName).getAll(value));
}

async function getSetting(key, fallback = null) {
  const r = await get('settings', key);
  return r ? r.value : fallback;
}
async function setSetting(key, value) {
  return put('settings', { key, value });
}

// Journalise un changement pour qu'il apparaisse dans l'export JSON.
// type : session_created | session_edited | session_imported | session_deleted
//        | exercise_swapped | exercise_added | exercise_removed
//        | week_plan_changed | workout_started | workout_finished …
// Ne bloque jamais l'app : une erreur de journal est ignorée.
async function logEvent(type, data = {}) {
  try {
    return await add('events', { at: new Date().toISOString(), type, ...data });
  } catch (e) { console.warn('logEvent', e); return null; }
}

async function exportAll() {
  const data = { version: DB_VERSION, exportedAt: new Date().toISOString() };
  for (const s of STORES) data[s] = await getAll(s);
  return data;
}

// Reconstruit le résumé « dernier passage » d'un exercice à partir de la
// source de vérité (store 'sets'). Ne modifie QUE exercise_history (donnée
// dérivée) : les séries elles-mêmes ne sont jamais touchées.
// Dédoublonne par numéro de série (garde la plus récente) pour réparer les
// historiques gonflés par l'ancien bug « dévalider / revalider ».
async function rebuildExerciseHistory(exerciseId, allSets = null) {
  const exSets = (allSets
    ? allSets.filter(s => s.exerciseId === exerciseId)
    : await getByIndex('sets', 'exerciseId', exerciseId))
    .slice()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!exSets.length) {
    await del('exercise_history', exerciseId);
    return null;
  }
  const lastWorkoutId = exSets[0].workoutId;
  const byIndex = new Map();
  for (const s of exSets) {
    if (s.workoutId !== lastWorkoutId) continue;
    const k = s.setIndex ?? ('id' + s.id);
    if (!byIndex.has(k)) byIndex.set(k, s); // exSets trié du plus récent au plus ancien
  }
  const lastSets = [...byIndex.values()].sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0));
  const record = { exerciseId, lastDate: exSets[0].date, lastSets };
  await put('exercise_history', record);
  return record;
}

// Volume d'une série (kg × reps) + ses dégressifs éventuels
function setVolume(s) {
  if (!s) return 0;
  let v = (s.weight || 0) * (s.reps || 0);
  if (Array.isArray(s.drops)) for (const d of s.drops) v += (d.weight || 0) * (d.reps || 0);
  return v;
}

// Clé obligatoire des stores sans autoIncrement (sert à valider un fichier d'import)
const REQUIRED_KEYS = {
  settings: 'key',
  exercise_history: 'exerciseId',
  program_overrides: 'exerciseId',
  custom_sessions: 'id',
  custom_exercises: 'id',
};

// Vérifie qu'un fichier de sauvegarde est exploitable AVANT de toucher aux données.
// Lève une erreur explicite sinon.
function validateBackup(data) {
  const stores = STORES;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error("Ce fichier n'est pas une sauvegarde Tracker.");
  }
  const present = stores.filter(s => Array.isArray(data[s]));
  if (!present.includes('workouts') || !present.includes('sets')) {
    throw new Error("Ce fichier n'est pas une sauvegarde Tracker (séances absentes).");
  }
  for (const s of present) {
    for (const item of data[s]) {
      if (!item || typeof item !== 'object') throw new Error(`Donnée invalide dans « ${s} ».`);
      const k = REQUIRED_KEYS[s];
      if (k && (item[k] === undefined || item[k] === null)) {
        throw new Error(`Donnée invalide dans « ${s} » (clé « ${k} » manquante).`);
      }
    }
  }
  return present;
}

// Import ATOMIQUE : tout est remplacé dans une seule transaction.
// Si la moindre écriture échoue, la transaction est annulée et les données
// actuelles restent intactes. Les stores absents du fichier ne sont pas touchés.
async function importAll(data) {
  const present = validateBackup(data);
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(present, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Import annulé'));
    tx.onabort = () => reject(tx.error || new Error('Import annulé'));
    try {
      for (const s of present) {
        const os = tx.objectStore(s);
        os.clear();
        for (const item of data[s]) os.put(item);
      }
    } catch (e) {
      try { tx.abort(); } catch (_) {}
      reject(e);
    }
  });
}

// Demande au navigateur de ne pas purger les données de l'app (best effort).
async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) {}
  return false;
}

async function resetAll() {
  for (const s of STORES) await clear(s);
}

window.DB = {
  put, add, get, del, getAll, clear, getByIndex,
  getSetting, setSetting,
  exportAll, importAll, resetAll,
  validateBackup, requestPersistentStorage, rebuildExerciseHistory,
  logEvent, STORES,
};
