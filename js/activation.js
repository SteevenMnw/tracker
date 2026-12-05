// ============================================================================
// activation.js — Pourcentage d'utilisation de chaque zone musculaire par
// exercice (0-100). Valeurs indicatives tirées des études EMG et de la
// biomécanique (bras de levier, longueur du muscle) : elles servent à
// localiser et hiérarchiser les muscles, pas à mesurer un effort réel.
// ============================================================================

const Activation = (() => {
  // Zones du personnage
  const NAMES = {
    neck: 'Cou (sterno-cléido)', traps_upper: 'Trapèze supérieur', traps_mid: 'Trapèze moyen et rhomboïdes', traps_lower: 'Trapèze inférieur',
    delt_front: 'Deltoïde antérieur', delt_side: 'Deltoïde latéral', delt_rear: 'Deltoïde postérieur',
    pec_upper: 'Pectoral, haut', pec_lower: 'Pectoral, milieu et bas', serratus: 'Dentelé antérieur',
    biceps: 'Biceps', brachialis: 'Brachial', brachioradialis: 'Brachio-radial',
    forearm_flex: 'Fléchisseurs de l\'avant-bras', forearm_ext: 'Extenseurs de l\'avant-bras',
    triceps_lat: 'Triceps, vaste externe', triceps_long: 'Triceps, longue portion',
    lats: 'Grand dorsal', teres: 'Grand rond', infraspinatus: 'Infra-épineux', lower_back: 'Lombaires',
    abs: 'Abdominaux', obliques: 'Obliques',
    glutes: 'Grand fessier', glutes_med: 'Moyen fessier', tfl: 'Tenseur du fascia lata',
    quads_rf: 'Droit fémoral', quads_vl: 'Vaste externe', quads_vm: 'Vaste interne', sartorius: 'Couturier', adductors: 'Adducteurs',
    hams_bf: 'Biceps fémoral', hams_st: 'Semi-tendineux', calves: 'Jumeaux (mollets)', soleus: 'Soléaire', tibialis: 'Tibial antérieur',
  };

  // Muscle « appli » → zones du personnage (poids relatif)
  const REGIONS = {
    pectorals: [['pec_lower', 1], ['pec_upper', 0.8]],
    front_delts: [['delt_front', 1]],
    side_delts: [['delt_side', 1]],
    rear_delts: [['delt_rear', 1], ['infraspinatus', 0.5]],
    triceps: [['triceps_lat', 1], ['triceps_long', 0.85]],
    biceps: [['biceps', 1], ['brachialis', 0.75]],
    forearms: [['forearm_flex', 1], ['brachioradialis', 0.8], ['forearm_ext', 0.6]],
    traps: [['traps_upper', 1], ['traps_mid', 0.5]],
    mid_back: [['traps_mid', 1], ['infraspinatus', 0.6], ['teres', 0.6]],
    lats: [['lats', 1], ['teres', 0.7]],
    lower_back: [['lower_back', 1]],
    abs: [['abs', 1]],
    obliques: [['obliques', 1]],
    quads: [['quads_vl', 1], ['quads_vm', 1], ['quads_rf', 0.7]],
    hamstrings: [['hams_bf', 1], ['hams_st', 1]],
    glutes: [['glutes', 1], ['glutes_med', 0.5]],
    calves: [['calves', 1], ['soleus', 0.7]],
  };
  // Zones « appli » couvertes par chaque zone du personnage (pour l'inverse)
  const APP_OF = {};
  for (const [app, regs] of Object.entries(REGIONS)) for (const [r] of regs) if (!APP_OF[r]) APP_OF[r] = app;

  // Valeurs détaillées des exercices courants
  const E = {
    dips_assisted: { pec_lower: 100, triceps_lat: 80, triceps_long: 60, delt_front: 60, pec_upper: 40, serratus: 25 },
    seated_dip_machine: { triceps_lat: 100, triceps_long: 75, pec_lower: 55, delt_front: 35 },
    assisted_pullup: { lats: 100, teres: 70, biceps: 60, brachialis: 50, traps_lower: 45, traps_mid: 40, delt_rear: 30, forearm_flex: 30 },
    hip_adduction: { adductors: 100, glutes: 15 },
    rotary_torso: { obliques: 100, abs: 35 },
    pendulum_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 55, glutes: 60, adductors: 45 },
    belt_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 55, glutes: 75, adductors: 55 },
    v_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 55, glutes: 55, adductors: 40 },
    cable_pull_through: { glutes: 100, hams_bf: 60, hams_st: 60, lower_back: 35 },
    dead_hang: { forearm_flex: 100, lats: 45, teres: 30, brachioradialis: 40 },
    bench_press: { pec_lower: 100, pec_upper: 70, delt_front: 65, triceps_lat: 55, triceps_long: 35, serratus: 30, biceps: 10 },
    flat_db_press: { pec_lower: 100, pec_upper: 75, delt_front: 60, triceps_lat: 45, triceps_long: 30, serratus: 30, biceps: 10 },
    incline_bench: { pec_upper: 100, pec_lower: 65, delt_front: 80, triceps_lat: 50, triceps_long: 30, serratus: 30 },
    incline_db_press: { pec_upper: 100, pec_lower: 65, delt_front: 75, triceps_lat: 45, triceps_long: 25, serratus: 30 },
    decline_bench: { pec_lower: 100, pec_upper: 45, triceps_lat: 60, triceps_long: 35, delt_front: 40 },
    machine_chest_press: { pec_lower: 100, pec_upper: 70, delt_front: 55, triceps_lat: 50, triceps_long: 30 },
    cable_fly: { pec_upper: 100, pec_lower: 70, delt_front: 50, biceps: 15, serratus: 20 },
    cable_fly_high: { pec_lower: 100, pec_upper: 50, delt_front: 35, serratus: 25 },
    pec_deck: { pec_lower: 100, pec_upper: 80, delt_front: 40 },
    dips_weighted: { pec_lower: 100, triceps_lat: 80, triceps_long: 60, delt_front: 60, pec_upper: 40, serratus: 25 },
    dips_bodyweight: { pec_lower: 100, triceps_lat: 80, triceps_long: 60, delt_front: 60, pec_upper: 40, serratus: 25 },
    pushups: { pec_lower: 100, pec_upper: 70, triceps_lat: 60, triceps_long: 40, delt_front: 55, serratus: 45, abs: 30 },
    barbell_row: { traps_mid: 100, lats: 85, delt_rear: 75, teres: 70, biceps: 55, brachialis: 50, infraspinatus: 50, lower_back: 60, brachioradialis: 45, traps_upper: 35, forearm_flex: 30, hams_bf: 20, glutes: 20 },
    tbar_row: { traps_mid: 100, lats: 85, delt_rear: 70, teres: 65, biceps: 50, brachialis: 45, lower_back: 55, infraspinatus: 45, traps_upper: 35, forearm_flex: 30 },
    cable_row: { traps_mid: 100, lats: 90, teres: 70, delt_rear: 65, biceps: 55, brachialis: 50, infraspinatus: 45, brachioradialis: 40, lower_back: 25, forearm_flex: 30 },
    seated_row_machine: { traps_mid: 100, lats: 85, teres: 65, delt_rear: 65, biceps: 50, brachialis: 45, infraspinatus: 45, forearm_flex: 25 },
    db_row: { lats: 100, teres: 75, traps_mid: 80, delt_rear: 60, biceps: 55, brachialis: 50, infraspinatus: 40, obliques: 20, forearm_flex: 35 },
    neutral_pulldown: { lats: 100, teres: 80, biceps: 60, brachialis: 60, traps_lower: 45, traps_mid: 45, delt_rear: 35, brachioradialis: 50, forearm_flex: 35, infraspinatus: 30 },
    lat_pulldown: { lats: 100, teres: 85, traps_lower: 50, traps_mid: 45, biceps: 50, brachialis: 50, delt_rear: 40, infraspinatus: 35, brachioradialis: 40, forearm_flex: 35 },
    close_grip_pulldown: { lats: 100, teres: 75, biceps: 65, brachialis: 60, traps_mid: 40, traps_lower: 40, brachioradialis: 50, forearm_flex: 35 },
    pullups: { lats: 100, teres: 85, traps_lower: 55, traps_mid: 50, biceps: 55, brachialis: 60, brachioradialis: 50, delt_rear: 40, infraspinatus: 35, forearm_flex: 50, abs: 25 },
    chinups: { lats: 100, biceps: 80, teres: 75, brachialis: 65, traps_lower: 45, traps_mid: 40, pec_lower: 30, forearm_flex: 45, abs: 25 },
    straight_arm_pulldown: { lats: 100, teres: 80, triceps_long: 45, pec_lower: 30, abs: 25, traps_lower: 30 },
    face_pull: { delt_rear: 100, infraspinatus: 85, traps_mid: 80, traps_lower: 50, traps_upper: 40, teres: 30, biceps: 20, forearm_ext: 20 },
    rear_delt_fly: { delt_rear: 100, infraspinatus: 70, traps_mid: 65, teres: 40, traps_upper: 25 },
    reverse_pec_deck: { delt_rear: 100, traps_mid: 75, infraspinatus: 70, teres: 40, traps_upper: 25 },
    hyperextension: { lower_back: 100, glutes: 75, hams_st: 60, hams_bf: 55 },
    shrugs_bar: { traps_upper: 100, traps_mid: 50, neck: 30, forearm_flex: 45, forearm_ext: 25 },
    shrugs_db: { traps_upper: 100, traps_mid: 50, neck: 30, forearm_flex: 45, forearm_ext: 25 },
    farmer_walk: { forearm_flex: 100, traps_upper: 85, brachioradialis: 60, forearm_ext: 55, traps_mid: 40, obliques: 45, abs: 30, glutes_med: 30, calves: 25 },
    db_ohp_seated: { delt_front: 100, delt_side: 70, triceps_lat: 60, triceps_long: 35, pec_upper: 40, traps_upper: 45, serratus: 40 },
    ohp_barbell: { delt_front: 100, delt_side: 65, triceps_lat: 65, triceps_long: 40, pec_upper: 45, traps_upper: 50, serratus: 45, abs: 30, glutes: 20 },
    machine_shoulder_press: { delt_front: 100, delt_side: 65, triceps_lat: 60, triceps_long: 35, pec_upper: 35, traps_upper: 35 },
    lateral_raise: { delt_side: 100, traps_upper: 50, delt_front: 35, delt_rear: 25, serratus: 25, forearm_ext: 15 },
    cable_lateral_raise: { delt_side: 100, traps_upper: 45, delt_front: 35, delt_rear: 25, serratus: 20, forearm_ext: 15 },
    machine_lateral_raise: { delt_side: 100, traps_upper: 40, delt_front: 30, delt_rear: 20 },
    front_raise: { delt_front: 100, pec_upper: 50, delt_side: 40, serratus: 35, traps_upper: 30 },
    upright_row: { delt_side: 100, traps_upper: 90, delt_front: 60, biceps: 40, brachialis: 40, forearm_flex: 30, traps_mid: 30 },
    ez_curl: { biceps: 100, brachialis: 75, brachioradialis: 50, forearm_flex: 40, delt_front: 15 },
    db_curl_incline: { biceps: 100, brachialis: 65, brachioradialis: 40, forearm_flex: 35 },
    db_curl_standing: { biceps: 100, brachialis: 75, brachioradialis: 50, forearm_flex: 40, delt_front: 15 },
    hammer_curl: { brachialis: 100, brachioradialis: 95, biceps: 70, forearm_flex: 45, forearm_ext: 30 },
    cable_curl: { biceps: 100, brachialis: 80, brachioradialis: 55, forearm_flex: 40, delt_front: 15 },
    preacher_curl: { biceps: 100, brachialis: 85, brachioradialis: 45, forearm_flex: 35 },
    concentration_curl: { biceps: 100, brachialis: 75, brachioradialis: 40, forearm_flex: 30 },
    spider_curl: { biceps: 100, brachialis: 80, brachioradialis: 40, forearm_flex: 30 },
    machine_curl: { biceps: 100, brachialis: 80, brachioradialis: 40, forearm_flex: 30 },
    overhead_triceps: { triceps_long: 100, triceps_lat: 70, forearm_flex: 15, abs: 15 },
    triceps_pushdown: { triceps_lat: 100, triceps_long: 70, forearm_flex: 20, abs: 15 },
    triceps_pushdown_bar: { triceps_lat: 100, triceps_long: 65, forearm_flex: 20, abs: 15 },
    skullcrusher: { triceps_long: 100, triceps_lat: 80, forearm_flex: 15 },
    close_grip_bench: { triceps_lat: 100, triceps_long: 70, pec_lower: 75, pec_upper: 50, delt_front: 55 },
    triceps_kickback: { triceps_lat: 100, triceps_long: 85, delt_rear: 25 },
    machine_triceps: { triceps_lat: 100, triceps_long: 75 },
    back_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 60, glutes: 85, adductors: 75, lower_back: 60, hams_bf: 30, hams_st: 30, abs: 35, obliques: 30, calves: 20, glutes_med: 35 },
    front_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 65, glutes: 70, adductors: 65, abs: 45, lower_back: 45, traps_upper: 25, hams_bf: 20, hams_st: 20 },
    hack_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 70, glutes: 75, adductors: 65, hams_bf: 25, hams_st: 25, calves: 15, glutes_med: 25 },
    smith_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 65, glutes: 75, adductors: 60, hams_bf: 25, hams_st: 25, lower_back: 30 },
    leg_press: { quads_vl: 100, quads_vm: 100, quads_rf: 60, glutes: 70, adductors: 60, hams_bf: 20, hams_st: 20, calves: 15 },
    leg_press_high: { glutes: 100, hams_bf: 75, hams_st: 75, adductors: 70, quads_vl: 70, quads_vm: 70, quads_rf: 40 },
    leg_extension: { quads_rf: 100, quads_vl: 95, quads_vm: 95, tfl: 20 },
    sissy_squat: { quads_rf: 100, quads_vl: 90, quads_vm: 90, abs: 25 },
    goblet_squat: { quads_vl: 100, quads_vm: 100, quads_rf: 60, glutes: 75, adductors: 65, abs: 40, traps_upper: 25, forearm_flex: 30 },
    bulgarian_split: { quads_vl: 100, quads_vm: 100, glutes: 90, quads_rf: 55, adductors: 70, glutes_med: 60, hams_bf: 35, hams_st: 35, forearm_flex: 35, obliques: 25 },
    lunges: { quads_vl: 100, quads_vm: 100, glutes: 90, quads_rf: 60, adductors: 65, glutes_med: 55, hams_bf: 35, hams_st: 35, calves: 25 },
    rdl: { hams_st: 100, hams_bf: 95, glutes: 85, lower_back: 75, adductors: 60, traps_upper: 35, forearm_flex: 50, lats: 30 },
    db_rdl: { hams_st: 100, hams_bf: 95, glutes: 85, lower_back: 65, adductors: 55, forearm_flex: 45, traps_upper: 30 },
    stiff_leg_deadlift: { hams_st: 100, hams_bf: 95, lower_back: 85, glutes: 75, adductors: 55, forearm_flex: 50, traps_upper: 35 },
    good_morning: { hams_st: 100, hams_bf: 95, lower_back: 90, glutes: 75, adductors: 50, abs: 30 },
    seated_leg_curl: { hams_st: 100, hams_bf: 95, calves: 30, sartorius: 30 },
    lying_leg_curl: { hams_bf: 100, hams_st: 90, calves: 35, sartorius: 25 },
    nordic_curl: { hams_bf: 100, hams_st: 100, calves: 30, glutes: 35 },
    hip_thrust: { glutes: 100, hams_bf: 55, hams_st: 50, glutes_med: 55, quads_vl: 40, quads_vm: 40, adductors: 45, lower_back: 30 },
    hip_thrust_machine: { glutes: 100, hams_bf: 50, hams_st: 45, glutes_med: 55, quads_vl: 35, quads_vm: 35, adductors: 40 },
    glute_bridge: { glutes: 100, hams_bf: 55, hams_st: 50, glutes_med: 45, lower_back: 25 },
    cable_kickback: { glutes: 100, glutes_med: 55, hams_bf: 45, hams_st: 40, lower_back: 20 },
    hip_abduction: { glutes_med: 100, tfl: 80, glutes: 60 },
    standing_calf: { calves: 100, soleus: 70 },
    seated_calf: { soleus: 100, calves: 45 },
    calf_press: { calves: 100, soleus: 75 },
    cable_crunch: { abs: 100, obliques: 60, serratus: 30 },
    crunch_machine: { abs: 100, obliques: 55 },
    decline_crunch: { abs: 100, obliques: 55, quads_rf: 25 },
    hanging_leg_raise: { abs: 100, obliques: 70, quads_rf: 60, tfl: 45, sartorius: 40, forearm_flex: 55, lats: 30 },
    ab_wheel: { abs: 100, obliques: 70, lats: 55, serratus: 45, triceps_long: 35, delt_front: 35 },
    plank: { abs: 100, obliques: 75, delt_front: 35, glutes: 35, quads_rf: 30, serratus: 30 },
    side_plank: { obliques: 100, abs: 60, glutes_med: 60, delt_side: 40, tfl: 35 },
    russian_twist: { obliques: 100, abs: 80, quads_rf: 30, tfl: 25 },
    wrist_curl: { forearm_flex: 100, brachioradialis: 25 },
    reverse_wrist_curl: { forearm_ext: 100, brachioradialis: 55 },
    deadlift: { glutes: 100, hams_bf: 90, hams_st: 90, lower_back: 95, quads_vl: 70, quads_vm: 70, traps_upper: 75, traps_mid: 55, lats: 55, forearm_flex: 80, adductors: 65, quads_rf: 40, abs: 40 },
    sumo_deadlift: { glutes: 100, adductors: 95, quads_vl: 85, quads_vm: 85, hams_st: 75, hams_bf: 70, lower_back: 75, traps_upper: 65, forearm_flex: 75, glutes_med: 50, lats: 45 },
    clean_and_press: { quads_vl: 90, quads_vm: 90, glutes: 90, delt_front: 85, traps_upper: 100, hams_bf: 65, hams_st: 65, triceps_lat: 60, delt_side: 55, lower_back: 70, calves: 50, forearm_flex: 55 },
  };

  const ROLE_W = [100, 65, 45, 30, 25];
  function derive(muscles = []) {
    const out = {};
    muscles.forEach((m, i) => {
      const base = ROLE_W[Math.min(i, ROLE_W.length - 1)];
      for (const [r, w] of (REGIONS[m] || [])) out[r] = Math.max(out[r] || 0, Math.round(base * w));
    });
    return out;
  }

  // ex : { id, muscles } — catalogue en priorité, sinon dérivé de la liste
  // Muscles des exercices perso (store custom_exercises), pour l'historique
  const CUSTOM = {};
  function registerCustom(list = []) {
    for (const c of list) if (c && c.id && Array.isArray(c.muscles)) CUSTOM[c.id] = c.muscles;
  }

  function forExercise(ex) {
    if (!ex) return {};
    if (E[ex.id]) return { ...E[ex.id] };
    const cat = (typeof Exercises !== 'undefined') ? Exercises.getCatalogExercise(ex.id) : null;
    const muscles = (cat && cat.muscles && cat.muscles.length) ? cat.muscles
      : (ex.muscles && ex.muscles.length) ? ex.muscles : (CUSTOM[ex.id] || []);
    return derive(muscles);
  }

  // Séance : % maximum de chaque zone sur l'ensemble des exercices
  function forExercises(list = []) {
    const out = {};
    for (const ex of list) {
      const a = forExercise(ex);
      for (const k in a) out[k] = Math.max(out[k] || 0, a[k]);
    }
    return out;
  }

  const LEVEL_NAMES = ['Très léger', 'Léger', 'Modéré', 'Soutenu', 'Fort', 'Maximal'];
  const level = pct => pct <= 0 ? 0 : Math.min(6, Math.ceil(pct / (100 / 6)));
  const levelName = pct => LEVEL_NAMES[level(pct) - 1] || '';

  return { registerCustom, NAMES, REGIONS, APP_OF, forExercise, forExercises, level, levelName, LEVEL_NAMES };
})();

window.Activation = Activation;
