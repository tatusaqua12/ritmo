(function () {
  "use strict";
  // Catálogo oficial RITMO 2.1 (Plano_completo.pdf · 17/12/2026).
  // Opções e alimentos da 2.0 preservados integralmente em opcoesLegado / legado:true
  // para que nenhum dia salvo anteriormente mude de total.
  // Sem aveia e sem refrigerante.

  function O(id, modos, flags, nome, itens) {
    var o = { id: id, modos: modos, oficial: true, nome: nome, itens: itens };
    if (flags === "com") o.whey = true;
    if (flags === "sem") o.semWhey = true;
    return o;
  }

  // Itens repetidos
  var ALMOCO4 = [
    ["pl_carne", 200, "g", "cru", "200 g carne bovina magra"],
    ["pl_macarrao", 130, "g", "seco", "130 g macarrão seco"],
    ["pl_legumes", 150, "g", "cru", "150 g legumes"],
    ["pl_azeite", 24, "g", "liquido", "24 g azeite"]
  ];
  var ALMOCO3 = [
    ["pl_carne", 200, "g", "cru", "200 g carne magra"],
    ["pl_macarrao", 130, "g", "seco", "130 g macarrão seco"],
    ["pl_camote", 150, "g", "cru", "150 g camote"],
    ["pl_legumes", 150, "g", "cru", "150 g legumes"],
    ["pl_azeite", 24, "g", "liquido", "24 g azeite"]
  ];
  var JANTAR_COM = [
    ["pl_frango", 220, "g", "cru", "220 g frango"],
    ["pl_camote", 100, "g", "cru", "100 g camote"],
    ["pl_arroz", 45, "g", "cru", "45 g arroz cru"],
    ["pl_legumes", 150, "g", "cru", "150 g legumes"],
    ["pl_azeite", 5, "g", "liquido", "5 g azeite"]
  ];
  var JANTAR_SEM = [
    ["pl_frango", 280, "g", "cru", "280 g frango"],
    ["pl_camote", 100, "g", "cru", "100 g camote"],
    ["pl_arroz", 48, "g", "cru", "48 g arroz cru"],
    ["pl_legumes", 150, "g", "cru", "150 g legumes"],
    ["pl_azeite", 5, "g", "liquido", "5 g azeite"]
  ];
  function frangoNoAlmoco(base) {
    // Troca oficial Pág. 2: 200 g carne (10% gord.) -> 185 g frango + 15 g azeite
    return [
      ["pl_frango", 185, "g", "cru", "185 g frango (no lugar de 200 g carne)"],
      ["pl_azeite", 15, "g", "liquido", "+15 g azeite"]
    ].concat(base.slice(1));
  }

  window.RITMO_DIET = {
    versaoPlano: "pdf-2026-12-17",
    aguaMeta: 3000,
    modos: {
      "4": [
        { id: "cafe", nome: "Pós-treino", hora: "09:00", pct: 0.21, regra: "depois da manhã ativa" },
        { id: "almoco", nome: "Almoço", hora: "13:00", pct: 0.40, regra: "carne vermelha" },
        { id: "lanche", nome: "Lanche", hora: "16:30", pct: 0.13, regra: "ovos" },
        { id: "jantar", nome: "Jantar", hora: "20:00", pct: 0.22, regra: "frango · digestão" }
      ],
      "3": [
        { id: "cafe", nome: "Café", hora: "09:00", pct: 0.29, regra: "" },
        { id: "almoco", nome: "Almoço", hora: "14:00", pct: 0.45, regra: "carne vermelha" },
        { id: "jantar", nome: "Jantar", hora: "19:00", pct: 0.22, regra: "frango · digestão" }
      ]
    },
    legadoPct: {
      "4": { cafe: 0.25, almoco: 0.30, lanche: 0.20, jantar: 0.25 },
      "3": { cafe: 0.35, almoco: 0.40, jantar: 0.25 }
    },
    aoLongoDoDia: { id: "aolongo", nome: "Ao longo do dia", nota3: "(ou junto das refeições)" },

    // Cada item oficial: [foodId, quantidade, "g"|"un", estado, rótulo literal do PDF]
    opcoes: {
      cafe: [
        O("pl4_cafe_com", ["4"], "com", "Pós-treino do plano", [
          ["pl_ovo", 100, "g", "comestivel", "2 ovos (100 g)"],
          ["pl_camote", 250, "g", "cru", "250 g camote"],
          ["pl_abacaxi", 150, "g", "comestivel", "150 g abacaxi"],
          ["pl_whey", 30, "g", "po", "30 g whey"]
        ]),
        O("pl4_cafe_sem", ["4"], "sem", "Pós-treino do plano", [
          ["pl_ovo", 100, "g", "comestivel", "2 ovos (100 g)"],
          ["pl_camote", 250, "g", "cru", "250 g camote"],
          ["pl_abacaxi", 150, "g", "comestivel", "150 g abacaxi"]
        ]),
        O("pl3_cafe_com", ["3"], "com", "Café do plano", [
          ["pl_ovo", 200, "g", "comestivel", "4 ovos (200 g)"],
          ["pl_camote", 250, "g", "cru", "250 g camote"],
          ["pl_abacaxi", 300, "g", "comestivel", "300 g abacaxi"],
          ["pl_whey", 30, "g", "po", "30 g whey"]
        ]),
        O("pl3_cafe_sem", ["3"], "sem", "Café do plano", [
          ["pl_ovo", 200, "g", "comestivel", "4 ovos (200 g)"],
          ["pl_claras", 100, "g", "comestivel", "100 g claras"],
          ["pl_camote", 250, "g", "cru", "250 g camote"],
          ["pl_abacaxi", 300, "g", "comestivel", "300 g abacaxi"]
        ])
      ],
      almoco: [
        O("pl4_almoco", ["4"], null, "Almoço do plano", ALMOCO4),
        O("pl3_almoco", ["3"], null, "Almoço do plano", ALMOCO3),
        Object.assign(O("pl4_almoco_frango", ["4"], null, "Almoço com frango (troca do plano)", frangoNoAlmoco(ALMOCO4)), { troca: true }),
        Object.assign(O("pl3_almoco_frango", ["3"], null, "Almoço com frango (troca do plano)", frangoNoAlmoco(ALMOCO3)), { troca: true })
      ],
      lanche: [
        O("pl4_lanche_com", ["4"], "com", "Lanche do plano", [
          ["pl_ovo", 100, "g", "comestivel", "2 ovos (100 g)"],
          ["pl_abacaxi", 150, "g", "comestivel", "150 g abacaxi"],
          ["pl_camote", 150, "g", "cru", "150 g camote"]
        ]),
        O("pl4_lanche_sem", ["4"], "sem", "Lanche do plano", [
          ["pl_ovo", 100, "g", "comestivel", "2 ovos (100 g)"],
          ["pl_claras", 100, "g", "comestivel", "+ 100 g claras (cerca de 3)"],
          ["pl_abacaxi", 150, "g", "comestivel", "150 g abacaxi"],
          ["pl_camote", 150, "g", "cru", "150 g camote"]
        ])
      ],
      jantar: [
        O("pl_jantar_com", ["4", "3"], "com", "Jantar do plano", JANTAR_COM),
        O("pl_jantar_sem", ["4", "3"], "sem", "Jantar do plano", JANTAR_SEM)
      ],
      aolongo: [
        O("pl_beterraba_dia", ["4", "3"], null, "Beterraba do dia", [
          ["pl_beterraba", 200, "g", "cozido", "200 g beterraba cozida"]
        ])
      ]
    },

    // Opções da versão 2.0 preservadas integralmente para recalcular dias antigos
    opcoesLegado: {
      cafe: [
        {
          id: "cafe_ovos_tortilla",
          nome: "Ovos mexidos + tortillas + fruta",
          itens: [
            ["ovo", 3, "un", null],
            ["leite", 1, "un", null],
            ["tortilla_milho", 3, "un", null],
            ["banana", 1, "un", null]
          ]
        },
        {
          id: "cafe_omelete_queijo",
          nome: "Omelete com queijo + pão + fruta",
          itens: [
            ["ovo", 3, "un", null],
            ["queijo_oaxaca", 1, "un", null],
            ["pao_integral", 2, "un", null],
            ["papaia", 1, "un", null]
          ]
        },
        {
          id: "cafe_whey",
          nome: "Whey + banana + pão com ovo",
          whey: true,
          itens: [
            ["whey", 1, "un", null],
            ["banana", 1, "un", null],
            ["pao_integral", 2, "un", null],
            ["ovo", 1, "un", null]
          ]
        }
      ],
      almoco: [
        {
          id: "almoco_bife_arroz",
          nome: "Bife + arroz + feijão + legumes",
          itens: [
            ["alcatra", 150, "g", "cozido"],
            ["arroz_branco", 200, "g", "cozido"],
            ["feijao", 150, "g", "cozido"],
            ["legumes", 100, "g", null]
          ]
        },
        {
          id: "almoco_moida_batata",
          nome: "Carne moída + batata + salada",
          itens: [
            ["carne_moida_90", 150, "g", "cozido"],
            ["batata", 250, "g", "cozido"],
            ["legumes", 100, "g", null],
            ["azeite", 1, "un", null]
          ]
        },
        {
          id: "almoco_tacos_bistec",
          nome: "Tacos de bistec + feijão",
          itens: [
            ["alcatra", 150, "g", "cozido"],
            ["tortilla_milho", 4, "un", null],
            ["feijao", 150, "g", "cozido"],
            ["abacate", 1, "un", null]
          ]
        }
      ],
      lanche: [
        {
          id: "lanche_ovos_fruta",
          nome: "Ovos cozidos + tortilla + fruta",
          itens: [
            ["ovo", 3, "un", null],
            ["tortilla_milho", 2, "un", null],
            ["banana", 1, "un", null]
          ]
        },
        {
          id: "lanche_ovos_abacate",
          nome: "Ovos + abacate + pão",
          itens: [
            ["ovo", 3, "un", null],
            ["abacate", 1, "un", null],
            ["pao_integral", 2, "un", null]
          ]
        },
        {
          id: "lanche_whey",
          nome: "Whey + fruta + ovos",
          whey: true,
          itens: [
            ["whey", 1, "un", null],
            ["banana", 1, "un", null],
            ["ovo", 2, "un", null]
          ]
        }
      ],
      jantar: [
        {
          id: "jantar_frango_arroz",
          nome: "Frango na Air Fryer + arroz + legumes",
          itens: [
            ["frango_peito", 150, "g", "cozido"],
            ["arroz_branco", 200, "g", "cozido"],
            ["legumes", 100, "g", null]
          ]
        },
        {
          id: "jantar_frango_batata_doce",
          nome: "Frango + batata-doce",
          itens: [
            ["frango_peito", 150, "g", "cozido"],
            ["batata_doce", 250, "g", "cozido"],
            ["legumes", 100, "g", null]
          ]
        },
        {
          id: "jantar_omelete",
          nome: "Omelete + batata-doce + legumes",
          itens: [
            ["ovo", 4, "un", null],
            ["batata_doce", 200, "g", "cozido"],
            ["legumes", 100, "g", null]
          ]
        }
      ]
    },

    alimentos: [
      // 12 alimentos oficiais (Pág. 4) — est:false, kcal por fórmula 4P + 4C + 9G
      { id: "pl_ovo", nome: "Ovos", cat: "proteina", est: false, oficial: true, estadoPlano: "parte comestível (1 un = 50 g)", unidade: { g: 50, label: "1 un (50 g)", p: 6.28, c: 0.36, g_: 4.755 }, per100: { comestivel: { p: 12.56, c: 0.72, g_: 9.51 } } },
      { id: "pl_claras", nome: "Claras", cat: "proteina", est: false, oficial: true, estadoPlano: "líquida/comestível (~3 un = 100 g)", unidade: null, per100: { comestivel: { p: 10.90, c: 0.73, g_: 0.17 } } },
      { id: "pl_frango", nome: "Frango (peito sem pele)", cat: "proteina", est: false, oficial: true, estadoPlano: "cru", unidade: null, per100: { cru: { p: 22.50, c: 0, g_: 2.62 } } },
      { id: "pl_carne", nome: "Carne bovina magra (10% gord.)", cat: "proteina", est: false, oficial: true, estadoPlano: "crua", unidade: null, per100: { cru: { p: 21.00, c: 0, g_: 10.00 } } },
      { id: "pl_whey", nome: "Whey", cat: "proteina", est: false, oficial: true, whey: true, estadoPlano: "em pó", unidade: { g: 30, label: "1 dose (30 g)", p: 24, c: 3, g_: 2.001 }, per100: { po: { p: 80.00, c: 10.00, g_: 6.67 } } },
      { id: "pl_camote", nome: "Camote", cat: "carbo", est: false, oficial: true, estadoPlano: "cru", unidade: null, per100: { cru: { p: 1.57, c: 20.12, g_: 0.05 } } },
      { id: "pl_macarrao", nome: "Macarrão", cat: "carbo", est: false, oficial: true, estadoPlano: "seco", unidade: null, per100: { seco: { p: 13.00, c: 74.70, g_: 1.50 } } },
      { id: "pl_arroz", nome: "Arroz", cat: "carbo", est: false, oficial: true, estadoPlano: "cru", unidade: null, per100: { cru: { p: 7.13, c: 80.00, g_: 0.66 } } },
      { id: "pl_abacaxi", nome: "Abacaxi", cat: "fruta", est: false, oficial: true, estadoPlano: "parte comestível", unidade: null, per100: { comestivel: { p: 0.54, c: 13.12, g_: 0.12 } } },
      { id: "pl_legumes", nome: "Legumes", cat: "outros", est: false, oficial: true, estadoPlano: "cru (mistura referência)", unidade: null, per100: { cru: { p: 2.00, c: 6.00, g_: 0.30 } } },
      { id: "pl_beterraba", nome: "Beterraba", cat: "carbo", est: false, oficial: true, estadoPlano: "cozida", unidade: null, per100: { cozido: { p: 1.68, c: 9.96, g_: 0.18 } } },
      { id: "pl_azeite", nome: "Azeite", cat: "gordura", est: false, oficial: true, estadoPlano: "gramas (29 g ≈ 32 ml)", unidade: null, per100: { liquido: { p: 0, c: 0, g_: 100.00 } } },

      // Trocas genéricas (não vêm da tabela do PDF): valores aproximados, sempre est:true
      { id: "g_peixe", nome: "Peixe branco (tilápia)", cat: "proteina", est: true, unidade: null, per100: { cru: { p: 20.1, c: 0, g_: 1.7 } } },
      { id: "g_feijao", nome: "Feijão cozido", cat: "carbo", est: true, unidade: null, per100: { cozido: { p: 8.9, c: 23.7, g_: 0.5 } } },
      { id: "g_lentilha", nome: "Lentilha cozida", cat: "carbo", est: true, unidade: null, per100: { cozido: { p: 9.0, c: 20.1, g_: 0.4 } } },
      { id: "g_iogurte", nome: "Iogurte natural", cat: "outros", est: true, unidade: null, per100: { comestivel: { p: 3.5, c: 4.7, g_: 3.3 } } },
      { id: "g_leite", nome: "Leite integral (100 ml)", cat: "outros", est: true, unidade: { g: 250, label: "1 copo (250 ml)", p: 8.2, c: 11.6, g_: 8 }, per100: { liquido: { p: 3.3, c: 4.6, g_: 3.2 } } },

      // Alimentos da 2.0 mantidos apenas para histórico (ocultos do seletor/busca)
      { id: "ovo", nome: "Ovo grande", cat: "proteina", est: true, legado: true, unidade: { g: 50, label: "1 un (~50 g)", kcal: 72, p: 6.3, c: 0.4, g_: 4.8 }, per100: { cozido: { kcal: 144, p: 12.6, c: 0.8, g_: 9.6 } } },
      { id: "frango_peito", nome: "Peito de frango", cat: "proteina", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 165, p: 31, c: 0, g_: 3.6 }, cru: { kcal: 120, p: 22.5, c: 0, g_: 2.6 } } },
      { id: "alcatra", nome: "Alcatra / bistec", cat: "proteina", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 200, p: 29, c: 0, g_: 9 }, cru: { kcal: 140, p: 21, c: 0, g_: 6 } } },
      { id: "carne_moida_90", nome: "Carne moída 90/10", cat: "proteina", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 217, p: 26, c: 0, g_: 12 }, cru: { kcal: 176, p: 20, c: 0, g_: 10 } } },
      { id: "atum_agua", nome: "Atum em água (drenado)", cat: "proteina", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 116, p: 26, c: 0, g_: 1 } } },
      { id: "arroz_branco", nome: "Arroz branco", cat: "carbo", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 130, p: 2.7, c: 28, g_: 0.3 }, cru: { kcal: 360, p: 6.6, c: 80, g_: 0.6 } } },
      { id: "feijao", nome: "Feijão preto", cat: "carbo", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 132, p: 8.9, c: 23.7, g_: 0.5 } } },
      { id: "batata", nome: "Batata", cat: "carbo", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 87, p: 1.9, c: 20, g_: 0.1 } } },
      { id: "batata_doce", nome: "Batata-doce", cat: "carbo", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 90, p: 2, c: 21, g_: 0.2 } } },
      { id: "tortilla_milho", nome: "Tortilla de milho", cat: "carbo", est: true, legado: true, unidade: { g: 28, label: "1 un (~28 g)", kcal: 60, p: 1.5, c: 12.5, g_: 0.8 }, per100: { cozido: { kcal: 214, p: 5.4, c: 44.6, g_: 2.9 } } },
      { id: "tortilla_trigo", nome: "Tortilla de trigo", cat: "carbo", est: true, legado: true, unidade: { g: 45, label: "1 un (~45 g)", kcal: 140, p: 3.7, c: 23, g_: 3.6 }, per100: { cozido: { kcal: 311, p: 8.2, c: 51.1, g_: 8 } } },
      { id: "pao_integral", nome: "Pão integral", cat: "carbo", est: true, legado: true, unidade: { g: 30, label: "1 fatia (~30 g)", kcal: 80, p: 4, c: 13, g_: 1 }, per100: { cozido: { kcal: 267, p: 13.3, c: 43.3, g_: 3.3 } } },
      { id: "banana", nome: "Banana", cat: "fruta", est: true, legado: true, unidade: { g: 118, label: "1 média (~118 g)", kcal: 105, p: 1.3, c: 27, g_: 0.4 }, per100: null },
      { id: "papaia", nome: "Papaia", cat: "fruta", est: true, legado: true, unidade: { g: 145, label: "1 xícara (~145 g)", kcal: 62, p: 0.7, c: 16, g_: 0.4 }, per100: { cozido: { kcal: 43, p: 0.5, c: 11, g_: 0.3 } } },
      { id: "abacate", nome: "Abacate", cat: "gordura", est: true, legado: true, unidade: { g: 70, label: "½ médio (~70 g)", kcal: 112, p: 1.4, c: 6, g_: 10.3 }, per100: { cozido: { kcal: 160, p: 2, c: 8.6, g_: 14.7 } } },
      { id: "legumes", nome: "Legumes variados", cat: "outros", est: true, legado: true, unidade: null, per100: { cozido: { kcal: 35, p: 2, c: 7, g_: 0.2 } } },
      { id: "queijo_oaxaca", nome: "Queijo oaxaca", cat: "proteina", est: true, legado: true, unidade: { g: 30, label: "1 porção (30 g)", kcal: 95, p: 7, c: 1, g_: 7 }, per100: { cozido: { kcal: 317, p: 23.3, c: 3.3, g_: 23.3 } } },
      { id: "leite", nome: "Leite integral", cat: "outros", est: true, legado: true, unidade: { g: 250, label: "1 copo (250 ml)", kcal: 150, p: 8, c: 12, g_: 8 }, per100: { cozido: { kcal: 60, p: 3.2, c: 4.8, g_: 3.2 } } },
      { id: "azeite", nome: "Azeite", cat: "gordura", est: true, legado: true, unidade: { g: 13.5, label: "1 colher sopa (~13,5 g)", kcal: 119, p: 0, c: 0, g_: 13.5 }, per100: { cozido: { kcal: 881, p: 0, c: 0, g_: 100 } } },
      { id: "whey", nome: "Whey protein", cat: "proteina", est: true, whey: true, legado: true, unidade: { g: 30, label: "1 scoop (~30 g)", kcal: 120, p: 24, c: 3, g_: 1.5 }, per100: { cozido: { kcal: 400, p: 80, c: 10, g_: 5 } } }
    ],

    trocaProteina: ["pl_frango", "pl_carne", "pl_ovo", "g_peixe", "g_feijao", "g_lentilha"],

    orcamento: {
      nota: "Estimativa em MXN para 7 dias e 30 dias. Preços de referência da conversa, não cotados em loja. Quantidades comestíveis; considere perdas de casca e preparo.",
      itens: [
        { id: "frango", nome: "Frango", com: [1.54, "kg"], sem: [1.96, "kg"], preco: [100, 150, "kg"] },
        { id: "carne", nome: "Carne", com: [1.40, "kg"], sem: [1.40, "kg"], preco: [220, 220, "kg"] },
        { id: "ovos", nome: "Ovos", com: [28, "un."], sem: [28, "un."], preco: [3.57, 3.57, "un."] },
        { id: "claras", nome: "Claras", com: null, sem: [0.70, "kg"], preco: [107, 107, "kg"] },
        { id: "camote", nome: "Camote", com: [3.50, "kg"], sem: [3.50, "kg"], preco: [90, 100, "kg"] },
        { id: "macarrao", nome: "Macarrão", com: [0.91, "kg"], sem: [0.91, "kg"], preco: [40, 40, "kg"] },
        { id: "arroz", nome: "Arroz", com: [0.32, "kg"], sem: [0.34, "kg"], preco: [36, 36, "kg"] },
        { id: "abacaxi", nome: "Abacaxi", com: [2.10, "kg"], sem: [2.10, "kg"], preco: [45, 45, "kg"] },
        { id: "legumes", nome: "Legumes", com: [2.10, "kg"], sem: [2.10, "kg"], preco: [50, 50, "kg"] },
        { id: "beterraba", nome: "Beterraba", com: [1.40, "kg"], sem: [1.40, "kg"], preco: [40, 40, "kg"] },
        { id: "azeite", nome: "Azeite", com: [0.22, "L"], sem: [0.22, "L"], preco: [320, 320, "L"] },
        { id: "whey", nome: "Whey", com: [0.21, "kg"], sem: null, preco: [905, 905, "kg"] }
      ],
      totais: {
        com: { semana: "$1.442–1.554", mes: "$6.178–6.658" },
        sem: { semana: "$1.369–1.502", mes: "$5.868–6.438" }
      },
      notas: [
        "Claras: custo estimado a $107/kg (equivalente a cerca de 3 ovos por 100 g de claras; se comprar em caixa, use o preço real).",
        "Não inclui eletricidade, água, temperos, produtos adicionais ou a diferença de custo da refeição livre.",
        "O orçamento pressupõe sete dias de cardápio-base.",
        "A compra de um pote inteiro de whey pode elevar o desembolso inicial.",
        "Hipóteses de planejamento (não pesquisa de preços atuais em Tulum)."
      ]
    },

    // Tempos = referência editável (não vêm do PDF). Critério de ponto = temperatura interna.
    preparo2d: {
      airfryer: [
        { nome: "Frango (lote 1)", min: 18, foodId: "pl_frango", temp: "74 °C" },
        { nome: "Frango (lote 2)", min: 18, foodId: "pl_frango", temp: "74 °C" },
        { nome: "Camote em cubos", min: 20, foodId: "pl_camote" },
        { nome: "Legumes", min: 10, foodId: "pl_legumes" }
      ],
      cooktop: [
        { nome: "Beterraba (cozinhar)", min: 40, foodId: "pl_beterraba", seBeterrabaCrua: true },
        { nome: "Macarrão", min: 10, foodId: "pl_macarrao" },
        { nome: "Arroz", min: 18, foodId: "pl_arroz" },
        { nome: "Carne (bifes)", min: 10, foodId: "pl_carne", temp: "63 °C + 3 min de descanso" },
        { nome: "Ovos cozidos", min: 12, foodId: "pl_ovo" }
      ],
      limpezaMin: 10,
      nota: "Escolha uma versão do cardápio e dobre as porções diárias. Para almoço e jantar, separe quatro potes rasos, identifique a data e refrigere conforme a página 3. Sem balança, divida em partes iguais a partir do peso da embalagem."
    },
    preparo: null,

    seguranca: {
      frigobarMaxC: 4,
      compra: "Compre carnes em pequenas quantidades a cada 1–2 dias; mantenha o frigobar a 4 °C ou menos (confira com termômetro).",
      conservacao: [
        ["Frango cru e carne moída", "1–2 dias", 1],
        ["Bifes crus", "3–5 dias", 3],
        ["Sobras cozidas", "3–4 dias", 3]
      ],
      refrigerar: "Refrigere em recipientes rasos em até 2 horas (1 hora acima de 32 °C).",
      temperaturas: [
        ["Frango", "74 °C"],
        ["Bife inteiro", "63 °C + 3 min de descanso"],
        ["Carne moída", "71 °C"],
        ["Sobras", "74 °C"]
      ]
    },

    referencias: [
      ["USDA FoodData Central", "https://fdc.nal.usda.gov/"],
      ["ACSM — Ten Things You Need to Know About Sports Nutrition", "https://www.acsm.org/wp-content/uploads/2025/01/Ten-Things-You-Need-to-Know-About-Sports-Nutrition-Download.pdf"],
      ["NIDDK — alimentação e indigestão", "https://www.niddk.nih.gov/health-information/digestive-diseases/indigestion-dyspepsia/eating-diet-nutrition"],
      ["FoodSafety.gov — conservação", "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts"],
      ["FoodSafety.gov — temperaturas", "https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures"]
    ]
  };
  window.RITMO_DIET.preparo = window.RITMO_DIET.preparo2d;
})();
