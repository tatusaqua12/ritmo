/*!
 * RITMO 2.1 · svg-kit.js (2.1 = +14 ícones: tab_manha, caminhada, termometro, demo, ampliar, tabela,
 *   calculo, pesagem, pote, lista, semana, monitor, cadeira, link. API e ícones da 2.0 intactos.)
 * Kit de SVG inline, 100% offline, sem dependências. ES5 (roda em qualquer navegador do PWA).
 * Expõe: window.RITMO_SVG
 *
 * Cores: tudo usa variáveis CSS com fallback neutro, então funciona nos dois temas:
 *   --rs-accent  cor de destaque do músculo (padrão: currentColor)
 *   --rs-muscle  músculo neutro (não trabalhado)
 *   --rs-body    partes sem músculo (cabeça, mãos, joelhos, pés)
 *   --rs-tile    fundo do quadradinho das miniaturas
 *   --rs-label   rótulos FRENTE / COSTAS
 * Ícones usam stroke="currentColor" (herdam a cor do texto).
 *
 * API principal:
 *   RITMO_SVG.muscleThumb(grupo, {size, secondary:[...], title})   -> string <svg>
 *   RITMO_SVG.bodyMap({peito: 6, costas: 9, ...}, {mode, max, labels, title}) -> string <svg>
 *   RITMO_SVG.icon(nome, {size, title, cls, strokeWidth})          -> string <svg>
 *   RITMO_SVG.ring(valor, meta, {size, stroke, color, label, sub, animate}) -> string <svg>
 *   RITMO_SVG.sparkline([n, n, null, n], {w, h, color, area})      -> string <svg>
 *   RITMO_SVG.prBadge({label})                                      -> string <svg>
 *   RITMO_SVG.heatFromExercises([{grupo, secundarios, series}])     -> {grupo: séries}
 *   RITMO_SVG.levelOf(valor, max, mode)                             -> 0..3
 */
