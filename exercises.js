(function () {
  "use strict";
  function E(id, nome, grupo, sec, eq, j, dica) {
    return {
      id: id,
      nome: nome,
      grupo: grupo,
      sec: sec ? sec.split(",") : [],
      eq: eq,
      joelho: !!j,
      dica: dica || ""
    };
  }

  window.RITMO_EXERCISES = [
    // Peito (9)
    E("supino_reto_barra", "Supino reto com barra", "peito", "triceps,ombros", "barra"),
    E("supino_inclinado_barra", "Supino inclinado com barra", "peito", "ombros,triceps", "barra"),
    E("supino_reto_halter", "Supino reto com halteres", "peito", "triceps,ombros", "halter"),
    E("supino_inclinado_halter", "Supino inclinado com halteres", "peito", "ombros,triceps", "halter"),
    E("crucifixo_halter", "Crucifixo com halteres", "peito", "ombros", "halter"),
    E("crossover_cabo", "Crossover no cabo", "peito", "ombros", "cabo"),
    E("voador_peck_deck", "Voador (peck deck)", "peito", "ombros", "maquina"),
    E("supino_maquina", "Supino na máquina", "peito", "triceps,ombros", "maquina"),
    E("flexao_braco", "Flexão de braço", "peito", "triceps,ombros,core", "peso_corporal"),
    // Costas (12)
    E("barra_fixa", "Barra fixa", "costas", "biceps", "peso_corporal", 0, "De manhã: sem ir até a falha"),
    E("puxada_frontal", "Puxada frontal", "costas", "biceps", "cabo"),
    E("puxada_supinada", "Puxada supinada", "costas", "biceps", "cabo"),
    E("remada_curvada_barra", "Remada curvada com barra", "costas", "biceps,posterior", "barra"),
    E("remada_unilateral_halter", "Remada unilateral com halter", "costas", "biceps", "halter"),
    E("remada_baixa_cabo", "Remada baixa no cabo", "costas", "biceps", "cabo"),
    E("remada_maquina", "Remada na máquina", "costas", "biceps", "maquina"),
    E("pulldown_braco_reto", "Pulldown com braço reto", "costas", "triceps", "cabo"),
    E("remada_cavalinho", "Remada cavalinho (barra T)", "costas", "biceps", "barra"),
    E("barra_australiana", "Barra australiana", "costas", "biceps,core", "peso_corporal"),
    E("levantamento_terra", "Levantamento terra", "costas", "posterior,gluteos,core", "barra"),
    E("encolhimento_halter", "Encolhimento com halteres", "costas", "", "halter"),
    // Ombros (8)
    E("desenvolvimento_halter", "Desenvolvimento com halteres", "ombros", "triceps", "halter"),
    E("desenvolvimento_militar", "Desenvolvimento militar com barra", "ombros", "triceps,core", "barra"),
    E("desenvolvimento_maquina", "Desenvolvimento na máquina", "ombros", "triceps", "maquina"),
    E("elevacao_lateral_halter", "Elevação lateral com halteres", "ombros", "", "halter"),
    E("elevacao_lateral_cabo", "Elevação lateral no cabo", "ombros", "", "cabo"),
    E("elevacao_frontal", "Elevação frontal", "ombros", "peito", "halter"),
    E("crucifixo_inverso_maquina", "Crucifixo inverso na máquina", "ombros", "costas", "maquina"),
    E("face_pull", "Face pull", "ombros", "costas", "cabo"),
    // Bíceps (6)
    E("rosca_direta_barra", "Rosca direta com barra", "biceps", "", "barra"),
    E("rosca_alternada", "Rosca alternada com halteres", "biceps", "", "halter"),
    E("rosca_martelo", "Rosca martelo", "biceps", "", "halter"),
    E("rosca_scott", "Rosca Scott", "biceps", "", "maquina"),
    E("rosca_cabo", "Rosca no cabo", "biceps", "", "cabo"),
    E("rosca_concentrada", "Rosca concentrada", "biceps", "", "halter"),
    // Tríceps (7)
    E("triceps_corda", "Tríceps na polia com corda", "triceps", "", "cabo"),
    E("triceps_testa", "Tríceps testa com barra", "triceps", "", "barra"),
    E("triceps_frances", "Tríceps francês com halter", "triceps", "", "halter"),
    E("mergulho_banco", "Mergulho no banco", "triceps", "peito,ombros", "peso_corporal"),
    E("triceps_coice", "Tríceps coice no cabo", "triceps", "", "cabo"),
    E("supino_fechado", "Supino fechado", "triceps", "peito,ombros", "barra"),
    E("paralelas", "Paralelas", "triceps", "peito,ombros", "peso_corporal", 0, "De manhã: sem ir até a falha"),
    // Quadríceps (8)
    E("agachamento_livre", "Agachamento livre", "quadriceps", "gluteos,core", "barra", 1, "Desça só até onde o joelho não incomoda"),
    E("agachamento_goblet", "Agachamento goblet", "quadriceps", "gluteos,core", "kettlebell", 1),
    E("leg_press_45", "Leg press 45°", "quadriceps", "gluteos", "maquina", 1),
    E("cadeira_extensora", "Cadeira extensora", "quadriceps", "", "maquina", 1),
    E("agachamento_hack", "Agachamento hack", "quadriceps", "gluteos", "maquina", 1),
    E("afundo_halter", "Afundo com halteres", "quadriceps", "gluteos", "halter", 1),
    E("agachamento_bulgaro", "Agachamento búlgaro", "quadriceps", "gluteos", "halter", 1),
    E("subida_banco", "Subida no banco (step-up)", "quadriceps", "gluteos", "halter", 1),
    // Posterior de coxa (4)
    E("stiff_barra", "Stiff com barra", "posterior", "gluteos,costas", "barra"),
    E("terra_romeno_halter", "Levantamento terra romeno com halteres", "posterior", "gluteos,costas", "halter"),
    E("mesa_flexora", "Mesa flexora", "posterior", "", "maquina"),
    E("cadeira_flexora", "Cadeira flexora", "posterior", "", "maquina"),
    // Glúteos (5)
    E("elevacao_pelvica", "Elevação pélvica (hip thrust)", "gluteos", "posterior", "barra"),
    E("ponte_gluteo", "Ponte de glúteo", "gluteos", "posterior,core", "peso_corporal"),
    E("abducao_maquina", "Abdução de quadril na máquina", "gluteos", "", "maquina"),
    E("gluteo_cabo", "Glúteo no cabo (coice)", "gluteos", "posterior", "cabo"),
    E("kettlebell_swing", "Kettlebell swing", "gluteos", "posterior,core", "kettlebell"),
    // Panturrilha (4)
    E("panturrilha_em_pe", "Panturrilha em pé na máquina", "panturrilha", "", "maquina"),
    E("panturrilha_sentado", "Panturrilha sentado", "panturrilha", "", "maquina"),
    E("panturrilha_leg_press", "Panturrilha no leg press", "panturrilha", "", "maquina"),
    E("panturrilha_unilateral", "Panturrilha unilateral no degrau", "panturrilha", "", "peso_corporal"),
    // Core (8)
    E("prancha", "Prancha", "core", "ombros", "peso_corporal"),
    E("elevacao_joelhos_barra", "Elevação de joelhos na barra", "core", "", "peso_corporal", 0, "De manhã: sem ir até a falha"),
    E("abdominal_crunch", "Abdominal crunch", "core", "", "peso_corporal"),
    E("abdominal_cabo", "Abdominal na polia", "core", "", "cabo"),
    E("rotacao_russa", "Rotação russa", "core", "", "peso_corporal"),
    E("roda_abdominal", "Roda abdominal", "core", "ombros", "peso_corporal"),
    E("elevacao_pernas", "Elevação de pernas deitado", "core", "", "peso_corporal"),
    E("pallof_press", "Pallof press", "core", "", "cabo"),
    // Cardio (5)
    E("caminhada", "Caminhada", "cardio", "", "peso_corporal"),
    E("esteira", "Esteira", "cardio", "", "maquina"),
    E("bicicleta", "Bicicleta ergométrica", "cardio", "quadriceps", "maquina"),
    E("eliptico", "Elíptico", "cardio", "", "maquina"),
    E("pular_corda", "Pular corda", "cardio", "panturrilha", "peso_corporal"),
    // Mobilidade (7)
    E("circulos_bracos", "Círculos de braços", "mobilidade", "", "peso_corporal"),
    E("gato_vaca", "Gato e vaca", "mobilidade", "", "peso_corporal"),
    E("rotacao_tronco", "Rotação do tronco", "mobilidade", "", "peso_corporal"),
    E("dobradica_quadril", "Dobradiça de quadril", "mobilidade", "", "peso_corporal"),
    E("mobilidade_tornozelo", "Mobilidade do tornozelo", "mobilidade", "", "peso_corporal"),
    E("alongamento_cadeira", "Alongamento unilateral na cadeira", "mobilidade", "", "peso_corporal", 0, "Calcanhar apoiado, inclinar pelo quadril, 2×15 s por perna"),
    E("flexao_frontal_chao", "Flexão frontal no chão", "mobilidade", "", "peso_corporal", 0, "Sentado na toalha, joelhos semiflexionados, 5 lentas"),
    // Corpo todo (2)
    E("burpee", "Burpee", "corpo_todo", "peito,quadriceps,core", "peso_corporal", 1),
    E("caminhada_fazendeiro", "Caminhada do fazendeiro", "corpo_todo", "costas,core", "halter")
  ];

  window.RITMO_EXERCISE_ALIASES = {
    "supino reto": "supino_reto_barra",
    "supino": "supino_reto_barra",
    "supino inclinado": "supino_inclinado_barra",
    "puxada": "puxada_frontal",
    "puxada frontal": "puxada_frontal",
    "pulldown": "puxada_frontal",
    "remada baixa": "remada_baixa_cabo",
    "rosca direta": "rosca_direta_barra",
    "triceps pulley": "triceps_corda",
    "tríceps pulley": "triceps_corda",
    "agachamento": "agachamento_livre",
    "leg press": "leg_press_45",
    "extensora": "cadeira_extensora",
    "flexora": "mesa_flexora",
    "stiff": "stiff_barra",
    "hip thrust": "elevacao_pelvica",
    "elevacao lateral": "elevacao_lateral_halter",
    "desenvolvimento": "desenvolvimento_halter",
    "abdominal": "abdominal_crunch",
    "panturrilha": "panturrilha_em_pe",
    "terra": "levantamento_terra"
  };

  window.RITMO_GROUP_REST = {
    peito: 120,
    costas: 120,
    quadriceps: 120,
    posterior: 120,
    gluteos: 120,
    ombros: 75,
    biceps: 75,
    triceps: 75,
    panturrilha: 75,
    core: 75,
    corpo_todo: 90,
    cardio: 0,
    mobilidade: 0
  };
})();
