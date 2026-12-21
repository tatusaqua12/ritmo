(function () {
  "use strict";
  // Catálogo provisório de dieta, opções e preparo paralelo.
  // Todos os valores nutricionais genéricos levam est: true e exibem selo [estim.] na UI.
  // Sem aveia e sem refrigerante. Opções com whey só aparecem se config.dieta.whey === true.

  window.RITMO_DIET = {
    aguaMeta: 3000,
    modos: {
      "4": [
        { id: "cafe", nome: "Café da manhã", hora: "09:00", pct: 0.25, regra: "" },
        { id: "almoco", nome: "Almoço", hora: "13:00", pct: 0.30, regra: "carne vermelha" },
        { id: "lanche", nome: "Lanche", hora: "16:30", pct: 0.20, regra: "ovos" },
        { id: "jantar", nome: "Jantar", hora: "20:00", pct: 0.25, regra: "frango ou ovos · digestão" }
      ],
      "3": [
        { id: "cafe", nome: "Café da manhã", hora: "09:00", pct: 0.35, regra: "" },
        { id: "almoco", nome: "Almoço", hora: "14:00", pct: 0.40, regra: "carne vermelha" },
        { id: "jantar", nome: "Jantar", hora: "19:00", pct: 0.25, regra: "frango ou ovos · digestão" }
      ]
    },

    // Cada item: [foodId, quantidade, "un"|"g"|"ml", estado]
    opcoes: {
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

    // g_ = gordura em gramas (g = peso da unidade em gramas/ml)
    alimentos: [
      { id: "ovo", nome: "Ovo grande", cat: "proteina", est: true, unidade: { g: 50, label: "1 un (~50 g)", kcal: 72, p: 6.3, c: 0.4, g_: 4.8 }, per100: { cozido: { kcal: 144, p: 12.6, c: 0.8, g_: 9.6 } } },
      { id: "frango_peito", nome: "Peito de frango", cat: "proteina", est: true, unidade: null, per100: { cozido: { kcal: 165, p: 31, c: 0, g_: 3.6 }, cru: { kcal: 120, p: 22.5, c: 0, g_: 2.6 } } },
      { id: "alcatra", nome: "Alcatra / bistec", cat: "proteina", est: true, unidade: null, per100: { cozido: { kcal: 200, p: 29, c: 0, g_: 9 }, cru: { kcal: 140, p: 21, c: 0, g_: 6 } } },
      { id: "carne_moida_90", nome: "Carne moída 90/10", cat: "proteina", est: true, unidade: null, per100: { cozido: { kcal: 217, p: 26, c: 0, g_: 12 }, cru: { kcal: 176, p: 20, c: 0, g_: 10 } } },
      { id: "atum_agua", nome: "Atum em água (drenado)", cat: "proteina", est: true, unidade: null, per100: { cozido: { kcal: 116, p: 26, c: 0, g_: 1 } } },
      { id: "arroz_branco", nome: "Arroz branco", cat: "carbo", est: true, unidade: null, per100: { cozido: { kcal: 130, p: 2.7, c: 28, g_: 0.3 }, cru: { kcal: 360, p: 6.6, c: 80, g_: 0.6 } } },
      { id: "feijao", nome: "Feijão preto", cat: "carbo", est: true, unidade: null, per100: { cozido: { kcal: 132, p: 8.9, c: 23.7, g_: 0.5 } } },
      { id: "batata", nome: "Batata", cat: "carbo", est: true, unidade: null, per100: { cozido: { kcal: 87, p: 1.9, c: 20, g_: 0.1 } } },
      { id: "batata_doce", nome: "Batata-doce", cat: "carbo", est: true, unidade: null, per100: { cozido: { kcal: 90, p: 2, c: 21, g_: 0.2 } } },
      { id: "tortilla_milho", nome: "Tortilla de milho", cat: "carbo", est: true, unidade: { g: 28, label: "1 un (~28 g)", kcal: 60, p: 1.5, c: 12.5, g_: 0.8 }, per100: { cozido: { kcal: 214, p: 5.4, c: 44.6, g_: 2.9 } } },
      { id: "tortilla_trigo", nome: "Tortilla de trigo", cat: "carbo", est: true, unidade: { g: 45, label: "1 un (~45 g)", kcal: 140, p: 3.7, c: 23, g_: 3.6 }, per100: { cozido: { kcal: 311, p: 8.2, c: 51.1, g_: 8 } } },
      { id: "pao_integral", nome: "Pão integral", cat: "carbo", est: true, unidade: { g: 30, label: "1 fatia (~30 g)", kcal: 80, p: 4, c: 13, g_: 1 }, per100: { cozido: { kcal: 267, p: 13.3, c: 43.3, g_: 3.3 } } },
      { id: "banana", nome: "Banana", cat: "fruta", est: true, unidade: { g: 118, label: "1 média (~118 g)", kcal: 105, p: 1.3, c: 27, g_: 0.4 }, per100: null },
      { id: "papaia", nome: "Papaia", cat: "fruta", est: true, unidade: { g: 145, label: "1 xícara (~145 g)", kcal: 62, p: 0.7, c: 16, g_: 0.4 }, per100: { cozido: { kcal: 43, p: 0.5, c: 11, g_: 0.3 } } },
      { id: "abacate", nome: "Abacate", cat: "gordura", est: true, unidade: { g: 70, label: "½ médio (~70 g)", kcal: 112, p: 1.4, c: 6, g_: 10.3 }, per100: { cozido: { kcal: 160, p: 2, c: 8.6, g_: 14.7 } } },
      { id: "legumes", nome: "Legumes variados", cat: "outros", est: true, unidade: null, per100: { cozido: { kcal: 35, p: 2, c: 7, g_: 0.2 } } },
      { id: "queijo_oaxaca", nome: "Queijo oaxaca", cat: "proteina", est: true, unidade: { g: 30, label: "1 porção (30 g)", kcal: 95, p: 7, c: 1, g_: 7 }, per100: { cozido: { kcal: 317, p: 23.3, c: 3.3, g_: 23.3 } } },
      { id: "leite", nome: "Leite integral", cat: "outros", est: true, unidade: { g: 250, label: "1 copo (250 ml)", kcal: 150, p: 8, c: 12, g_: 8 }, per100: { cozido: { kcal: 60, p: 3.2, c: 4.8, g_: 3.2 } } },
      { id: "azeite", nome: "Azeite", cat: "gordura", est: true, unidade: { g: 13.5, label: "1 colher sopa (~13,5 g)", kcal: 119, p: 0, c: 0, g_: 13.5 }, per100: { cozido: { kcal: 881, p: 0, c: 0, g_: 100 } } },
      { id: "whey", nome: "Whey protein", cat: "proteina", est: true, whey: true, unidade: { g: 30, label: "1 scoop (~30 g)", kcal: 120, p: 24, c: 3, g_: 1.5 }, per100: { cozido: { kcal: 400, p: 80, c: 10, g_: 5 } } }
    ],

    preparo: {
      airfryer: [
        { nome: "Frango (lote 1)", min: 18, porcoes: 2, foodId: "frango_peito" },
        { nome: "Frango (lote 2)", min: 18, porcoes: 2, foodId: "frango_peito" },
        { nome: "Batata-doce em cubos", min: 20, porcoes: 3, foodId: "batata_doce" }
      ],
      cooktop: [
        { nome: "Arroz", min: 20, porcoes: 4, foodId: "arroz_branco" },
        { nome: "Ovos cozidos", min: 12, porcoes: 6, foodId: "ovo" },
        { nome: "Legumes salteados", min: 10, porcoes: 3, foodId: "legumes" }
      ],
      limpezaMin: 10
    }
  };
})();
