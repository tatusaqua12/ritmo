/*! RITMO 2.0 · tab-dieta.js */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;
  var cozinhaTab = "despensa"; // despensa | preparo | compras
  var comprasSemPrecoOnly = false;
  var prepDays = 2;
  var prepDraft = null;
  var prepTimers = {
    airfryer: { running: false, stepIdx: 0, endAt: 0, leftSec: 0, done: {} },
    cooktop: { running: false, stepIdx: 0, endAt: 0, leftSec: 0, done: {} }
  };
  var prepInterval = null;

  function ensurePrepDraft() {
    var src = A.DIET_DATA().preparo || { airfryer: [], cooktop: [], limpezaMin: 10 };
    if (!prepDraft || prepDraft._days !== prepDays) {
      var factor = prepDays === 3 ? 1.5 : 1;
      prepDraft = {
        _days: prepDays,
        limpezaMin: src.limpezaMin || 10,
        airfryer: (src.airfryer || []).map(function (s) { return { nome: s.nome, min: s.min, porcoes: Math.ceil((s.porcoes || 1) * factor), foodId: s.foodId || "" }; }),
        cooktop: (src.cooktop || []).map(function (s) { return { nome: s.nome, min: s.min, porcoes: Math.ceil((s.porcoes || 1) * factor), foodId: s.foodId || "" }; })
      };
      ["airfryer", "cooktop"].forEach(function (lane) {
        prepTimers[lane].running = false;
        prepTimers[lane].stepIdx = 0;
        prepTimers[lane].endAt = 0;
        prepTimers[lane].leftSec = (prepDraft[lane][0] ? prepDraft[lane][0].min : 0) * 60;
        prepTimers[lane].done = {};
      });
    }
    return prepDraft;
  }

  function tickPrep() {
    var anyRunning = false;
    ["airfryer", "cooktop"].forEach(function (lane) {
      var pt = prepTimers[lane];
      if (!pt.running) return;
      anyRunning = true;
      var left = Math.max(0, (pt.endAt - Date.now()) / 1000);
      pt.leftSec = left;
      var el = document.getElementById("prep-clock-" + lane);
      if (el) el.textContent = A.mmss(left);
      if (left <= 0) {
        pt.done[pt.stepIdx] = true;
        pt.running = false;
        var st = ensurePrepDraft()[lane][pt.stepIdx];
        A.vibrate([200, 100, 200]);
        A.toast((lane === "airfryer" ? "Air Fryer" : "Cooktop") + ": virar/retirar " + (st ? st.nome : "passo"));
        if (pt.stepIdx + 1 < ensurePrepDraft()[lane].length) {
          pt.stepIdx++;
          pt.leftSec = ensurePrepDraft()[lane][pt.stepIdx].min * 60;
        }
        if (A.parseRoute().full === "dieta/cozinha" && cozinhaTab === "preparo") A.render(false);
      }
    });
    if (!anyRunning && prepInterval) { clearInterval(prepInterval); prepInterval = null; }
  }
  function ensurePrepLoop() {
    if (!prepInterval) prepInterval = setInterval(tickPrep, 300);
  }

  function renderDieta(view, route) {
    bindEvents(view);
    if (route.sub === "cozinha") return renderCozinha(view);
    return renderDia(view);
  }

  // ---------- #dieta (painel do dia) ----------
  function renderDia(view) {
    var t = A.today(), esc = A.esc, K = A.SVG();
    var dt = A.ensureDiaDieta(t), modo = dt.modo === "3" ? "3" : "4";
    var metas = A.getMetas();
    var tot = A.dayDietTotals(t);
    var targets = A.mealTargets(modo);
    var meals = A.DIET_DATA().modos[modo] || [];
    var freeWeek = A.freeMealUsedInWeek(t);

    var diffKcal = metas.kcal - tot.kcal;
    var kcalSub = diffKcal >= 0
      ? (tot.est ? "~" : "") + A.fmtNum(diffKcal, 0) + " restantes"
      : "Meta atingida · +" + A.fmtNum(Math.abs(diffKcal), 0);

    var macroBar = function (label, val, goal, color) {
      var pct = Math.min(100, goal > 0 ? Math.round(val / goal * 100) : 0);
      var excess = val > goal ? " · +" + Math.round(val - goal) + " g" : "";
      return '<div class="macro-row">' +
        '<div class="macro-meta"><strong>' + esc(label) + '</strong><span class="num">' + (tot.est ? "~" : "") + val + ' / ' + goal + ' g' + excess + '</span></div>' +
        '<div class="prog-track"><div class="prog-fill" style="width:' + pct + '%;background:' + color + '"></div></div>' +
      '</div>';
    };

    var aguaPct = Math.min(100, metas.agua > 0 ? Math.round(tot.agua / metas.agua * 100) : 0);
    var marks = [];
    for (var ml = 500; ml < metas.agua; ml += 500) {
      marks.push('<i class="water-mark" style="left:' + Math.round(ml / metas.agua * 100) + '%"></i>');
    }

    var mealsHtml = meals.map(function (m) {
      var state = dt.refeicoes[m.id] || {};
      var ops = A.mealOptions(m.id);
      var op = ops.filter(function (o) { return o.id === state.opcaoId; })[0] || ops[0];
      var mult = A.mealMultiplier(m.id, modo);
      var mm = op ? A.optionMacros(op, mult) : { kcal: 0, p: 0, c: 0, g: 0, est: true };
      var tgt = targets[m.id] || { kcal: 0, p: 0, c: 0, g: 0 };
      var isLivre = !!state.livre;
      var feita = !!state.feita;

      return '<section class="card meal-card' + (isLivre ? " livre" : "") + (feita ? " done" : "") + '">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<div class="row-wrap" style="gap:6px"><span class="fs-xs txt-dim num fw-semi">' + esc(m.hora) + '</span><strong class="fs-lg">' + esc(m.nome) + '</strong>' + (m.regra ? '<span class="tag">' + esc(m.regra) + '</span>' : '') + '</div>' +
            (isLivre
              ? '<p class="row fs-md fw-semi m-0" style="gap:6px;color:var(--c-dieta)">' + A.icon("estrela", { size: 15 }) + ' <span>Refeição livre</span></p>' +
                '<p class="fs-sm txt-muted m-0">Aproveite. Sem compensar amanhã.</p>' +
                '<div class="row mt-1"><label class="fs-xs txt-dim" for="livre-kcal">Kcal estim. (opcional):</label><input type="text" inputmode="numeric" class="input num" id="livre-kcal" data-dact="livre-kcal" data-meal="' + esc(m.id) + '" style="max-width:110px;min-height:36px;padding:4px 8px" value="' + esc(state.kcalEst || "") + '" placeholder="—"></div>'
              : '<p class="fs-md txt-ink m-0">' + esc(op ? op.nome : "Sem opção") + '</p>' +
                '<div class="meal-macros num">' +
                  '<span><strong>~' + mm.p + ' g</strong> P</span><span>·</span>' +
                  '<span><strong>~' + mm.c + ' g</strong> C</span><span>·</span>' +
                  '<span><strong>~' + mm.g + ' g</strong> G</span><span>·</span>' +
                  '<span>~' + A.fmtNum(mm.kcal, 0) + ' kcal</span>' +
                '</div>' +
                '<div class="row-wrap" style="gap:6px"><span class="fs-xs txt-dim num">alvo ~' + tgt.p + ' g P · ' + A.fmtNum(tgt.kcal, 0) + ' kcal</span><span class="tag estim">estim.</span>' + (mult > 1.01 ? '<span class="tag dieta num">porção ampliada ×' + A.fmtNum(mult, 2).replace(",00", "") + '</span>' : '') + '</div>') +
          '</div>' +
          '<button type="button" class="tick-wrap round" role="checkbox" aria-checked="' + (feita ? "true" : "false") + '" data-dact="meal-done" data-meal="' + esc(m.id) + '" aria-label="Marcar ' + esc(m.nome) + ' feita">' +
            '<span class="tick-box">' + (feita ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span>' +
          '</button>' +
        '</div>' +
        (!isLivre
          ? '<div class="row mt-3">' +
              '<button type="button" class="btn sm secondary" data-dact="meal-swap" data-meal="' + esc(m.id) + '">' + A.icon("trocar", { size: 14 }) + ' Trocar opção</button>' +
              '<button type="button" class="btn sm ghost" data-dact="add-food" data-meal="' + esc(m.id) + '">' + A.icon("plus", { size: 14 }) + ' Extra</button>' +
            '</div>'
          : '') +
      '</section>';
    }).join("");

    var extrasHtml = (dt.extras || []).length ? dt.extras.map(function (ex) {
      return '<div class="list-row">' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<div class="row-wrap" style="gap:6px"><strong class="fs-sm">' + esc(ex.nome) + '</strong>' + (ex.est ? '<span class="tag estim">estim.</span>' : '') + (ex.refeicao ? '<span class="tag">' + esc(ex.refeicao) + '</span>' : '') + '</div>' +
          '<span class="fs-xs txt-muted num">' + (ex.est ? "~" : "") + Math.round(ex.p) + 'g P · ' + Math.round(ex.c) + 'g C · ' + Math.round(ex.g) + 'g G · ' + (ex.est ? "~" : "") + Math.round(ex.kcal) + ' kcal' + (ex.gramas ? ' · ~' + Math.round(ex.gramas) + ' g' : '') + '</span>' +
        '</div>' +
        '<button type="button" class="icon-btn dim" data-dact="extra-del" data-id="' + esc(ex.id) + '" aria-label="Remover ' + esc(ex.nome) + '">' + A.icon("lixeira", { size: 16 }) + '</button>' +
      '</div>';
    }).join("") : '<p class="fs-sm txt-muted m-0">Nenhum extra registrado hoje.</p>';

    var freeText = freeWeek
      ? 'Usada em ' + A.cap(A.fmtDate(freeWeek.data, { weekday: "short", day: "2-digit", month: "2-digit" })) + ' · volta segunda'
      : 'Disponível nesta semana (1x/semana)';

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left"><h1 class="view-title">Dieta</h1></div>' +
        '<button type="button" class="btn sm secondary" data-dact="metas-sheet" aria-label="Metas e preferências">' + A.icon("config", { size: 16 }) + ' Metas</button>' +
      '</div>' +

      '<section class="card full">' +
        '<div class="row-between mb-3">' +
          '<strong class="fs-sm txt-muted">Hoje</strong>' +
          '<div class="segmented" style="max-width:210px" role="radiogroup" aria-label="Número de refeições">' +
            '<button type="button" role="radio" aria-checked="' + (modo === "4" ? "true" : "false") + '" data-dact="set-modo" data-v="4">4 refeições</button>' +
            '<button type="button" role="radio" aria-checked="' + (modo === "3" ? "true" : "false") + '" data-dact="set-modo" data-v="3">3 refeições</button>' +
          '</div>' +
        '</div>' +
        '<div class="diet-hero">' +
          '<div class="stack" style="align-items:center;gap:6px">' +
            K.ring(tot.kcal, Math.max(1, metas.kcal), { size: 148, stroke: 14, color: "var(--c-kcal)", label: A.fmtNum(tot.kcal, 0), sub: "de " + A.fmtNum(metas.kcal, 0) + " kcal", animate: false }) +
            '<span class="fs-xs txt-muted num">' + esc(kcalSub) + (tot.est ? ' <span class="tag estim">estim.</span>' : '') + '</span>' +
          '</div>' +
          '<div class="stack-lg">' +
            macroBar("Proteína", tot.p, metas.p, "var(--c-prot)") +
            macroBar("Carboidrato", tot.c, metas.c, "var(--c-carb)") +
            macroBar("Gordura", tot.g, metas.g, "var(--c-fat)") +
          '</div>' +
        '</div>' +
        '<div class="water-box">' +
          '<div class="row-between">' +
            '<span class="row" style="gap:6px"><span class="water-drop" id="water-drop" style="color:var(--c-agua)">' + A.icon("agua", { size: 18 }) + '</span><strong class="fs-sm">Água</strong><span class="fs-sm txt-muted num">' + A.fmtL(tot.agua) + ' / ' + A.fmtL(metas.agua) + '</span></span>' +
            '<div class="row" style="gap:4px">' +
              '<button type="button" class="btn sm secondary" id="btn-agua-250" data-dact="agua" data-ml="250">+250</button>' +
              '<button type="button" class="btn sm secondary" data-dact="agua" data-ml="500">+500</button>' +
              '<button type="button" class="btn sm ghost-muted" data-dact="agua-undo" aria-label="Desfazer última água"' + (dt.agua.log.length ? '' : ' disabled') + '>' + A.icon("minus", { size: 15 }) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="water-track">' + marks.join("") + '<div class="water-fill" style="width:' + aguaPct + '%"></div></div>' +
        '</div>' +
      '</section>' +

      mealsHtml +

      '<section class="card">' +
        '<div class="card-head"><h2>Extras do dia</h2><button type="button" class="btn sm secondary" data-dact="add-food" data-meal="">' + A.icon("plus", { size: 14 }) + ' Adicionar</button></div>' +
        '<div class="list-clean">' + extrasHtml + '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Refeição livre</h2>' + A.icon("estrela", { size: 18 }) + '</div>' +
        '<p class="fs-sm txt-muted mt-0 mb-3">' + esc(freeText) + '</p>' +
        (!freeWeek
          ? '<button type="button" class="btn secondary block" data-dact="free-meal">' + A.icon("estrela", { size: 16 }) + ' Usar refeição livre</button>'
          : '<span class="tag dieta">Sem culpa · sem compensar amanhã</span>') +
      '</section>' +

      '<section class="card full">' +
        '<div class="row-between">' +
          '<div class="stack-sm"><strong class="fs-md">Cozinha, Despensa & Compras</strong><span class="fs-xs txt-dim">Frigobar, Air Fryer + Cooktop e gastos em MXN</span></div>' +
          '<button type="button" class="btn sm primary" data-dact="open-cozinha">Abrir ' + A.icon("chevron_dir", { size: 16 }) + '</button>' +
        '</div>' +
      '</section>';

    var b250 = view.querySelector("#btn-agua-250");
    if (b250) A.bindLongPress(b250, openCustomWaterSheet, 500);
  }

  function openCustomWaterSheet() {
    A.openSheet({
      title: "Adicionar água",
      html: '<div class="field"><label class="field-label" for="w-custom">Quantidade (ml)</label><input type="text" inputmode="numeric" class="input num" id="w-custom" placeholder="Ex.: 350"></div><button type="button" class="btn primary block" id="w-custom-ok">Adicionar</button>',
      onMount: function (body) {
        body.querySelector("#w-custom-ok").addEventListener("click", function () {
          var v = Math.round(A.parseNum(body.querySelector("#w-custom").value) || 0);
          if (v <= 0 || v > 5000) { A.toast("Informe um valor entre 1 e 5000 ml"); return; }
          addWater(v); A.closeSheet();
        });
      }
    });
  }

  function addWater(ml) {
    var dt = A.ensureDiaDieta(A.today());
    dt.agua.ml += ml;
    dt.agua.log.push(ml);
    A.save(); A.render(false);
    var drop = document.getElementById("water-drop");
    if (drop) { drop.classList.remove("pop"); void drop.offsetWidth; drop.classList.add("pop"); }
    A.toast("+" + ml + " ml de água", "Desfazer", function () {
      var last = dt.agua.log.pop();
      if (last) dt.agua.ml = Math.max(0, dt.agua.ml - last);
      A.save(); A.render(false);
    });
  }

  function switchMealMode(newModo) {
    var t = A.today(), dt = A.ensureDiaDieta(t);
    if (dt.modo === newModo) return;
    if (dt.modo === "4" && newModo === "3") {
      var lanche = dt.refeicoes.lanche;
      if (lanche && lanche.feita && !lanche.livre) {
        var ops = A.mealOptions("lanche");
        var op = ops.filter(function (o) { return o.id === lanche.opcaoId; })[0] || ops[0];
        if (op) {
          var mm = A.optionMacros(op, 1);
          dt.extras.push({
            id: A.uid("x_"), foodId: null, nome: "Lanche (feito antes da troca)", estado: null,
            gramas: null, unidades: null, porcoes: 1, est: true,
            kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, refeicao: "lanche"
          });
          A.toast("Lanche movido para Extras para manter o total");
        }
        lanche.feita = false;
      }
    }
    dt.modo = newModo;
    A.save(); A.render(false);
  }

  function openSwapOptionSheet(mealId) {
    var t = A.today(), dt = A.ensureDiaDieta(t), esc = A.esc;
    var ops = A.mealOptions(mealId);
    var cur = (dt.refeicoes[mealId] || {}).opcaoId || (ops[0] && ops[0].id);
    var mult = A.mealMultiplier(mealId, dt.modo);
    var curOp = ops.filter(function (o) { return o.id === cur; })[0] || ops[0];
    var curP = curOp ? A.optionMacros(curOp, mult).p : 0;

    var sorted = ops.slice().sort(function (a, b) {
      var da = Math.abs(A.optionMacros(a, mult).p - curP);
      var db = Math.abs(A.optionMacros(b, mult).p - curP);
      return da - db;
    });

    A.openSheet({
      title: "Trocar opção",
      html: '<div class="stack">' + sorted.map(function (o) {
        var mm = A.optionMacros(o, mult);
        var equiv = Math.abs(mm.p - curP) <= 10;
        var active = o.id === cur;
        return '<button type="button" class="card" style="text-align:left;cursor:pointer;border-color:' + (active ? "var(--c-dieta)" : "var(--border)") + '" data-op="' + esc(o.id) + '">' +
          '<div class="row-between"><strong class="fs-md">' + esc(o.nome) + '</strong>' + (equiv ? '<span class="tag dieta">proteína equivalente</span>' : '') + '</div>' +
          '<span class="fs-xs txt-muted num mt-1" style="display:block">~' + mm.p + ' g P · ~' + mm.c + ' g C · ~' + mm.g + ' g G · ~' + A.fmtNum(mm.kcal, 0) + ' kcal <span class="tag estim">estim.</span></span>' +
        '</button>';
      }).join("") + '</div>',
      onMount: function (body) {
        body.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-op]"); if (!b) return;
          if (!dt.refeicoes[mealId]) dt.refeicoes[mealId] = {};
          dt.refeicoes[mealId].opcaoId = b.dataset.op;
          A.save(); A.closeSheet(); A.toast("Opção atualizada"); A.render(false);
        });
      }
    });
  }

  function openFreeMealSheet() {
    var t = A.today(), dt = A.ensureDiaDieta(t), esc = A.esc;
    var meals = A.DIET_DATA().modos[dt.modo] || [];
    A.openSheet({
      title: "Refeição livre (1x/semana)",
      html: '<p class="fs-sm txt-muted m-0">Escolha qual refeição de hoje será livre. Sem culpa e sem compensar amanhã.</p>' +
        '<div class="stack mt-2">' + meals.map(function (m) {
          return '<button type="button" class="btn secondary block" data-fm="' + esc(m.id) + '">' + A.icon("estrela", { size: 16 }) + ' ' + esc(m.nome) + ' (' + esc(m.hora) + ')</button>';
        }).join("") + '</div>',
      onMount: function (body) {
        body.addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-fm]"); if (!b) return;
          var mid = b.dataset.fm;
          dt.livre = mid;
          dt.refeicoes[mid] = { feita: true, opcaoId: null, hora: A.parts().hm, livre: true, kcalEst: "" };
          A.save(); A.closeSheet(); A.toast("Aproveite. Sem compensar amanhã."); A.render(false);
        });
      }
    });
  }

  function openMetasSheet() {
    var metas = A.getMetas(), esc = A.esc;
    var draft = { kcal: metas.kcal, p: metas.p, c: metas.c, g: metas.g, agua: metas.agua, modoPadrao: A.S.config.dieta.modoPadrao, whey: !!A.S.config.dieta.whey };
    function row(k, label, step, suffix) {
      var dot = metas.overridden[k] ? ' <span class="override-dot" title="Diferente do data.js"></span>' : '';
      return '<div class="row-between"><span class="fs-sm fw-semi">' + esc(label) + dot + '</span>' +
        '<div class="stepper"><button type="button" data-ms="' + k + '" data-d="-' + step + '" aria-label="Diminuir ' + esc(label) + '">' + A.icon("minus", { size: 16 }) + '</button><span class="step-val num" id="mv-' + k + '">' + A.fmtNum(draft[k], 0) + (suffix || '') + '</span><button type="button" data-ms="' + k + '" data-d="' + step + '" aria-label="Aumentar ' + esc(label) + '">' + A.icon("plus", { size: 16 }) + '</button></div></div>';
    }
    A.openSheet({
      title: "Metas e preferências",
      html:
        row("kcal", "Calorias (kcal)", 50, "") +
        row("p", "Proteína (g)", 5, " g") +
        row("c", "Carboidrato (g)", 5, " g") +
        row("g", "Gordura (g)", 2, " g") +
        row("agua", "Água (ml)", 250, " ml") +
        '<div class="row-between"><span class="fs-sm fw-semi">Modo padrão</span><div class="segmented" style="max-width:160px"><button type="button" id="mp-4" aria-checked="' + (draft.modoPadrao === "4" ? "true" : "false") + '">4 ref.</button><button type="button" id="mp-3" aria-checked="' + (draft.modoPadrao === "3" ? "true" : "false") + '">3 ref.</button></div></div>' +
        '<div class="switch-row"><div><strong class="fs-sm">Tenho whey</strong><span class="fs-xs txt-dim" style="display:block">Mostra opções com whey na lista</span></div><button type="button" class="switch" role="switch" id="m-whey" aria-checked="' + (draft.whey ? "true" : "false") + '" aria-label="Tenho whey"></button></div>' +
        '<button type="button" class="btn primary block" id="m-save">Salvar metas</button>' +
        '<button type="button" class="btn ghost block" id="m-reset">Usar valor do RITMO</button>' +
        '<p class="fs-xs txt-dim m-0" style="text-align:center">Referência provisória até chegar o plano em PDF.</p>',
      onMount: function (body) {
        body.addEventListener("click", function (ev) {
          var sb = ev.target.closest("[data-ms]"); if (!sb) return;
          var k = sb.dataset.ms;
          draft[k] = Math.max(k === "kcal" ? 1000 : k === "agua" ? 500 : 20, draft[k] + +sb.dataset.d);
          var sfx = k === "kcal" ? "" : k === "agua" ? " ml" : " g";
          body.querySelector("#mv-" + k).textContent = A.fmtNum(draft[k], 0) + sfx;
        });
        body.querySelector("#mp-4").addEventListener("click", function () { draft.modoPadrao = "4"; body.querySelector("#mp-4").setAttribute("aria-checked", "true"); body.querySelector("#mp-3").setAttribute("aria-checked", "false"); });
        body.querySelector("#mp-3").addEventListener("click", function () { draft.modoPadrao = "3"; body.querySelector("#mp-3").setAttribute("aria-checked", "true"); body.querySelector("#mp-4").setAttribute("aria-checked", "false"); });
        body.querySelector("#m-whey").addEventListener("click", function (ev) { draft.whey = !draft.whey; ev.currentTarget.setAttribute("aria-checked", draft.whey ? "true" : "false"); });
        body.querySelector("#m-save").addEventListener("click", function () {
          A.S.config.metas = { kcal: draft.kcal, p: draft.p, c: draft.c, g: draft.g, agua: draft.agua };
          A.S.config.dieta.modoPadrao = draft.modoPadrao;
          A.S.config.dieta.whey = draft.whey;
          A.S.config.dieta.aguaMeta = draft.agua;
          A.save(); A.closeSheet(); A.toast("Metas salvas"); A.render(false);
        });
        body.querySelector("#m-reset").addEventListener("click", function () {
          A.S.config.metas = null;
          A.S.config.dieta.aguaMeta = A.D().metas.agua || A.DIET_DATA().aguaMeta || 3000;
          A.save(); A.closeSheet(); A.toast("Metas restauradas do RITMO"); A.render(false);
        });
      }
    });
  }

  // ---------- Adicionar alimento sem balança ----------
  function openAddFoodSheet(mealId) {
    var esc = A.esc;
    var catFilter = "todos";
    var q = "";
    var selectedFood = null;
    var state = { mode: "pkg", estado: "cozido", pkgG: 1000, pkgParts: 5, portions: 1, unQty: 1, catG: 150, markEst: true };

    A.openSheet({
      title: "Adicionar alimento",
      html: '<div id="af-step"></div>',
      onMount: function (body) {
        var stepEl = body.querySelector("#af-step");
        function renderList() {
          var qn = A.norm(q);
          var list = A.allFoods().filter(function (f) {
            if (catFilter !== "todos" && f.cat !== catFilter) return false;
            if (qn && A.norm(f.nome).indexOf(qn) < 0) return false;
            return true;
          });
          var cats = [["todos", "Todos"], ["proteina", "Proteínas"], ["carbo", "Carboidratos"], ["fruta", "Frutas"], ["gordura", "Gorduras"], ["outros", "Outros"]];
          stepEl.innerHTML =
            '<div class="search-wrap">' + A.icon("busca", { size: 18 }) + '<input type="search" class="input" id="af-q" placeholder="Buscar alimento..." value="' + esc(q) + '"></div>' +
            '<div class="chip-scroll mt-2">' + cats.map(function (c) { return '<button type="button" class="chip' + (catFilter === c[0] ? " on" : "") + '" data-afc="' + c[0] + '">' + esc(c[1]) + '</button>'; }).join("") + '</div>' +
            '<div class="list-clean mt-2">' + (list.map(function (f) {
              var hint = f.unidade ? f.unidade.label : (f.per100 && f.per100.cozido ? "100 g cozido" : "100 g");
              return '<button type="button" class="list-row-tap" data-aff="' + esc(f.id) + '">' +
                '<div class="stack-sm grow"><strong class="fs-md">' + esc(f.nome) + '</strong><span class="fs-xs txt-dim">' + esc(hint) + '</span></div>' +
                (f.est !== false ? '<span class="tag estim">estim.</span>' : '') +
              '</button>';
            }).join("") || '<p class="fs-sm txt-muted">Nada encontrado.</p>') + '</div>' +
            '<button type="button" class="btn secondary block mt-3" id="af-new">' + A.icon("plus", { size: 16 }) + ' Criar alimento (do rótulo)</button>';

          var qi = stepEl.querySelector("#af-q");
          if (qi) { qi.focus(); qi.addEventListener("input", function () { q = qi.value; renderList(); }); }
          stepEl.querySelectorAll("[data-afc]").forEach(function (b) { b.addEventListener("click", function () { catFilter = b.dataset.afc; renderList(); }); });
          stepEl.querySelectorAll("[data-aff]").forEach(function (b) {
            b.addEventListener("click", function () {
              selectedFood = A.foodById(b.dataset.aff);
              if (selectedFood.unidade) state.mode = "un";
              else state.mode = "pkg";
              state.estado = (selectedFood.per100 && selectedFood.per100.cru) ? "cru" : "cozido";
              renderCalc();
            });
          });
          stepEl.querySelector("#af-new").addEventListener("click", renderCreateFood);
        }

        function calcCurrent() {
          if (!selectedFood) return { kcal: 0, p: 0, c: 0, g: 0, gramas: 0 };
          if (state.mode === "un" && selectedFood.unidade) return A.calcFoodMacros(selectedFood, state.unQty, "un", state.estado);
          if (state.mode === "pkg") {
            var perPortion = (state.pkgG || 0) / Math.max(1, state.pkgParts || 1);
            return A.calcFoodMacros(selectedFood, perPortion * state.portions, "g", state.estado);
          }
          return A.calcFoodMacros(selectedFood, state.catG, "g", state.estado);
        }

        function renderCalc() {
          var f = selectedFood, hasBoth = f.per100 && f.per100.cru && f.per100.cozido;
          var perP = Math.round((state.pkgG || 0) / Math.max(1, state.pkgParts || 1));
          var mm = calcCurrent();
          stepEl.innerHTML =
            '<div class="row-between"><button type="button" class="btn sm ghost-muted" id="af-back">‹ Voltar</button><strong class="fs-md truncate">' + esc(f.nome) + '</strong></div>' +
            (hasBoth
              ? '<div class="segmented mt-2"><button type="button" id="af-cru" aria-checked="' + (state.estado === "cru" ? "true" : "false") + '">Cru</button><button type="button" id="af-coz" aria-checked="' + (state.estado === "cozido" ? "true" : "false") + '">Cozido</button></div>'
              : '') +
            '<div class="segmented mt-2">' +
              (f.unidade ? '<button type="button" data-afm="un" aria-checked="' + (state.mode === "un" ? "true" : "false") + '">Por unidade</button>' : '') +
              '<button type="button" data-afm="pkg" aria-checked="' + (state.mode === "pkg" ? "true" : "false") + '">Por embalagem</button>' +
              '<button type="button" data-afm="cat" aria-checked="' + (state.mode === "cat" ? "true" : "false") + '">Gramas</button>' +
            '</div>' +
            '<div id="af-inputs" class="stack mt-3">' +
              (state.mode === "un"
                ? '<div class="row-between"><span class="fs-sm">' + esc(f.unidade.label || "Unidades") + '</span><div class="stepper"><button type="button" id="af-um" aria-label="Diminuir unidades">' + A.icon("minus", { size: 16 }) + '</button><span class="step-val num" id="af-uv">' + state.unQty + '</span><button type="button" id="af-up" aria-label="Aumentar unidades">' + A.icon("plus", { size: 16 }) + '</button></div></div>'
                : state.mode === "pkg"
                  ? '<div class="grid-2">' +
                      '<div class="field"><label class="field-label" for="af-pkgg">Embalagem (g)</label><input type="text" inputmode="numeric" class="input num" id="af-pkgg" value="' + state.pkgG + '"></div>' +
                      '<div class="field"><label class="field-label" for="af-pkgp">Porções iguais</label><input type="text" inputmode="numeric" class="input num" id="af-pkgp" value="' + state.pkgParts + '"></div>' +
                    '</div>' +
                    '<p class="fs-xs txt-muted m-0 num" id="af-per-p">→ ~' + perP + ' g ' + esc(state.estado) + ' por porção</p>' +
                    '<div class="row-between"><span class="fs-sm">Vou comer</span><div class="stepper"><button type="button" id="af-pm" aria-label="Diminuir porções">' + A.icon("minus", { size: 16 }) + '</button><span class="step-val num" id="af-pv">' + state.portions + '</span><button type="button" id="af-pp" aria-label="Aumentar porções">' + A.icon("plus", { size: 16 }) + '</button></div></div>'
                  : '<div class="field"><label class="field-label" for="af-catg">Quantidade (g / ml)</label><input type="text" inputmode="numeric" class="input num" id="af-catg" value="' + state.catG + '"></div>') +
            '</div>' +
            '<div class="card mt-3" style="background:var(--elev)"><div class="row-between"><span class="fs-sm num fw-semi" id="af-prev-txt"></span><span class="tag estim">estim.</span></div></div>' +
            '<label class="row mt-2" style="gap:8px;cursor:pointer"><input type="checkbox" id="af-est"' + (state.markEst ? " checked" : "") + '><span class="fs-xs txt-muted">Marcar como estimativa (sem balança)</span></label>' +
            '<button type="button" class="btn primary block mt-3" id="af-confirm">Adicionar</button>';

          function updPrev() {
            var m = calcCurrent();
            var pt = stepEl.querySelector("#af-prev-txt");
            if (pt) pt.textContent = "≈ " + Math.round(m.p) + " g P · " + Math.round(m.c) + " g C · " + Math.round(m.g) + " g G · ~" + Math.round(m.kcal) + " kcal";
            var pp = stepEl.querySelector("#af-per-p");
            if (pp) pp.textContent = "→ ~" + Math.round((state.pkgG || 0) / Math.max(1, state.pkgParts || 1)) + " g " + state.estado + " por porção";
          }
          updPrev();
          stepEl.querySelector("#af-back").addEventListener("click", renderList);
          if (hasBoth) {
            stepEl.querySelector("#af-cru").addEventListener("click", function () { state.estado = "cru"; renderCalc(); });
            stepEl.querySelector("#af-coz").addEventListener("click", function () { state.estado = "cozido"; renderCalc(); });
          }
          stepEl.querySelectorAll("[data-afm]").forEach(function (b) { b.addEventListener("click", function () { state.mode = b.dataset.afm; renderCalc(); }); });
          if (state.mode === "un") {
            stepEl.querySelector("#af-um").addEventListener("click", function () { state.unQty = Math.max(0.5, state.unQty - 0.5); stepEl.querySelector("#af-uv").textContent = state.unQty; updPrev(); });
            stepEl.querySelector("#af-up").addEventListener("click", function () { state.unQty += 0.5; stepEl.querySelector("#af-uv").textContent = state.unQty; updPrev(); });
          } else if (state.mode === "pkg") {
            stepEl.querySelector("#af-pkgg").addEventListener("input", function (ev) { state.pkgG = A.parseNum(ev.target.value) || 0; updPrev(); });
            stepEl.querySelector("#af-pkgp").addEventListener("input", function (ev) { state.pkgParts = Math.max(1, A.parseNum(ev.target.value) || 1); updPrev(); });
            stepEl.querySelector("#af-pm").addEventListener("click", function () { state.portions = Math.max(0.5, state.portions - 0.5); stepEl.querySelector("#af-pv").textContent = state.portions; updPrev(); });
            stepEl.querySelector("#af-pp").addEventListener("click", function () { state.portions += 0.5; stepEl.querySelector("#af-pv").textContent = state.portions; updPrev(); });
          } else {
            stepEl.querySelector("#af-catg").addEventListener("input", function (ev) { state.catG = A.parseNum(ev.target.value) || 0; updPrev(); });
          }
          stepEl.querySelector("#af-est").addEventListener("change", function (ev) { state.markEst = ev.target.checked; });
          stepEl.querySelector("#af-confirm").addEventListener("click", function () {
            var m = calcCurrent();
            var dt = A.ensureDiaDieta(A.today());
            dt.extras.push({
              id: A.uid("x_"), foodId: f.id, nome: f.nome, estado: state.estado,
              gramas: Math.round(m.gramas || 0), unidades: state.mode === "un" ? state.unQty : null,
              porcoes: state.mode === "pkg" ? state.portions : 1, est: state.markEst || f.est !== false,
              kcal: Math.round(m.kcal), p: A.round1(m.p), c: A.round1(m.c), g: A.round1(m.g),
              refeicao: mealId || null
            });
            A.save(); A.closeSheet(); A.toast(f.nome + " adicionado"); A.render(false);
          });
        }

        function renderCreateFood() {
          stepEl.innerHTML =
            '<button type="button" class="btn sm ghost-muted mb-2" id="cf-back">‹ Voltar</button>' +
            '<div class="field"><label class="field-label" for="cf-nome">Nome do alimento *</label><input type="text" class="input" id="cf-nome" placeholder="Ex.: Tortilla integral marca X"></div>' +
            '<div class="grid-2 mt-2">' +
              '<div class="field"><label class="field-label" for="cf-g">Peso da porção (g)</label><input type="text" inputmode="numeric" class="input num" id="cf-g" value="100"></div>' +
              '<div class="field"><label class="field-label" for="cf-kcal">kcal</label><input type="text" inputmode="numeric" class="input num" id="cf-kcal" placeholder="0"></div>' +
            '</div>' +
            '<div class="grid-3 mt-2" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' +
              '<div class="field"><label class="field-label" for="cf-p">P (g)</label><input type="text" inputmode="decimal" class="input num" id="cf-p" placeholder="0"></div>' +
              '<div class="field"><label class="field-label" for="cf-c">C (g)</label><input type="text" inputmode="decimal" class="input num" id="cf-c" placeholder="0"></div>' +
              '<div class="field"><label class="field-label" for="cf-gr">G (g)</label><input type="text" inputmode="decimal" class="input num" id="cf-gr" placeholder="0"></div>' +
            '</div>' +
            '<button type="button" class="btn primary block mt-3" id="cf-save">Salvar e usar</button>';
          stepEl.querySelector("#cf-back").addEventListener("click", renderList);
          stepEl.querySelector("#cf-save").addEventListener("click", function () {
            var nome = stepEl.querySelector("#cf-nome").value.trim();
            if (!nome) { A.toast("Dê um nome ao alimento"); return; }
            var peso = A.parseNum(stepEl.querySelector("#cf-g").value) || 100;
            var obj = {
              id: A.uid("a_"), nome: nome, cat: "outros", est: false,
              unidade: {
                g: peso, label: "1 porção (" + peso + " g)",
                kcal: A.parseNum(stepEl.querySelector("#cf-kcal").value) || 0,
                p: A.parseNum(stepEl.querySelector("#cf-p").value) || 0,
                c: A.parseNum(stepEl.querySelector("#cf-c").value) || 0,
                g_: A.parseNum(stepEl.querySelector("#cf-gr").value) || 0
              },
              per100: null
            };
            A.S.alimentos.push(obj); A.save();
            selectedFood = obj; state.mode = "un"; state.markEst = false;
            renderCalc();
          });
        }

        renderList();
      }
    });
  }

  // ---------- #dieta/cozinha ----------
  function renderCozinha(view) {
    var esc = A.esc;
    var content = cozinhaTab === "despensa" ? htmlDespensa() : (cozinhaTab === "preparo" ? htmlPreparo() : htmlCompras());
    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left">' +
          '<button type="button" class="back-btn" data-dact="go-dieta" aria-label="Voltar para Dieta">' + A.icon("chevron_dir", { size: 20 }) + '</button>' +
          '<h1 class="view-title">Cozinha</h1>' +
        '</div>' +
        '<button type="button" class="btn sm secondary" data-dact="copy-kitchen">' + A.icon("copiar", { size: 15 }) + ' Resumo</button>' +
      '</div>' +
      '<div class="full"><div class="segmented" role="radiogroup" aria-label="Seção da cozinha">' +
        '<button type="button" role="radio" aria-checked="' + (cozinhaTab === "despensa" ? "true" : "false") + '" data-dact="coz-tab" data-v="despensa">Despensa</button>' +
        '<button type="button" role="radio" aria-checked="' + (cozinhaTab === "preparo" ? "true" : "false") + '" data-dact="coz-tab" data-v="preparo">Preparo</button>' +
        '<button type="button" role="radio" aria-checked="' + (cozinhaTab === "compras" ? "true" : "false") + '" data-dact="coz-tab" data-v="compras">Compras</button>' +
      '</div></div>' +
      content;
  }

  function ageLabel(iso) {
    if (!iso) return "";
    var diff = A.diffDays(iso, A.today());
    if (diff === 0) return "feito hoje";
    if (diff === 1) return "feito ontem";
    if (diff > 1) return "feito há " + diff + " dias";
    return A.fmtShortDM(iso);
  }

  function htmlDespensa() {
    var t = A.today(), tom = A.addDays(t, 1), esc = A.esc;
    var items = A.S.despensa || [];
    var soon = items.filter(function (x) { return x.usarAte && x.usarAte <= tom; });
    var frigo = items.filter(function (x) { return x.local === "frigobar" && (!x.usarAte || x.usarAte > tom); });
    var arm = items.filter(function (x) { return x.local === "armario" && (!x.usarAte || x.usarAte > tom); });
    var cong = items.filter(function (x) { return x.local === "congelador" && (!x.usarAte || x.usarAte > tom); });

    function row(x) {
      var past = x.usarAte && x.usarAte < t;
      var isSoon = x.usarAte && x.usarAte <= tom && !past;
      var meta = [
        x.qtd + " " + (x.unidade || "porções"),
        x.preparo ? ageLabel(x.preparo) : (x.compra ? "comprado " + A.fmtShortDM(x.compra) : ""),
        x.usarAte ? (past ? "Passou de " + A.fmtShortDM(x.usarAte) + " · conferir" : "até " + (x.usarAte === t ? "hoje" : x.usarAte === tom ? "amanhã" : A.fmtShortDM(x.usarAte))) : ""
      ].filter(Boolean).join(" · ");
      return '<div class="pantry-item' + (past ? " past" : isSoon ? " soon" : "") + '">' +
        '<div class="row grow" style="min-width:0;gap:10px">' +
          ((past || isSoon) ? '<span class="pantry-dot' + (past ? " past" : "") + '" aria-hidden="true"></span>' : '') +
          '<div class="stack-sm grow" style="min-width:0"><strong class="fs-sm truncate">' + esc(x.item) + '</strong><span class="fs-xs txt-muted num">' + esc(meta) + '</span></div>' +
        '</div>' +
        '<div class="row" style="gap:4px">' +
          '<button type="button" class="btn sm secondary" data-dact="pantry-dec" data-id="' + esc(x.id) + '" aria-label="Baixar 1 de ' + esc(x.item) + '">−1</button>' +
          '<button type="button" class="icon-btn dim" data-dact="pantry-edit" data-id="' + esc(x.id) + '" aria-label="Editar">' + A.icon("mais", { size: 18 }) + '</button>' +
        '</div>' +
      '</div>';
    }

    function sec(title, arr) {
      if (!arr.length) return "";
      return '<section class="card full"><div class="card-head"><h2>' + esc(title) + '</h2><span class="fs-xs txt-dim num">' + arr.length + '</span></div><div class="stack">' + arr.map(row).join("") + '</div></section>';
    }

    return (items.length ? sec("Usar primeiro", soon) + sec("Frigobar", frigo) + sec("Armário", arm) + sec("Congelador", cong)
      : '<section class="card full"><div class="empty-state">' + A.icon("geladeira", { size: 36 }) + '<strong>Despensa vazia</strong><span>Adicione o que preparou ou comprou para acompanhar prazos.</span></div></section>') +
      '<div class="full"><button type="button" class="btn primary block" data-dact="pantry-add">' + A.icon("plus", { size: 18 }) + ' Adicionar item</button></div>';
  }

  function openPantrySheet(existing) {
    var esc = A.esc, t = A.today();
    A.openSheet({
      title: existing ? "Editar item" : "Adicionar à despensa",
      html:
        '<div class="field"><label class="field-label" for="pt-nome">Item *</label><input type="text" class="input" id="pt-nome" value="' + esc(existing ? existing.item : "") + '" placeholder="Ex.: Frango air fryer"></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label" for="pt-qtd">Quantidade</label><input type="text" inputmode="decimal" class="input num" id="pt-qtd" value="' + esc(existing ? existing.qtd : 4) + '"></div>' +
          '<div class="field"><label class="field-label" for="pt-un">Unidade</label><input type="text" class="input" id="pt-un" value="' + esc(existing ? (existing.unidade || "porções") : "porções") + '"></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="pt-loc">Local</label><select class="input" id="pt-loc">' +
          '<option value="frigobar"' + (!existing || existing.local === "frigobar" ? " selected" : "") + '>Frigobar</option>' +
          '<option value="armario"' + (existing && existing.local === "armario" ? " selected" : "") + '>Armário</option>' +
          '<option value="congelador"' + (existing && existing.local === "congelador" ? " selected" : "") + '>Congelador</option>' +
        '</select></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label" for="pt-prep">Data preparo</label><input type="date" class="input num" id="pt-prep" value="' + esc(existing && existing.preparo ? existing.preparo : t) + '"></div>' +
          '<div class="field"><label class="field-label" for="pt-ate">Usar até</label><input type="date" class="input num" id="pt-ate" value="' + esc(existing && existing.usarAte ? existing.usarAte : A.addDays(t, 2)) + '"></div>' +
        '</div>' +
        '<div class="row-wrap"><button type="button" class="chip" id="pt-d2">Cozido (+2 dias)</button><button type="button" class="chip" id="pt-d3">+3 dias</button><button type="button" class="chip" id="pt-clr">Sem prazo</button></div>' +
        '<button type="button" class="btn primary block" id="pt-save">Salvar</button>' +
        (existing ? '<button type="button" class="btn danger block" id="pt-del">Remover item</button>' : ''),
      onMount: function (body) {
        body.querySelector("#pt-d2").addEventListener("click", function () { body.querySelector("#pt-ate").value = A.addDays(body.querySelector("#pt-prep").value || t, 2); });
        body.querySelector("#pt-d3").addEventListener("click", function () { body.querySelector("#pt-ate").value = A.addDays(body.querySelector("#pt-prep").value || t, 3); });
        body.querySelector("#pt-clr").addEventListener("click", function () { body.querySelector("#pt-ate").value = ""; });
        body.querySelector("#pt-save").addEventListener("click", function () {
          var nome = body.querySelector("#pt-nome").value.trim();
          if (!nome) { A.toast("Informe o nome do item"); return; }
          var obj = existing || { id: A.uid("d_"), foodId: "" };
          obj.item = nome;
          obj.qtd = Math.max(0.5, A.parseNum(body.querySelector("#pt-qtd").value) || 1);
          obj.unidade = body.querySelector("#pt-un").value.trim() || "porções";
          obj.local = body.querySelector("#pt-loc").value;
          obj.preparo = body.querySelector("#pt-prep").value || null;
          obj.usarAte = body.querySelector("#pt-ate").value || null;
          if (!existing) A.S.despensa.push(obj);
          A.save(); A.closeSheet(); A.toast(existing ? "Item atualizado" : "Adicionado à despensa"); A.render(false);
        });
        if (existing) {
          body.querySelector("#pt-del").addEventListener("click", function () {
            A.S.despensa = A.S.despensa.filter(function (x) { return x.id !== existing.id; });
            A.save(); A.closeSheet(); A.toast("Item removido"); A.render(false);
          });
        }
      }
    });
  }

  function htmlPreparo() {
    var draft = ensurePrepDraft(), esc = A.esc;
    var afTotal = draft.airfryer.reduce(function (a, s) { return a + s.min; }, 0);
    var ckTotal = draft.cooktop.reduce(function (a, s) { return a + s.min; }, 0);
    var maxMin = Math.max(afTotal, ckTotal);

    function colHtml(lane, title, ic) {
      var pt = prepTimers[lane];
      var steps = draft[lane].map(function (st, idx) {
        var active = idx === pt.stepIdx && !pt.done[idx];
        var done = !!pt.done[idx];
        return '<div class="prep-step' + (active ? " active" : "") + (done ? " done" : "") + '">' +
          '<div class="stack-sm grow" style="min-width:0"><strong class="fs-sm truncate">' + (idx + 1) + '. ' + esc(st.nome) + '</strong><span class="fs-xs txt-dim num">' + st.min + ' min · ' + st.porcoes + ' porções</span></div>' +
          '<button type="button" class="icon-btn dim" data-dact="prep-edit-step" data-lane="' + lane + '" data-i="' + idx + '" aria-label="Editar passo">' + A.icon("editar", { size: 15 }) + '</button>' +
        '</div>';
      }).join("");
      var clock = pt.running ? Math.max(0, (pt.endAt - Date.now()) / 1000) : pt.leftSec;
      return '<div class="prep-col">' +
        '<div class="row-between"><span class="row" style="gap:6px">' + A.icon(ic, { size: 18 }) + '<strong class="fs-md">' + esc(title) + '</strong></span></div>' +
        steps +
        '<div class="row-between mt-1">' +
          '<strong class="fs-lg num" id="prep-clock-' + lane + '">' + A.mmss(clock) + '</strong>' +
          '<div class="row" style="gap:4px">' +
            '<button type="button" class="btn sm primary" data-dact="prep-toggle" data-lane="' + lane + '" aria-label="' + (pt.running ? "Pausar " : "Iniciar ") + esc(title) + '">' + A.icon(pt.running ? "pause" : "play", { size: 14 }) + '</button>' +
            '<button type="button" class="btn sm secondary" data-dact="prep-next" data-lane="' + lane + '" aria-label="Próximo passo">' + A.icon("check", { size: 14 }) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    return '<section class="card full">' +
      '<div class="row-between mb-3"><span class="fs-sm fw-semi">Preparar para</span><div class="segmented" style="max-width:170px"><button type="button" role="radio" aria-checked="' + (prepDays === 2 ? "true" : "false") + '" data-dact="prep-days" data-v="2">2 dias</button><button type="button" role="radio" aria-checked="' + (prepDays === 3 ? "true" : "false") + '" data-dact="prep-days" data-v="3">3 dias</button></div></div>' +
      '<div class="prep-grid">' + colHtml("airfryer", "Air Fryer", "airfryer") + colHtml("cooktop", "Cooktop", "cooktop") + '</div>' +
      '<p class="fs-sm txt-muted num mt-3 mb-1">Tempo total estimado: <strong>~' + maxMin + ' min</strong> + limpeza ' + draft.limpezaMin + ' min</p>' +
      (prepDays === 3 ? '<p class="fs-xs txt-dim m-0">Prazo: até 3 dias se couber refrigerado.</p>' : '') +
      '<p class="fs-xs txt-dim mt-1 mb-3">Inclua preparo e limpeza na agenda.</p>' +
      '<button type="button" class="btn primary block" data-dact="prep-store">' + A.icon("geladeira", { size: 18 }) + ' Guardar na despensa</button>' +
    '</section>';
  }

  function htmlCompras() {
    var t = A.today(), esc = A.esc;
    var d7 = 0, d30 = 0, noPrice = 0;
    A.S.compras.forEach(function (c) {
      var age = A.diffDays(c.data, t);
      if (c.valorMXN != null) {
        if (age >= 0 && age < 7) d7 += +c.valorMXN;
        if (age >= 0 && age < 30) d30 += +c.valorMXN;
      } else noPrice++;
    });

    var list = A.S.compras.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    if (comprasSemPrecoOnly) list = list.filter(function (c) { return c.valorMXN == null; });

    var rowsHtml = list.length ? list.map(function (c) {
      var cpp = c.valorMXN != null && c.porcoes > 0 ? A.fmtMXN(c.valorMXN / c.porcoes) + "/porção" : "";
      return '<div class="list-row">' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<strong class="fs-sm truncate">' + esc(c.item) + (c.qtd ? ' · ' + esc(c.qtd) + ' ' + esc(c.unidade || "") : '') + '</strong>' +
          '<span class="fs-xs txt-dim num">' + esc(A.fmtShortDM(c.data)) + (c.loja ? ' · ' + esc(c.loja) : '') + (c.reciboId ? ' · recibo #' + esc(c.reciboId) : '') + (c.porcoes ? ' · ' + esc(c.porcoes) + ' porções' : '') + '</span>' +
        '</div>' +
        '<div class="stack-sm" style="text-align:right;flex:none">' +
          (c.valorMXN != null ? '<strong class="fs-sm num">' + esc(A.fmtMXN(c.valorMXN)) + '</strong>' : '<span class="tag warn">sem preço</span>') +
          (cpp ? '<span class="fs-xs txt-muted num">' + esc(cpp) + '</span>' : '') +
        '</div>' +
      '</div>';
    }).join("") : '<p class="fs-sm txt-muted m-0">' + (comprasSemPrecoOnly ? "Nenhum item sem preço." : "Nenhuma compra registrada ainda.") + '</p>';

    return '<section class="card full">' +
      '<div class="grid-2">' +
        '<div class="metric-box"><strong class="num">' + esc(A.fmtMXN(d7)) + '</strong><span>Últimos 7 dias</span></div>' +
        '<div class="metric-box"><strong class="num">' + esc(A.fmtMXN(d30)) + '</strong><span>Últimos 30 dias</span></div>' +
      '</div>' +
      (noPrice ? '<div class="row-between mt-3"><span class="fs-xs txt-muted num">' + noPrice + (noPrice === 1 ? " compra sem preço" : " compras sem preço") + '</span><button type="button" class="inline-link" data-dact="comp-filter">' + (comprasSemPrecoOnly ? "Ver todas" : "Ver") + '</button></div>' : '') +
    '</section>' +
    '<section class="card full">' +
      '<div class="card-head"><h2>Histórico</h2></div>' +
      '<div class="list-clean">' + rowsHtml + '</div>' +
      '<div class="stack mt-3">' +
        '<button type="button" class="btn primary block" data-dact="comp-add">' + A.icon("carrinho", { size: 18 }) + ' Registrar compra</button>' +
        '<button type="button" class="btn secondary block" data-dact="copy-kitchen">' + A.icon("copiar", { size: 16 }) + ' Copiar resumo para o RITMO</button>' +
      '</div>' +
    '</section>';
  }

  function openCompraSheet() {
    var t = A.today(), esc = A.esc;
    var items = [{ item: "", qtd: "1", unidade: "kg", valor: "", porcoes: "" }];
    var allowDup = false;

    A.openSheet({
      title: "Registrar compra (MXN)",
      html:
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label" for="cp-data">Data</label><input type="date" class="input num" id="cp-data" value="' + t + '"></div>' +
          '<div class="field"><label class="field-label" for="cp-loja">Loja</label><input type="text" class="input" id="cp-loja" placeholder="Ex.: Chedraui"></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="cp-recibo">ID do recibo (opcional)</label><input type="text" class="input" id="cp-recibo" placeholder="Ex.: A1B2"></div>' +
        '<div id="cp-dup-warn" class="knee-banner" hidden>' + A.icon("alerta", { size: 18 }) + '<div class="stack-sm grow"><span id="cp-dup-msg"></span><button type="button" class="btn sm secondary" id="cp-dup-ok">Registrar mesmo assim</button></div></div>' +
        '<div id="cp-items" class="stack"></div>' +
        '<button type="button" class="btn sm secondary" id="cp-add-row">' + A.icon("plus", { size: 14 }) + ' Outro item</button>' +
        '<div class="switch-row"><strong class="fs-sm">Também colocar na despensa</strong><button type="button" class="switch" role="switch" id="cp-pantry" aria-checked="true" aria-label="Colocar na despensa"></button></div>' +
        '<button type="button" class="btn primary block" id="cp-save">Salvar compra</button>',
      onMount: function (body) {
        var putPantry = true;
        var box = body.querySelector("#cp-items");
        function drawItems() {
          box.innerHTML = items.map(function (it, i) {
            var v = A.parseNum(it.valor), po = A.parseNum(it.porcoes);
            var cpp = v != null && po > 0 ? A.fmtMXN(v / po) + "/porção" : "";
            return '<div class="card" style="background:var(--elev);padding:10px">' +
              '<div class="field"><input type="text" class="input" placeholder="Item (ex.: Pechuga de pollo)" value="' + esc(it.item) + '" data-ci="' + i + '" data-ck="item"></div>' +
              '<div class="grid-2 mt-2">' +
                '<input type="text" inputmode="decimal" class="input num" placeholder="Qtd" value="' + esc(it.qtd) + '" data-ci="' + i + '" data-ck="qtd">' +
                '<input type="text" class="input" placeholder="Un. (kg, pzas)" value="' + esc(it.unidade) + '" data-ci="' + i + '" data-ck="unidade">' +
              '</div>' +
              '<div class="grid-2 mt-2">' +
                '<input type="text" inputmode="decimal" class="input num" placeholder="Valor MXN" value="' + esc(it.valor) + '" data-ci="' + i + '" data-ck="valor">' +
                '<input type="text" inputmode="numeric" class="input num" placeholder="Porções" value="' + esc(it.porcoes) + '" data-ci="' + i + '" data-ck="porcoes">' +
              '</div>' +
              '<div class="row-between mt-1"><span class="fs-xs txt-muted num" data-cpp="' + i + '">' + esc(cpp) + '</span>' + (items.length > 1 ? '<button type="button" class="inline-link" style="color:var(--c-danger)" data-cdel="' + i + '">Remover</button>' : '') + '</div>' +
            '</div>';
          }).join("");
        }
        drawItems();
        box.addEventListener("input", function (ev) {
          var idx = ev.target.dataset.ci, k = ev.target.dataset.ck;
          if (idx == null || !k) return;
          items[+idx][k] = ev.target.value;
          var v = A.parseNum(items[+idx].valor), po = A.parseNum(items[+idx].porcoes);
          var cppEl = box.querySelector('[data-cpp="' + idx + '"]');
          if (cppEl) cppEl.textContent = v != null && po > 0 ? A.fmtMXN(v / po) + "/porção" : "";
        });
        box.addEventListener("click", function (ev) {
          var db = ev.target.closest("[data-cdel]"); if (!db) return;
          items.splice(+db.dataset.cdel, 1); drawItems();
        });
        body.querySelector("#cp-add-row").addEventListener("click", function () {
          items.push({ item: "", qtd: "1", unidade: "un", valor: "", porcoes: "" }); drawItems();
        });
        body.querySelector("#cp-pantry").addEventListener("click", function (ev) {
          putPantry = !putPantry; ev.currentTarget.setAttribute("aria-checked", putPantry ? "true" : "false");
        });
        body.querySelector("#cp-dup-ok").addEventListener("click", function () {
          allowDup = true; body.querySelector("#cp-dup-warn").hidden = true; A.toast("Ok, confirme salvando novamente.");
        });
        body.querySelector("#cp-save").addEventListener("click", function () {
          var data = body.querySelector("#cp-data").value || t;
          var loja = body.querySelector("#cp-loja").value.trim();
          var rec = body.querySelector("#cp-recibo").value.trim();
          if (rec && !allowDup) {
            var dup = A.S.compras.filter(function (c) { return c.reciboId && A.norm(c.reciboId) === A.norm(rec); })[0];
            if (dup) {
              var warn = body.querySelector("#cp-dup-warn");
              body.querySelector("#cp-dup-msg").textContent = "Esse recibo já foi registrado em " + A.fmtShortDM(dup.data) + ".";
              warn.hidden = false;
              return;
            }
          }
          var valid = items.filter(function (it) { return it.item.trim(); });
          if (!valid.length) { A.toast("Adicione pelo menos 1 item"); return; }
          valid.forEach(function (it) {
            var val = A.parseNum(it.valor);
            var po = A.parseNum(it.porcoes);
            var qtd = A.parseNum(it.qtd) || 1;
            A.S.compras.push({
              id: A.uid("c_"), data: data, loja: loja, reciboId: rec || "",
              item: it.item.trim(), qtd: qtd, unidade: it.unidade.trim() || "un",
              valorMXN: val != null ? A.round2(val) : null, porcoes: po != null && po > 0 ? Math.round(po) : null
            });
            if (putPantry) {
              A.S.despensa.push({
                id: A.uid("d_"), item: it.item.trim(), foodId: "", qtd: po > 0 ? Math.round(po) : qtd,
                unidade: po > 0 ? "porções" : (it.unidade.trim() || "un"),
                local: "frigobar", preparo: null, compra: data, usarAte: null
              });
            }
          });
          A.save(); A.closeSheet(); A.toast("Compra registrada"); A.render(false);
        });
      }
    });
  }

  // ---------- delegação de eventos ----------
  function bindEvents(view) {
    if (view._dietaBound) return;
    view._dietaBound = true;

    view.addEventListener("input", function (e) {
      if (A.parseRoute().tab !== "dieta") return;
      if (e.target.dataset.dact === "livre-kcal") {
        var dt = A.ensureDiaDieta(A.today());
        var mid = e.target.dataset.meal;
        if (dt.refeicoes[mid]) {
          dt.refeicoes[mid].kcalEst = A.parseNum(e.target.value) || "";
          A.saveDebounced();
        }
      }
    });

    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "dieta") return;
      var btn = e.target.closest("[data-dact]"); if (!btn) return;
      var act = btn.dataset.dact, t = A.today();

      switch (act) {
        case "set-modo": switchMealMode(btn.dataset.v); return;
        case "agua": addWater(+btn.dataset.ml); return;
        case "agua-undo": {
          var dtA = A.ensureDiaDieta(t);
          var last = dtA.agua.log.pop();
          if (last) dtA.agua.ml = Math.max(0, dtA.agua.ml - last);
          A.save(); A.render(false); return;
        }
        case "meal-done": {
          var dtM = A.ensureDiaDieta(t), mid = btn.dataset.meal;
          if (!dtM.refeicoes[mid]) dtM.refeicoes[mid] = {};
          var ops = A.mealOptions(mid);
          if (!dtM.refeicoes[mid].opcaoId && ops[0]) dtM.refeicoes[mid].opcaoId = ops[0].id;
          dtM.refeicoes[mid].feita = !dtM.refeicoes[mid].feita;
          if (dtM.refeicoes[mid].feita) dtM.refeicoes[mid].hora = A.parts().hm;
          A.save(); A.render(false);
          // Sugestão opcional de baixa na despensa
          if (dtM.refeicoes[mid].feita && !dtM.refeicoes[mid].livre) {
            var op = ops.filter(function (o) { return o.id === dtM.refeicoes[mid].opcaoId; })[0];
            if (op) {
              var foodIds = op.itens.map(function (it) { return it[0]; });
              var pHit = A.S.despensa.filter(function (x) { return x.foodId && foodIds.indexOf(x.foodId) > -1 && x.qtd > 0; })[0];
              if (pHit) {
                A.toast("Baixar 1 porção de " + pHit.item + "?", "Baixar", function () {
                  pHit.qtd = Math.max(0, pHit.qtd - 1);
                  if (pHit.qtd === 0) A.S.despensa = A.S.despensa.filter(function (z) { return z.id !== pHit.id; });
                  A.save(); A.toast("Baixado da despensa");
                });
              }
            }
          }
          return;
        }
        case "meal-swap": openSwapOptionSheet(btn.dataset.meal); return;
        case "add-food": openAddFoodSheet(btn.dataset.meal); return;
        case "extra-del": {
          var dtE = A.ensureDiaDieta(t), id = btn.dataset.id;
          var removed = dtE.extras.filter(function (x) { return x.id === id; })[0];
          dtE.extras = dtE.extras.filter(function (x) { return x.id !== id; });
          A.save(); A.render(false);
          if (removed) A.toast("Extra removido", "Desfazer", function () { dtE.extras.push(removed); A.save(); A.render(false); });
          return;
        }
        case "free-meal": openFreeMealSheet(); return;
        case "metas-sheet": openMetasSheet(); return;
        case "open-cozinha": A.navigate("#dieta/cozinha", true); return;
        case "go-dieta": A.navigate("#dieta", false); return;
        case "coz-tab": cozinhaTab = btn.dataset.v; A.render(false); return;
        case "copy-kitchen": A.shareText(A.kitchenSummaryText()); return;

        // Despensa
        case "pantry-add": openPantrySheet(null); return;
        case "pantry-edit": openPantrySheet(A.S.despensa.filter(function (x) { return x.id === btn.dataset.id; })[0]); return;
        case "pantry-dec": {
          var item = A.S.despensa.filter(function (x) { return x.id === btn.dataset.id; })[0];
          if (!item) return;
          var prevQtd = item.qtd;
          item.qtd = Math.max(0, A.round1(item.qtd - 1));
          if (item.qtd <= 0) {
            A.S.despensa = A.S.despensa.filter(function (x) { return x.id !== item.id; });
            A.save(); A.render(false);
            A.toast(item.item + " acabou", "Desfazer", function () { item.qtd = prevQtd; A.S.despensa.push(item); A.save(); A.render(false); });
          } else {
            A.save(); A.render(false);
            A.toast("−1 " + item.item, "Desfazer", function () { item.qtd = prevQtd; A.save(); A.render(false); });
          }
          return;
        }

        // Preparo paralelo
        case "prep-days": prepDays = +btn.dataset.v; prepDraft = null; A.render(false); return;
        case "prep-toggle": {
          var lane = btn.dataset.lane, pt = prepTimers[lane], dr = ensurePrepDraft();
          if (pt.running) {
            pt.leftSec = Math.max(0, (pt.endAt - Date.now()) / 1000);
            pt.running = false;
          } else {
            if (pt.leftSec <= 0) {
              if (!dr[lane][pt.stepIdx]) return;
              pt.leftSec = dr[lane][pt.stepIdx].min * 60;
            }
            pt.endAt = Date.now() + pt.leftSec * 1000;
            pt.running = true;
            ensurePrepLoop();
          }
          A.render(false); return;
        }
        case "prep-next": {
          var ln = btn.dataset.lane, ptm = prepTimers[ln], drf = ensurePrepDraft();
          ptm.done[ptm.stepIdx] = true; ptm.running = false;
          if (ptm.stepIdx + 1 < drf[ln].length) { ptm.stepIdx++; ptm.leftSec = drf[ln][ptm.stepIdx].min * 60; }
          else ptm.leftSec = 0;
          A.render(false); return;
        }
        case "prep-edit-step": {
          var eln = btn.dataset.lane, ei = +btn.dataset.i, st = ensurePrepDraft()[eln][ei];
          A.openSheet({
            title: "Editar passo",
            html:
              '<div class="field"><label class="field-label" for="ps-n">Nome</label><input type="text" class="input" id="ps-n" value="' + A.esc(st.nome) + '"></div>' +
              '<div class="grid-2"><div class="field"><label class="field-label" for="ps-m">Minutos</label><input type="text" inputmode="numeric" class="input num" id="ps-m" value="' + st.min + '"></div>' +
              '<div class="field"><label class="field-label" for="ps-p">Porções</label><input type="text" inputmode="numeric" class="input num" id="ps-p" value="' + st.porcoes + '"></div></div>' +
              '<button type="button" class="btn primary block" id="ps-ok">Salvar</button>',
            onMount: function (body) {
              body.querySelector("#ps-ok").addEventListener("click", function () {
                st.nome = body.querySelector("#ps-n").value.trim() || st.nome;
                st.min = Math.max(1, Math.round(A.parseNum(body.querySelector("#ps-m").value) || st.min));
                st.porcoes = Math.max(1, Math.round(A.parseNum(body.querySelector("#ps-p").value) || st.porcoes));
                if (prepTimers[eln].stepIdx === ei && !prepTimers[eln].running) prepTimers[eln].leftSec = st.min * 60;
                A.closeSheet(); A.render(false);
              });
            }
          });
          return;
        }
        case "prep-store": {
          var drs = ensurePrepDraft(), ate = A.addDays(t, prepDays === 3 ? 3 : 2);
          var allSteps = drs.airfryer.concat(drs.cooktop);
          allSteps.forEach(function (st) {
            A.S.despensa.push({
              id: A.uid("d_"), item: st.nome, foodId: st.foodId || "", qtd: st.porcoes,
              unidade: "porções", local: "frigobar", preparo: t, compra: null, usarAte: ate
            });
          });
          A.S.preparos.push({ id: A.uid("p_"), data: t, dias: prepDays, passos: allSteps });
          A.save(); cozinhaTab = "despensa"; A.toast("Preparo guardado na despensa"); A.render(false); return;
        }

        // Compras
        case "comp-filter": comprasSemPrecoOnly = !comprasSemPrecoOnly; A.render(false); return;
        case "comp-add": openCompraSheet(); return;
      }
    });
  }

  A.tabs.dieta = renderDieta;
})(window);