(function (root) {
  "use strict";

  // ------------------------------------------------------------------
  // Catálogos
  // ------------------------------------------------------------------
  var GROUPS = {
    peito: "Peito",
    costas: "Costas",
    ombros: "Ombros",
    biceps: "Bíceps",
    triceps: "Tríceps",
    quadriceps: "Quadríceps",
    posterior: "Posterior de coxa",
    gluteos: "Glúteos",
    panturrilha: "Panturrilha",
    core: "Core / abdômen",
    cardio: "Cardio",
    mobilidade: "Mobilidade",
    corpo_todo: "Corpo todo"
  };
  var GROUP_ORDER = ["peito", "costas", "ombros", "biceps", "triceps", "quadriceps", "posterior", "gluteos", "panturrilha", "core", "cardio", "mobilidade", "corpo_todo"];

  var EQUIP = {
    barra: "Barra",
    halter: "Halter",
    maquina: "Máquina",
    cabo: "Cabo / polia",
    peso_corporal: "Peso corporal",
    kettlebell: "Kettlebell"
  };

  // Regiões anatômicas desenhadas -> peso de cada grupo muscular.
  // Peso >= 0.8 = alvo principal na miniatura; menor = apoio (tom mais fraco).
  var GROUP_REGIONS = {
    peito: { pec: 1 },
    costas: { lat: 1, upperback: 1, trap: 0.8, lowerback: 0.6 },
    ombros: { delt: 1, trap: 0.3 },
    biceps: { bicep: 1, forearm: 0.4 },
    triceps: { tricep: 1 },
    quadriceps: { quad: 1 },
    posterior: { ham: 1, glute: 0.25 },
    gluteos: { glute: 1, ham: 0.25 },
    panturrilha: { calf: 1 },
    core: { abs: 1, oblique: 1, lowerback: 0.5 },
    cardio: {},
    mobilidade: {},
    corpo_todo: { pec: 0.5, lat: 0.5, upperback: 0.5, trap: 0.5, lowerback: 0.5, delt: 0.5, bicep: 0.5, tricep: 0.5, forearm: 0.5, abs: 0.5, oblique: 0.5, quad: 0.5, ham: 0.5, glute: 0.5, calf: 0.5 }
  };

  var REGION_NAMES = {
    pec: "peitoral", lat: "dorsal", upperback: "costas altas", trap: "trapézio", lowerback: "lombar",
    delt: "deltoide", bicep: "bíceps", tricep: "tríceps", forearm: "antebraço", abs: "abdômen",
    oblique: "oblíquos", quad: "quadríceps", ham: "posterior", glute: "glúteo", calf: "panturrilha"
  };

  // Vista e recorte (viewBox quadrado) de cada miniatura.
  var THUMB_VIEW = {
    peito: ["front", "18 22 64 64"],
    ombros: ["front", "14 20 72 72"],
    biceps: ["front", "10 26 80 80"],
    core: ["front", "20 40 60 60"],
    quadriceps: ["front", "16 92 68 68"],
    costas: ["back", "12 18 76 76"],
    triceps: ["back", "10 26 80 80"],
    gluteos: ["back", "18 80 64 64"],
    posterior: ["back", "16 94 68 68"],
    panturrilha: ["back", "18 140 64 64"]
  };

  // ------------------------------------------------------------------
  // Geometria do corpo (viewBox de cada figura: 100 x 206)
  // "half" é o lado esquerdo da tela (x < 50) e é espelhado para o outro lado.
  // r = região muscular (acende); sem r = parte neutra.
  // ------------------------------------------------------------------
  var HEAD = { e: [50, 14.5, 8.6, 10.4] };
  var NECK = { d: "M45.4,23L54.6,23L55.4,31.4L44.6,31.4Z" };
  var HAND = { e: [20.6, 110, 3, 5] };
  var FOREARM = { r: "forearm", d: "M23.4,77Q20.4,85.6 19.6,95.6L18.8,103.6L23.6,104.6Q27,94.4 29.8,86.2Q30.6,80.4 29.8,76.6Q26.4,75.4 23.4,77Z" };
  var UPPER_ARM = "M24.8,55.2Q23,62 23.6,69.6Q25,74 28,74Q31,72.4 31.6,64.4Q31.8,56.8 31.2,52.4Q27.6,51.6 24.8,55.2Z";

  var FRONT = {
    center: [HEAD, NECK],
    half: [
      { r: "trap", d: "M45.6,26.4Q41,31 35,34L43.6,35.2Q46,31 46.8,27Z" },
      { r: "delt", d: "M35,34.6Q27.5,34.8 24.8,42Q23.6,47.5 24.8,52.6Q28.6,50.4 31.4,45.6Q33.2,40.6 37.6,36.6Z" },
      { r: "pec", d: "M49.2,37.2L40,36.6Q34.6,38.8 33.4,45Q33.2,51.8 37,55.4Q43,58.2 49.2,56.6Z" },
      { r: "bicep", d: UPPER_ARM },
      FOREARM,
      HAND,
      { r: "oblique", d: "M35.2,57.6Q37.6,58.4 40.2,59.4L40.6,86.4Q37.2,84.4 35.8,80Q34.2,70 35.2,57.6Z" },
      { r: "abs", rc: [41.6, 59.2, 7.6, 7.2, 1.6] },
      { r: "abs", rc: [41.6, 67.8, 7.6, 7.6, 1.6] },
      { r: "abs", rc: [41.6, 76.8, 7.6, 8, 1.6] },
      { r: "abs", d: "M41.8,86.2L49.2,86.2L49.2,99.4Q45.2,97.6 43.2,92.6Z" },
      { d: "M35.8,82.4Q38.4,86.6 40.8,88Q42.4,94.6 45.4,99.8L35.2,101.6Q34.6,90 35.8,82.4Z" },
      { r: "quad", d: "M35,104Q33.8,120 36.4,140Q38,149 42,151Q46,150.2 47.2,144Q48.6,128 48.2,112Q47.6,105.6 45,102.8Q40,101.6 35,104Z" },
      { e: [42, 155.4, 4.4, 3.8] },
      { d: "M37.6,160Q35,171 36.8,185Q38.2,192 39.9,194Q39.8,176 40,166Q39.9,162 39.4,159.6Z" },
      { r: "calf", d: "M41,159.4Q45.4,159.4 46.6,166Q47.2,176 45,186Q43.6,192 41.8,194L41.2,194Q40.6,176 41,159.4Z" },
      { d: "M38.8,197L45.2,197L46.4,203Q42,205.2 37.4,203.2Z" }
    ]
  };

  var BACK = {
    center: [HEAD, NECK],
    half: [
      { r: "trap", d: "M49.3,22.8L49.3,61Q46.4,53 42.6,45Q39,39 33.6,35.2Q42.4,31.4 46.2,25.4Z" },
      { r: "delt", d: "M33.6,35.8Q26.8,36 24.6,43.4Q23.6,48.4 24.8,52.8Q28.8,50.6 31.6,45.6Q33.4,41.4 37,38.6Z" },
      { r: "upperback", d: "M38.4,40.6Q34.6,43 33.4,48.6Q38.4,52.4 43.4,50.6Q41.6,44.6 38.4,40.6Z" },
      { r: "lat", d: "M33.2,50.8Q33.6,62 37,72Q40.6,79.4 44.2,82.4Q45.6,72 47.6,63.4Q46,57.6 44,52.8Q38.6,54.2 33.2,50.8Z" },
      { r: "lowerback", d: "M49.3,64.6L49.3,95Q45.6,93.2 44.8,86.4Q45.8,74.6 49.3,64.6Z" },
      { r: "oblique", d: "M35.4,74Q37.4,80.4 42.4,84.8L43.4,90Q39,90.4 36.6,88Q35,82 35.4,74Z" },
      { r: "tricep", d: UPPER_ARM },
      FOREARM,
      HAND,
      { r: "glute", d: "M36.2,95.4Q35,104 37,111.4Q42,116.4 48.8,113.6L49.3,98.6Q45,93.4 40,92.8Q37.6,93.2 36.2,95.4Z" },
      { r: "ham", d: "M36,115.4Q35,128 37,142Q39,150 42.4,151.2Q46.4,150.2 47.4,142Q48.8,128 48.6,117Q42,120.4 36,115.4Z" },
      { e: [42, 155.6, 4.4, 3.4] },
      { r: "calf", d: "M37.4,159.4Q34.4,168 36,178.4Q38,186.4 40.8,194L43.2,194Q46.6,184 47,174Q47.4,164 46,159.4Q41.8,157.4 37.4,159.4Z" },
      { d: "M39.4,197L45,197L45.6,203Q42,204.6 38.8,203Z" }
    ]
  };

  var ST_BODY = "fill:var(--rs-body,rgba(138,148,163,.22))";
  var ST_MUSCLE = "fill:var(--rs-muscle,rgba(138,148,163,.42))";
  var ST_HOT = "fill:var(--rs-accent,currentColor)";
  var LEVEL_OPACITY = [0, 0.38, 0.68, 1];

  // ------------------------------------------------------------------
  // Utilidades
  // ------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }
  function a11y(title) {
    return title ? ' role="img" aria-label="' + esc(title) + '"' : ' aria-hidden="true" focusable="false"';
  }
  function shapeEl(s, attrs) {
    if (s.d) return '<path d="' + s.d + '"' + attrs + "/>";
    if (s.e) return '<ellipse cx="' + s.e[0] + '" cy="' + s.e[1] + '" rx="' + s.e[2] + '" ry="' + s.e[3] + '"' + attrs + "/>";
    if (s.rc) return '<rect x="' + s.rc[0] + '" y="' + s.rc[1] + '" width="' + s.rc[2] + '" height="' + s.rc[3] + '" rx="' + s.rc[4] + '"' + attrs + "/>";
    return "";
  }

  // opFor(regiao) -> opacidade do destaque (0 = sem destaque)
  function figure(side, opFor, ox, lvlFor) {
    var def = side === "back" ? BACK : FRONT;
    function draw(s) {
      if (!s.r) return shapeEl(s, ' class="rs-b" style="' + ST_BODY + '"');
      var out = shapeEl(s, ' class="rs-m" data-r="' + s.r + '" style="' + ST_MUSCLE + '"');
      var op = opFor(s.r);
      if (op > 0) {
        var lv = lvlFor ? lvlFor(s.r) : 0;
        out += shapeEl(s, ' class="rs-hot' + (lv ? " rs-l" + lv : "") + '" data-r="' + s.r + '" style="' + ST_HOT + ";fill-opacity:" + op + '"');
      }
      return out;
    }
    var half = def.half.map(draw).join("");
    return '<g class="rs-fig rs-' + side + '" transform="translate(' + ox + ',0)">' +
      def.center.map(draw).join("") +
      "<g>" + half + "</g>" +
      '<g transform="translate(100,0) scale(-1,1)">' + half + "</g></g>";
  }

  // ------------------------------------------------------------------
  // Níveis de intensidade
  // mode "relative" (padrão): proporcional ao maior valor (ou opts.max)
  // mode "session": séries na sessão  1-3 baixo | 4-6 médio | 7+ alto
  // mode "week":    séries na semana  1-5 baixo | 6-11 médio | 12+ alto
  // ------------------------------------------------------------------
  var THRESHOLDS = { session: [3, 6], week: [5, 11] };
  function levelOf(v, max, mode) {
    v = +v || 0;
    if (v <= 0) return 0;
    var t = THRESHOLDS[mode];
    if (t) return v <= t[0] ? 1 : v <= t[1] ? 2 : 3;
    var ratio = max > 0 ? v / max : 1;
    return ratio <= 1 / 3 ? 1 : ratio <= 2 / 3 ? 2 : 3;
  }

  function regionValues(heat) {
    var out = {};
    Object.keys(heat || {}).forEach(function (g) {
      var v = +heat[g] || 0, map = GROUP_REGIONS[g];
      if (!map || v <= 0) return;
      Object.keys(map).forEach(function (r) { out[r] = (out[r] || 0) + v * map[r]; });
    });
    return out;
  }

  // Séries da sessão/semana -> objeto de calor por grupo.
  // Primário conta 1 por série; cada secundário conta 0,5 por série.
  function heatFromExercises(list) {
    var heat = {};
    (list || []).forEach(function (x) {
      var n = +(x.series != null ? x.series : x.sets) || 0;
      var g = x.grupo || x.primario;
      if (!n || !g) return;
      heat[g] = (heat[g] || 0) + n;
      (x.secundarios || []).forEach(function (s) { if (s !== g) heat[s] = (heat[s] || 0) + n * 0.5; });
    });
    return heat;
  }

  function describe(heat, mode, max) {
    var LV = ["", "baixo", "médio", "alto"], parts = [];
    var mx = max || Math.max.apply(null, [0].concat(Object.keys(heat || {}).map(function (k) { return +heat[k] || 0; })));
    GROUP_ORDER.forEach(function (g) {
      var l = levelOf(heat && heat[g], mx, mode);
      if (l) parts.push(GROUPS[g].toLowerCase() + " " + LV[l]);
    });
    return parts.length ? "Músculos trabalhados: " + parts.join(", ") : "Nenhum músculo registrado";
  }

  // ------------------------------------------------------------------
  // Mapa corporal Frente + Costas
  // ------------------------------------------------------------------
  function bodyMap(heat, opts) {
    opts = opts || {};
    var mode = opts.mode || "relative";
    var rv = regionValues(heat || {});
    var max = opts.max || Math.max.apply(null, [0].concat(Object.keys(rv).map(function (k) { return rv[k]; })));
    function lvl(r) { return levelOf(rv[r], max, mode); }
    function op(r) { return LEVEL_OPACITY[lvl(r)]; }
    var labels = opts.labels === false ? "" :
      '<g class="rs-lbl" style="fill:var(--rs-label,currentColor);fill-opacity:.72;font:600 7px/1 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.14em" text-anchor="middle">' +
      '<text x="50" y="216">FRENTE</text><text x="160" y="216">COSTAS</text></g>';
    var title = opts.title || describe(heat, mode, opts.max);
    var w = opts.width ? ' width="' + opts.width + '"' : "";
    return '<svg class="rs-bodymap" viewBox="0 0 210 220"' + w + ' xmlns="http://www.w3.org/2000/svg"' + a11y(title) + ">" +
      figure("front", op, 0, lvl) + figure("back", op, 110, lvl) + labels + "</svg>";
  }

  // ------------------------------------------------------------------
  // Miniaturas anatômicas (estilo Hevy)
  // ------------------------------------------------------------------
  function tile(vb) {
    var p = vb.split(" ").map(Number);
    return '<rect class="rs-tile" x="' + p[0] + '" y="' + p[1] + '" width="' + p[2] + '" height="' + p[3] + '" rx="' + r2(p[2] * 0.24) + '" style="fill:var(--rs-tile,rgba(138,148,163,.12))"/>';
  }
  function svgOpen(cls, vb, size, title) {
    return '<svg class="' + cls + '" viewBox="' + vb + '" width="' + size + '" height="' + size + '" xmlns="http://www.w3.org/2000/svg"' + a11y(title) + ">";
  }

  var SPECIAL_THUMBS = {
    cardio: function () {
      return '<path d="M32,50C20,42 13,35 13,26.5C13,20.5 17.6,16 23.2,16C27,16 30.2,18 32,21C33.8,18 37,16 40.8,16C46.4,16 51,20.5 51,26.5C51,35 44,42 32,50Z" style="' + ST_HOT + ';fill-opacity:.16;stroke:var(--rs-accent,currentColor)" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M8,33H20L24.5,25L30.5,42L35.5,29L39.5,33H56" fill="none" style="stroke:var(--rs-accent,currentColor)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    },
    mobilidade: function () {
      var s = 'fill="none" style="stroke:var(--rs-accent,currentColor)" stroke-linecap="round" stroke-linejoin="round"';
      return '<circle cx="32" cy="13.5" r="4.8" style="' + ST_HOT + '"/>' +
        '<path d="M32,20Q30,30 33,40M31,23Q25,16 22.5,8.5M32.5,23Q39,16.5 43,9.5M33,40L26.5,56M33,40L39.5,56" ' + s + ' stroke-width="3.2"/>' +
        '<path d="M12.5,34A21,21 0 0,0 19.5,49.5M15,49.8L19.5,49.5L19.4,45M51.5,34A21,21 0 0,1 44.5,49.5M49,49.8L44.5,49.5L44.6,45" ' + s + ' stroke-width="2.2" stroke-opacity=".7"/>';
    }
  };

  function muscleThumb(group, opts) {
    opts = opts || {};
    var own = Object.prototype.hasOwnProperty;
    var size = opts.size || 48, title = opts.title === undefined ? (own.call(GROUPS, group) ? GROUPS[group] : group) : opts.title;
    if (own.call(SPECIAL_THUMBS, group)) {
      return svgOpen("rs-thumb rs-thumb-" + group, "0 0 64 64", size, title) + tile("0 0 64 64") + SPECIAL_THUMBS[group]() + "</svg>";
    }
    var ops = {};
    function addGroup(g, strong, weak) {
      var map = own.call(GROUP_REGIONS, g) ? GROUP_REGIONS[g] : {};
      Object.keys(map).forEach(function (r) { ops[r] = Math.max(ops[r] || 0, map[r] >= 0.8 ? strong : weak); });
    }
    (opts.secondary || []).forEach(function (g) { addGroup(g, 0.42, 0.42); });
    addGroup(group, 1, 0.42);
    function op(r) { return ops[r] || 0; }

    if (group === "corpo_todo" || !own.call(THUMB_VIEW, group)) {
      var vbA = "-4 -6 218 218";
      return svgOpen("rs-thumb rs-thumb-" + group, vbA, size, title) + tile(vbA) +
        figure("front", group === "corpo_todo" ? function () { return 0.85; } : op, 0) +
        figure("back", group === "corpo_todo" ? function () { return 0.85; } : op, 110) + "</svg>";
    }
    var v = THUMB_VIEW[group];
    return svgOpen("rs-thumb rs-thumb-" + group, v[1], size, title) + tile(v[1]) + figure(v[0], op, 0) + "</svg>";
  }

  // ------------------------------------------------------------------
  // Ícones (24x24, traço 1.75, herdam currentColor)
  // ------------------------------------------------------------------
  var F = ' fill="currentColor" stroke="none"';
  var ICONS = {
    // abas
    tab_hoje: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 9.6h17M8 3v3.6M16 3v3.6"/><circle cx="12" cy="14.8" r="1.9"' + F + "/>",
    tab_treino: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11M2 12h1.5M20.5 12H22"/>',
    tab_dieta: '<path d="M6.5 3v6.2a2.5 2.5 0 0 0 5 0V3M9 3v18M17.5 21V3c-2 1.4-3 3.8-3 7v3.5h3"/>',
    tab_habitos: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.3 2.3 4.7-5"/>',
    tab_checkin: '<path d="M19.5 12.57 12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.56Z"/><path d="M7.5 12.5h2.2l1.3-2.2 2 4 1.3-1.8h2.2" stroke-width="1.5"/>',
    // equipamentos
    eq_barra: '<path d="M2.5 12h19M5.5 7v10M18.5 7v10M8 9v6M16 9v6"/>',
    eq_halter: '<g transform="rotate(-45 12 12)"><path d="M8.5 12h7M5 8.5v7M19 8.5v7M7.2 9.8v4.4M16.8 9.8v4.4"/></g>',
    eq_maquina: '<path d="M5 21V3.5h9.5V8M5 15h4.5M3 21h17"/><rect x="11.5" y="10.5" width="6" height="10.5" rx="1"/><path d="M11.5 14h6M11.5 17.5h6"/>',
    eq_cabo: '<path d="M9 2.8h6"/><circle cx="12" cy="5.6" r="2.2"/><path d="M12 7.8v8M12 15.8l-3.6 4M12 15.8l3.6 4M8 19.8h8"/>',
    eq_peso_corporal: '<circle cx="12" cy="4.6" r="2"/><path d="M12 7.4v7M6.2 10 12 8.6l5.8 1.4M12 14.4l-3.6 6.4M12 14.4l3.6 6.4"/>',
    eq_kettlebell: '<path d="M8.8 9.4V7.6a3.2 3.2 0 0 1 6.4 0v1.8"/><path d="M6.2 15.2a5.8 5.8 0 0 1 2.2-4.6h7.2a5.8 5.8 0 0 1 2.2 4.6c0 2.3-1.2 4.4-2.9 5.5H9.1c-1.7-1.1-2.9-3.2-2.9-5.5Z"/>',
    // tema
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2.5 12h2.2M19.3 12h2.2M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56"/>',
    lua: '<path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z"/>',
    // dieta / cozinha
    agua: '<path d="M12 3.2s-6 6.6-6 11.1a6 6 0 0 0 12 0c0-4.5-6-11.1-6-11.1Z"/><path d="M9.2 15a2.9 2.9 0 0 0 2.4 2.6" stroke-width="1.5"/>',
    airfryer: '<rect x="4.5" y="3" width="15" height="18" rx="3.6"/><circle cx="12" cy="7" r="1.4"/><rect x="7.4" y="10.6" width="9.2" height="7" rx="1.6"/><path d="M10.2 14.1h3.6"/>',
    cooktop: '<path d="M3 11h12.5v2.8a4.2 4.2 0 0 1-4.2 4.2H7.2A4.2 4.2 0 0 1 3 13.8V11ZM15.5 12.4H21M2.5 21h15"/><path d="M7 3.8c0 1 1 1.4 1 2.5S7 7.8 7 8.8M11 3.8c0 1 1 1.4 1 2.5s-1 1.5-1 2.5" stroke-width="1.5"/>',
    geladeira: '<rect x="5.5" y="2.8" width="13" height="18.4" rx="2.6"/><path d="M5.5 9.8h13M8.6 5.6v1.8M8.6 12.6v3"/>',
    carrinho: '<path d="M3 4h2.2l2.2 10.6h9.8l2-7.6H6.3"/><circle cx="9" cy="19" r="1.5"/><circle cx="16.4" cy="19" r="1.5"/>',
    chama: '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-3.8-2.8-6-3.8-9.2-.6 2-1.6 3.1-2.9 3.8C11.5 6.9 10.6 4.4 9 3c.2 3.4-3.5 6.2-3.5 11.5A6.5 6.5 0 0 0 12 21Z"/>',
    trocar: '<path d="M4 8h13.5M14.5 4.5 18 8l-3.5 3.5M20 16H6.5M9.5 12.5 6 16l3.5 3.5"/>',
    estrela: '<path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8L12 3.2Z"/>',
    // treino
    pr: '<path d="M8 3.5h8v5.2a4 4 0 0 1-8 0V3.5ZM8 5.5H5.4a2.6 2.6 0 0 0 2.8 3.6M16 5.5h2.6a2.6 2.6 0 0 1-2.8 3.6M12 12.7v3.6M8.5 20.5h7M10 16.3h4v4.2"/>',
    joelho: '<path d="M8.5 2.8 12.6 11 9.6 20.4h5"/><circle cx="12.6" cy="11" r="2.4"' + ' fill="currentColor" fill-opacity=".22"/><path d="M18.6 6.4v3.4M18.6 12.4v.1" stroke-width="2"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.6M10 2.6h4M18.4 6.6l1.5-1.5"/>',
    play: '<path d="M7.5 4.8v14.4L19 12 7.5 4.8Z"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    nota: '<path d="M5 3.5h10l4 4v13H5V3.5Z"/><path d="M14.5 3.5V8H19M8.5 12.5h7M8.5 16h5"/>',
    grafico: '<path d="M3.5 20.5h17M5.5 16l4.5-5 3.5 3 5-6.5"/><circle cx="18.5" cy="7.5" r="1.4"' + F + "/>",
    corpo: '<circle cx="12" cy="4.2" r="2.2"/><path d="M8 8.2h8l-1.2 6.2h-1.6l-.6 6.8h-1.2l-.6-6.8H9.2L8 8.2Z"/>',
    // utilitários
    check: '<path d="M4.8 12.6 9.6 17.4 19.2 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevron_baixo: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    chevron_cima: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>',
    chevron_dir: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>',
    seta_cima: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
    seta_baixo: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>',
    busca: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.6 15.6 4.9 4.9"/>',
    copiar: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.4"/><path d="M15.5 8.5V5.9a2.4 2.4 0 0 0-2.4-2.4H5.9a2.4 2.4 0 0 0-2.4 2.4v7.2a2.4 2.4 0 0 0 2.4 2.4h2.6"/>',
    editar: '<path d="M4 20h4.2L19.4 8.8a2.4 2.4 0 0 0-3.4-3.4L4.8 16.6 4 20ZM13.8 7.6l3.4 3.4"/>',
    lixeira: '<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.2 6.5l1 13.5h9.6l1-13.5M10 10.5v6M14 10.5v6"/>',
    mais: '<circle cx="5.5" cy="12" r="1.6"' + F + '/><circle cx="12" cy="12" r="1.6"' + F + '/><circle cx="18.5" cy="12" r="1.6"' + F + "/>",
    arrastar: '<circle cx="9" cy="6" r="1.4"' + F + '/><circle cx="15" cy="6" r="1.4"' + F + '/><circle cx="9" cy="12" r="1.4"' + F + '/><circle cx="15" cy="12" r="1.4"' + F + '/><circle cx="9" cy="18" r="1.4"' + F + '/><circle cx="15" cy="18" r="1.4"' + F + "/>",
    minimizar: '<path d="M5 15.5h14M8.5 10.5 12 14l3.5-3.5"/>',
    expandir: '<path d="M5 8.5h14M8.5 18.5 12 15l3.5 3.5"/>',
    relogio: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.5V12l3 2"/>',
    baixar: '<path d="M12 3.5v11.5M7 10l5 5 5-5M4 20.5h16"/>',
    enviar: '<path d="M12 15V3.5M7 8.5l5-5 5 5M4 20.5h16"/>',
    alerta: '<path d="M12 3.6 21 19.5H3L12 3.6Z"/><path d="M12 10v4.2M12 17v.1" stroke-width="2"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.2M12 7.9v.1" stroke-width="2"/>',
    config: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    // ---- 2.1 (plano real: aba Manhã, cozinha, referências) ----
    tab_manha: '<path d="M2.5 17h19M5.5 17a6.5 6.5 0 0 1 13 0M8 20.5h8"/><path d="M12 2.5v5M9.6 4.9 12 2.5l2.4 2.4M3.8 10.2l1.7 1.2M20.2 10.2l-1.7 1.2" stroke-width="1.6"/>',
    caminhada: '<circle cx="13.6" cy="4.2" r="2"/><path d="M12.6 7.6 10.2 13l3.4 2.6 1.4 5.4M10.2 13 7.6 21M12.4 8.4l3.2 3 2.8.8M12.6 7.6 9.2 9.4l-1.5 3.1"/>',
    termometro: '<path d="M10 14.6V5a2 2 0 0 1 4 0v9.6a4 4 0 1 1-4 0Z"/><path d="M12 16.6V9.5" stroke-width="2"/><path d="M17.2 6h2.3M17.2 9.5h2.3M17.2 13h2.3" stroke-width="1.5"/>',
    demo: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M10 9.3v5.4l4.6-2.7L10 9.3Z"/>',
    ampliar: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    tabela: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.4"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
    calculo: '<rect x="5" y="2.8" width="14" height="18.4" rx="2.6"/><rect x="8" y="5.8" width="8" height="3.6" rx=".8"/><path d="M8.6 13h.1M12 13h.1M15.4 13h.1M8.6 16.8h.1M12 16.8h.1M15.4 16.8h.1" stroke-width="2.2"/>',
    pesagem: '<rect x="3.5" y="4" width="17" height="16.5" rx="3.4"/><path d="M8.2 9.6a5 5 0 0 1 7.6 0M12 12.4l1.8-2.6"/>',
    pote: '<path d="M4.2 10h15.6l-1.2 8.2a2.4 2.4 0 0 1-2.4 2.1H7.8a2.4 2.4 0 0 1-2.4-2.1L4.2 10Z"/><path d="M3 10h18M6.8 10V7.4a1.8 1.8 0 0 1 1.8-1.8h6.8a1.8 1.8 0 0 1 1.8 1.8V10"/>',
    lista: '<path d="M10 6.5h10M10 12h10M10 17.5h10M3.8 6.6l1.3 1.3 2.4-2.6M3.8 12.1l1.3 1.3 2.4-2.6"/><circle cx="5.6" cy="17.5" r="1.3"' + F + '/>',
    semana: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 9.6h17M8 3v3.6M16 3v3.6"/><path d="M7.2 13.4h.1M10.4 13.4h.1M13.6 13.4h.1M16.8 13.4h.1M7.2 16.8h.1M10.4 16.8h.1M13.6 16.8h.1" stroke-width="2.2"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
    cadeira: '<path d="M7.5 3.5V13M7.5 13h10v8M7.5 13v8M7.5 17h10"/>',
    link: '<path d="M14 4h6v6M20 4l-8.5 8.5M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5"/>'
  };

  function icon(name, opts) {
    opts = opts || {};
    var inner = typeof name === "string" && Object.prototype.hasOwnProperty.call(ICONS, name) ? ICONS[name] : "";
    if (!inner) return "";
    var size = opts.size || 24, sw = opts.strokeWidth || 1.75;
    return '<svg class="rs-ico rs-ico-' + name + (opts.cls ? " " + esc(opts.cls) : "") + '" viewBox="0 0 24 24" width="' + size + '" height="' + size +
      '" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"' + a11y(opts.title) + ">" + inner + "</svg>";
  }

  // ------------------------------------------------------------------
  // Selo de PR (dourado)
  // ------------------------------------------------------------------
  function prBadge(opts) {
    opts = opts || {};
    var label = opts.label || "PR", w = 22 + label.length * 7.4;
    return '<svg class="rs-pr" viewBox="0 0 ' + r2(w) + ' 20" width="' + r2(w) + '" height="20" xmlns="http://www.w3.org/2000/svg"' + a11y(opts.title || "Recorde pessoal") + ">" +
      '<rect width="' + r2(w) + '" height="20" rx="10" style="fill:var(--c-pr,#FACC15)"/>' +
      '<g transform="translate(4.5 3.2) scale(.56)" fill="none" style="stroke:var(--on-pr,#14110A)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + ICONS.pr + "</g>" +
      '<text x="19" y="14" style="fill:var(--on-pr,#14110A);font:800 10.5px/1 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.04em">' + esc(label) + "</text></svg>";
  }

  // ------------------------------------------------------------------
  // Anel de progresso (calorias, hábitos, agenda)
  // ------------------------------------------------------------------
  function ring(value, max, opts) {
    opts = opts || {};
    var size = opts.size || 132, sw = opts.stroke || 12, rr = (size - sw) / 2, c = 2 * Math.PI * rr;
    var pct = max > 0 ? Math.max(0, (+value || 0) / max) : 0, shown = Math.min(pct, 1);
    var off = r2(c * (1 - shown)), cx = size / 2;
    var color = opts.color || "var(--c-kcal,#FF9F4A)", track = opts.track || "var(--ring-track,rgba(138,148,163,.18))";
    var anim = opts.animate !== false && !reducedMotion() && shown > 0 ?
      '<animate attributeName="stroke-dashoffset" from="' + r2(c) + '" to="' + off + '" dur=".9s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".2 .8 .2 1"/>' : "";
    var label = opts.label != null ? opts.label : Math.round(pct * 100) + "%";
    var title = opts.title || (Math.round(+value || 0) + " de " + max);
    var txt = opts.text === false ? "" :
      '<text x="' + cx + '" y="' + (opts.sub ? cx + 2 : cx + size * 0.07) + '" text-anchor="middle" style="fill:var(--ink,currentColor);font:700 ' + r2(size * 0.2) + 'px/1 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em">' + esc(label) + "</text>" +
      (opts.sub ? '<text x="' + cx + '" y="' + r2(cx + size * 0.16) + '" text-anchor="middle" style="fill:var(--muted,currentColor);font:500 ' + r2(size * 0.095) + 'px/1 system-ui,-apple-system,Segoe UI,sans-serif;font-variant-numeric:tabular-nums">' + esc(opts.sub) + "</text>" : "");
    return '<svg class="rs-ring' + (pct >= 1 ? " rs-ring-full" : "") + '" viewBox="0 0 ' + size + " " + size + '" width="' + size + '" height="' + size + '" xmlns="http://www.w3.org/2000/svg"' + a11y(title) + ">" +
      '<circle cx="' + cx + '" cy="' + cx + '" r="' + r2(rr) + '" fill="none" style="stroke:' + track + '" stroke-width="' + sw + '"/>' +
      '<circle class="rs-ring-bar" cx="' + cx + '" cy="' + cx + '" r="' + r2(rr) + '" fill="none" style="stroke:' + color + ';transition:stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)" stroke-width="' + sw +
      '" stroke-linecap="round" stroke-dasharray="' + r2(c) + '" stroke-dashoffset="' + off + '" transform="rotate(-90 ' + cx + " " + cx + ')">' + anim + "</circle>" +
      txt + "</svg>";
  }

  // ------------------------------------------------------------------
  // Mini gráfico de linha (evolução de 1RM / carga / volume)
  // valores null = dia sem dado (quebra a linha)
  // ------------------------------------------------------------------
  function sparkline(values, opts) {
    opts = opts || {};
    var w = opts.w || 120, h = opts.h || 36, pad = 3, vals = values || [];
    var nums = vals.filter(function (v) { return v != null && !isNaN(v); });
    var color = opts.color || "var(--rs-accent,currentColor)";
    var head = '<svg class="rs-spark" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"' + a11y(opts.title) + ">";
    if (nums.length < 2) return head + '<line x1="' + pad + '" y1="' + (h / 2) + '" x2="' + (w - pad) + '" y2="' + (h / 2) + '" style="stroke:var(--rs-muscle,rgba(138,148,163,.42))" stroke-width="1.5" stroke-dasharray="3 4"/></svg>';
    var mn = Math.min.apply(null, nums), mx = Math.max.apply(null, nums), span = mx - mn || 1;
    var step = (w - pad * 2) / Math.max(1, vals.length - 1), segs = [], cur = [], last = null;
    vals.forEach(function (v, i) {
      if (v == null || isNaN(v)) { if (cur.length) segs.push(cur); cur = []; return; }
      var pt = [r2(pad + i * step), r2(h - pad - ((v - mn) / span) * (h - pad * 2))];
      cur.push(pt); last = pt;
    });
    if (cur.length) segs.push(cur);
    var lines = segs.map(function (s) {
      var d = "M" + s.map(function (p) { return p.join(","); }).join("L");
      var area = opts.area !== false && s.length > 1 ? '<path d="' + d + "L" + s[s.length - 1][0] + "," + (h - pad) + "L" + s[0][0] + "," + (h - pad) + 'Z" style="fill:' + color + ';fill-opacity:.14"/>' : "";
      return area + '<path d="' + d + '" fill="none" style="stroke:' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    }).join("");
    return head + lines + (last ? '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.6" style="fill:' + color + '"/>' : "") + "</svg>";
  }

  // ------------------------------------------------------------------
  root.RITMO_SVG = {
    version: "2.1.0",
    GROUPS: GROUPS,
    GROUP_ORDER: GROUP_ORDER,
    EQUIP: EQUIP,
    GROUP_REGIONS: GROUP_REGIONS,
    REGION_NAMES: REGION_NAMES,
    THRESHOLDS: THRESHOLDS,
    muscleThumb: muscleThumb,
    thumb: muscleThumb,
    bodyMap: bodyMap,
    heatFromExercises: heatFromExercises,
    levelOf: levelOf,
    describe: describe,
    icon: icon,
    icons: function () { return Object.keys(ICONS); },
    equipIcon: function (eq, opts) { return icon("eq_" + eq, opts); },
    tabIcon: function (tab, opts) { return icon("tab_" + tab, opts); },
    prBadge: prBadge,
    ring: ring,
    sparkline: sparkline
  };
})(typeof window !== "undefined" ? window : this);
