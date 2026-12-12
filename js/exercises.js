// ============================================================================
// exercises.js — Catalogue complet d'exercices + SVG anatomique + YouTube
// ============================================================================

const EXERCISE_CATALOG = [
  // === PECTORAUX ===
  { id: 'bench_press', name: 'Développé couché barre', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'barbell' },
  { id: 'incline_bench', name: 'Développé incliné barre', muscles: ['pectorals', 'front_delts', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'barbell' },
  { id: 'decline_bench', name: 'Développé décliné barre', muscles: ['pectorals', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'barbell' },
  { id: 'incline_db_press', name: 'Développé incliné haltères', muscles: ['pectorals', 'front_delts', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'dumbbell' },
  { id: 'flat_db_press', name: 'Développé couché haltères', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'dumbbell' },
  { id: 'cable_fly', name: 'Écartés poulie (low-to-high)', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'cable' },
  { id: 'cable_fly_high', name: 'Écartés poulie haute (high-to-low)', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'cable' },
  { id: 'pec_deck', name: 'Pec deck / Butterfly (machine)', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'machine' },
  { id: 'dips_weighted', name: 'Dips lestés', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'bodyweight' },
  { id: 'dips_bodyweight', name: 'Dips au poids du corps', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'bodyweight' },
  { id: 'pushups', name: 'Pompes', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'bodyweight' },
  { id: 'machine_chest_press', name: 'Chest press (machine)', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'machine' },
  { id: 'dips_assisted', name: 'Dips assistés (machine)', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'machine' },
  { id: 'incline_chest_press_machine', name: 'Chest press incliné (machine)', muscles: ['pectorals', 'front_delts', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'iso_chest_press', name: 'Chest press iso-latéral (Hammer Strength)', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'iso_incline_press', name: 'Développé incliné iso-latéral (Hammer Strength)', muscles: ['pectorals', 'front_delts', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'iso_decline_press', name: 'Développé décliné iso-latéral (Hammer Strength)', muscles: ['pectorals', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'smith_bench', name: 'Développé couché Smith machine', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'machine' },
  { id: 'smith_incline', name: 'Développé incliné Smith machine', muscles: ['pectorals', 'front_delts', 'triceps'], isCompound: true, category: 'Pectoraux', equipment: 'machine' },
  { id: 'cable_fly_mid', name: 'Écartés poulie à mi-hauteur', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'cable' },
  { id: 'db_fly', name: 'Écartés haltères', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'dumbbell' },
  { id: 'pec_deck_rear_combo', name: 'Pec fly / Rear delt (machine 2 en 1)', muscles: ['pectorals'], isCompound: false, category: 'Pectoraux', equipment: 'machine' },
  { id: 'vertical_chest_press_converging', name: 'Chest press convergent (machine)', muscles: ['pectorals', 'triceps', 'front_delts'], isCompound: true, category: 'Pectoraux', equipment: 'machine', gyms: { bf: 1 } },

  // === DOS ===
  { id: 'barbell_row', name: 'Rowing barre buste penché', muscles: ['mid_back', 'lats', 'rear_delts', 'biceps'], isCompound: true, category: 'Dos', equipment: 'barbell' },
  { id: 'cable_row', name: 'Tirage horizontal poulie', muscles: ['mid_back', 'lats', 'rear_delts', 'biceps'], isCompound: true, category: 'Dos', equipment: 'cable' },
  { id: 'neutral_pulldown', name: 'Tirage poulie haute prise neutre', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'cable' },
  { id: 'lat_pulldown', name: 'Tirage poulie haute prise large', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'cable' },
  { id: 'close_grip_pulldown', name: 'Tirage poulie haute prise serrée', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'cable' },
  { id: 'pullups', name: 'Tractions pronation', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'bodyweight' },
  { id: 'chinups', name: 'Tractions supination', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'bodyweight' },
  { id: 'db_row', name: 'Rowing haltère un bras', muscles: ['lats', 'mid_back', 'rear_delts', 'biceps'], isCompound: true, category: 'Dos', perSide: true, equipment: 'dumbbell' },
  { id: 'tbar_row', name: 'T-bar row', muscles: ['mid_back', 'lats', 'rear_delts'], isCompound: true, category: 'Dos', equipment: 'barbell', gyms: { bf: 1 } },
  { id: 'seated_row_machine', name: 'Rowing assis (machine)', muscles: ['mid_back', 'lats', 'biceps'], isCompound: true, category: 'Dos', equipment: 'machine' },
  { id: 'face_pull', name: 'Face pull poulie', muscles: ['rear_delts', 'mid_back'], isCompound: false, category: 'Dos', equipment: 'cable' },
  { id: 'straight_arm_pulldown', name: 'Pullover poulie haute bras tendus', muscles: ['lats'], isCompound: false, category: 'Dos', equipment: 'cable' },
  { id: 'hyperextension', name: 'Hyperextension (dos)', muscles: ['lower_back', 'glutes', 'hamstrings'], isCompound: false, category: 'Dos', equipment: 'bodyweight' },
  { id: 'shrugs_bar', name: 'Shrugs barre', muscles: ['traps'], isCompound: false, category: 'Dos', equipment: 'barbell' },
  { id: 'shrugs_db', name: 'Shrugs haltères', muscles: ['traps'], isCompound: false, category: 'Dos', equipment: 'dumbbell' },
  { id: 'assisted_pullup', name: 'Tractions assistées (machine)', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'machine' },
  { id: 'single_arm_pulldown', name: 'Tirage vertical unilatéral poulie', muscles: ['lats', 'biceps'], isCompound: true, category: 'Dos', perSide: true, equipment: 'cable' },
  { id: 'single_arm_cable_row', name: 'Tirage horizontal unilatéral poulie', muscles: ['lats', 'mid_back', 'biceps'], isCompound: true, category: 'Dos', perSide: true, equipment: 'cable' },
  { id: 'iso_front_pulldown', name: 'Tirage vertical iso-latéral (Hammer Strength)', muscles: ['lats', 'biceps', 'mid_back'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'iso_row', name: 'Rowing iso-latéral (Hammer Strength)', muscles: ['mid_back', 'lats', 'rear_delts', 'biceps'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'iso_high_row', name: 'High row (Hammer Strength)', muscles: ['lats', 'mid_back', 'rear_delts'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'iso_low_row', name: 'Low row (Hammer Strength)', muscles: ['mid_back', 'lats', 'biceps'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'chest_supported_tbar', name: 'T-bar row poitrine appuyée (machine)', muscles: ['mid_back', 'lats', 'rear_delts', 'biceps'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'pullover_machine', name: 'Pullover (machine)', muscles: ['lats'], isCompound: false, category: 'Dos', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'back_extension_machine', name: 'Extension lombaire (machine)', muscles: ['lower_back', 'glutes'], isCompound: false, category: 'Dos', equipment: 'machine' },
  { id: 'smith_shrug', name: 'Shrugs Smith machine', muscles: ['traps'], isCompound: false, category: 'Dos', equipment: 'machine' },
  { id: 'upper_back_machine', name: 'Upper back (machine, prise large)', muscles: ['mid_back', 'rear_delts', 'lats', 'traps'], isCompound: true, category: 'Dos', equipment: 'machine', gyms: { bf: 1 } },

  // === ÉPAULES ===
  { id: 'db_ohp_seated', name: 'Développé militaire haltères assis', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'dumbbell' },
  { id: 'ohp_barbell', name: 'Développé militaire barre debout', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'barbell' },
  { id: 'machine_shoulder_press', name: 'Shoulder press (machine)', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'machine' },
  { id: 'lateral_raise', name: 'Élévation latérale haltères', muscles: ['side_delts'], isCompound: false, category: 'Épaules', equipment: 'dumbbell' },
  { id: 'cable_lateral_raise', name: 'Élévation latérale poulie', muscles: ['side_delts'], isCompound: false, category: 'Épaules', perSide: true, equipment: 'cable' },
  { id: 'machine_lateral_raise', name: 'Élévation latérale (machine)', muscles: ['side_delts'], isCompound: false, category: 'Épaules', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'front_raise', name: 'Élévation frontale', muscles: ['front_delts'], isCompound: false, category: 'Épaules', equipment: 'dumbbell' },
  { id: 'rear_delt_fly', name: 'Oiseau haltères (rear delt)', muscles: ['rear_delts'], isCompound: false, category: 'Épaules', equipment: 'dumbbell' },
  { id: 'reverse_pec_deck', name: 'Reverse pec deck (machine)', muscles: ['rear_delts', 'mid_back'], isCompound: false, category: 'Épaules', equipment: 'machine' },
  { id: 'upright_row', name: 'Rowing menton', muscles: ['side_delts', 'traps', 'front_delts'], isCompound: true, category: 'Épaules', equipment: 'barbell' },
  { id: 'iso_shoulder_press', name: 'Shoulder press iso-latéral (Hammer Strength)', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'smith_ohp', name: 'Développé militaire Smith machine', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'machine' },
  { id: 'arnold_press', name: 'Développé Arnold haltères', muscles: ['front_delts', 'side_delts', 'triceps'], isCompound: true, category: 'Épaules', equipment: 'dumbbell' },
  { id: 'cable_y_raise', name: 'Y-raise poulie', muscles: ['side_delts', 'traps'], isCompound: false, category: 'Épaules', equipment: 'cable' },
  { id: 'cable_rear_delt_fly', name: 'Oiseau poulie (câbles croisés)', muscles: ['rear_delts', 'mid_back'], isCompound: false, category: 'Épaules', equipment: 'cable' },
  { id: 'single_arm_rear_fly_cable', name: 'Reverse fly poulie unilatéral', muscles: ['rear_delts', 'mid_back'], isCompound: false, category: 'Épaules', perSide: true, equipment: 'cable' },

  // === BICEPS ===
  { id: 'ez_curl', name: 'Curl EZ debout', muscles: ['biceps'], isCompound: false, category: 'Biceps', ezBarOnly: true, equipment: 'barbell' },
  { id: 'db_curl_incline', name: 'Curl haltères assis incliné', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'dumbbell' },
  { id: 'db_curl_standing', name: 'Curl haltères debout', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'dumbbell' },
  { id: 'hammer_curl', name: 'Curl marteau haltères', muscles: ['biceps', 'forearms'], isCompound: false, category: 'Biceps', equipment: 'dumbbell' },
  { id: 'cable_curl', name: 'Curl poulie basse', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'cable' },
  { id: 'preacher_curl', name: 'Curl pupitre (Larry Scott)', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'dumbbell' },
  { id: 'concentration_curl', name: 'Curl concentration', muscles: ['biceps'], isCompound: false, category: 'Biceps', perSide: true, equipment: 'dumbbell' },
  { id: 'spider_curl', name: 'Spider curl', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'dumbbell' },
  { id: 'machine_curl', name: 'Curl (machine)', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'bayesian_curl', name: 'Curl poulie bayesian (bras derrière)', muscles: ['biceps'], isCompound: false, category: 'Biceps', perSide: true, equipment: 'cable' },
  { id: 'cable_hammer_curl', name: 'Curl marteau poulie (corde)', muscles: ['biceps', 'forearms'], isCompound: false, category: 'Biceps', equipment: 'cable' },
  { id: 'machine_preacher_curl', name: 'Curl pupitre (machine)', muscles: ['biceps'], isCompound: false, category: 'Biceps', equipment: 'machine', gyms: { bf: 1 } },

  // === TRICEPS ===
  { id: 'overhead_triceps', name: 'Extension triceps poulie overhead', muscles: ['triceps'], isCompound: false, category: 'Triceps', equipment: 'cable' },
  { id: 'triceps_pushdown', name: 'Pushdown poulie (corde)', muscles: ['triceps'], isCompound: false, category: 'Triceps', equipment: 'cable' },
  { id: 'triceps_pushdown_bar', name: 'Pushdown poulie (barre)', muscles: ['triceps'], isCompound: false, category: 'Triceps', equipment: 'cable' },
  { id: 'skullcrusher', name: 'Skullcrusher barre EZ', muscles: ['triceps'], isCompound: false, category: 'Triceps', ezBarOnly: true, equipment: 'barbell' },
  { id: 'close_grip_bench', name: 'Développé couché prise serrée', muscles: ['triceps', 'pectorals'], isCompound: true, category: 'Triceps', equipment: 'barbell' },
  { id: 'triceps_kickback', name: 'Kickback haltère', muscles: ['triceps'], isCompound: false, category: 'Triceps', perSide: true, equipment: 'dumbbell' },
  { id: 'machine_triceps', name: 'Extension triceps (machine)', muscles: ['triceps'], isCompound: false, category: 'Triceps', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'seated_dip_machine', name: 'Dips machine (assis)', muscles: ['triceps', 'pectorals', 'front_delts'], isCompound: true, category: 'Triceps', equipment: 'machine' },
  { id: 'single_arm_pushdown', name: 'Extension triceps unilatérale poulie', muscles: ['triceps'], isCompound: false, category: 'Triceps', perSide: true, equipment: 'cable' },
  { id: 'single_arm_overhead_cable', name: 'Extension triceps overhead unilatérale poulie', muscles: ['triceps'], isCompound: false, category: 'Triceps', perSide: true, equipment: 'cable' },
  { id: 'db_overhead_triceps', name: 'Extension triceps haltère au-dessus de la tête', muscles: ['triceps'], isCompound: false, category: 'Triceps', equipment: 'dumbbell' },

  // === QUADRICEPS ===
  { id: 'back_squat', name: 'Back squat', muscles: ['quads', 'glutes', 'lower_back'], isCompound: true, category: 'Quadriceps', equipment: 'barbell' },
  { id: 'front_squat', name: 'Front squat', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'barbell' },
  { id: 'hack_squat', name: 'Hack squat (machine)', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'leg_press', name: 'Leg press', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine' },
  { id: 'leg_press_high', name: 'Leg press (pieds hauts/larges)', muscles: ['hamstrings', 'glutes', 'quads'], isCompound: true, category: 'Quadriceps', equipment: 'machine' },
  { id: 'leg_extension', name: 'Leg extension', muscles: ['quads'], isCompound: false, category: 'Quadriceps', equipment: 'machine' },
  { id: 'bulgarian_split', name: 'Bulgarian split squat haltères', muscles: ['quads', 'glutes', 'hamstrings'], isCompound: true, category: 'Quadriceps', perSide: true, equipment: 'dumbbell' },
  { id: 'goblet_squat', name: 'Goblet squat', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'dumbbell' },
  { id: 'lunges', name: 'Fentes marchées', muscles: ['quads', 'glutes', 'hamstrings'], isCompound: true, category: 'Quadriceps', perSide: true, equipment: 'dumbbell' },
  { id: 'smith_squat', name: 'Squat Smith machine', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine' },
  { id: 'sissy_squat', name: 'Sissy squat', muscles: ['quads'], isCompound: false, category: 'Quadriceps', equipment: 'bodyweight', gyms: { bf: 1, fp: 1 } },
  { id: 'pendulum_squat', name: 'Pendulum squat', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'belt_squat', name: 'Belt squat (machine)', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'v_squat', name: 'V-squat (machine)', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'horizontal_leg_press', name: 'Presse horizontale (machine guidée)', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', equipment: 'machine' },
  { id: 'single_leg_press', name: 'Presse unilatérale', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', perSide: true, equipment: 'machine' },
  { id: 'single_leg_extension', name: 'Leg extension unilatéral', muscles: ['quads'], isCompound: false, category: 'Quadriceps', perSide: true, equipment: 'machine' },
  { id: 'smith_lunge', name: 'Fentes Smith machine', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', perSide: true, equipment: 'machine' },
  { id: 'step_up', name: 'Step-up haltères', muscles: ['quads', 'glutes'], isCompound: true, category: 'Quadriceps', perSide: true, equipment: 'dumbbell' },

  // === ISCHIO-JAMBIERS ===
  { id: 'rdl', name: 'Romanian deadlift (RDL)', muscles: ['hamstrings', 'glutes', 'lower_back'], isCompound: true, category: 'Ischio-jambiers', equipment: 'barbell' },
  { id: 'seated_leg_curl', name: 'Leg curl assis', muscles: ['hamstrings'], isCompound: false, category: 'Ischio-jambiers', equipment: 'machine' },
  { id: 'lying_leg_curl', name: 'Leg curl couché', muscles: ['hamstrings'], isCompound: false, category: 'Ischio-jambiers', equipment: 'machine' },
  { id: 'stiff_leg_deadlift', name: 'Soulevé de terre jambes tendues', muscles: ['hamstrings', 'glutes', 'lower_back'], isCompound: true, category: 'Ischio-jambiers', equipment: 'barbell' },
  { id: 'good_morning', name: 'Good morning', muscles: ['hamstrings', 'lower_back', 'glutes'], isCompound: true, category: 'Ischio-jambiers', equipment: 'barbell' },
  { id: 'nordic_curl', name: 'Nordic curl', muscles: ['hamstrings'], isCompound: false, category: 'Ischio-jambiers', equipment: 'bodyweight' },
  { id: 'db_rdl', name: 'RDL haltères', muscles: ['hamstrings', 'glutes'], isCompound: true, category: 'Ischio-jambiers', equipment: 'dumbbell' },
  { id: 'standing_leg_curl', name: 'Leg curl debout unilatéral', muscles: ['hamstrings'], isCompound: false, category: 'Ischio-jambiers', perSide: true, equipment: 'machine', gyms: { bf: 1 } },
  { id: 'smith_rdl', name: 'RDL Smith machine', muscles: ['hamstrings', 'glutes', 'lower_back'], isCompound: true, category: 'Ischio-jambiers', equipment: 'machine' },
  { id: 'rdl_machine', name: 'RDL machine (Hammer Strength)', muscles: ['hamstrings', 'glutes', 'lower_back'], isCompound: true, category: 'Ischio-jambiers', equipment: 'machine', gyms: { bf: 0 } },
  { id: 'cable_pull_through', name: 'Pull-through poulie', muscles: ['glutes', 'hamstrings'], isCompound: true, category: 'Ischio-jambiers', equipment: 'cable' },
  { id: 'glute_ham_raise', name: 'Glute ham raise (GHR)', muscles: ['hamstrings', 'glutes'], isCompound: false, category: 'Ischio-jambiers', equipment: 'bodyweight', gyms: { bf: 0, fp: 1 } },

  // === FESSIERS ===
  { id: 'hip_thrust', name: 'Hip thrust barre', muscles: ['glutes', 'hamstrings'], isCompound: true, category: 'Fessiers', equipment: 'barbell' },
  { id: 'hip_thrust_machine', name: 'Hip thrust (machine)', muscles: ['glutes', 'hamstrings'], isCompound: true, category: 'Fessiers', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'cable_kickback', name: 'Kickback fessier poulie', muscles: ['glutes'], isCompound: false, category: 'Fessiers', perSide: true, equipment: 'cable' },
  { id: 'glute_bridge', name: 'Glute bridge', muscles: ['glutes'], isCompound: false, category: 'Fessiers', equipment: 'bodyweight' },
  { id: 'hip_abduction', name: 'Abduction hanche (machine)', muscles: ['glutes'], isCompound: false, category: 'Fessiers', equipment: 'machine' },
  { id: 'hip_adduction', name: 'Adduction hanche (machine)', muscles: ['glutes'], isCompound: false, category: 'Fessiers', equipment: 'machine' },
  { id: 'glute_kickback_machine', name: 'Kickback fessier (machine)', muscles: ['glutes', 'hamstrings'], isCompound: false, category: 'Fessiers', perSide: true, equipment: 'machine', gyms: { bf: 1 } },
  { id: 'smith_hip_thrust', name: 'Hip thrust Smith machine', muscles: ['glutes', 'hamstrings'], isCompound: true, category: 'Fessiers', equipment: 'machine' },
  { id: 'cable_abduction', name: 'Abduction hanche poulie', muscles: ['glutes'], isCompound: false, category: 'Fessiers', perSide: true, equipment: 'cable' },
  { id: 'multi_hip', name: 'Multi hip (machine)', muscles: ['glutes'], isCompound: false, category: 'Fessiers', equipment: 'machine', gyms: { bf: 1 } },

  // === MOLLETS ===
  { id: 'standing_calf', name: 'Élévation mollets debout machine', muscles: ['calves'], isCompound: false, category: 'Mollets', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'seated_calf', name: 'Élévation mollets assis', muscles: ['calves'], isCompound: false, category: 'Mollets', equipment: 'machine', gyms: { bf: 1 } },
  { id: 'calf_press', name: 'Mollets à la leg press', muscles: ['calves'], isCompound: false, category: 'Mollets', equipment: 'machine' },
  { id: 'smith_calf', name: 'Mollets debout Smith machine', muscles: ['calves'], isCompound: false, category: 'Mollets', equipment: 'machine' },

  // === ABDOMINAUX ===
  { id: 'cable_crunch', name: 'Crunch poulie haute', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'cable' },
  { id: 'hanging_leg_raise', name: 'Relevé de jambes suspendu', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'ab_wheel', name: 'Ab wheel (roulette)', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'crunch_machine', name: 'Crunch (machine)', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'machine' },
  { id: 'plank', name: 'Planche (gainage)', muscles: ['abs', 'obliques'], isCompound: false, category: 'Abdominaux', isTime: true, equipment: 'bodyweight' },
  { id: 'side_plank', name: 'Gainage latéral planche', muscles: ['obliques', 'abs'], isCompound: false, category: 'Abdominaux', perSide: true, isTime: true, equipment: 'bodyweight' },
  { id: 'russian_twist', name: 'Russian twist', muscles: ['obliques', 'abs'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'decline_crunch', name: 'Crunch décliné', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'rotary_torso', name: 'Rotation du buste (machine)', muscles: ['obliques', 'abs'], isCompound: false, category: 'Abdominaux', perSide: true, equipment: 'machine' },
  { id: 'captain_chair_raise', name: 'Relevé de jambes chaise romaine', muscles: ['abs', 'obliques'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'cable_woodchop', name: 'Woodchop poulie', muscles: ['obliques', 'abs'], isCompound: false, category: 'Abdominaux', perSide: true, equipment: 'cable' },
  { id: 'pallof_press', name: 'Pallof press poulie', muscles: ['obliques', 'abs'], isCompound: false, category: 'Abdominaux', perSide: true, equipment: 'cable' },
  { id: 'dead_bug', name: 'Dead bug', muscles: ['abs', 'obliques'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },
  { id: 'sit_up', name: 'Sit-up', muscles: ['abs'], isCompound: false, category: 'Abdominaux', equipment: 'bodyweight' },

  // === AVANT-BRAS ===
  { id: 'wrist_curl', name: 'Curl poignet (flexion)', muscles: ['forearms'], isCompound: false, category: 'Avant-bras', equipment: 'dumbbell' },
  { id: 'reverse_wrist_curl', name: 'Curl poignet inversé (extension)', muscles: ['forearms'], isCompound: false, category: 'Avant-bras', equipment: 'dumbbell' },
  { id: 'farmer_walk', name: 'Farmer walk', muscles: ['forearms', 'traps'], isCompound: true, category: 'Avant-bras', equipment: 'dumbbell' },
  { id: 'dead_hang', name: 'Suspension à la barre', muscles: ['forearms', 'lats'], isCompound: false, category: 'Avant-bras', isTime: true, equipment: 'bodyweight' },

  // === FULL BODY / COMPOSÉS ===
  { id: 'deadlift', name: 'Soulevé de terre conventionnel', muscles: ['lower_back', 'glutes', 'hamstrings', 'quads', 'traps'], isCompound: true, category: 'Full body', equipment: 'barbell' },
  { id: 'sumo_deadlift', name: 'Soulevé de terre sumo', muscles: ['glutes', 'quads', 'hamstrings', 'lower_back'], isCompound: true, category: 'Full body', equipment: 'barbell' },
  { id: 'clean_and_press', name: 'Épaulé-jeté', muscles: ['quads', 'glutes', 'front_delts', 'traps'], isCompound: true, category: 'Full body', equipment: 'barbell' },
];

// Index par ID pour lookup rapide
const CATALOG_MAP = {};
EXERCISE_CATALOG.forEach(ex => { CATALOG_MAP[ex.id] = ex; });

// Noms qu'on lit sur les machines (marques) : trouvés par la recherche
const ALIASES = {
  pec_deck: ["Pectoral (Technogym)", "Butterfly", "Pec fly", "Écarté machine"],
  machine_chest_press: ["Chest press (Technogym, Matrix)", "Presse pectorale"],
  reverse_pec_deck: ["Rear delt (Technogym, Matrix)", "Butterfly inversé", "Oiseau machine"],
  machine_shoulder_press: ["Shoulder press (Technogym, Matrix)", "Presse épaules"],
  machine_lateral_raise: ["Lateral raise (Technogym, Matrix)", "Delts machine"],
  lat_pulldown: ["Lat machine (Technogym)", "Lat pulldown (Matrix)", "Tirage vertical", "Tirage nuque"],
  neutral_pulldown: ["Tirage vertical prise neutre", "Prise Nebula"],
  seated_row_machine: ["Low row (Technogym)", "Seated row (Matrix)", "Rowing machine"],
  cable_row: ["Tirage horizontal", "Low row poulie", "Poignée triangle"],
  assisted_pullup: ["Vertical traction (Technogym)", "Assisted chin/dip (Matrix)", "Gravitron"],
  dips_assisted: ["Vertical traction (Technogym)", "Assisted chin/dip (Matrix)", "Gravitron"],
  seated_dip_machine: ["Dip machine", "Triceps press (Matrix)", "Seated dip"],
  machine_curl: ["Arm curl (Technogym)", "Biceps curl (Matrix)"],
  machine_triceps: ["Arm extension (Technogym)", "Triceps extension (Matrix)"],
  leg_press: ["Leg press", "Presse à cuisses", "Presse inclinée 45°"],
  horizontal_leg_press: ["Leg press (Technogym, Matrix)", "Presse assise"],
  leg_extension: ["Leg extension (Technogym, Matrix)", "Quadriceps machine"],
  seated_leg_curl: ["Leg curl (Technogym)", "Seated leg curl (Matrix)", "Ischios assis"],
  lying_leg_curl: ["Prone leg curl (Matrix)", "Leg curl allongé"],
  hip_abduction: ["Abductor (Technogym, Matrix)", "Abducteurs"],
  hip_adduction: ["Adductor (Technogym, Matrix)", "Adducteurs"],
  glute_kickback_machine: ["Glute (Technogym, Matrix)", "Multi hip"],
  crunch_machine: ["Abdominal crunch (Technogym, Matrix)", "Total abdominal"],
  back_extension_machine: ["Lower back (Technogym)", "Back extension (Matrix)", "Lombaires machine"],
  rotary_torso: ["Rotary torso (Technogym)", "Rotation buste"],
  hack_squat: ["Linear hack squat", "Hack squat"],
  tbar_row: ["T-bar", "Rowing T"],
  standing_calf: ["Calf raise (Matrix)", "Mollets debout"],
  seated_calf: ["Seated calf", "Mollets assis"],
  calf_press: ["Leg press mollets", "Mollets presse"],
  smith_squat: ["Multipower", "Cadre guidé"],
  face_pull: ["Tirage visage"],
  iso_low_row: ["Low row Hammer", "Low row unilatéral"],
  upper_back_machine: ["Upper back (Technogym)", "Rowing prise large machine"],
  pec_deck_rear_combo: ["Pec fly rear delt (Matrix)", "Butterfly réversible"],
  vertical_chest_press_converging: ["Converging chest press", "Chest press Pure Strength"],
  multi_hip: ["Multi hip (Technogym)", "Hanche multidirection"],
};
for (const [id, list] of Object.entries(ALIASES)) if (CATALOG_MAP[id]) CATALOG_MAP[id].aliases = list;

// Catégories ordonnées
const CATEGORIES = [
  'Pectoraux', 'Dos', 'Épaules', 'Biceps', 'Triceps',
  'Quadriceps', 'Ischio-jambiers', 'Fessiers', 'Mollets',
  'Abdominaux', 'Avant-bras', 'Full body',
];

// ---- Salles de sport ----
// Disponibilité « en général » (l'équipement varie d'un club à l'autre) :
// 2 = oui, 1 = selon le club, 0 = non. Exercices perso : inconnu (null).
const GYMS = { bf: 'Basic-Fit', fp: 'Fitness Park' };
function gymAvail(ex, gym) {
  if (!ex || !CATALOG_MAP[ex.id]) return null;
  const g = CATALOG_MAP[ex.id].gyms || {};
  return g[gym] ?? 2;
}
// Petites étiquettes « Basic-Fit / Fitness Park » pour un exercice
function gymChips(ex) {
  if (!ex || !CATALOG_MAP[ex.id]) return '';
  return Object.entries(GYMS).map(([k, label]) => {
    const a = gymAvail(ex, k);
    if (a === 2) return `<span class="gym-chip gym-${k}">${label}</span>`;
    if (a === 1) return `<span class="gym-chip gym-${k} partial" title="Selon le club">${label} ?</span>`;
    return '';
  }).join('');
}

// « Écarté » = « ecarte » : recherche insensible aux accents et majuscules
const normalize = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function matchesSearch(ex, q) {
  const n = normalize(q).trim();
  if (!n) return true;
  return [ex.name, ...(ex.aliases || [])].some(x => normalize(x).includes(n));
}

function getCatalogExercise(id) {
  return CATALOG_MAP[id] || null;
}

async function getFullCatalog() {
  const customs = await DB.getAll('custom_exercises');
  const all = [...EXERCISE_CATALOG, ...customs];
  return all;
}

async function addCustomExercise(exercise) {
  await DB.put('custom_exercises', exercise);
  if (window.Activation) Activation.registerCustom([exercise]);
}

// SVG anatomique
const ANATOMY_SVG = `
<svg viewBox="0 0 200 400" xmlns="http://www.w3.org/2000/svg" class="anatomy">
  <g class="silhouette">
    <ellipse cx="100" cy="32" rx="18" ry="22"/>
    <rect x="92" y="52" width="16" height="14"/>
    <path d="M 60 70 Q 50 75 50 82 L 50 100 Q 50 140 55 175 L 70 220 L 130 220 L 145 175 Q 150 140 150 100 L 150 82 Q 150 75 140 70 Z"/>
    <ellipse cx="45" cy="120" rx="12" ry="40"/>
    <ellipse cx="155" cy="120" rx="12" ry="40"/>
    <ellipse cx="42" cy="195" rx="10" ry="38"/>
    <ellipse cx="158" cy="195" rx="10" ry="38"/>
    <ellipse cx="82" cy="270" rx="20" ry="50"/>
    <ellipse cx="118" cy="270" rx="20" ry="50"/>
    <ellipse cx="82" cy="350" rx="14" ry="38"/>
    <ellipse cx="118" cy="350" rx="14" ry="38"/>
  </g>
  <g class="muscles">
    <ellipse data-muscle="traps" cx="100" cy="65" rx="22" ry="9"/>
    <ellipse data-muscle="front_delts" cx="65" cy="80" rx="13" ry="13"/>
    <ellipse data-muscle="front_delts" cx="135" cy="80" rx="13" ry="13"/>
    <ellipse data-muscle="side_delts" cx="52" cy="88" rx="8" ry="14"/>
    <ellipse data-muscle="side_delts" cx="148" cy="88" rx="8" ry="14"/>
    <ellipse data-muscle="rear_delts" cx="55" cy="78" rx="8" ry="10"/>
    <ellipse data-muscle="rear_delts" cx="145" cy="78" rx="8" ry="10"/>
    <ellipse data-muscle="pectorals" cx="82" cy="105" rx="20" ry="18"/>
    <ellipse data-muscle="pectorals" cx="118" cy="105" rx="20" ry="18"/>
    <ellipse data-muscle="biceps" cx="45" cy="115" rx="11" ry="22"/>
    <ellipse data-muscle="biceps" cx="155" cy="115" rx="11" ry="22"/>
    <ellipse data-muscle="triceps" cx="40" cy="135" rx="10" ry="20"/>
    <ellipse data-muscle="triceps" cx="160" cy="135" rx="10" ry="20"/>
    <ellipse data-muscle="forearms" cx="42" cy="200" rx="10" ry="32"/>
    <ellipse data-muscle="forearms" cx="158" cy="200" rx="10" ry="32"/>
    <path data-muscle="lats" d="M 62 95 Q 60 135 70 175 L 80 175 L 80 95 Z"/>
    <path data-muscle="lats" d="M 138 95 Q 140 135 130 175 L 120 175 L 120 95 Z"/>
    <rect data-muscle="mid_back" x="78" y="95" width="44" height="55" rx="6"/>
    <ellipse data-muscle="lower_back" cx="100" cy="180" rx="22" ry="14"/>
    <rect data-muscle="abs" x="86" y="125" width="28" height="55" rx="8"/>
    <ellipse data-muscle="obliques" cx="78" cy="155" rx="6" ry="22"/>
    <ellipse data-muscle="obliques" cx="122" cy="155" rx="6" ry="22"/>
    <ellipse data-muscle="glutes" cx="82" cy="240" rx="18" ry="18"/>
    <ellipse data-muscle="glutes" cx="118" cy="240" rx="18" ry="18"/>
    <ellipse data-muscle="quads" cx="82" cy="275" rx="18" ry="42"/>
    <ellipse data-muscle="quads" cx="118" cy="275" rx="18" ry="42"/>
    <ellipse data-muscle="hamstrings" cx="82" cy="295" rx="18" ry="30"/>
    <ellipse data-muscle="hamstrings" cx="118" cy="295" rx="18" ry="30"/>
    <ellipse data-muscle="calves" cx="82" cy="350" rx="13" ry="36"/>
    <ellipse data-muscle="calves" cx="118" cy="350" rx="13" ry="36"/>
  </g>
</svg>
`;

function buildAnatomySvg(muscles) {
  const wrap = document.createElement('div');
  wrap.innerHTML = ANATOMY_SVG.trim();
  const svg = wrap.firstChild;
  if (muscles && muscles.length) {
    muscles.forEach((m, i) => {
      const level = i === 0 ? 'primary' : i <= 1 ? 'secondary' : 'tertiary';
      svg.querySelectorAll(`[data-muscle="${m}"]`).forEach(el => {
        el.classList.add('active', level);
      });
    });
  }
  return svg;
}

function buildYouTubeUrl(exerciseName) {
  const q = encodeURIComponent('technique ' + exerciseName);
  return `https://www.youtube.com/results?search_query=${q}`;
}

window.Exercises = {
  EXERCISE_CATALOG,
  CATALOG_MAP,
  CATEGORIES,
  getCatalogExercise,
  getFullCatalog,
  GYMS,
  gymAvail,
  gymChips,
  matchesSearch,
  addCustomExercise,
  buildAnatomySvg,
  buildYouTubeUrl,
};
