/*! RITMO 2.1 · tab-dieta.js (Plano Real oficial, Trocas, Conferência, Orçamento MXN, Preparo 2d e Segurança) */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;
  var cozinhaTab = "despensa"; // despensa | preparo | compras | seguranca
  var comprasSemPrecoOnly = false;
  var orcPeriodo = "7"; // "7" | "30"
  var potesPreview = false;
  var prepDraft = null;
  var prepDraftKey = "";
  var prepTimers = {
    airfryer: { running: false, stepIdx: 0, endAt: 0, leftSec: 0, done: {} },
    cooktop: { running: false, stepIdx: 0, endAt: 0, leftSec: 0, done: {} }
  };
  var prepInterval = null;

  function ensurePrepDraft() {
    var dd = A.DIET_DATA();
    var src = dd.preparo2d || dd.preparo || { airfryer: [], cooktop: [], limpezaMin: 10 };
    var betPronta = !(A.S.config && A.S.config.cozinha && A.S.config.cozinha.beterrabaPronta === false);
    var key = betPronta ? "pronta" : "crua";
    if (!prepDraft || prepDraftKey !== key) {
      prepDraftKey = key;
      prepDraft = {
        limpezaMin: src.limpezaMin || 10,
        airfryer: (src.airfryer || []).map(function (s) {
          return { nome: s.nome, min: s.min, foodId: s.foodId || "", temp: s.temp || "" };
        }),
        cooktop: (src.cooktop || []).filter(function (s) {
          return !(betPronta && s.seBeterrabaCrua);
        }).map(function (s) {
          return { nome: s.nome, min: s.min, foodId: s.foodId || "", temp: s.temp || "" };
        })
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
        A.toast((lane === "airfryer" ? "Air Fryer" : "Cooktop") + ": verificar " + (st ? st.nome + (st.temp ? " (" + st.temp + ")" : "") : "passo"));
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

  function calcOfficialPlanTotals(modo, whey) {
    var dd = A.DIET_DATA();
    var list = (dd.modos[modo === "3" ? "3" : "4"] || []).slice();
    if (dd.aoLongoDoDia) list.push(dd.aoLongoDoDia);
    var p = 0, c = 0, g = 0, kcal = 0;
    var rows = [];
    list.forEach(function (m) {
      var op = A.defaultOptionFor(m.id, modo, whey);
      var mm = op ? A.optionMacros(op, 1) : { kcal: 0, p: 0, c: 0, g: 0, est: false };
      p += mm.p; c += mm.c; g += mm.g; kcal += mm.kcal;
      rows.push({ meal: m, op: op, raw: mm });
    });
    return {
      rows: rows,
      raw: { p: p, c: c, g: g, kcal: kcal },
      round: { p: Math.round(p), c: Math.round(c), g: Math.round(g), kcal: Math.round(4 * p + 4 * c + 9 * g) }
    };
  }

  function fmtDelta(d) {
    var parts = [];
    function push(lbl, val, dec, unit) {
      if (Math.abs(val) < 0.05) return;
      var sign = val > 0 ? "+" : "−";
      var txt = Math.abs(val).toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      parts.push(lbl + " " + sign + txt + (unit || ""));
    }
    push("P", d.p, 1, " g");
    push("C", d.c, 1, " g");
    push("G", d.g, 2, " g");
    push("kcal", d.kcal, 1, "");
    return parts.join(" · ");
  }

  function renderDieta(view, route) {
    bindEvents(view);
    if (route.sub === "cozinha") return renderCozinha(view);
    renderDia(view);
    if (route.sub === "trocas") {
      setTimeout(function () {
        if (A.parseRoute().full === "dieta/trocas") openTrocasSheet(null, true);
      }, 0);
    } else if (route.sub === "conferencia") {
      setTimeout(function () {
        if (A.parseRoute().full === "dieta/conferencia") openConferenciaSheet(true);
      }, 0);
    }
  }

  // ---------- #dieta (painel do dia) ----------
  function renderDia(view) {
    var t = A.today(), esc = A.esc, K = A.SVG(), dd = A.DIET_DATA();
    var dt = A.ensureDiaDieta(t), modo = dt.modo === "3" ? "3" : "4";
    var whey = A.dayWhey(t);
    var metas = A.getMetas();
    var tot = A.dayDietTotals(t);
    var plan = calcOfficialPlanTotals(modo, whey);
    var meals = dd.modos[modo] || [];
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

    function mealCardHtml(m, isAoLongo) {
      var state = dt.refeicoes[m.id] || {};
      var isLivre = !isAoLongo && !!state.livre;
      var feita = !!state.feita;
      var baseOp = A.defaultOptionFor(m.id, modo, whey);
      var baseMm = baseOp ? A.optionMacros(baseOp, 1) : { kcal: 0, p: 0, c: 0, g: 0, est: false };

      var op = null, mm = null, missing = false, isOfficial = false, isSwapped = false;
      if (!isLivre) {
        if ((feita || state.troca) && state.macros) {
          mm = state.macros;
          op = state.opcaoId ? A.findOptionById(state.opcaoId) : baseOp;
          isOfficial = !!(op && op.oficial && !op.troca && !state.troca);
          isSwapped = !!(state.troca || (op && op.troca));
        } else if (state.opcaoId) {
          var found = A.findOptionById(state.opcaoId);
          if (!feita && (!found || (!found.oficial && !found.modos) || (found.modos && found.modos.indexOf(modo) < 0) || (found.whey && !whey) || (found.semWhey && whey))) {
            op = baseOp;
            mm = baseMm;
            isOfficial = !!(op && op.oficial && !op.troca);
          } else if (found) {
            op = found;
            mm = A.optionMacros(found, A.mealMultiplier(m.id, modo, found));
            isOfficial = !!(found.oficial && !found.troca && !state.troca);
            isSwapped = !!(state.troca || found.troca);
          } else {
            missing = true;
            mm = { kcal: 0, p: 0, c: 0, g: 0, est: false };
          }
        } else if (feita) {
          missing = true;
          mm = { kcal: 0, p: 0, c: 0, g: 0, est: false };
        } else {
          op = baseOp;
          mm = baseMm;
          isOfficial = !!(op && op.oficial && !op.troca);
        }
      }

      var itemsTxt = "";
      if (!isLivre && !missing && op && Array.isArray(op.itens)) {
        if (state.troca) {
          var paraFood = A.foodById(state.troca.para);
          var paraNome = paraFood ? paraFood.nome : state.troca.para;
          itemsTxt = op.itens.map(function (it) {
            if (it[0] === state.troca.de) return Math.round(state.troca.gramas) + " g " + paraNome + " (troca)";
            return it[4] || (it[1] + " " + it[2] + " " + ((A.foodById(it[0]) || {}).nome || it[0]));
          }).join(" · ");
        } else {
          itemsTxt = op.itens.map(function (it) {
            return it[4] || (it[1] + " " + it[2] + " " + ((A.foodById(it[0]) || {}).nome || it[0]));
          }).join(" · ");
        }
      }
      if (isAoLongo && modo === "3" && dd.aoLongoDoDia && dd.aoLongoDoDia.nota3) {
        itemsTxt += " " + dd.aoLongoDoDia.nota3;
      }

      var deltaTxt = "";
      if (!isLivre && !missing && isSwapped && baseOp && mm) {
        deltaTxt = fmtDelta({ p: mm.p - baseMm.p, c: mm.c - baseMm.c, g: mm.g - baseMm.g, kcal: mm.kcal - baseMm.kcal });
      }
      var isEst = !!(mm && mm.est);
      var tilde = isEst ? "~" : "";

      return '<section class="card meal-card' + (isLivre ? " livre" : "") + (feita ? " done" : "") + '">' +
        '<div class="row-between" style="align-items:flex-start">' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<div class="row-wrap" style="gap:6px">' +
              (m.hora ? '<span class="fs-xs txt-dim num fw-semi">' + esc(m.hora) + '</span>' : '') +
              '<strong class="fs-lg">' + esc(m.nome) + '</strong>' +
              (m.regra ? '<span class="tag">' + esc(m.regra) + '</span>' : '') +
            '</div>' +
            (isLivre
              ? '<p class="row fs-md fw-semi m-0" style="gap:6px;color:var(--c-dieta)">' + A.icon("estrela", { size: 15 }) + ' <span>Refeição livre</span></p>' +
                '<p class="fs-sm txt-muted m-0">Aproveite. Sem compensar amanhã.</p>' +
                '<div class="row mt-1"><label class="fs-xs txt-dim" for="livre-kcal">Kcal estim. (opcional):</label><input type="text" inputmode="numeric" class="input num" id="livre-kcal" data-dact="livre-kcal" data-meal="' + esc(m.id) + '" style="max-width:110px;min-height:36px;padding:4px 8px" value="' + esc(state.kcalEst || "") + '" placeholder="—"></div>'
              : (missing
                ? '<p class="fs-sm txt-dim m-0">Opção antiga indisponível</p>'
                : '<p class="fs-md txt-ink m-0">' + esc(itemsTxt) + '</p>' +
                  '<div class="meal-macros num">' +
                    '<span><strong>' + tilde + Math.round(mm.p) + ' g</strong> P</span><span>·</span>' +
                    '<span><strong>' + tilde + Math.round(mm.c) + ' g</strong> C</span><span>·</span>' +
                    '<span><strong>' + tilde + Math.round(mm.g) + ' g</strong> G</span><span>·</span>' +
                    '<span>' + tilde + A.fmtNum(Math.round(mm.kcal), 0) + ' kcal</span>' +
                    (isOfficial || (op && op.oficial && op.troca) ? '<span class="tag dieta">Plano</span>' : '') +
                    (isEst ? '<span class="tag estim">estim.</span>' : '') +
                  '</div>' +
                  (deltaTxt ? '<span class="fs-xs txt-muted num">vs plano: ' + esc(deltaTxt) + '</span>' : ''))) +
          '</div>' +
          '<button type="button" class="tick-wrap round" role="checkbox" aria-checked="' + (feita ? "true" : "false") + '" data-dact="meal-done" data-meal="' + esc(m.id) + '" aria-label="Marcar ' + esc(m.nome) + ' feita">' +
            '<span class="tick-box">' + (feita ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span>' +
          '</button>' +
        '</div>' +
        (!isLivre && !isAoLongo
          ? '<div class="row mt-3">' +
              '<button type="button" class="btn sm secondary" data-dact="meal-swap" data-meal="' + esc(m.id) + '">' + A.icon("trocar", { size: 14 }) + ' Trocar</button>' +
              '<button type="button" class="btn sm ghost" data-dact="add-food" data-meal="' + esc(m.id) + '">' + A.icon("plus", { size: 14 }) + ' Extra</button>' +
            '</div>'
          : '') +
      '</section>';
    }

    var mealsHtml = meals.map(function (m) { return mealCardHtml(m, false); }).join("") +
      (dd.aoLongoDoDia ? mealCardHtml(dd.aoLongoDoDia, true) : "");

    var extrasHtml = (dt.extras || []).length ? dt.extras.map(function (ex) {
      return '<div class="list-row">' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<div class="row-wrap" style="gap:6px"><strong class="fs-sm">' + esc(ex.nome) + '</strong>' + (ex.est ? '<span class="tag estim">estim.</span>' : '') + (ex.refeicao ? '<span class="tag">' + esc(ex.refeicao) + '</span>' : '') + '</div>' +
          '<span class="fs-xs txt-muted num">' + (ex.est ? "~" : "") + Math.round(ex.p) + 'g P · ' + (ex.est ? "~" : "") + Math.round(ex.c) + 'g C · ' + (ex.est ? "~" : "") + Math.round(ex.g) + 'g G · ' + (ex.est ? "~" : "") + Math.round(ex.kcal) + ' kcal' + (ex.gramas ? ' · ~' + Math.round(ex.gramas) + ' g' : '') + '</span>' +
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
        '<div class="view-head-actions">' +
          '<button type="button" class="btn sm secondary" data-dact="open-trocas">' + A.icon("trocar", { size: 15 }) + ' Trocas</button>' +
          '<button type="button" class="btn sm secondary" data-dact="metas-sheet" aria-label="Metas e preferências">' + A.icon("config", { size: 15 }) + ' Metas</button>' +
        '</div>' +
      '</div>' +

      '<section class="card full">' +
        '<div class="diet-top-controls mb-2">' +
          '<div class="segmented" role="radiogroup" aria-label="Número de refeições">' +
            '<button type="button" role="radio" aria-checked="' + (modo === "4" ? "true" : "false") + '" data-dact="set-modo" data-v="4">4 refeições</button>' +
            '<button type="button" role="radio" aria-checked="' + (modo === "3" ? "true" : "false") + '" data-dact="set-modo" data-v="3">3 refeições</button>' +
          '</div>' +
          '<div class="segmented" role="radiogroup" aria-label="Uso de whey">' +
            '<button type="button" role="radio" aria-checked="' + (!whey ? "true" : "false") + '" data-dact="set-whey" data-v="sem">Sem whey</button>' +
            '<button type="button" role="radio" aria-checked="' + (whey ? "true" : "false") + '" data-dact="set-whey" data-v="com">Com whey</button>' +
          '</div>' +
        '</div>' +
        (modo === "3" ? '<p class="fs-xs txt-dim mt-0 mb-3">Nos dias corridos, escolha este modelo. A soma dos alimentos permanece a mesma do cardápio de quatro refeições; os horários podem mudar conforme seu treino e sua fome.</p>' : '') +
        '<div class="diet-hero">' +
          '<div class="stack" style="align-items:center;gap:6px">' +
            K.ring(tot.kcal, Math.max(1, metas.kcal), { size: 148, stroke: 14, color: "var(--c-kcal)", label: (tot.est ? "~" : "") + A.fmtNum(tot.kcal, 0), sub: "de " + A.fmtNum(metas.kcal, 0) + " kcal", animate: false }) +
            '<span class="fs-xs txt-muted num">' + esc(kcalSub) + (tot.est ? ' <span class="tag estim">estim.</span>' : '') + '</span>' +
          '</div>' +
          '<div class="stack-lg">' +
            macroBar("Proteína", tot.p, metas.p, "var(--c-prot)") +
            macroBar("Carboidrato", tot.c, metas.c, "var(--c-carb)") +
            macroBar("Gordura", tot.g, metas.g, "var(--c-fat)") +
          '</div>' +
        '</div>' +
        '<div class="row-between mt-3" style="flex-wrap:wrap;gap:8px;padding-top:10px;border-top:1px solid var(--border)">' +
          '<span class="fs-xs txt-muted num">Plano do dia: <strong class="txt-ink">' + A.fmtNum(plan.round.kcal, 0) + ' kcal</strong> · ' + plan.round.p + ' P · ' + plan.round.c + ' C · ' + plan.round.g + ' G</span>' +
          '<button type="button" class="btn sm ghost" data-dact="open-conf">' + A.icon("calculo", { size: 14 }) + ' Conferir</button>' +
        '</div>' +
        '<button type="button" class="btn secondary block mt-2" data-dact="log-full-plan">' + A.icon("check", { size: 16 }) + ' Registrar o plano do dia inteiro</button>' +
        '<div class="water-box">' +
          '<div class="row-between" style="flex-wrap:wrap;gap:6px">' +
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

      '<div class="full">' +
        '<details class="plan-acc">' +
          '<summary><span class="row" style="gap:6px">' + A.icon("pesagem", { size: 16 }) + ' Como pesar</span></summary>' +
          '<div class="acc-body">' +
            '<p class="m-0">Carnes, camote, legumes, arroz e macarrão crus; whey em pó; ovos e frutas na parte comestível; beterraba já cozida. Azeite em gramas (29 g ≈ 32 ml).</p>' +
            '<p class="mt-2 mb-0">Sem balança: divida em partes iguais a partir do peso da embalagem.</p>' +
          '</div>' +
        '</details>' +
      '</div>' +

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
        '<div class="row-between" style="flex-wrap:wrap;gap:10px">' +
          '<div class="stack-sm"><strong class="fs-md">Cozinha, Despensa, Compras & Segurança</strong><span class="fs-xs txt-dim">Frigobar ≤ 4 °C, Preparo 2 dias (4 potes) e Orçamento em MXN</span></div>' +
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
        var mm = lanche.macros || null;
        if (!mm) {
          var op = (lanche.opcaoId && A.findOptionById(lanche.opcaoId)) || A.defaultOptionFor("lanche", "4", A.dayWhey(t));
          mm = op ? A.optionMacros(op, 1) : null;
        }
        if (mm) {
          dt.extras.push({
            id: A.uid("x_"), foodId: null, nome: "Lanche (feito antes da troca)", estado: null,
            gramas: null, unidades: null, porcoes: 1, est: !!mm.est,
            kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, refeicao: "lanche"
          });
          A.toast("Lanche movido para Extras para manter o total");
        }
        lanche.feita = false;
        delete lanche.macros;
      }
    }
    dt.modo = newModo;
    A.save(); A.render(false);
  }

  function switchWhey(comWhey) {
    var t = A.today(), dt = A.ensureDiaDieta(t);
    dt.whey = !!comWhey;
    A.S.config.dieta.whey = !!comWhey;
    // Atualiza apenas refeições não marcadas para acompanhar a variante escolhida
    var dd = A.DIET_DATA();
    (dd.modos[dt.modo] || []).forEach(function (m) {
      var r = dt.refeicoes[m.id];
      var curOp = r && r.opcaoId ? A.findOptionById(r.opcaoId) : null;
      if (!r || (!r.feita && !r.livre && !r.troca && !(curOp && curOp.troca))) {
        var def = A.defaultOptionFor(m.id, dt.modo, dt.whey);
        if (def) {
          dt.refeicoes[m.id] = { feita: false, opcaoId: def.id };
        }
      }
    });
    A.save(); A.render(false);
  }

  function logFullPlanToday() {
    var t = A.today(), dt = A.ensureDiaDieta(t), dd = A.DIET_DATA();
    var modo = dt.modo === "3" ? "3" : "4";
    var whey = A.dayWhey(t);
    var prev = JSON.parse(JSON.stringify(dt.refeicoes || {}));
    var list = (dd.modos[modo] || []).slice();
    if (dd.aoLongoDoDia) list.push(dd.aoLongoDoDia);
    var hm = A.parts().hm;
    var count = 0;
    list.forEach(function (m) {
      var cur = dt.refeicoes[m.id];
      if (cur && (cur.feita || cur.livre)) return;
      var def = A.defaultOptionFor(m.id, modo, whey);
      if (!def) return;
      var mm = A.optionMacros(def, 1);
      dt.refeicoes[m.id] = {
        feita: true,
        opcaoId: def.id,
        hora: hm,
        macros: { kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, est: !!mm.est },
        troca: null
      };
      count++;
    });
    if (!count) { A.toast("O plano de hoje já está todo registrado"); return; }
    A.save(); A.render(false);
    A.toast("Plano do dia registrado", "Desfazer", function () {
      dt.refeicoes = prev;
      A.save(); A.render(false);
    });
  }

  // ---------- Sheet: Trocas & Variedade (seção 4.6) ----------
  function openTrocasSheet(mealId, fromRoute) {
    var t = A.today(), dt = A.ensureDiaDieta(t), esc = A.esc, dd = A.DIET_DATA();
    var modo = dt.modo === "3" ? "3" : "4";
    var whey = A.dayWhey(t);
    var freeWeek = A.freeMealUsedInWeek(t);
    var blockA = "";

    if (mealId && mealId !== "aolongo") {
      var baseOp = A.defaultOptionFor(mealId, modo, whey);
      var baseMm = baseOp ? A.optionMacros(baseOp, 1) : null;
      var curState = dt.refeicoes[mealId] || {};
      var mealMeta = (dd.modos[modo] || []).filter(function (m) { return m.id === mealId; })[0];

      // Troca oficial (somente Almoço: carne -> frango)
      var officialSwapHtml = "";
      if (mealId === "almoco") {
        var swapId = modo === "3" ? "pl3_almoco_frango" : "pl4_almoco_frango";
        var swapOp = A.findOptionById(swapId);
        if (swapOp && baseMm) {
          var swMm = A.optionMacros(swapOp, 1);
          var dSw = fmtDelta({ p: swMm.p - baseMm.p, c: swMm.c - baseMm.c, g: swMm.g - baseMm.g, kcal: swMm.kcal - baseMm.kcal });
          var isOn = curState.opcaoId === swapId && !curState.troca;
          officialSwapHtml =
            '<button type="button" class="card" style="text-align:left;cursor:pointer;border-color:' + (isOn ? "var(--c-dieta)" : "var(--border)") + '" data-tswap-off="' + esc(swapId) + '">' +
              '<div class="row-between"><strong class="fs-sm">Frango no lugar da carne</strong><span class="tag dieta">Plano</span></div>' +
              '<span class="fs-xs txt-muted mt-1" style="display:block">200 g de carne (10% de gordura) → 185 g de frango + 15 g de azeite</span>' +
              '<span class="fs-xs txt-dim num mt-1" style="display:block">' + esc(dSw) + '</span>' +
            '</button>';
        }
      }

      // Troca proteica por igualação de proteína
      var protItem = null, protFood = null, protG = 0;
      if (baseOp && Array.isArray(baseOp.itens)) {
        for (var i = 0; i < baseOp.itens.length; i++) {
          var f = A.foodById(baseOp.itens[i][0]);
          if (f && f.cat === "proteina" && f.id !== "pl_whey") {
            protItem = baseOp.itens[i]; protFood = f; break;
          }
        }
      }
      var protSwapsHtml = "";
      if (protItem && protFood) {
        var origM = A.calcFoodMacros(protFood, protItem[1], protItem[2], protItem[3]);
        var protTargets = (dd.trocaProteina || []).filter(function (fid) { return fid !== protFood.id; });
        protSwapsHtml = protTargets.map(function (fid) {
          var tf = A.foodById(fid);
          if (!tf || !tf.per100) return "";
          var pk = Object.keys(tf.per100)[0];
          var row = tf.per100[pk];
          if (!row || !row.p) return "";
          var gramas = Math.max(5, Math.round((origM.p / (row.p / 100)) / 5) * 5);
          var newM = A.calcFoodMacros(tf, gramas, "g", pk);
          var diff = { p: newM.p - origM.p, c: newM.c - origM.c, g: newM.g - origM.g, kcal: newM.kcal - origM.kcal };
          var isSel = curState.troca && curState.troca.para === fid;
          return '<button type="button" class="card" style="text-align:left;cursor:pointer;padding:12px;border-color:' + (isSel ? "var(--c-dieta)" : "var(--border)") + '" data-tswap-prot="' + esc(fid) + '" data-de="' + esc(protFood.id) + '" data-g="' + gramas + '" data-pk="' + esc(pk) + '">' +
            '<div class="row-between"><strong class="fs-sm">' + esc(tf.nome) + '</strong>' + (tf.est !== false ? '<span class="tag estim">estim.</span>' : '<span class="tag dieta">Plano</span>') + '</div>' +
            '<span class="fs-xs txt-muted num mt-1" style="display:block">≈ ' + gramas + ' g · ' + esc(fmtDelta(diff) || "praticamente igual") + '</span>' +
          '</button>';
        }).join("");
      }

      var hasSwap = !!(curState.troca || (curState.opcaoId && baseOp && curState.opcaoId !== baseOp.id));
      blockA =
        '<div class="stack">' +
          '<div class="row-between"><strong class="fs-md">Trocar em ' + esc(mealMeta ? mealMeta.nome : mealId) + '</strong>' + (hasSwap ? '<button type="button" class="inline-link" id="tswap-reset">Voltar ao plano</button>' : '') + '</div>' +
          officialSwapHtml +
          (protSwapsHtml ? '<p class="fs-xs txt-dim m-0">Trocar a proteína (igualando ' + Math.round(A.calcFoodMacros(protFood, protItem[1], protItem[2], protItem[3]).p) + ' g P):</p>' + protSwapsHtml : '') +
        '</div>' +
        '<hr class="divider">';
    }

    var guideHtml =
      '<div class="stack">' +
        '<strong class="fs-md">Guia do plano</strong>' +
        '<details class="plan-acc"><summary>Ovos no lanche</summary><div class="acc-body">Dividimos os 4 ovos do cardápio anterior entre café e tarde. O whey, quando usado, passa para o café. Sem whey, acrescentamos claras e uma porção maior de frango. Alterne ovos com outras fontes proteicas; a quantidade de gemas não precisa ser fixa diariamente.</div></details>' +
        '<details class="plan-acc"><summary>Jantar</summary><div class="acc-body">Prefira frango sem pele, pouco azeite e uma porção confortável. Se a má digestão for frequente, procure avaliação médica.</div></details>' +
        '<details class="plan-acc"><summary>Alternar carne bovina</summary><div class="acc-body">Alterne com peixe, frango, feijão ou lentilha ao longo da semana. Exemplo aproximado: troque 200 g de carne (10% de gordura) por 185 g de frango + 15 g de azeite. Não é necessário comer carne vermelha todos os dias.</div></details>' +
        '<details class="plan-acc"><summary>Cálcio e variedade</summary><div class="acc-body"><p class="m-0">Inclua fontes de cálcio, como leite, iogurte natural ou bebida fortificada, conforme tolerância. Varie legumes, frutas e verduras.</p><div class="row-wrap mt-2"><span class="tag dieta">Sem aveia</span><span class="tag dieta">Sem refrigerante</span></div></div></details>' +
        '<details class="plan-acc" open><summary>Uma refeição livre por semana</summary><div class="acc-body">' +
          '<p class="m-0">Hambúrguer artesanal com bacon, batatas na Air Fryer, pizza ou outra escolha, no dia que preferir. Coma de acordo com a fome e a saciedade. Água como bebida habitual. A refeição livre substitui uma refeição normal, sem restrições compensatórias.</p>' +
          (!freeWeek ? '<button type="button" class="btn secondary block mt-2" id="tswap-free">' + A.icon("estrela", { size: 15 }) + ' Usar refeição livre</button>' : '<span class="tag dieta mt-2">Usada nesta semana · volta segunda</span>') +
        '</div></details>' +
        '<p class="fs-xs txt-dim m-0">A meta é uma referência inicial, não um teto obrigatório nem um déficit comprovado. Ajuste a quantidade se houver fome persistente, cansaço ou piora do desempenho. Não compense refeições com jejum ou exercício; um nutricionista esportivo pode individualizar o plano.</p>' +
      '</div>';

    A.openSheet({
      title: "Trocas & Variedade",
      html: blockA + guideHtml,
      onMount: function (body) {
        var resetBtn = body.querySelector("#tswap-reset");
        if (resetBtn && mealId) {
          resetBtn.addEventListener("click", function () {
            var def = A.defaultOptionFor(mealId, modo, whey);
            var mm = def ? A.optionMacros(def, 1) : null;
            if (!dt.refeicoes[mealId]) dt.refeicoes[mealId] = { feita: false };
            dt.refeicoes[mealId].opcaoId = def ? def.id : null;
            dt.refeicoes[mealId].troca = null;
            if (dt.refeicoes[mealId].feita && mm) {
              dt.refeicoes[mealId].macros = { kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, est: !!mm.est };
            } else delete dt.refeicoes[mealId].macros;
            A.save(); A.closeSheet(); A.toast("Voltou ao plano oficial"); A.render(false);
          });
        }
        body.querySelectorAll("[data-tswap-off]").forEach(function (b) {
          b.addEventListener("click", function () {
            var sid = b.dataset.tswapOff;
            var op = A.findOptionById(sid);
            var mm = op ? A.optionMacros(op, 1) : null;
            if (!dt.refeicoes[mealId]) dt.refeicoes[mealId] = { feita: false };
            dt.refeicoes[mealId].opcaoId = sid;
            dt.refeicoes[mealId].troca = null;
            if (mm) dt.refeicoes[mealId].macros = { kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, est: !!mm.est };
            A.save(); A.closeSheet(); A.toast("Troca do plano aplicada"); A.render(false);
          });
        });
        body.querySelectorAll("[data-tswap-prot]").forEach(function (b) {
          b.addEventListener("click", function () {
            var fid = b.dataset.tswapProt, de = b.dataset.de, gramas = +b.dataset.g, pk = b.dataset.pk;
            var baseOp = A.defaultOptionFor(mealId, modo, whey);
            var tf = A.foodById(fid);
            if (!baseOp || !tf) return;
            var p = 0, c = 0, g = 0, kcal = 0, est = tf.est !== false;
            baseOp.itens.forEach(function (it) {
              if (it[0] === de) {
                var nm = A.calcFoodMacros(tf, gramas, "g", pk);
                p += nm.p; c += nm.c; g += nm.g; kcal += nm.kcal;
                if (nm.est) est = true;
              } else {
                var om = A.calcFoodMacros(A.foodById(it[0]), it[1], it[2], it[3]);
                p += om.p; c += om.c; g += om.g; kcal += om.kcal;
                if (om.est) est = true;
              }
            });
            if (!dt.refeicoes[mealId]) dt.refeicoes[mealId] = { feita: false };
            dt.refeicoes[mealId].opcaoId = baseOp.id;
            dt.refeicoes[mealId].troca = { de: de, para: fid, gramas: gramas, est: tf.est !== false };
            dt.refeicoes[mealId].macros = { kcal: kcal, p: p, c: c, g: g, est: est };
            A.save(); A.closeSheet(); A.toast("Troca aplicada (" + gramas + " g " + tf.nome + ")"); A.render(false);
          });
        });
        var freeBtn = body.querySelector("#tswap-free");
        if (freeBtn) freeBtn.addEventListener("click", function () { openFreeMealSheet(); });
      },
      onClose: function () {
        if (fromRoute && A.parseRoute().full === "dieta/trocas") {
          try { history.replaceState(null, "", "#dieta"); } catch (e) {}
        }
      }
    });
  }

  // ---------- Sheet: Conferência dos cálculos & Referências (seção 4.8) ----------
  function openConferenciaSheet(fromRoute) {
    var t = A.today(), esc = A.esc, dd = A.DIET_DATA();
    var dt = A.ensureDiaDieta(t), modo = dt.modo === "3" ? "3" : "4", whey = A.dayWhey(t);
    var plan = calcOfficialPlanTotals(modo, whey);
    var officials = (dd.alimentos || []).filter(function (f) { return f.oficial; });

    var foodRows = officials.map(function (f) {
      var pk = Object.keys(f.per100)[0];
      var r = f.per100[pk];
      return '<tr>' +
        '<td><strong>' + esc(f.nome) + '</strong></td>' +
        '<td class="txt-dim">' + esc(f.estadoPlano || pk) + '</td>' +
        '<td class="num">' + A.fmtNum(r.p, 2) + '</td>' +
        '<td class="num">' + A.fmtNum(r.c, 2) + '</td>' +
        '<td class="num">' + A.fmtNum(r.g_, 2) + '</td>' +
      '</tr>';
    }).join("");

    var mealRows = plan.rows.map(function (rw) {
      return '<tr>' +
        '<td><strong>' + esc(rw.meal.nome) + '</strong></td>' +
        '<td class="num">' + A.fmtNum(rw.raw.p, 2) + '</td>' +
        '<td class="num">' + A.fmtNum(rw.raw.c, 2) + '</td>' +
        '<td class="num">' + A.fmtNum(rw.raw.g, 2) + '</td>' +
        '<td class="num">' + A.fmtNum(rw.raw.kcal, 2) + '</td>' +
      '</tr>';
    }).join("");

    var refsHtml = (dd.referencias || []).map(function (rf) {
      return '<a class="ext-link" href="' + esc(rf[1]) + '" target="_blank" rel="noopener noreferrer">' + A.icon("link", { size: 13 }) + ' ' + esc(rf[0]) + '</a>';
    }).join("");

    A.openSheet({
      title: "Conferência dos cálculos",
      html:
        '<p class="fs-sm txt-muted m-0"><strong>Fórmula:</strong> 4 × proteína + 4 × carboidrato + 9 × gordura. Somar os macros antes do arredondamento.</p>' +
        '<div style="overflow-x:auto;flex:none"><table class="conf-table">' +
          '<thead><tr><th>Alimento</th><th>Estado</th><th class="num">P</th><th class="num">C</th><th class="num">G</th></tr></thead>' +
          '<tbody>' + foodRows + '</tbody>' +
        '</table></div>' +
        '<div class="card" style="background:var(--elev);padding:12px">' +
          '<strong class="fs-sm">Variante atual: modo ' + modo + ' · ' + (whey ? "com whey" : "sem whey") + '</strong>' +
          '<table class="conf-table mt-2">' +
            '<thead><tr><th>Refeição</th><th class="num">P</th><th class="num">C</th><th class="num">G</th><th class="num">kcal</th></tr></thead>' +
            '<tbody>' + mealRows +
              '<tr><td><strong>Total cru</strong></td><td class="num"><strong>' + A.fmtNum(plan.raw.p, 2) + '</strong></td><td class="num"><strong>' + A.fmtNum(plan.raw.c, 2) + '</strong></td><td class="num"><strong>' + A.fmtNum(plan.raw.g, 2) + '</strong></td><td class="num"><strong>' + A.fmtNum(plan.raw.kcal, 2) + '</strong></td></tr>' +
              '<tr><td><strong>Exibido</strong></td><td class="num"><strong>' + plan.round.p + '</strong></td><td class="num"><strong>' + plan.round.c + '</strong></td><td class="num"><strong>' + plan.round.g + '</strong></td><td class="num"><strong>' + A.fmtNum(plan.round.kcal, 0) + '</strong></td></tr>' +
            '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="stack-sm"><strong class="fs-sm">Referências</strong>' + refsHtml + '</div>' +
        '<p class="fs-xs txt-dim m-0">Plano de 17/12/2026 · Referência inicial, não um teto obrigatório.</p>',
      onClose: function () {
        if (fromRoute && A.parseRoute().full === "dieta/conferencia") {
          try { history.replaceState(null, "", "#dieta"); } catch (e) {}
        }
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
    var t = A.today(), metas = A.getMetas(), esc = A.esc;
    var draft = { kcal: metas.kcal, p: metas.p, c: metas.c, g: metas.g, agua: metas.agua, modoPadrao: A.S.config.dieta.modoPadrao, whey: A.dayWhey(t) };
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
        '<div class="switch-row"><div><strong class="fs-sm">Tenho whey</strong><span class="fs-xs txt-dim" style="display:block">Atualiza o padrão e o dia de hoje</span></div><button type="button" class="switch" role="switch" id="m-whey" aria-checked="' + (draft.whey ? "true" : "false") + '" aria-label="Tenho whey"></button></div>' +
        '<button type="button" class="btn primary block" id="m-save">Salvar metas</button>' +
        '<button type="button" class="btn ghost block" id="m-reset">Usar valor do RITMO</button>' +
        '<p class="fs-xs txt-dim m-0" style="text-align:center">Plano de 17/12/2026 · Referência inicial, não um teto obrigatório.</p>',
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
          A.S.config.dieta.aguaMeta = draft.agua;
          switchWhey(draft.whey);
          A.closeSheet(); A.toast("Metas salvas");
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
    var state = { mode: "pkg", estado: "cru", pkgG: 1000, pkgParts: 5, portions: 1, unQty: 1, catG: 150, markEst: false };

    A.openSheet({
      title: "Adicionar alimento",
      html: '<div id="af-step"></div>',
      onMount: function (body) {
        var stepEl = body.querySelector("#af-step");
        function renderList() {
          var qn = A.norm(q);
          var list = A.allFoods(false).filter(function (f) {
            if (catFilter !== "todos" && f.cat !== catFilter) return false;
            if (qn && A.norm(f.nome).indexOf(qn) < 0) return false;
            return true;
          });
          var cats = [["todos", "Todos"], ["proteina", "Proteínas"], ["carbo", "Carboidratos"], ["fruta", "Frutas"], ["gordura", "Gorduras"], ["outros", "Outros"]];
          stepEl.innerHTML =
            '<div class="search-wrap">' + A.icon("busca", { size: 18 }) + '<input type="search" class="input" id="af-q" placeholder="Buscar alimento..." value="' + esc(q) + '"></div>' +
            '<div class="chip-scroll mt-2">' + cats.map(function (c) { return '<button type="button" class="chip' + (catFilter === c[0] ? " on" : "") + '" data-afc="' + c[0] + '">' + esc(c[1]) + '</button>'; }).join("") + '</div>' +
            '<div class="list-clean mt-2">' + (list.map(function (f) {
              var hint = f.unidade ? f.unidade.label : (f.estadoPlano ? "100 g · " + f.estadoPlano : "100 g");
              return '<button type="button" class="list-row-tap" data-aff="' + esc(f.id) + '">' +
                '<div class="stack-sm grow"><strong class="fs-md">' + esc(f.nome) + '</strong><span class="fs-xs txt-dim">' + esc(hint) + '</span></div>' +
                (f.est !== false ? '<span class="tag estim">estim.</span>' : (f.oficial ? '<span class="tag dieta">Plano</span>' : '')) +
              '</button>';
            }).join("") || '<p class="fs-sm txt-muted">Nada encontrado.</p>') + '</div>' +
            '<button type="button" class="btn secondary block mt-3" id="af-new">' + A.icon("plus", { size: 16 }) + ' Criar alimento (do rótulo)</button>';

          var qi = stepEl.querySelector("#af-q");
          if (qi) { qi.focus(); qi.addEventListener("input", function () { q = qi.value; renderList(); }); }
          stepEl.querySelectorAll("[data-afc]").forEach(function (b) { b.addEventListener("click", function () { catFilter = b.dataset.afc; renderList(); }); });
          stepEl.querySelectorAll("[data-aff]").forEach(function (b) {
            b.addEventListener("click", function () {
              selectedFood = A.foodById(b.dataset.aff);
              state.mode = selectedFood.unidade ? "un" : "cat";
              var pks = selectedFood.per100 ? Object.keys(selectedFood.per100) : [];
              state.estado = pks.length ? pks[0] : "cozido";
              state.markEst = selectedFood.est !== false;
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
                  : '<div class="field"><label class="field-label" for="af-catg">Quantidade (g / ml · ' + esc(state.estado) + ')</label><input type="text" inputmode="numeric" class="input num" id="af-catg" value="' + state.catG + '"></div>') +
            '</div>' +
            '<div class="card mt-3" style="background:var(--elev)"><div class="row-between"><span class="fs-sm num fw-semi" id="af-prev-txt"></span>' + (state.markEst || f.est !== false ? '<span class="tag estim">estim.</span>' : '') + '</div></div>' +
            '<label class="row mt-2" style="gap:8px;cursor:pointer"><input type="checkbox" id="af-est"' + (state.markEst ? " checked" : "") + '><span class="fs-xs txt-muted">Marcar como estimativa (sem balança)</span></label>' +
            '<button type="button" class="btn primary block mt-3" id="af-confirm">Adicionar</button>';

          function updPrev() {
            var m = calcCurrent();
            var pt = stepEl.querySelector("#af-prev-txt");
            var tilde = (state.markEst || f.est !== false) ? "≈ " : "";
            if (pt) pt.textContent = tilde + Math.round(m.p) + " g P · " + Math.round(m.c) + " g C · " + Math.round(m.g) + " g G · " + Math.round(m.kcal) + " kcal";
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
          stepEl.querySelector("#af-est").addEventListener("change", function (ev) { state.markEst = ev.target.checked; updPrev(); });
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

  // ---------- #dieta/cozinha (4 sub-abas) ----------
  function renderCozinha(view) {
    var content = cozinhaTab === "despensa" ? htmlDespensa()
      : (cozinhaTab === "preparo" ? htmlPreparo()
      : (cozinhaTab === "compras" ? htmlCompras() : htmlSeguranca()));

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
        '<button type="button" role="radio" aria-checked="' + (cozinhaTab === "seguranca" ? "true" : "false") + '" data-dact="coz-tab" data-v="seguranca">Segurança</button>' +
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
          '<div class="field"><label class="field-label" for="pt-ate">Usar até</label><input type="date" class="input num" id="pt-ate" value="' + esc(existing && existing.usarAte ? existing.usarAte : A.addDays(t, 3)) + '"></div>' +
        '</div>' +
        '<div class="row-wrap"><button type="button" class="chip" id="pt-d1">Cru frango/moída (+1)</button><button type="button" class="chip" id="pt-d3">Bife/sobras (+3)</button><button type="button" class="chip" id="pt-clr">Sem prazo</button></div>' +
        '<button type="button" class="btn primary block" id="pt-save">Salvar</button>' +
        (existing ? '<button type="button" class="btn danger block" id="pt-del">Remover item</button>' : ''),
      onMount: function (body) {
        body.querySelector("#pt-d1").addEventListener("click", function () { body.querySelector("#pt-ate").value = A.addDays(body.querySelector("#pt-prep").value || t, 1); });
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

  function calcPrep2dSummary(modo, whey) {
    var dd = A.DIET_DATA();
    var list = (dd.modos[modo === "3" ? "3" : "4"] || []).slice();
    if (dd.aoLongoDoDia) list.push(dd.aoLongoDoDia);
    var totals = {};
    list.forEach(function (m) {
      var op = A.defaultOptionFor(m.id, modo, whey);
      if (!op) return;
      op.itens.forEach(function (it) {
        totals[it[0]] = (totals[it[0]] || 0) + (it[1] * 2);
      });
    });
    var order = [
      ["pl_carne", "Carne magra"], ["pl_frango", "Frango"], ["pl_macarrao", "Macarrão seco"],
      ["pl_arroz", "Arroz cru"], ["pl_camote", "Camote"], ["pl_legumes", "Legumes"],
      ["pl_ovo", "Ovos"], ["pl_claras", "Claras"], ["pl_abacaxi", "Abacaxi"],
      ["pl_beterraba", "Beterraba cozida"], ["pl_azeite", "Azeite"], ["pl_whey", "Whey"]
    ];
    return order.filter(function (x) { return totals[x[0]] > 0; }).map(function (x) {
      var g = Math.round(totals[x[0]]);
      var val = x[0] === "pl_ovo" ? (Math.round(g / 50) + " un. (" + g + " g)") : (A.fmtNum(g, 0) + " g");
      return { id: x[0], nome: x[1], txt: val };
    });
  }

  function potesList(t) {
    var d1 = A.fmtShortDM(t), d2 = A.fmtShortDM(A.addDays(t, 1));
    var dt = A.ensureDiaDieta(t), modo = dt.modo === "3" ? "3" : "4";
    var whey = A.dayWhey(t);
    var frango = whey ? "220 g frango" : "280 g frango";
    var arroz = whey ? "45 g arroz cru" : "48 g arroz cru";
    var camoteAlm = modo === "3" ? " · ½ do camote do almoço (150 g)" : "";
    return [
      { nome: "Pote · Almoço · Dia 1", label: "Pote 1 · Almoço · Dia 1 (" + d1 + ")", desc: "½ da carne (200 g) · ½ do macarrão (130 g)" + camoteAlm + " · ½ dos legumes do almoço (150 g) · 24 g azeite" },
      { nome: "Pote · Jantar · Dia 1", label: "Pote 2 · Jantar · Dia 1 (" + d1 + ")", desc: "½ do frango (" + frango + ") · ½ do camote do jantar (100 g) · ½ do arroz (" + arroz + ") · ½ dos legumes (150 g) · 5 g azeite" },
      { nome: "Pote · Almoço · Dia 2", label: "Pote 3 · Almoço · Dia 2 (" + d2 + ")", desc: "½ da carne (200 g) · ½ do macarrão (130 g)" + camoteAlm + " · ½ dos legumes do almoço (150 g) · 24 g azeite" },
      { nome: "Pote · Jantar · Dia 2", label: "Pote 4 · Jantar · Dia 2 (" + d2 + ")", desc: "½ do frango (" + frango + ") · ½ do camote do jantar (100 g) · ½ do arroz (" + arroz + ") · ½ dos legumes (150 g) · 5 g azeite" }
    ];
  }

  function tempStatusLine() {
    var ut = A.S.config && A.S.config.cozinha && A.S.config.cozinha.ultimaTemp;
    if (!ut || ut.c == null) return { txt: "Não registrada", hot: false };
    var when = ut.data === A.today() ? "hoje" : A.fmtShortDM(ut.data);
    return { txt: A.fmtNum(ut.c, 1) + " °C · " + when, hot: ut.c > 4.0 };
  }

  function htmlPreparo() {
    var t = A.today(), esc = A.esc, dd = A.DIET_DATA();
    var dt = A.ensureDiaDieta(t), modo = dt.modo === "3" ? "3" : "4", whey = A.dayWhey(t);
    var draft = ensurePrepDraft();
    var afTotal = draft.airfryer.reduce(function (a, s) { return a + s.min; }, 0);
    var ckTotal = draft.cooktop.reduce(function (a, s) { return a + s.min; }, 0);
    var maxMin = Math.max(afTotal, ckTotal);
    var betPronta = !(A.S.config && A.S.config.cozinha && A.S.config.cozinha.beterrabaPronta === false);
    var ts = tempStatusLine();
    var sumItems = calcPrep2dSummary(modo, whey);
    var potes = potesList(t);

    function colHtml(lane, title, ic) {
      var pt = prepTimers[lane];
      var steps = draft[lane].map(function (st, idx) {
        var active = idx === pt.stepIdx && !pt.done[idx];
        var done = !!pt.done[idx];
        return '<div class="prep-step' + (active ? " active" : "") + (done ? " done" : "") + '">' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<strong class="fs-sm truncate">' + (idx + 1) + '. ' + esc(st.nome) + '</strong>' +
            '<span class="fs-xs txt-dim num">' + st.min + ' min' + (st.temp ? ' · ' + esc(st.temp) : '') + '</span>' +
          '</div>' +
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
      '<div class="row-between" style="flex-wrap:wrap;gap:6px">' +
        '<span class="row fs-sm" style="gap:6px">' + A.icon("termometro", { size: 16 }) + '<strong>Frigobar ≤ 4 °C</strong> · ' + esc(ts.txt) + '</span>' +
        '<button type="button" class="inline-link" data-dact="coz-tab" data-v="seguranca">Ver Segurança</button>' +
      '</div>' +
      '<p class="fs-xs txt-dim mt-1 mb-0">Refrigere em recipientes rasos em até 2 horas (1 hora acima de 32 °C).</p>' +
    '</section>' +

    '<section class="card full">' +
      '<div class="card-head"><h2>Preparo para 2 dias (4 potes rasos)</h2><span class="tag dieta">modo ' + modo + ' · ' + (whey ? "com whey" : "sem whey") + '</span></div>' +
      '<p class="fs-sm txt-muted mt-0 mb-3">' + esc((dd.preparo2d && dd.preparo2d.nota) || "") + '</p>' +
      '<div class="card" style="background:var(--elev);padding:12px">' +
        '<strong class="fs-xs txt-muted">Resumo do que preparar (dobro do dia, cru)</strong>' +
        '<div class="mt-2">' + sumItems.map(function (it) {
          return '<div class="seg-kv"><strong>' + esc(it.nome) + '</strong><span class="num">' + esc(it.txt) + '</span></div>';
        }).join("") + '</div>' +
      '</div>' +
      '<div class="switch-row mt-3" data-dact="toggle-beterraba" role="presentation">' +
        '<div class="stack-sm grow"><strong class="fs-sm">Beterraba já cozida (comprada)</strong><span class="fs-xs txt-dim">Remove o passo de 40 min no cooktop</span></div>' +
        '<button type="button" class="switch" role="switch" aria-checked="' + (betPronta ? "true" : "false") + '" aria-label="Beterraba já cozida" data-dact="toggle-beterraba"></button>' +
      '</div>' +
    '</section>' +

    '<section class="card full">' +
      '<div class="card-head"><h2>Timers paralelos</h2><span class="fs-xs txt-dim">Referência editável · ponto = °C</span></div>' +
      '<div class="prep-grid">' + colHtml("airfryer", "Air Fryer", "airfryer") + colHtml("cooktop", "Cooktop", "cooktop") + '</div>' +
      '<p class="fs-sm txt-muted num mt-3 mb-0">Tempo total estimado: <strong>~' + maxMin + ' min</strong> + limpeza ' + draft.limpezaMin + ' min</p>' +
    '</section>' +

    '<section class="card full">' +
      '<div class="card-head"><h2>' + A.icon("pote", { size: 17 }) + ' 4 potes rasos</h2><button type="button" class="btn sm secondary" data-dact="potes-toggle">' + (potesPreview ? "Ocultar" : "Montar potes") + '</button></div>' +
      (potesPreview
        ? '<div class="stack">' + potes.map(function (p) {
            return '<div class="pote-card"><strong class="fs-sm">' + esc(p.label) + '</strong><span class="fs-xs txt-muted">' + esc(p.desc) + '</span></div>';
          }).join("") + '</div>' +
          '<p class="fs-xs txt-dim mt-2 mb-2">Divida cada preparo cozido em 2 partes iguais (1 por dia).</p>' +
          '<div class="grid-2">' +
            '<button type="button" class="btn secondary" data-dact="potes-copy">' + A.icon("copiar", { size: 15 }) + ' Copiar etiquetas</button>' +
            '<button type="button" class="btn primary" data-dact="potes-store">' + A.icon("geladeira", { size: 15 }) + ' Guardar na despensa</button>' +
          '</div>'
        : '<p class="fs-sm txt-muted m-0">Separe 4 potes rasos (Almoço e Jantar × 2 dias), identifique a data e guarde com validade automática de +3 dias.</p>') +
      '<p class="fs-xs txt-dim mt-2 mb-0">Refrigere em recipientes rasos em até 2 horas (1 hora acima de 32 °C).</p>' +
    '</section>';
  }

  function fmtOrcQtd(val, unit, is30) {
    var q = is30 ? (val * 30 / 7) : val;
    var prefix = is30 ? "≈ " : "";
    if (unit === "un.") return prefix + Math.round(q) + " un.";
    return prefix + q.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + unit;
  }

  function fmtOrcCost(qty, precoArr, is30) {
    var q = is30 ? (qty * 30 / 7) : qty;
    var lo = Math.round(q * precoArr[0]);
    var hi = Math.round(q * precoArr[1]);
    var fmtP = function (n) { return "$" + n.toLocaleString("es-MX"); };
    return lo === hi ? fmtP(lo) : (fmtP(lo) + "–" + fmtP(hi).replace("$", ""));
  }

  function htmlCompras() {
    var t = A.today(), esc = A.esc, dd = A.DIET_DATA();
    var whey = A.dayWhey(t), varKey = whey ? "com" : "sem";
    var is30 = orcPeriodo === "30";
    var orc = dd.orcamento;
    var wkObj = A.ensureSemana(t);
    var wkChecks = wkObj.data.compras || {};

    var orcItems = (orc && orc.itens || []).filter(function (it) { return !!it[varKey]; });
    var checkedCount = orcItems.filter(function (it) { return !!wkChecks[it.id]; }).length;
    var totalStr = orc && orc.totais && orc.totais[varKey] ? orc.totais[varKey][is30 ? "mes" : "semana"] : "";

    var orcRows = orcItems.map(function (it) {
      var spec = it[varKey];
      var qty = spec[0], unit = spec[1];
      var on = !!wkChecks[it.id];
      var priceStr = it.preco[0] === it.preco[1]
        ? "$" + it.preco[0].toLocaleString("es-MX") + "/" + it.preco[2]
        : "$" + it.preco[0] + "–" + it.preco[1] + "/" + it.preco[2];
      return '<div class="orc-row' + (on ? " checked" : "") + '">' +
        '<button type="button" class="tick-wrap" role="checkbox" aria-checked="' + (on ? "true" : "false") + '" data-dact="orc-check" data-id="' + esc(it.id) + '" aria-label="Marcar ' + esc(it.nome) + '">' +
          '<span class="tick-box" style="width:24px;height:24px">' + (on ? A.icon("check", { size: 14, strokeWidth: 2.5 }) : '') + '</span>' +
        '</button>' +
        '<div class="stack-sm" style="min-width:0">' +
          '<strong class="fs-sm orc-name truncate">' + esc(it.nome) + '</strong>' +
          '<span class="fs-xs txt-dim num">' + esc(fmtOrcQtd(qty, unit, is30)) + ' · ' + esc(priceStr) + '</span>' +
        '</div>' +
        '<div class="row" style="gap:6px">' +
          '<span class="fs-xs fw-semi num">' + esc(fmtOrcCost(qty, it.preco, is30)) + '</span>' +
          '<button type="button" class="btn sm secondary" data-dact="orc-lancar" data-id="' + esc(it.id) + '" data-nome="' + esc(it.nome) + '" data-q="' + (is30 ? (unit === "un." ? Math.round(qty * 30 / 7) : A.round2(qty * 30 / 7)) : qty) + '" data-u="' + esc(unit) + '">Lançar</button>' +
        '</div>' +
      '</div>';
    }).join("");

    // Compras reais (2.0)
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
      '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
        '<div class="stack-sm"><strong class="fs-md">Orçamento do plano</strong><span class="fs-xs txt-dim">Variante: ' + (whey ? "Com whey" : "Sem whey") + '</span></div>' +
        '<div class="segmented" style="max-width:170px" role="radiogroup" aria-label="Período do orçamento">' +
          '<button type="button" role="radio" aria-checked="' + (!is30 ? "true" : "false") + '" data-dact="orc-per" data-v="7">7 dias</button>' +
          '<button type="button" role="radio" aria-checked="' + (is30 ? "true" : "false") + '" data-dact="orc-per" data-v="30">30 dias</button>' +
        '</div>' +
      '</div>' +
      '<div class="row-between mt-3 mb-2" style="flex-wrap:wrap;gap:6px">' +
        '<strong class="fs-lg num">' + esc(totalStr) + ' <span class="fs-xs txt-muted">/ ' + (is30 ? "30 dias" : "semana") + '</span></strong>' +
        '<div class="row" style="gap:8px"><span class="fs-xs txt-muted num">' + checkedCount + '/' + orcItems.length + ' comprados</span>' + (checkedCount ? '<button type="button" class="inline-link" data-dact="orc-clear">Limpar</button>' : '') + '</div>' +
      '</div>' +
      '<div class="orc-list">' + orcRows + '</div>' +
      '<details class="plan-acc mt-3"><summary>Preços de referência da conversa, não cotados em loja · ver notas</summary><div class="acc-body">' +
        '<p class="m-0 mb-2">' + esc(orc.nota || "") + '</p>' +
        '<ul class="m-0" style="padding-left:18px">' + (orc.notas || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join("") + '</ul>' +
      '</div></details>' +
    '</section>' +

    '<section class="card full">' +
      '<div class="card-head"><h2>Compras reais (MXN)</h2></div>' +
      '<div class="grid-2">' +
        '<div class="metric-box"><strong class="num">' + esc(A.fmtMXN(d7)) + '</strong><span>Últimos 7 dias</span></div>' +
        '<div class="metric-box"><strong class="num">' + esc(A.fmtMXN(d30)) + '</strong><span>Últimos 30 dias</span></div>' +
      '</div>' +
      (noPrice ? '<div class="row-between mt-3"><span class="fs-xs txt-muted num">' + noPrice + (noPrice === 1 ? " compra sem preço" : " compras sem preço") + '</span><button type="button" class="inline-link" data-dact="comp-filter">' + (comprasSemPrecoOnly ? "Ver todas" : "Ver") + '</button></div>' : '') +
      '<div class="list-clean mt-3">' + rowsHtml + '</div>' +
      '<div class="stack mt-3">' +
        '<button type="button" class="btn primary block" data-dact="comp-add">' + A.icon("carrinho", { size: 18 }) + ' Registrar compra</button>' +
        '<button type="button" class="btn secondary block" data-dact="copy-kitchen">' + A.icon("copiar", { size: 16 }) + ' Copiar resumo para o RITMO</button>' +
      '</div>' +
    '</section>';
  }

  function htmlSeguranca() {
    var esc = A.esc, seg = A.DIET_DATA().seguranca || {};
    var ts = tempStatusLine();
    return '<section class="card full">' +
      '<div class="card-head"><h2>' + A.icon("termometro", { size: 18 }) + ' Frigobar ≤ ' + (seg.frigobarMaxC || 4) + ' °C</h2><button type="button" class="btn sm primary" data-dact="temp-log">Registrar °C</button></div>' +
      '<p class="fs-md num m-0">Última conferência: <strong>' + esc(ts.txt) + '</strong></p>' +
      (ts.hot ? '<div class="knee-banner mt-3">' + A.icon("alerta", { size: 18 }) + '<span>Acima de 4 °C: ajuste o termostato e confira de novo.</span></div>' : '') +
    '</section>' +
    '<section class="card full">' +
      '<div class="card-head"><h2>Conservação na geladeira</h2></div>' +
      (seg.conservacao || []).map(function (c) { return '<div class="seg-kv"><strong>' + esc(c[0]) + '</strong><span class="num">' + esc(c[1]) + '</span></div>'; }).join("") +
      '<p class="fs-xs txt-dim mt-2 mb-0">Compras colocadas na despensa ganham prazo automático pelo limite inferior (frango/moída +1 dia, bife cru +3, sobras/potes +3).</p>' +
    '</section>' +
    '<section class="card full">' +
      '<div class="card-head"><h2>Refrigeração & Temperatura interna segura</h2></div>' +
      '<p class="fs-sm txt-muted mt-0 mb-2">' + esc(seg.refrigerar || "") + '</p>' +
      (seg.temperaturas || []).map(function (tp) { return '<div class="seg-kv"><strong>' + esc(tp[0]) + '</strong><span class="num">' + esc(tp[1]) + '</span></div>'; }).join("") +
    '</section>' +
    '<section class="card full">' +
      '<div class="card-head"><h2>Compras</h2></div>' +
      '<p class="fs-sm txt-muted m-0">' + esc(seg.compra || "") + '</p>' +
    '</section>';
  }

  function openTempSheet() {
    var cur = A.S.config && A.S.config.cozinha && A.S.config.cozinha.ultimaTemp;
    A.openSheet({
      title: "Registrar temperatura do frigobar",
      html:
        '<div class="field"><label class="field-label" for="fr-temp">Temperatura (°C)</label><input type="text" inputmode="decimal" class="input num" id="fr-temp" placeholder="Ex.: 3,5" value="' + A.esc(cur && cur.c != null ? String(cur.c).replace(".", ",") : "") + '"></div>' +
        '<p class="fs-xs txt-dim m-0">Ideal: 4 °C ou menos (confira com termômetro).</p>' +
        '<button type="button" class="btn primary block mt-2" id="fr-save">Salvar</button>',
      onMount: function (body) {
        body.querySelector("#fr-save").addEventListener("click", function () {
          var v = A.parseNum(body.querySelector("#fr-temp").value);
          if (v == null || v < -10 || v > 30) { A.toast("Informe um valor entre −10 e 30 °C"); return; }
          if (!A.S.config.cozinha) A.S.config.cozinha = { ultimaTemp: null, beterrabaPronta: true };
          A.S.config.cozinha.ultimaTemp = { c: A.round1(v), data: A.today() };
          A.save(); A.closeSheet();
          A.toast(v > 4 ? "Acima de 4 °C: ajuste o termostato" : "Temperatura registrada");
          A.render(false);
        });
      }
    });
  }

  function openCompraSheet(prefill) {
    var t = A.today(), esc = A.esc;
    var items = [prefill
      ? { item: prefill.nome || "", qtd: String(prefill.qtd || "1"), unidade: prefill.unidade || "kg", valor: "", porcoes: "" }
      : { item: "", qtd: "1", unidade: "kg", valor: "", porcoes: "" }];
    var orcIdToCheck = prefill && prefill.orcId ? prefill.orcId : null;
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
              var shelfDays = A.pantryShelfLifeDays ? A.pantryShelfLifeDays(it.item) : null;
              A.S.despensa.push({
                id: A.uid("d_"), item: it.item.trim(), foodId: "", qtd: po > 0 ? Math.round(po) : qtd,
                unidade: po > 0 ? "porções" : (it.unidade.trim() || "un"),
                local: "frigobar", preparo: null, compra: data,
                usarAte: shelfDays != null ? A.addDays(data, shelfDays) : null
              });
            }
          });
          if (orcIdToCheck) {
            A.ensureSemana(data).data.compras[orcIdToCheck] = true;
          }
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
        case "set-whey": switchWhey(btn.dataset.v === "com"); return;
        case "log-full-plan": logFullPlanToday(); return;
        case "open-trocas": openTrocasSheet(null, false); return;
        case "open-conf": openConferenciaSheet(false); return;
        case "agua": addWater(+btn.dataset.ml); return;
        case "agua-undo": {
          var dtA = A.ensureDiaDieta(t);
          var last = dtA.agua.log.pop();
          if (last) dtA.agua.ml = Math.max(0, dtA.agua.ml - last);
          A.save(); A.render(false); return;
        }
        case "meal-done": {
          var dtM = A.ensureDiaDieta(t), mid = btn.dataset.meal;
          var modo = dtM.modo === "3" ? "3" : "4", whey = A.dayWhey(t);
          if (!dtM.refeicoes[mid]) dtM.refeicoes[mid] = {};
          var r = dtM.refeicoes[mid];
          if (r.feita) {
            r.feita = false;
            if (!r.livre && !r.troca) delete r.macros;
          } else {
            r.feita = true;
            r.hora = A.parts().hm;
            if (!r.livre) {
              var op = r.opcaoId ? A.findOptionById(r.opcaoId) : null;
              if (!op || (!r.troca && ((op.modos && op.modos.indexOf(modo) < 0) || (op.whey && !whey) || (op.semWhey && whey)))) {
                op = A.defaultOptionFor(mid, modo, whey);
                r.opcaoId = op ? op.id : null;
              }
              if (op && !r.macros) {
                var mm = A.optionMacros(op, A.mealMultiplier(mid, modo, op));
                r.macros = { kcal: mm.kcal, p: mm.p, c: mm.c, g: mm.g, est: !!mm.est };
              }
            }
          }
          A.save(); A.render(false);
          // Sugestão opcional de baixa na despensa
          if (r.feita && !r.livre && r.opcaoId) {
            var opHit = A.findOptionById(r.opcaoId);
            if (opHit) {
              var foodIds = opHit.itens.map(function (it) { return it[0]; });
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
        case "meal-swap": openTrocasSheet(btn.dataset.meal, false); return;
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

        // Preparo 2 dias
        case "toggle-beterraba": {
          if (e.target.closest("button") && e.target.closest("button") !== btn && btn.tagName !== "BUTTON") return;
          if (!A.S.config.cozinha) A.S.config.cozinha = { ultimaTemp: null, beterrabaPronta: true };
          A.S.config.cozinha.beterrabaPronta = !A.S.config.cozinha.beterrabaPronta;
          prepDraft = null;
          A.save(); A.render(false);
          return;
        }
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
              '<div class="field"><label class="field-label" for="ps-m">Minutos</label><input type="text" inputmode="numeric" class="input num" id="ps-m" value="' + st.min + '"></div>' +
              '<button type="button" class="btn primary block" id="ps-ok">Salvar</button>',
            onMount: function (body) {
              body.querySelector("#ps-ok").addEventListener("click", function () {
                st.nome = body.querySelector("#ps-n").value.trim() || st.nome;
                st.min = Math.max(1, Math.round(A.parseNum(body.querySelector("#ps-m").value) || st.min));
                if (prepTimers[eln].stepIdx === ei && !prepTimers[eln].running) prepTimers[eln].leftSec = st.min * 60;
                A.closeSheet(); A.render(false);
              });
            }
          });
          return;
        }
        case "potes-toggle": potesPreview = !potesPreview; A.render(false); return;
        case "potes-copy": {
          var txt = potesList(t).map(function (p) { return p.label + "\n  " + p.desc; }).join("\n");
          A.shareText(txt, "Etiquetas dos 4 potes copiadas.");
          return;
        }
        case "potes-store": {
          var ate = A.addDays(t, 3);
          potesList(t).forEach(function (p) {
            A.S.despensa.push({
              id: A.uid("d_"), item: p.nome, foodId: "", qtd: 1,
              unidade: "pote", local: "frigobar", preparo: t, compra: null, usarAte: ate
            });
          });
          A.S.preparos.push({ id: A.uid("p_"), data: t, dias: 2, potes: 4 });
          A.save(); cozinhaTab = "despensa"; A.toast("4 potes guardados na despensa (até " + A.fmtShortDM(ate) + ")"); A.render(false);
          return;
        }

        // Compras & Orçamento
        case "orc-per": orcPeriodo = btn.dataset.v; A.render(false); return;
        case "orc-check": {
          var wkC = A.ensureSemana(t).data.compras;
          wkC[btn.dataset.id] = !wkC[btn.dataset.id];
          A.save(); A.render(false); return;
        }
        case "orc-clear":
          A.ensureSemana(t).data.compras = {};
          A.save(); A.render(false); return;
        case "orc-lancar":
          openCompraSheet({ orcId: btn.dataset.id, nome: btn.dataset.nome, qtd: btn.dataset.q, unidade: btn.dataset.u });
          return;
        case "comp-filter": comprasSemPrecoOnly = !comprasSemPrecoOnly; A.render(false); return;
        case "comp-add": openCompraSheet(null); return;

        // Segurança
        case "temp-log": openTempSheet(); return;
      }
    });
  }

  A.tabs.dieta = renderDieta;
})(window);
