/*! RITMO 2.0 · tab-treino.js */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;

  // Estado efêmero de UI
  var libState = { q: "", scope: "todos", grupo: "", eq: "", pickMode: false, picked: {}, onPick: null, returnHash: "#treino" };
  var rbDraft = null; // rascunho do construtor de rotina
  var detailMetric = "e1rm";
  var detailTip = "";
  var oldPromptShownId = null;

  function renderTreino(view, route) {
    bindEvents(view);
    if (route.sub !== "biblioteca" && libState.pickMode) {
      libState.pickMode = false;
      libState.picked = {};
      libState.onPick = null;
    }
    if (route.sub === "ativo") return renderAtivo(view);
    if (route.sub === "biblioteca") return renderBiblioteca(view);
    if (route.sub === "exercicio" && route.param) return renderExercicio(view, route.param);
    if (route.sub === "rotina") return renderRotinaBuilder(view, route.param || "nova");
    if (route.sub === "resumo" && route.param) return renderResumo(view, route.param);
    return renderHome(view);
  }

  function kneeBannerHtml() {
    return '<div class="knee-banner">' + A.icon("joelho", { size: 20 }) + '<span>' + A.esc(A.D().avisoJoelho) + '</span></div>';
  }

  function weekStripHtml(days) {
    var td = A.dow(A.today());
    return '<div class="week-strip">' + A.WEEK_SHORT.map(function (n, i) {
      return '<div class="week-day' + (i === td ? " today" : "") + (days.indexOf(i) > -1 ? " on" : "") + '"><span>' + n + '</span></div>';
    }).join("") + '</div>';
  }

  function groupLabel(g) { return g && A.SVG().GROUPS[g] ? A.SVG().GROUPS[g] : "Sem grupo"; }
  function eqLabel(eq) { return eq && A.SVG().EQUIP[eq] ? A.SVG().EQUIP[eq] : "Outro"; }

  function thumbForEx(ex, size, o) {
    o = o || {};
    var M = root.RITMO_MOTION;
    var meta = ex && !ex.id && ex.exId ? (A.exById(ex.exId) || { id: ex.exId, nome: ex.nome, grupo: ex.grupo, sec: ex.sec || [] }) : ex;
    if (!meta || (!meta.grupo && !(M && meta.id && Object.prototype.hasOwnProperty.call(M.MAP, meta.id)))) {
      return '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:' + Math.round(size * 0.24) + 'px;background:var(--rs-tile);display:inline-flex;align-items:center;justify-content:center;color:var(--c-warn);flex:none" aria-label="Definir músculo">' + A.icon("alerta", { size: Math.round(size * 0.5) }) + '</div>';
    }
    if (M && o.button) return M.thumbButton(meta, { size: size, animate: !!o.animate });
    if (M) return M.thumb(meta, { size: size });
    return A.SVG().muscleThumb(meta.grupo, { size: size, secondary: meta.sec || [] });
  }

  // ---------- #treino (início) ----------
  function renderHome(view) {
    var esc = A.esc, K = A.SVG();
    var metas = A.getMetas();
    var semana = A.weekTrainings();
    var knee = A.lastKneeCheckin();
    var showKnee = knee && knee.val >= 3;

    var rotHtml = A.S.rotinas.length ? A.S.rotinas.map(function (r) {
      var metasEx = r.exercicios.map(function (rx) { return A.exById(rx.exId); }).filter(Boolean);
      var thumbs = metasEx.slice(0, 3).map(function (ex) { return thumbForEx(ex, 36); }).join("");
      var extra = metasEx.length > 3 ? '<span class="routine-more num">+' + (metasEx.length - 3) + '</span>' : '';
      var hasKneeEx = showKnee && metasEx.some(function (ex) { return ex.joelho; });
      return '<div class="routine-card" data-rot-card="' + esc(r.id) + '">' +
        '<div class="row-between">' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<div class="row-wrap" style="gap:6px"><strong class="fs-md truncate">' + esc(r.nome) + '</strong>' + (hasKneeEx ? '<span class="tag knee">' + A.icon("joelho", { size: 13 }) + ' joelho</span>' : '') + '</div>' +
            '<span class="fs-xs txt-dim num">' + r.exercicios.length + (r.exercicios.length === 1 ? " exercício" : " exercícios") + '</span>' +
          '</div>' +
          '<button type="button" class="icon-btn dim" data-tact="rot-menu" data-id="' + esc(r.id) + '" aria-label="Opções da rotina ' + esc(r.nome) + '">' + A.icon("mais", { size: 20 }) + '</button>' +
        '</div>' +
        '<div class="row-between">' +
          '<div class="routine-thumbs">' + thumbs + extra + '</div>' +
          '<button type="button" class="btn sm primary" data-tact="start" data-id="' + esc(r.id) + '">' + A.icon("play", { size: 14 }) + ' Iniciar</button>' +
        '</div>' +
      '</div>';
    }).join("") : '<div class="empty-state">' + A.icon("tab_treino", { size: 36 }) + '<strong>Nenhuma rotina ainda</strong><span>Crie quantas quiser, sem limite.</span></div>';

    var histHtml = A.S.sessoes.length ? A.S.sessoes.slice(-6).reverse().map(function (ss) {
      var dur = Math.max(1, Math.round((ss.fim - ss.inicio) / 60000));
      var prs = (ss.prs || []).length;
      return '<button type="button" class="list-row-tap" data-tact="open-resumo" data-id="' + esc(ss.id) + '">' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<span class="tap-title truncate">' + esc(ss.rotina) + '</span>' +
          '<span class="fs-xs txt-dim num">' + esc(A.cap(A.fmtDate(ss.data))) + ' · ' + dur + ' min · ' + (ss.series || 0) + ' séries' + (ss.volume ? ' · ' + A.fmtNum(ss.volume, 0) + ' kg' : '') + '</span>' +
        '</div>' +
        (prs ? K.prBadge({ label: prs + (prs === 1 ? " PR" : " PRs") }) : '') +
        A.icon("chevron_dir", { size: 18 }) +
      '</button>';
    }).join("") : '<p class="fs-sm txt-muted m-0">Seus treinos finalizados aparecem aqui.</p>';

    // Recordes
    var prItems = [];
    A.allExercises().forEach(function (ex) {
      var h = A.calcHistory(ex.id);
      if (h.e1rm > 0) prItems.push({ ex: ex, txt: A.fmtKg(h.e1rmSet.kg) + " kg × " + h.e1rmSet.reps, sub: "1RM ~" + A.fmtKg(h.e1rm) + " kg", score: h.e1rmData });
      else if (h.maxKg > 0 && h.maxKgSet) prItems.push({ ex: ex, txt: A.fmtKg(h.maxKgSet.kg) + " kg × " + h.maxKgSet.reps, sub: "Carga máx.", score: h.maxKgData });
      else if (h.maxReps > 0) prItems.push({ ex: ex, txt: h.maxReps + " reps", sub: "Peso corporal", score: h.maxRepsData });
    });
    prItems.sort(function (a, b) { return a.score < b.score ? 1 : -1; });
    var prsHtml = prItems.length ? prItems.slice(0, 6).map(function (p) {
      return '<button type="button" class="list-row-tap" data-tact="open-ex" data-id="' + esc(p.ex.id) + '">' +
        thumbForEx(p.ex, 40) +
        '<div class="stack-sm grow" style="min-width:0"><span class="tap-title truncate">' + esc(p.ex.nome) + '</span><span class="fs-xs txt-dim num">' + esc(p.sub) + '</span></div>' +
        '<span class="tag pr num">' + esc(p.txt) + '</span>' +
      '</button>';
    }).join("") : '<p class="fs-sm txt-muted m-0">Seus recordes pessoais aparecem após o primeiro treino.</p>';

    var heat = A.weekHeat();
    view.innerHTML =
      '<div class="view-head"><div class="view-head-left"><h1 class="view-title">Treino</h1></div>' +
        '<button type="button" class="btn sm secondary" data-tact="open-lib">' + A.icon("busca", { size: 16 }) + ' Biblioteca</button>' +
      '</div>' +
      (showKnee ? '<div class="full">' + kneeBannerHtml() + '</div>' : '') +

      '<section class="card full">' +
        '<div class="card-head"><h2>Semana</h2><span class="fs-sm txt-muted num fw-semi">' + semana.count + '/' + metas.treinosSemana + ' (máx ' + metas.treinosMax + ')</span></div>' +
        weekStripHtml(semana.days) +
        '<div class="row mt-3">' +
          (A.S.ativo
            ? '<button type="button" class="btn primary grow" data-tact="open-ativo">' + A.icon("play", { size: 18 }) + ' Voltar ao treino ativo</button>'
            : '<button type="button" class="btn primary grow" data-tact="start" data-id="">' + A.icon("play", { size: 18 }) + ' Começar treino livre</button>') +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Minhas rotinas</h2><button type="button" class="btn sm secondary" data-tact="new-rot">' + A.icon("plus", { size: 16 }) + ' Nova</button></div>' +
        '<div class="stack">' + rotHtml + '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Mapa da semana</h2><span class="fs-xs txt-dim">séries feitas</span></div>' +
        K.bodyMap(heat, { mode: "week" }) +
        '<div class="map-legend"><span><i class="lv-dot"></i>0</span><span><i class="lv-dot l1"></i>1–5</span><span><i class="lv-dot l2"></i>6–11</span><span><i class="lv-dot l3"></i>12+</span></div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Últimos treinos</h2></div>' +
        histHtml +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Recordes pessoais</h2></div>' +
        prsHtml +
      '</section>' +

      '<section class="card full">' +
        '<div class="row-between">' +
          '<div class="stack-sm"><strong class="fs-md">Biblioteca de exercícios</strong><span class="fs-xs txt-dim num">' + A.allExercises().length + ' exercícios · ' + A.S.exPessoais.length + ' pessoais</span></div>' +
          '<button type="button" class="btn sm secondary" data-tact="open-lib">Abrir ' + A.icon("chevron_dir", { size: 16 }) + '</button>' +
        '</div>' +
        '<hr class="divider mt-3 mb-3">' +
        '<div class="row-between">' +
          '<div class="stack-sm"><strong class="fs-sm">Descanso padrão</strong><span class="fs-xs txt-dim">W = 50% (mín 30s) · D = 0s · F = +30s</span></div>' +
          '<div class="stepper">' +
            '<button type="button" data-tact="rest-def" data-d="-15" aria-label="Menos 15 segundos">' + A.icon("minus", { size: 18 }) + '</button>' +
            '<span class="step-val num">' + A.mmss(A.S.config.descansoPadrao) + '</span>' +
            '<button type="button" data-tact="rest-def" data-d="15" aria-label="Mais 15 segundos">' + A.icon("plus", { size: 18 }) + '</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    view.querySelectorAll("[data-rot-card]").forEach(function (card) {
      A.bindLongPress(card, function () { openRoutineMenu(card.dataset.rotCard); });
    });
  }

  function openRoutineMenu(rotId) {
    var r = A.S.rotinas.filter(function (x) { return x.id === rotId; })[0];
    if (!r) return;
    A.openSheet({
      title: r.nome,
      html: '<div class="stack">' +
        '<button type="button" class="btn secondary block" id="rm-edit">' + A.icon("editar", { size: 18 }) + ' Editar rotina</button>' +
        '<button type="button" class="btn secondary block" id="rm-dup">' + A.icon("copiar", { size: 18 }) + ' Duplicar rotina</button>' +
        '<button type="button" class="btn danger block" id="rm-del">' + A.icon("lixeira", { size: 18 }) + ' Apagar rotina</button>' +
      '</div>',
      onMount: function (body) {
        body.querySelector("#rm-edit").addEventListener("click", function () {
          A.closeSheet();
          rbDraft = null;
          A.navigate("#treino/rotina/" + encodeURIComponent(r.id), true);
        });
        body.querySelector("#rm-dup").addEventListener("click", function () {
          A.S.rotinas.push({
            id: A.uid("r_"),
            nome: r.nome + " (cópia)",
            criadoEm: Date.now(),
            atualizadoEm: Date.now(),
            exercicios: r.exercicios.map(function (x) { return Object.assign({}, x); })
          });
          A.save(); A.closeSheet(); A.toast("Rotina duplicada"); A.render(false);
        });
        body.querySelector("#rm-del").addEventListener("click", function () {
          A.confirmSheet({
            title: "Apagar rotina?",
            body: "Apagar “" + r.nome + "”? Os treinos já feitos continuam no histórico.",
            confirmText: "Apagar",
            danger: true,
            onConfirm: function () {
              A.S.rotinas = A.S.rotinas.filter(function (x) { return x.id !== r.id; });
              A.save(); A.toast("Rotina apagada"); A.render(false);
            }
          });
        });
      }
    });
  }

  // ---------- #treino/biblioteca ----------
  function renderBiblioteca(view) {
    var esc = A.esc, K = A.SVG();
    var pickCount = Object.keys(libState.picked).filter(function (k) { return libState.picked[k]; }).length;
    var groups = K.GROUP_ORDER;
    var equips = Object.keys(K.EQUIP);

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left">' +
          '<button type="button" class="back-btn" data-tact="lib-back" aria-label="Voltar">' + A.icon("chevron_dir", { size: 20 }) + '</button>' +
          '<h1 class="view-title">' + (libState.pickMode ? "Adicionar exercícios" : "Biblioteca") + '</h1>' +
        '</div>' +
        '<button type="button" class="btn sm primary" data-tact="ex-create">' + A.icon("plus", { size: 16 }) + ' Criar</button>' +
      '</div>' +

      '<section class="card full">' +
        '<div class="search-wrap">' + A.icon("busca", { size: 18 }) +
          '<input type="search" class="input" id="lib-q" placeholder="Buscar exercício ou músculo..." value="' + esc(libState.q) + '" aria-label="Buscar exercício">' +
        '</div>' +
        '<div class="segmented mt-2" role="radiogroup" aria-label="Filtro de origem">' +
          '<button type="button" role="radio" aria-checked="' + (libState.scope === "todos" ? "true" : "false") + '" data-tact="lib-scope" data-v="todos">Todos</button>' +
          '<button type="button" role="radio" aria-checked="' + (libState.scope === "meus" ? "true" : "false") + '" data-tact="lib-scope" data-v="meus">Meus (' + A.S.exPessoais.length + ')</button>' +
        '</div>' +
        '<div class="chip-scroll mt-2">' +
          groups.map(function (g) {
            var on = libState.grupo === g;
            return '<button type="button" class="chip' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" data-tact="lib-grupo" data-v="' + g + '">' + esc(K.GROUPS[g]) + '</button>';
          }).join("") +
        '</div>' +
        '<div class="chip-scroll">' +
          equips.map(function (eq) {
            var on = libState.eq === eq;
            return '<button type="button" class="chip' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" data-tact="lib-eq" data-v="' + eq + '">' + K.equipIcon(eq, { size: 15 }) + ' ' + esc(K.EQUIP[eq]) + '</button>';
          }).join("") +
        '</div>' +
      '</section>' +

      '<section class="card full" id="lib-list-card"></section>' +

      (libState.pickMode
        ? '<section class="card full" style="position:sticky;bottom:calc(var(--tabh) + env(safe-area-inset-bottom) + 8px);z-index:18;box-shadow:var(--shadow-float)">' +
            '<button type="button" class="btn primary block" id="lib-pick-confirm" data-tact="lib-pick-done"' + (pickCount ? '' : ' disabled') + '>Adicionar (' + pickCount + ')</button>' +
          '</section>'
        : '<div class="full"><button type="button" class="btn primary block" data-tact="ex-create">' + A.icon("plus", { size: 18 }) + ' Criar exercício</button></div>');

    renderLibResults(view);
    var qInp = view.querySelector("#lib-q");
    if (qInp) {
      qInp.addEventListener("input", function () {
        libState.q = qInp.value;
        renderLibResults(view);
      });
    }
  }

  function renderLibResults(view) {
    var box = view.querySelector("#lib-list-card");
    if (!box) return;
    var esc = A.esc, qn = A.norm(libState.q);
    var list = A.allExercises().filter(function (ex) {
      if (libState.scope === "meus" && !ex.pessoal) return false;
      if (libState.grupo && ex.grupo !== libState.grupo) return false;
      if (libState.eq && ex.eq !== libState.eq) return false;
      if (qn) {
        var hay = A.norm(ex.nome + " " + groupLabel(ex.grupo) + " " + eqLabel(ex.eq));
        if (hay.indexOf(qn) < 0) return false;
      }
      return true;
    });
    if (!list.length) {
      box.innerHTML =
        '<div class="empty-state">' + A.icon("busca", { size: 36 }) +
        '<strong>Nenhum exercício encontrado</strong>' +
        (libState.q.trim()
          ? '<button type="button" class="btn sm primary mt-2" data-tact="ex-create-named" data-name="' + esc(libState.q.trim()) + '">Criar “' + esc(libState.q.trim()) + '”</button>'
          : '<span>Tente limpar os filtros.</span>') +
        '</div>';
      return;
    }
    box.innerHTML = list.map(function (ex) {
      var picked = !!libState.picked[ex.id];
      var badges =
        (ex.pessoal ? ' <span class="tag accent">Meu</span>' : '') +
        (ex.revisar && !ex.grupo ? ' <span class="tag warn">Definir músculo</span>' : '') +
        (ex.joelho ? ' <span class="tag knee">' + A.icon("joelho", { size: 12 }) + ' joelho</span>' : '');
      var right = libState.pickMode
        ? '<span class="tick-wrap"><span class="tick-box" style="' + (picked ? "background:var(--accent);border-color:var(--accent);color:var(--on-accent)" : "") + '">' + (picked ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span></span>'
        : A.icon("chevron_dir", { size: 18 });
      return '<div class="lib-row">' +
        thumbForEx(ex, 44, { button: true }) +
        '<button type="button" class="lib-row-main" data-tact="' + (libState.pickMode ? "lib-pick-toggle" : "open-ex") + '" data-id="' + esc(ex.id) + '"' +
          (libState.pickMode ? ' aria-pressed="' + (picked ? "true" : "false") + '"' : '') + '>' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<span class="tap-title truncate">' + esc(ex.nome) + '</span>' +
            '<span class="row-wrap" style="gap:4px"><span class="fs-xs txt-dim">' + esc(groupLabel(ex.grupo)) + ' · ' + esc(eqLabel(ex.eq)) + '</span>' + badges + '</span>' +
          '</div>' + right +
        '</button></div>';
    }).join("");
  }

  function openMotionSheet(exId) {
    var ex = A.exById(exId), M = root.RITMO_MOTION;
    if (!ex) return;
    if (!M) { A.navigate("#treino/exercicio/" + encodeURIComponent(ex.id), true); return; }
    var hideDetail = libState.pickMode && A.parseRoute().sub === "biblioteca";
    A.openSheet({
      title: ex.nome, cls: "sheet-motion",
      html: M.stageHtml(ex, { kneeText: A.D().avisoJoelho }) +
        (hideDetail ? "" : '<button type="button" class="btn secondary block" id="rm-open-detail">' + A.icon("grafico", { size: 16 }) + " Histórico e recordes</button>"),
      onMount: function (body) {
        M.bindStage(body);
        var b = body.querySelector("#rm-open-detail");
        if (b) b.addEventListener("click", function () { A.closeSheet(); A.navigate("#treino/exercicio/" + encodeURIComponent(ex.id), true); });
      }
    });
  }

  function openExerciseSheet(existing, prefillName, onCreated) {
    var isLib = existing && !existing.pessoal;
    var K = A.SVG(), esc = A.esc;
    if (isLib) {
      // Editar overrides (nota, descanso, joelho)
      var restCur = A.exDefaultRest(existing);
      A.openSheet({
        title: "Ajustar exercício",
        html:
          '<div class="row" style="gap:12px">' + thumbForEx(existing, 56) +
            '<div class="stack-sm grow"><strong class="fs-md">' + esc(existing.nome) + '</strong><span class="fs-xs txt-dim">' + esc(groupLabel(existing.grupo)) + ' · ' + esc(eqLabel(existing.eq)) + '</span></div>' +
          '</div>' +
          '<div class="field"><label class="field-label" for="ov-nota">Nota pessoal</label><textarea class="input" id="ov-nota" placeholder="Ex.: banco inclinado no 3º furo">' + esc(existing.nota || "") + '</textarea></div>' +
          '<div class="row-between"><span class="field-label m-0">Descanso padrão</span>' +
            '<div class="stepper"><button type="button" id="ov-rminus" aria-label="Diminuir">' + A.icon("minus", { size: 18 }) + '</button><span class="step-val num" id="ov-rval">' + A.mmss(restCur) + '</span><button type="button" id="ov-rplus" aria-label="Aumentar">' + A.icon("plus", { size: 18 }) + '</button></div>' +
          '</div>' +
          '<div class="switch-row"><div><strong class="fs-sm">Alerta de joelho</strong><span class="fs-xs txt-dim" style="display:block">Mostra o selo ⚠ e lembra de observar</span></div><button type="button" class="switch knee-sw" role="switch" id="ov-knee" aria-checked="' + (existing.joelho ? "true" : "false") + '" aria-label="Alerta de joelho"></button></div>' +
          '<button type="button" class="btn primary block" id="ov-save">Salvar ajustes</button>',
        onMount: function (body) {
          var rest = restCur, knee = !!existing.joelho;
          body.querySelector("#ov-rminus").addEventListener("click", function () { rest = Math.max(0, rest - 15); body.querySelector("#ov-rval").textContent = A.mmss(rest); });
          body.querySelector("#ov-rplus").addEventListener("click", function () { rest = Math.min(300, rest + 15); body.querySelector("#ov-rval").textContent = A.mmss(rest); });
          var sw = body.querySelector("#ov-knee");
          sw.addEventListener("click", function () { knee = !knee; sw.setAttribute("aria-checked", knee ? "true" : "false"); });
          body.querySelector("#ov-save").addEventListener("click", function () {
            A.S.exOverrides[existing.id] = { nota: body.querySelector("#ov-nota").value.trim(), descanso: rest, joelho: knee };
            A.save(); A.closeSheet(); A.toast("Ajustes salvos"); A.render(false);
          });
        }
      });
      return;
    }

    // Criar ou editar exercício pessoal
    var draft = {
      nome: existing ? existing.nome : (prefillName || ""),
      grupo: existing ? (existing.grupo || "peito") : "peito",
      sec: existing ? (existing.sec || []).slice() : [],
      eq: existing ? (existing.eq || "halter") : "halter",
      dica: existing ? (existing.dica || "") : "",
      descanso: existing && existing.descanso != null ? existing.descanso : A.S.config.descansoPadrao,
      joelho: existing ? !!existing.joelho : false
    };

    A.openSheet({
      title: existing ? "Editar exercício" : "Criar exercício",
      html:
        '<div class="row" style="gap:12px;align-items:center">' +
          '<div id="ce-preview">' + K.muscleThumb(draft.grupo, { size: 64, secondary: draft.sec }) + '</div>' +
          '<div class="stack-sm grow"><span class="fs-xs txt-dim">Prévia anatômica</span><strong class="fs-sm" id="ce-preview-lbl">' + esc(K.GROUPS[draft.grupo]) + '</strong></div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="ce-nome">Nome *</label><input type="text" class="input" id="ce-nome" placeholder="Ex.: Remada no TRX" value="' + esc(draft.nome) + '"><div id="ce-dup" class="fs-xs txt-knee"></div></div>' +
        '<div class="field"><span class="field-label">Músculo principal *</span><div class="muscle-grid" id="ce-grupos">' +
          K.GROUP_ORDER.map(function (g) {
            return '<button type="button" class="muscle-pick' + (draft.grupo === g ? " on" : "") + '" data-g="' + g + '">' + K.muscleThumb(g, { size: 42 }) + '<span>' + esc(K.GROUPS[g]) + '</span></button>';
          }).join("") +
        '</div></div>' +
        '<div class="field"><span class="field-label">Secundários</span><div class="chip-scroll" id="ce-sec"></div></div>' +
        '<div class="field"><span class="field-label">Equipamento *</span><div class="chip-scroll" id="ce-eq">' +
          Object.keys(K.EQUIP).map(function (eq) {
            return '<button type="button" class="chip' + (draft.eq === eq ? " on" : "") + '" data-eq="' + eq + '">' + K.equipIcon(eq, { size: 15 }) + ' ' + esc(K.EQUIP[eq]) + '</button>';
          }).join("") +
        '</div></div>' +
        '<div class="field"><label class="field-label" for="ce-dica">Observação de execução</label><textarea class="input" id="ce-dica" placeholder="Ex.: cotovelos a 45°, pausa de 1 s">' + esc(draft.dica) + '</textarea></div>' +
        '<div class="row-between"><span class="field-label m-0">Descanso padrão</span>' +
          '<div class="stepper"><button type="button" id="ce-rminus" aria-label="Diminuir">' + A.icon("minus", { size: 18 }) + '</button><span class="step-val num" id="ce-rval">' + A.mmss(draft.descanso) + '</span><button type="button" id="ce-rplus" aria-label="Aumentar">' + A.icon("plus", { size: 18 }) + '</button></div>' +
        '</div>' +
        '<div class="switch-row"><div><strong class="fs-sm">Alerta de joelho</strong><span class="fs-xs txt-dim" style="display:block">Mostra o selo ⚠ e lembra de observar</span></div><button type="button" class="switch knee-sw" role="switch" id="ce-knee" aria-checked="' + (draft.joelho ? "true" : "false") + '" aria-label="Alerta de joelho"></button></div>' +
        '<button type="button" class="btn primary block" id="ce-save">Salvar exercício</button>' +
        (existing ? '<button type="button" class="btn danger block" id="ce-del">Apagar exercício</button>' : ''),
      onMount: function (body) {
        function refreshPreview() {
          body.querySelector("#ce-preview").innerHTML = K.muscleThumb(draft.grupo, { size: 64, secondary: draft.sec });
          body.querySelector("#ce-preview-lbl").textContent = K.GROUPS[draft.grupo] + (draft.sec.length ? " + " + draft.sec.map(function (s) { return K.GROUPS[s]; }).join(", ") : "");
          var secBox = body.querySelector("#ce-sec");
          secBox.innerHTML = K.GROUP_ORDER.filter(function (g) { return g !== "cardio" && g !== "mobilidade" && g !== "corpo_todo"; }).map(function (g) {
            var dis = g === draft.grupo;
            var on = !dis && draft.sec.indexOf(g) > -1;
            return '<button type="button" class="chip' + (on ? " on" : "") + '" data-sg="' + g + '"' + (dis ? " disabled" : "") + '>' + esc(K.GROUPS[g]) + '</button>';
          }).join("");
        }
        refreshPreview();
        body.querySelector("#ce-grupos").addEventListener("click", function (e) {
          var b = e.target.closest("[data-g]"); if (!b) return;
          draft.grupo = b.dataset.g;
          draft.sec = draft.sec.filter(function (s) { return s !== draft.grupo; });
          body.querySelectorAll("#ce-grupos .muscle-pick").forEach(function (x) { x.classList.toggle("on", x.dataset.g === draft.grupo); });
          refreshPreview();
        });
        body.querySelector("#ce-sec").addEventListener("click", function (e) {
          var b = e.target.closest("[data-sg]"); if (!b || b.disabled) return;
          var sg = b.dataset.sg, idx = draft.sec.indexOf(sg);
          if (idx > -1) draft.sec.splice(idx, 1); else draft.sec.push(sg);
          refreshPreview();
        });
        body.querySelector("#ce-eq").addEventListener("click", function (e) {
          var b = e.target.closest("[data-eq]"); if (!b) return;
          draft.eq = b.dataset.eq;
          body.querySelectorAll("#ce-eq .chip").forEach(function (x) { x.classList.toggle("on", x.dataset.eq === draft.eq); });
        });
        body.querySelector("#ce-rminus").addEventListener("click", function () { draft.descanso = Math.max(0, draft.descanso - 15); body.querySelector("#ce-rval").textContent = A.mmss(draft.descanso); });
        body.querySelector("#ce-rplus").addEventListener("click", function () { draft.descanso = Math.min(300, draft.descanso + 15); body.querySelector("#ce-rval").textContent = A.mmss(draft.descanso); });
        var sw = body.querySelector("#ce-knee");
        sw.addEventListener("click", function () { draft.joelho = !draft.joelho; sw.setAttribute("aria-checked", draft.joelho ? "true" : "false"); });
        body.querySelector("#ce-save").addEventListener("click", function () {
          var nome = body.querySelector("#ce-nome").value.trim();
          var dupBox = body.querySelector("#ce-dup");
          if (!nome) { dupBox.textContent = "Informe o nome do exercício."; return; }
          var k = A.norm(nome);
          var clash = A.allExercises().filter(function (x) { return A.norm(x.nome) === k && (!existing || x.id !== existing.id); })[0];
          if (clash) {
            dupBox.innerHTML = 'Já existe “' + esc(clash.nome) + '”. <button type="button" class="inline-link" id="ce-open-clash">Abrir?</button>';
            var oc = dupBox.querySelector("#ce-open-clash");
            if (oc) oc.addEventListener("click", function () { A.closeSheet(); A.navigate("#treino/exercicio/" + encodeURIComponent(clash.id), true); });
            return;
          }
          var obj;
          if (existing) {
            obj = A.S.exPessoais.filter(function (x) { return x.id === existing.id; })[0];
            if (obj) {
              obj.nome = nome; obj.grupo = draft.grupo; obj.sec = draft.sec; obj.eq = draft.eq;
              obj.dica = body.querySelector("#ce-dica").value.trim();
              obj.descanso = draft.descanso; obj.joelho = draft.joelho; obj.revisar = false;
            }
            A.toast("Exercício atualizado");
          } else {
            obj = {
              id: A.uid("u_"), nome: nome, grupo: draft.grupo, sec: draft.sec, eq: draft.eq,
              dica: body.querySelector("#ce-dica").value.trim(), descanso: draft.descanso, joelho: draft.joelho,
              revisar: false, criadoEm: Date.now()
            };
            A.S.exPessoais.push(obj);
            A.toast("Exercício criado");
          }
          A.save(); A.closeSheet();
          if (onCreated && obj) onCreated(obj);
          else A.render(false);
        });
        if (existing) {
          body.querySelector("#ce-del").addEventListener("click", function () {
            A.confirmSheet({
              title: "Apagar exercício?",
              body: "Apagar “" + existing.nome + "”? Sessões antigas mantêm o nome e os números.",
              confirmText: "Apagar", danger: true,
              onConfirm: function () {
                A.S.exPessoais = A.S.exPessoais.filter(function (x) { return x.id !== existing.id; });
                A.S.rotinas.forEach(function (r) { r.exercicios = r.exercicios.filter(function (x) { return x.exId !== existing.id; }); });
                A.save(); A.toast("Exercício apagado"); A.navigate("#treino/biblioteca", false);
              }
            });
          });
        }
      }
    });
  }

  function openQuickCreateSheet(onCreated) {
    var K = A.SVG(), esc = A.esc;
    A.openSheet({
      title: "Criar rápido",
      html:
        '<div class="field"><label class="field-label" for="qc-nome">Nome *</label><input type="text" class="input" id="qc-nome" placeholder="Ex.: Elevação lateral inclinada"></div>' +
        '<div class="field"><label class="field-label" for="qc-grupo">Músculo principal *</label><select class="input" id="qc-grupo">' +
          K.GROUP_ORDER.map(function (g) { return '<option value="' + g + '">' + esc(K.GROUPS[g]) + '</option>'; }).join("") +
        '</select></div>' +
        '<div class="field"><label class="field-label" for="qc-eq">Equipamento</label><select class="input" id="qc-eq">' +
          Object.keys(K.EQUIP).map(function (eq) { return '<option value="' + eq + '">' + esc(K.EQUIP[eq]) + '</option>'; }).join("") +
        '</select></div>' +
        '<div class="switch-row"><strong class="fs-sm">Alerta de joelho</strong><button type="button" class="switch knee-sw" role="switch" id="qc-knee" aria-checked="false" aria-label="Alerta de joelho"></button></div>' +
        '<button type="button" class="btn primary block" id="qc-save">Salvar e adicionar</button>',
      onMount: function (body) {
        var knee = false;
        body.querySelector("#qc-knee").addEventListener("click", function (e) { knee = !knee; e.currentTarget.setAttribute("aria-checked", knee ? "true" : "false"); });
        body.querySelector("#qc-save").addEventListener("click", function () {
          var nome = body.querySelector("#qc-nome").value.trim();
          if (!nome) { A.toast("Dê um nome ao exercício"); return; }
          var existing = A.exByName(nome);
          if (existing) { A.closeSheet(); onCreated(existing); return; }
          var obj = {
            id: A.uid("u_"), nome: nome, grupo: body.querySelector("#qc-grupo").value, sec: [],
            eq: body.querySelector("#qc-eq").value, dica: "", descanso: A.S.config.descansoPadrao,
            joelho: knee, revisar: false, criadoEm: Date.now()
          };
          A.S.exPessoais.push(obj); A.save(); A.closeSheet(); A.toast("Exercício adicionado"); onCreated(obj);
        });
      }
    });
  }

  // ---------- #treino/exercicio/<exId> ----------
  function renderExercicio(view, exId) {
    var ex = A.exById(exId), esc = A.esc;
    if (!ex) {
      view.innerHTML = '<div class="empty-state full"><strong>Exercício não encontrado</strong><button type="button" class="btn sm primary" data-tact="open-lib">Ir para biblioteca</button></div>';
      return;
    }
    var h = A.calcHistory(ex.id);
    var isBW = h.e1rm === 0 && h.maxKg === 0;
    if (isBW && (detailMetric === "e1rm" || detailMetric === "maxKg" || detailMetric === "vol")) detailMetric = "maxReps";
    if (!isBW && (detailMetric === "maxReps" || detailMetric === "totReps")) detailMetric = "e1rm";

    var segHtml = isBW
      ? '<button type="button" role="radio" aria-checked="' + (detailMetric === "maxReps" ? "true" : "false") + '" data-tact="det-metric" data-v="maxReps">Reps máx.</button>' +
        '<button type="button" role="radio" aria-checked="' + (detailMetric === "totReps" ? "true" : "false") + '" data-tact="det-metric" data-v="totReps">Total de reps</button>'
      : '<button type="button" role="radio" aria-checked="' + (detailMetric === "e1rm" ? "true" : "false") + '" data-tact="det-metric" data-v="e1rm">1RM est.</button>' +
        '<button type="button" role="radio" aria-checked="' + (detailMetric === "maxKg" ? "true" : "false") + '" data-tact="det-metric" data-v="maxKg">Carga máx.</button>' +
        '<button type="button" role="radio" aria-checked="' + (detailMetric === "vol" ? "true" : "false") + '" data-tact="det-metric" data-v="vol">Volume</button>';

    var chartPts = h.sessions.map(function (s) {
      var val = 0;
      if (detailMetric === "e1rm") val = s.e1rm;
      else if (detailMetric === "maxKg") val = s.maxKg;
      else if (detailMetric === "vol") val = s.vol;
      else if (detailMetric === "maxReps") val = s.maxReps;
      else val = s.validSets.reduce(function (acc, st) { return acc + (A.parseNum(st.reps) || 0); }, 0);
      return { data: s.data, val: val, s: s };
    }).filter(function (p) { return p.val > 0; });

    var chartHtml = buildDetailChart(chartPts, detailMetric);
    var recHtml = isBW
      ? '<div class="metric-box"><strong class="num">' + (h.maxReps || "—") + '</strong><span>Reps máx.</span></div>' +
        '<div class="metric-box"><strong class="num">' + esc(h.maxRepsData ? A.fmtShortDM(h.maxRepsData) : "—") + '</strong><span>Data</span></div>'
      : '<div class="metric-box"><strong class="num">' + (h.e1rm ? A.fmtKg(h.e1rm) + " kg" : "—") + '</strong><span>1RM est.</span></div>' +
        '<div class="metric-box"><strong class="num">' + (h.maxKg ? A.fmtKg(h.maxKg) + " kg" : "—") + '</strong><span>Maior carga</span></div>' +
        '<div class="metric-box"><strong class="num">' + (h.e1rmSet ? A.fmtKg(h.e1rmSet.kg) + "×" + h.e1rmSet.reps : "—") + '</strong><span>Melhor série</span></div>' +
        '<div class="metric-box"><strong class="num">' + (h.bestVol ? A.fmtNum(h.bestVol, 0) : "—") + '</strong><span>Maior volume</span></div>';

    var histHtml = h.sessions.slice().reverse().map(function (s) {
      var setsTxt = s.sets.map(function (st) {
        var lbl = (st.kg > 0 ? A.fmtKg(st.kg) + "×" : "") + (st.reps || 0);
        return st.tipo === "W" ? '<span class="txt-dim">' + esc(lbl) + ' (W)</span>' : '<span>' + esc(lbl) + (st.tipo !== "N" ? ' (' + esc(st.tipo) + ')' : '') + '</span>';
      }).join(" · ");
      return '<div class="list-row"><div class="stack-sm grow"><strong class="fs-sm num">' + esc(A.fmtShortDM(s.data)) + ' · ' + esc(s.rotina) + '</strong><span class="fs-xs num">' + setsTxt + '</span></div></div>';
    }).join("") || '<p class="fs-sm txt-muted m-0">Sem registros ainda.</p>';

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left">' +
          '<button type="button" class="back-btn" data-tact="back" aria-label="Voltar">' + A.icon("chevron_dir", { size: 20 }) + '</button>' +
          '<h1 class="view-title">' + esc(ex.nome) + '</h1>' +
        '</div>' +
        '<button type="button" class="btn sm secondary" data-tact="ex-edit" data-id="' + esc(ex.id) + '">' + A.icon("editar", { size: 16 }) + ' Editar</button>' +
      '</div>' +

      '<section class="card full">' +
        (root.RITMO_MOTION
          ? root.RITMO_MOTION.stageHtml(ex, { kneeText: A.D().avisoJoelho }) + (ex.nota && ex.nota !== ex.dica ? '<p class="fs-xs txt-dim" style="margin:8px 0 0">Nota: ' + esc(ex.nota) + '</p>' : '')
          : '<div class="row" style="gap:14px">' + thumbForEx(ex, 72) +
              '<div class="stack-sm grow" style="min-width:0">' +
                '<div class="row-wrap" style="gap:6px"><span class="tag">' + esc(groupLabel(ex.grupo)) + '</span><span class="tag">' + esc(eqLabel(ex.eq)) + '</span>' + (ex.pessoal ? '<span class="tag accent">Meu</span>' : '') + (ex.revisar && !ex.grupo ? '<span class="tag warn">Definir músculo</span>' : '') + (ex.joelho ? '<span class="tag knee">' + A.icon("joelho", { size: 12 }) + ' joelho</span>' : '') + '</div>' +
                (ex.dica ? '<p class="fs-sm txt-muted m-0">' + esc(ex.dica) + '</p>' : '') +
                (ex.nota && ex.nota !== ex.dica ? '<p class="fs-xs txt-dim m-0">Nota: ' + esc(ex.nota) + '</p>' : '') +
              '</div>' +
            '</div>') +
      '</section>' +

      '<section class="card full">' +
        '<div class="segmented mb-3" role="radiogroup" aria-label="Métrica de evolução">' + segHtml + '</div>' +
        chartHtml +
        '<div class="chart-tip num" id="det-chart-tip">' + esc(detailTip || "Toque num ponto para ver os detalhes.") + '</div>' +
      '</section>' +

      '<section class="card full"><div class="card-head"><h2>Recordes</h2></div><div class="' + (isBW ? "grid-2" : "grid-4") + '">' + recHtml + '</div></section>' +
      '<section class="card full"><div class="card-head"><h2>Histórico</h2></div><div class="list-clean">' + histHtml + '</div></section>';

    if (root.RITMO_MOTION) root.RITMO_MOTION.bindStage(view);
  }

  function buildDetailChart(pts, metric) {
    if (!pts.length) return '<div class="empty-state">' + A.icon("grafico", { size: 32 }) + '<span>Registre pelo menos 1 treino para ver a evolução.</span></div>';
    var W = 360, H = 160, padL = 34, padR = 14, padT = 16, padB = 26;
    var vals = pts.map(function (p) { return p.val; });
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mn === mx) { mn = Math.max(0, mn - 5); mx = mx + 5; }
    var span = mx - mn || 1;
    var step = pts.length > 1 ? (W - padL - padR) / (pts.length - 1) : 0;
    var coords = pts.map(function (p, i) {
      var x = pts.length > 1 ? padL + i * step : (padL + W - padR) / 2;
      var y = H - padB - ((p.val - mn) / span) * (H - padT - padB);
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, p: p };
    });
    var d = coords.map(function (c, i) { return (i ? "L" : "M") + c.x + "," + c.y; }).join("");
    var area = coords.length > 1 ? '<path d="' + d + 'L' + coords[coords.length - 1].x + ',' + (H - padB) + 'L' + coords[0].x + ',' + (H - padB) + 'Z" fill="var(--c-treino)" fill-opacity="0.14"/>' : '';
    var unit = (metric === "maxReps" || metric === "totReps") ? " reps" : " kg";
    var grid = [mn, (mn + mx) / 2, mx].map(function (gv) {
      var gy = H - padB - ((gv - mn) / span) * (H - padT - padB);
      return '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="2 3"/>' +
        '<text x="' + (padL - 4) + '" y="' + (gy + 4).toFixed(1) + '" font-size="10" fill="var(--dim)" text-anchor="end">' + Math.round(gv) + '</text>';
    }).join("");
    var dots = coords.map(function (c, i) {
      var isLast = i === coords.length - 1;
      var tip = A.fmtShortDM(c.p.data) + " · " + (c.p.s.maxKg > 0 ? A.fmtKg(c.p.s.maxKg) + " kg · " : "") + A.fmtKg(c.p.val) + unit;
      var lbl = (i === 0 || isLast || (coords.length > 4 && i === Math.floor(coords.length / 2)))
        ? '<text x="' + c.x + '" y="' + (H - 6) + '" font-size="10" fill="var(--dim)" text-anchor="middle">' + A.fmtShortDM(c.p.data) + '</text>' : '';
      return '<circle cx="' + c.x + '" cy="' + c.y + '" r="' + (isLast ? 5.5 : 4) + '" fill="var(--c-treino)" stroke="var(--card)" stroke-width="2" style="cursor:pointer" data-tact="det-pt" data-tip="' + A.esc(tip) + '" tabindex="0" role="button" aria-label="' + A.esc(tip) + '"/>' + lbl;
    }).join("");
    return '<div class="line-chart-wrap"><svg class="line-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de evolução do exercício">' +
      grid + area + (coords.length > 1 ? '<path d="' + d + '" fill="none" stroke="var(--c-treino)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' : '') + dots + '</svg></div>';
  }

  // ---------- #treino/rotina/<id|nova> ----------
  function ensureRbDraft(id) {
    if (rbDraft && rbDraft._routeId === id) return rbDraft;
    if (id && id !== "nova") {
      var found = A.S.rotinas.filter(function (r) { return r.id === id; })[0];
      if (found) {
        rbDraft = {
          _routeId: id, id: found.id, nome: found.nome, dirty: false,
          exercicios: found.exercicios.map(function (x) { return Object.assign({}, x); })
        };
        return rbDraft;
      }
    }
    rbDraft = { _routeId: id || "nova", id: null, nome: "", dirty: false, exercicios: [] };
    return rbDraft;
  }

  function renderRotinaBuilder(view, id) {
    var d = ensureRbDraft(id), esc = A.esc, K = A.SVG();
    var suggestions = ["Push", "Pull", "Legs", "Treino A", "Treino B", "Treino C", "Full body"];
    var itemsHtml = d.exercicios.length ? d.exercicios.map(function (rx, idx) {
      var meta = A.exById(rx.exId) || { id: rx.exId, nome: "Exercício", grupo: null, sec: [] };
      var rSec = A.exDefaultRest(meta, rx.descanso);
      return '<div class="rb-item" draggable="true" data-rb-idx="' + idx + '">' +
        '<div class="row-between">' +
          '<div class="row grow" style="min-width:0;gap:8px">' +
            '<span class="rb-drag" aria-hidden="true">' + A.icon("arrastar", { size: 18 }) + '</span>' +
            '<span class="fs-xs txt-dim num fw-bold">' + (idx + 1) + '</span>' +
            thumbForEx(meta, 44, { button: true, animate: true }) +
            '<div class="stack-sm grow" style="min-width:0"><strong class="fs-sm truncate">' + esc(meta.nome) + '</strong>' + (rx.nota ? '<span class="fs-xs txt-dim truncate">' + esc(rx.nota) + '</span>' : '') + '</div>' +
          '</div>' +
          '<div class="row" style="gap:2px">' +
            '<button type="button" class="icon-btn dim" data-tact="rb-up" data-i="' + idx + '"' + (idx === 0 ? " disabled" : "") + ' aria-label="Mover para cima">' + A.icon("seta_cima", { size: 18 }) + '</button>' +
            '<button type="button" class="icon-btn dim" data-tact="rb-down" data-i="' + idx + '"' + (idx === d.exercicios.length - 1 ? " disabled" : "") + ' aria-label="Mover para baixo">' + A.icon("seta_baixo", { size: 18 }) + '</button>' +
            '<button type="button" class="icon-btn dim" data-tact="rb-menu" data-i="' + idx + '" aria-label="Mais opções">' + A.icon("mais", { size: 18 }) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="row-between">' +
          '<div class="row" style="gap:6px"><span class="fs-xs txt-muted">Séries</span><div class="stepper"><button type="button" data-tact="rb-ser" data-i="' + idx + '" data-d="-1" aria-label="Menos série">' + A.icon("minus", { size: 15 }) + '</button><span class="step-val num" style="min-width:34px">' + rx.series + '</span><button type="button" data-tact="rb-ser" data-i="' + idx + '" data-d="1" aria-label="Mais série">' + A.icon("plus", { size: 15 }) + '</button></div></div>' +
          '<div class="row" style="gap:6px"><span class="fs-xs txt-muted">Desc.</span><div class="stepper"><button type="button" data-tact="rb-rest" data-i="' + idx + '" data-d="-15" aria-label="Menos 15s">' + A.icon("minus", { size: 15 }) + '</button><span class="step-val num" style="min-width:46px">' + A.mmss(rSec) + '</span><button type="button" data-tact="rb-rest" data-i="' + idx + '" data-d="15" aria-label="Mais 15s">' + A.icon("plus", { size: 15 }) + '</button></div></div>' +
        '</div>' +
      '</div>';
    }).join("") : '<div class="empty-state"><strong>Nenhum exercício na rotina</strong><span>Adicione da biblioteca ou crie rápido abaixo.</span></div>';

    var heatList = d.exercicios.map(function (rx) {
      var m = A.exById(rx.exId);
      return m && m.grupo ? { grupo: m.grupo, secundarios: m.sec || [], series: rx.series } : null;
    }).filter(Boolean);

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left">' +
          '<button type="button" class="back-btn" data-tact="rb-back" aria-label="Voltar">' + A.icon("chevron_dir", { size: 20 }) + '</button>' +
          '<h1 class="view-title">' + (d.id ? "Editar rotina" : "Nova rotina") + '</h1>' +
        '</div>' +
        '<button type="button" class="btn sm primary" data-tact="rb-save">Salvar</button>' +
      '</div>' +

      '<section class="card full">' +
        '<div class="field"><label class="field-label" for="rb-nome">Nome da rotina</label>' +
          '<input type="text" class="input" id="rb-nome" placeholder="Ex.: Push · Peito/Ombro/Tríceps" value="' + esc(d.nome) + '">' +
        '</div>' +
        '<div class="chip-scroll mt-2">' +
          suggestions.map(function (sg) { return '<button type="button" class="chip" data-tact="rb-sug" data-v="' + esc(sg) + '">' + esc(sg) + '</button>'; }).join("") +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Exercícios (' + d.exercicios.length + ')</h2></div>' +
        '<div class="stack" id="rb-list">' + itemsHtml + '</div>' +
        '<div class="grid-2 mt-3">' +
          '<button type="button" class="btn secondary" data-tact="rb-pick">' + A.icon("busca", { size: 16 }) + ' Da biblioteca</button>' +
          '<button type="button" class="btn secondary" data-tact="rb-quick">' + A.icon("plus", { size: 16 }) + ' Criar rápido</button>' +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Mapa da rotina</h2><span class="fs-xs txt-dim">séries-alvo</span></div>' +
        K.bodyMap(K.heatFromExercises(heatList), { mode: "session" }) +
      '</section>';

    if (root.RITMO_MOTION) root.RITMO_MOTION.observe(view);

    var nomeInp = view.querySelector("#rb-nome");
    if (nomeInp) nomeInp.addEventListener("input", function () { d.nome = nomeInp.value; d.dirty = true; });

    // Drag-and-drop opcional
    var dragIdx = null;
    view.querySelectorAll("[data-rb-idx]").forEach(function (el) {
      el.addEventListener("dragstart", function () { dragIdx = +el.dataset.rbIdx; el.classList.add("dragging"); });
      el.addEventListener("dragend", function () { el.classList.remove("dragging"); dragIdx = null; });
      el.addEventListener("dragover", function (e) { e.preventDefault(); });
      el.addEventListener("drop", function (e) {
        e.preventDefault();
        var toIdx = +el.dataset.rbIdx;
        if (dragIdx == null || dragIdx === toIdx) return;
        var moved = d.exercicios.splice(dragIdx, 1)[0];
        d.exercicios.splice(toIdx, 0, moved);
        d.dirty = true;
        A.render(false);
      });
    });
  }

  function flipSwap(view, idxA, idxB, afterFn) {
    var listEl = view.querySelector("#rb-list");
    var firstRects = {};
    if (listEl && !A.reducedMotion()) {
      listEl.querySelectorAll("[data-rb-idx]").forEach(function (el) { firstRects[el.dataset.rbIdx] = el.getBoundingClientRect().top; });
    }
    afterFn();
    A.render(false);
    if (!A.reducedMotion()) {
      var newList = view.querySelector("#rb-list");
      if (!newList) return;
      var pairs = [[idxA, idxB], [idxB, idxA]];
      pairs.forEach(function (p) {
        var el = newList.querySelector('[data-rb-idx="' + p[1] + '"]');
        if (el && firstRects[p[0]] != null) {
          var dy = firstRects[p[0]] - el.getBoundingClientRect().top;
          el.style.transform = "translateY(" + dy + "px)";
          el.style.transition = "none";
          requestAnimationFrame(function () {
            el.style.transition = "transform 200ms var(--ease)";
            el.style.transform = "";
          });
        }
      });
    }
  }

  // ---------- #treino/ativo ----------
  function startWorkout(rotinaId) {
    var r = rotinaId ? A.S.rotinas.filter(function (x) { return x.id === rotinaId; })[0] : null;
    var exs = [];
    if (r) {
      r.exercicios.forEach(function (rx) {
        var meta = A.exById(rx.exId);
        if (!meta) return;
        var prev = A.lastSetsForEx(meta.id, r.id);
        var n = Math.max(rx.series || 3, 1);
        var sets = [];
        for (var i = 0; i < n; i++) sets.push({ tipo: "N", kg: "", reps: "", rpe: null, done: false, pr: false, prTipo: "" });
        exs.push({
          exId: meta.id, nome: meta.nome, grupo: meta.grupo, sec: meta.sec || [],
          joelho: !!meta.joelho, nota: rx.nota || meta.nota || "", rpeOn: false,
          descanso: A.exDefaultRest(meta, rx.descanso), sets: sets
        });
      });
    }
    A.S.ativo = {
      id: A.uid("a_"), inicio: Date.now(), data: A.today(),
      rotinaId: r ? r.id : null, rotina: r ? r.nome : "Treino livre",
      minimizado: false, exercicios: exs,
      rest: { fim: 0, total: A.S.config.descansoPadrao, exIdx: 0 }
    };
    A.save();
    A.navigate("#treino/ativo", true);
  }

  function addExToActive(meta) {
    if (!A.S.ativo || !meta) return;
    A.S.ativo.exercicios.push({
      exId: meta.id, nome: meta.nome, grupo: meta.grupo, sec: meta.sec || [],
      joelho: !!meta.joelho, nota: meta.nota || "", rpeOn: false,
      descanso: A.exDefaultRest(meta),
      sets: [
        { tipo: "N", kg: "", reps: "", rpe: null, done: false, pr: false, prTipo: "" },
        { tipo: "N", kg: "", reps: "", rpe: null, done: false, pr: false, prTipo: "" },
        { tipo: "N", kg: "", reps: "", rpe: null, done: false, pr: false, prTipo: "" }
      ]
    });
    A.save();
  }

  function calcActiveStats(at) {
    var vol = 0, series = 0;
    (at.exercicios || []).forEach(function (ex) {
      ex.sets.forEach(function (st) {
        if (!st.done || st.tipo === "W") return;
        series++;
        var kg = A.parseNum(st.kg) || 0, reps = A.parseNum(st.reps) || 0;
        if (kg > 0 && reps > 0) vol += kg * reps;
      });
    });
    return { vol: Math.round(vol * 10) / 10, series: series };
  }

  function updateActiveMetricsDOM() {
    var at = A.S.ativo; if (!at) return;
    var st = calcActiveStats(at);
    var dEl = document.getElementById("act-dur");
    var vEl = document.getElementById("act-vol");
    var sEl = document.getElementById("act-ser");
    if (dEl) dEl.textContent = A.mmss((Date.now() - at.inicio) / 1000);
    if (vEl) vEl.textContent = A.fmtNum(st.vol, 0) + " kg";
    if (sEl) sEl.textContent = String(st.series);
  }
  A.updateActiveMetricsDOM = updateActiveMetricsDOM;

  function renderAtivo(view) {
    var at = A.S.ativo, esc = A.esc, K = A.SVG();
    if (!at) { A.navigate("#treino", false); return; }
    var stStats = calcActiveStats(at);
    var tooOld = (Date.now() - at.inicio) > 12 * 3600 * 1000;
    if (tooOld && oldPromptShownId !== at.id) {
      oldPromptShownId = at.id;
    }

    var cardsHtml = at.exercicios.length ? at.exercicios.map(function (ex, ei) {
      var prev = A.lastSetsForEx(ex.exId, at.rotinaId);
      var normalNum = 0;
      var rows = ex.sets.map(function (st, si) {
        var label = st.tipo === "W" ? "W" : (st.tipo === "D" ? "D" : (st.tipo === "F" ? "F" : String(++normalNum)));
        if (st.tipo === "D" || st.tipo === "F") ++normalNum;
        var pv = prev[si] || prev[prev.length - 1];
        var pvTxt = pv ? ((pv.kg > 0 ? A.fmtKg(pv.kg) + "×" : "") + (pv.reps || "–")) : "—";
        var kgPh = pv && pv.kg > 0 ? A.fmtKg(pv.kg) : "0";
        var repsPh = pv && pv.reps ? String(pv.reps) : "0";
        return '<tr class="' + (st.done ? "done " : "") + (st.tipo === "W" ? "is-warmup" : "") + '" data-row="' + ei + '-' + si + '">' +
          '<td><button type="button" class="set-type-btn t-' + esc(st.tipo) + ' num" data-tact="set-type" data-e="' + ei + '" data-s="' + si + '" aria-label="Tipo da série ' + esc(label) + '">' + esc(label) + '</button></td>' +
          '<td><button type="button" class="prev-btn num" data-tact="prev" data-e="' + ei + '" data-s="' + si + '" title="Toque para copiar">' + esc(pvTxt) + '</button></td>' +
          '<td><input type="text" inputmode="decimal" class="set-inp num" placeholder="' + esc(kgPh) + '" value="' + esc(st.kg) + '" data-af="kg" data-e="' + ei + '" data-s="' + si + '" aria-label="kg série ' + esc(label) + '"></td>' +
          '<td><input type="text" inputmode="numeric" class="set-inp num" placeholder="' + esc(repsPh) + '" value="' + esc(st.reps) + '" data-af="reps" data-e="' + ei + '" data-s="' + si + '" aria-label="reps série ' + esc(label) + '"></td>' +
          (ex.rpeOn ? '<td><button type="button" class="set-rpe-btn num" data-tact="set-rpe" data-e="' + ei + '" data-s="' + si + '" aria-label="RPE">' + (st.rpe != null ? A.fmtNum(st.rpe, st.rpe % 1 ? 1 : 0) : "—") + '</button></td>' : '') +
          '<td><button type="button" class="tick-wrap" role="checkbox" aria-checked="' + (st.done ? "true" : "false") + '" data-tact="set-done" data-e="' + ei + '" data-s="' + si + '" aria-label="Marcar série feita"><span class="tick-box">' + (st.done ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span></button></td>' +
        '</tr>' +
        (st.pr && st.done ? '<tr><td colspan="' + (ex.rpeOn ? 6 : 5) + '" style="padding:0"><div class="set-pr-row">' + K.prBadge({ label: st.prTipo ? "PR " + st.prTipo : "PR" }) + '</div></td></tr>' : '');
      }).join("");

      return '<section class="card full">' +
        '<div class="row-between mb-2">' +
          '<div class="row grow" style="min-width:0;gap:10px">' +
            thumbForEx(ex, 44, { button: true, animate: true }) +
            '<div class="stack-sm grow" style="min-width:0">' +
              '<div class="row-wrap" style="gap:6px"><strong class="fs-lg truncate">' + esc(ex.nome) + '</strong>' + (ex.joelho ? '<span class="tag knee">' + A.icon("joelho", { size: 12 }) + '</span>' : '') + '</div>' +
              '<button type="button" class="inline-link" style="text-align:left;text-decoration:none;color:var(--dim);font-size:12px" data-tact="act-rest-edit" data-e="' + ei + '">⏱ Descanso ' + A.mmss(ex.descanso) + (ex.nota ? ' · ' + esc(ex.nota) : '') + '</button>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="icon-btn dim" data-tact="act-ex-menu" data-e="' + ei + '" aria-label="Opções do exercício">' + A.icon("mais", { size: 20 }) + '</button>' +
        '</div>' +
        '<table class="sets-table"><thead><tr><th>SÉRIE</th><th>ANTERIOR</th><th>KG</th><th>REPS</th>' + (ex.rpeOn ? '<th>RPE</th>' : '') + '<th>✓</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div class="row-between mt-2">' +
          '<button type="button" class="btn sm ghost" data-tact="act-set-add" data-e="' + ei + '">' + A.icon("plus", { size: 15 }) + ' Adicionar série</button>' +
          '<button type="button" class="chip' + (ex.joelho ? " on" : "") + '" style="' + (ex.joelho ? "background:var(--soft-knee);border-color:var(--c-knee);color:var(--c-knee)" : "") + '" data-tact="act-knee" data-e="' + ei + '">' + A.icon("joelho", { size: 14 }) + ' ' + (ex.joelho ? "Joelho incomodou" : "Joelho ok") + '</button>' +
        '</div>' +
        (ex.joelho ? '<div class="mt-2">' + kneeBannerHtml() + '</div>' : '') +
      '</section>';
    }).join("") : '<section class="card full"><div class="empty-state"><strong>Treino livre iniciado</strong><span>Adicione o primeiro exercício abaixo.</span></div></section>';

    view.innerHTML =
      '<div class="active-bar">' +
        '<div class="row-between">' +
          '<div class="row" style="min-width:0;gap:6px">' +
            '<button type="button" class="icon-btn" data-tact="act-min" aria-label="Minimizar treino">' + A.icon("minimizar", { size: 22 }) + '</button>' +
            '<strong class="fs-lg truncate">' + esc(at.rotina || "Treino ativo") + '</strong>' +
          '</div>' +
          '<button type="button" class="btn sm primary" data-tact="act-finish">Finalizar</button>' +
        '</div>' +
        '<div class="active-metrics">' +
          '<div><strong class="num" id="act-dur">' + A.mmss((Date.now() - at.inicio) / 1000) + '</strong><span>Duração</span></div>' +
          '<div><strong class="num" id="act-vol">' + A.fmtNum(stStats.vol, 0) + ' kg</strong><span>Volume</span></div>' +
          '<div><strong class="num" id="act-ser">' + stStats.series + '</strong><span>Séries</span></div>' +
        '</div>' +
      '</div>' +
      (tooOld ? '<section class="card full"><div class="info-banner"><div class="stack-sm grow"><strong>Treino aberto há mais de 12 h</strong><span class="fs-xs txt-muted">Deseja finalizar o treino anterior ou descartar?</span><div class="row mt-1"><button type="button" class="btn sm primary" data-tact="act-finish">Finalizar</button><button type="button" class="btn sm danger" data-tact="act-discard">Descartar</button></div></div></div></section>' : '') +
      cardsHtml +
      '<div class="full stack">' +
        '<div class="grid-2">' +
          '<button type="button" class="btn secondary" data-tact="act-add-lib">' + A.icon("busca", { size: 16 }) + ' Adicionar exercício</button>' +
          '<button type="button" class="btn secondary" data-tact="act-add-quick">' + A.icon("plus", { size: 16 }) + ' Criar rápido</button>' +
        '</div>' +
        '<button type="button" class="btn danger block" data-tact="act-discard">Descartar treino</button>' +
      '</div>';

    if (root.RITMO_MOTION) root.RITMO_MOTION.observe(view);
  }

  function finishWorkout() {
    var at = A.S.ativo; if (!at) return;
    var unmarked = 0;
    at.exercicios.forEach(function (ex) { ex.sets.forEach(function (st) { if (!st.done) unmarked++; }); });
    var doSave = function () {
      var prs = [];
      var exOut = at.exercicios.map(function (ex) {
        var doneSets = ex.sets.filter(function (st) { return st.done; }).map(function (st) {
          if (st.pr) prs.push({ exId: ex.exId, tipo: st.prTipo || "PR", valor: A.parseNum(st.kg) || A.parseNum(st.reps) || 0 });
          return { tipo: st.tipo, kg: A.parseNum(st.kg), reps: A.parseNum(st.reps), rpe: st.rpe };
        });
        return { exId: ex.exId, nome: ex.nome, grupo: ex.grupo, sec: ex.sec || [], joelho: !!ex.joelho, nota: ex.nota || "", rpeOn: !!ex.rpeOn, sets: doneSets };
      }).filter(function (ex) { return ex.sets.length || ex.joelho; });

      if (!exOut.some(function (ex) { return ex.sets.length; })) {
        A.toast("Marque pelo menos 1 série feita"); return;
      }
      var sessao = A.withDerivedSession({
        id: A.uid("s_"), data: at.data, inicio: at.inicio, fim: Date.now(),
        rotinaId: at.rotinaId, rotina: at.rotina, exercicios: exOut, prs: prs, nota: "", origem: "v2"
      });
      A.S.sessoes.push(sessao);
      A.S.ativo = null;
      A.restStop();
      A.save();
      A.toast("Treino salvo!");
      A.navigate("#treino/resumo/" + encodeURIComponent(sessao.id), false);
    };
    if (unmarked > 0) {
      A.confirmSheet({
        title: "Finalizar treino?",
        body: unmarked + (unmarked === 1 ? " série sem ✓ será descartada." : " séries sem ✓ serão descartadas."),
        confirmText: "Finalizar",
        onConfirm: doSave
      });
    } else doSave();
  }

  // ---------- #treino/resumo/<id> ----------
  function renderResumo(view, id) {
    var ss = A.S.sessoes.filter(function (x) { return x.id === id; })[0];
    var esc = A.esc, K = A.SVG();
    if (!ss) {
      view.innerHTML = '<div class="empty-state full"><strong>Treino não encontrado</strong><button type="button" class="btn sm primary" data-tact="go-home">Voltar ao Treino</button></div>';
      return;
    }
    var dur = Math.max(1, Math.round((ss.fim - ss.inicio) / 60000));
    var nPr = (ss.prs || []).length;
    var kneeList = (ss.exercicios || []).filter(function (e) { return e.joelho; }).map(function (e) { return e.nome; });
    var exRows = (ss.exercicios || []).map(function (ex) {
      var best = null, bestScore = -1;
      (ex.sets || []).forEach(function (st) {
        if (st.tipo === "W") return;
        var sc = (st.kg > 0 ? (A.e1rm(st.kg, st.reps) || st.kg) : (st.reps || 0));
        if (sc > bestScore) { bestScore = sc; best = st; }
      });
      var hasPr = (ss.prs || []).some(function (p) { return p.exId === ex.exId; });
      return '<div class="list-row">' +
        '<div class="row grow" style="min-width:0;gap:10px">' + thumbForEx(ex, 40) +
          '<div class="stack-sm grow" style="min-width:0"><strong class="fs-sm truncate">' + esc(ex.nome) + '</strong><span class="fs-xs txt-dim num">' + (best ? ((best.kg > 0 ? A.fmtKg(best.kg) + " kg × " : "") + (best.reps || 0) + (best.kg > 0 ? "" : " reps")) : "Sem séries válidas") + '</span></div>' +
        '</div>' +
        (hasPr ? K.prBadge({ label: "PR" }) : '') +
      '</div>';
    }).join("");

    view.innerHTML =
      '<section class="card full" style="text-align:center">' +
        '<svg class="sum-check-svg" viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="28" cy="28" r="24" opacity="0.25"/><path d="M16 29l8 8 16-17"/></svg>' +
        '<h1 class="hero-title" style="margin-top:0">Treino salvo</h1>' +
        '<p class="fs-sm txt-muted m-0">' + esc(ss.rotina) + ' · ' + esc(A.cap(A.fmtDate(ss.data))) + '</p>' +
        '<div class="grid-4 mt-4">' +
          '<div class="metric-box"><strong class="num" data-count="' + dur + '" data-suffix=" min">0 min</strong><span>Duração</span></div>' +
          '<div class="metric-box"><strong class="num" data-count="' + Math.round(ss.volume || 0) + '" data-suffix=" kg">0 kg</strong><span>Volume</span></div>' +
          '<div class="metric-box"><strong class="num" data-count="' + (ss.series || 0) + '">0</strong><span>Séries</span></div>' +
          '<div class="metric-box"><strong class="num" data-count="' + nPr + '">0</strong><span>' + (nPr === 1 ? "PR" : "PRs") + '</span></div>' +
        '</div>' +
      '</section>' +
      (kneeList.length ? '<div class="full"><div class="knee-banner">' + A.icon("joelho", { size: 20 }) + '<span>Joelho incomodou em: <strong>' + esc(kneeList.join(", ")) + '</strong>. ' + esc(A.D().avisoJoelho) + '</span></div></div>' : '') +
      '<section class="card">' +
        '<div class="card-head"><h2>Músculos trabalhados</h2></div>' +
        K.bodyMap(A.heatFromSessionList([ss]), { mode: "session" }) +
      '</section>' +
      '<section class="card">' +
        '<div class="card-head"><h2>Exercícios</h2></div>' +
        '<div class="list-clean">' + exRows + '</div>' +
      '</section>' +
      '<section class="card full">' +
        '<div class="field"><label class="field-label" for="sum-nota">Nota do treino</label><textarea class="input" id="sum-nota" placeholder="Como se sentiu?">' + esc(ss.nota || "") + '</textarea></div>' +
        '<div class="grid-2 mt-3">' +
          '<button type="button" class="btn secondary" data-tact="sum-copy">' + A.icon("copiar", { size: 16 }) + ' Copiar para o RITMO</button>' +
          '<button type="button" class="btn primary" data-tact="go-home">Concluir</button>' +
        '</div>' +
      '</section>';

    // Animação dos contadores
    var counters = view.querySelectorAll("[data-count]");
    if (A.reducedMotion()) {
      counters.forEach(function (el) { el.textContent = A.fmtNum(+el.dataset.count, 0) + (el.dataset.suffix || ""); });
    } else {
      var t0 = Date.now(), durAnim = 550;
      (function step() {
        var k = Math.min(1, (Date.now() - t0) / durAnim);
        var ease = 1 - Math.pow(1 - k, 3);
        counters.forEach(function (el) { el.textContent = A.fmtNum(Math.round(+el.dataset.count * ease), 0) + (el.dataset.suffix || ""); });
        if (k < 1) requestAnimationFrame(step);
      })();
    }
    var notaEl = view.querySelector("#sum-nota");
    if (notaEl) notaEl.addEventListener("input", function () { ss.nota = notaEl.value; A.saveDebounced(); });
  }

  // ---------- delegação de eventos ----------
  function bindEvents(view) {
    if (view._treinoBound) return;
    view._treinoBound = true;

    view.addEventListener("input", function (e) {
      if (A.parseRoute().tab !== "treino") return;
      var t = e.target;
      if (t.dataset.af && A.S.ativo) {
        var ex = A.S.ativo.exercicios[+t.dataset.e];
        if (!ex) return;
        var st = ex.sets[+t.dataset.s];
        if (!st) return;
        st[t.dataset.af] = t.value;
        if (st.done) {
          var pr = A.checkSetPR(ex.exId, st);
          st.pr = !!pr;
          st.prTipo = pr ? pr.tipo : "";
        }
        A.saveDebounced();
        updateActiveMetricsDOM();
      }
    });

    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "treino") return;
      var btn = e.target.closest("[data-tact]");
      if (!btn) return;
      var act = btn.dataset.tact, at = A.S.ativo, ei = +btn.dataset.e, si = +btn.dataset.s;

      switch (act) {
        case "go-home": A.navigate("#treino", false); return;
        case "back": A.back("#treino"); return;
        case "open-ativo": A.navigate("#treino/ativo", true); return;
        case "open-lib":
          libState.pickMode = false; libState.picked = {}; libState.returnHash = "#treino";
          A.navigate("#treino/biblioteca", true); return;
        case "lib-back":
          libState.pickMode = false; libState.picked = {};
          A.navigate(libState.returnHash || "#treino", false); return;
        case "open-ex": A.navigate("#treino/exercicio/" + encodeURIComponent(btn.dataset.id), true); return;
        case "open-resumo": A.navigate("#treino/resumo/" + encodeURIComponent(btn.dataset.id), true); return;
        case "new-rot": rbDraft = null; A.navigate("#treino/rotina/nova", true); return;
        case "rot-menu": openRoutineMenu(btn.dataset.id); return;
        case "start": startWorkout(btn.dataset.id); return;
        case "rest-def":
          A.S.config.descansoPadrao = A.clamp(A.S.config.descansoPadrao + +btn.dataset.d, 15, 600);
          A.save(); A.render(false); return;

        // Biblioteca
        case "ex-demo": openMotionSheet(btn.dataset.id); return;
        case "lib-scope": libState.scope = btn.dataset.v; A.render(false); return;
        case "lib-grupo": libState.grupo = libState.grupo === btn.dataset.v ? "" : btn.dataset.v; A.render(false); return;
        case "lib-eq": libState.eq = libState.eq === btn.dataset.v ? "" : btn.dataset.v; A.render(false); return;
        case "ex-create": openExerciseSheet(null, "", null); return;
        case "ex-create-named": openExerciseSheet(null, btn.dataset.name, null); return;
        case "ex-edit": openExerciseSheet(A.exById(btn.dataset.id), "", null); return;
        case "lib-pick-toggle":
          var pid = btn.dataset.id;
          libState.picked[pid] = !libState.picked[pid];
          var cnt = Object.keys(libState.picked).filter(function (k) { return libState.picked[k]; }).length;
          renderLibResults(view);
          var cBtn = view.querySelector("#lib-pick-confirm");
          if (cBtn) { cBtn.textContent = "Adicionar (" + cnt + ")"; cBtn.disabled = cnt === 0; }
          return;
        case "lib-pick-done":
          var ids = Object.keys(libState.picked).filter(function (k) { return libState.picked[k]; });
          if (libState.onPick) libState.onPick(ids);
          var ret = libState.returnHash || "#treino";
          libState.pickMode = false; libState.picked = {}; libState.onPick = null;
          A.navigate(ret, false); return;

        // Detalhe
        case "det-metric": detailMetric = btn.dataset.v; detailTip = ""; A.render(false); return;
        case "det-pt":
          detailTip = btn.dataset.tip;
          var tipEl = view.querySelector("#det-chart-tip");
          if (tipEl) tipEl.textContent = detailTip;
          return;

        // Construtor de rotina
        case "rb-sug":
          if (!rbDraft) return;
          rbDraft.nome = btn.dataset.v; rbDraft.dirty = true;
          var ni = view.querySelector("#rb-nome"); if (ni) ni.value = rbDraft.nome;
          return;
        case "rb-up":
          if (!rbDraft) return;
          var ui = +btn.dataset.i;
          if (ui > 0) flipSwap(view, ui, ui - 1, function () { var t = rbDraft.exercicios[ui]; rbDraft.exercicios[ui] = rbDraft.exercicios[ui - 1]; rbDraft.exercicios[ui - 1] = t; rbDraft.dirty = true; });
          return;
        case "rb-down":
          if (!rbDraft) return;
          var di = +btn.dataset.i;
          if (di < rbDraft.exercicios.length - 1) flipSwap(view, di, di + 1, function () { var t = rbDraft.exercicios[di]; rbDraft.exercicios[di] = rbDraft.exercicios[di + 1]; rbDraft.exercicios[di + 1] = t; rbDraft.dirty = true; });
          return;
        case "rb-ser":
          if (!rbDraft) return;
          var rsi = +btn.dataset.i;
          rbDraft.exercicios[rsi].series = A.clamp((rbDraft.exercicios[rsi].series || 3) + +btn.dataset.d, 1, 20);
          rbDraft.dirty = true; A.render(false); return;
        case "rb-rest":
          if (!rbDraft) return;
          var rri = +btn.dataset.i, rx = rbDraft.exercicios[rri], rm = A.exById(rx.exId);
          rx.descanso = A.clamp(A.exDefaultRest(rm, rx.descanso) + +btn.dataset.d, 0, 300);
          rbDraft.dirty = true; A.render(false); return;
        case "rb-menu": {
          if (!rbDraft) return;
          var mi = +btn.dataset.i, mrx = rbDraft.exercicios[mi];
          A.openSheet({
            title: (A.exById(mrx.exId) || {}).nome || "Exercício",
            html: '<div class="stack">' +
              '<div class="field"><label class="field-label" for="rbm-nota">Nota da rotina</label><input type="text" class="input" id="rbm-nota" value="' + A.esc(mrx.nota || "") + '" placeholder="Ex.: pausa 2 s embaixo"></div>' +
              '<button type="button" class="btn secondary block" id="rbm-save-nota">Salvar nota</button>' +
              '<button type="button" class="btn secondary block" id="rbm-swap">' + A.icon("trocar", { size: 16 }) + ' Trocar exercício</button>' +
              '<button type="button" class="btn danger block" id="rbm-del">' + A.icon("lixeira", { size: 16 }) + ' Remover da rotina</button>' +
            '</div>',
            onMount: function (body) {
              body.querySelector("#rbm-save-nota").addEventListener("click", function () {
                mrx.nota = body.querySelector("#rbm-nota").value.trim(); rbDraft.dirty = true; A.closeSheet(); A.render(false);
              });
              body.querySelector("#rbm-swap").addEventListener("click", function () {
                A.closeSheet();
                libState.pickMode = true; libState.picked = {}; libState.returnHash = "#treino/rotina/" + rbDraft._routeId;
                libState.onPick = function (ids) { if (ids[0]) { mrx.exId = ids[0]; rbDraft.dirty = true; } };
                A.navigate("#treino/biblioteca", true);
              });
              body.querySelector("#rbm-del").addEventListener("click", function () {
                rbDraft.exercicios.splice(mi, 1); rbDraft.dirty = true; A.closeSheet(); A.render(false);
              });
            }
          });
          return;
        }
        case "rb-pick":
          if (!rbDraft) return;
          libState.pickMode = true; libState.picked = {}; libState.returnHash = "#treino/rotina/" + rbDraft._routeId;
          libState.onPick = function (ids) {
            ids.forEach(function (id) { rbDraft.exercicios.push({ exId: id, series: 3, descanso: null, nota: "" }); });
            rbDraft.dirty = true;
          };
          A.navigate("#treino/biblioteca", true); return;
        case "rb-quick":
          if (!rbDraft) return;
          openQuickCreateSheet(function (obj) {
            rbDraft.exercicios.push({ exId: obj.id, series: 3, descanso: obj.descanso, nota: "" });
            rbDraft.dirty = true; A.render(false);
          });
          return;
        case "rb-back":
          if (rbDraft && rbDraft.dirty) {
            A.confirmSheet({
              title: "Descartar alterações?",
              body: "Você tem alterações não salvas nesta rotina.",
              confirmText: "Descartar", danger: true,
              onConfirm: function () { rbDraft = null; A.navigate("#treino", false); }
            });
          } else { rbDraft = null; A.navigate("#treino", false); }
          return;
        case "rb-save":
          if (!rbDraft) return;
          var rNome = (rbDraft.nome || "").trim();
          if (!rNome || !rbDraft.exercicios.length) { A.toast("Dê um nome e adicione pelo menos 1 exercício"); return; }
          if (rbDraft.id) {
            var tgt = A.S.rotinas.filter(function (x) { return x.id === rbDraft.id; })[0];
            if (tgt) { tgt.nome = rNome; tgt.exercicios = rbDraft.exercicios; tgt.atualizadoEm = Date.now(); }
          } else {
            A.S.rotinas.push({ id: A.uid("r_"), nome: rNome, criadoEm: Date.now(), atualizadoEm: Date.now(), exercicios: rbDraft.exercicios });
          }
          rbDraft = null; A.save(); A.toast("Rotina salva"); A.navigate("#treino", false); return;

        // Treino Ativo
        case "act-min":
          if (at) { at.minimizado = true; A.save(); }
          A.goTab(A.S.config.ultimaAba === "treino" ? "hoje" : (A.S.config.ultimaAba || "hoje"));
          return;
        case "act-finish": finishWorkout(); return;
        case "act-discard":
          A.confirmSheet({
            title: "Descartar treino?",
            body: "Todas as séries deste treino ativo serão perdidas.",
            confirmText: "Descartar", danger: true,
            onConfirm: function () { A.S.ativo = null; A.restStop(); A.save(); A.toast("Treino descartado"); A.navigate("#treino", false); }
          });
          return;
        case "act-add-lib":
          libState.pickMode = true; libState.picked = {}; libState.returnHash = "#treino/ativo";
          libState.onPick = function (ids) { ids.forEach(function (id) { addExToActive(A.exById(id)); }); };
          A.navigate("#treino/biblioteca", true); return;
        case "act-add-quick":
          openQuickCreateSheet(function (obj) { addExToActive(obj); A.render(false); }); return;
        case "act-set-add":
          var aex = at.exercicios[ei];
          var last = aex.sets[aex.sets.length - 1] || {};
          aex.sets.push({ tipo: "N", kg: last.kg || "", reps: "", rpe: null, done: false, pr: false, prTipo: "" });
          A.save(); A.render(false); return;
        case "act-knee":
          at.exercicios[ei].joelho = !at.exercicios[ei].joelho;
          A.save(); A.render(false); return;
        case "prev": {
          var exP = at.exercicios[ei], prev = A.lastSetsForEx(exP.exId, at.rotinaId);
          var pv = prev[si] || prev[prev.length - 1];
          if (pv) {
            exP.sets[si].kg = pv.kg > 0 ? A.fmtKg(pv.kg) : "";
            exP.sets[si].reps = pv.reps != null ? String(pv.reps) : "";
            A.save(); A.render(false);
            var nBtn = view.querySelector('[data-tact="prev"][data-e="' + ei + '"][data-s="' + si + '"]');
            if (nBtn) { nBtn.classList.add("flash"); setTimeout(function () { nBtn.classList.remove("flash"); }, 320); }
          }
          return;
        }
        case "set-type": {
          var stT = at.exercicios[ei].sets[si];
          A.openSheet({
            title: "Tipo de série",
            html: '<div class="stack">' +
              '<button type="button" class="btn secondary block" data-st="W"><strong>W</strong> Aquecimento (50% descanso, não conta volume/PR)</button>' +
              '<button type="button" class="btn secondary block" data-st="N"><strong>N</strong> Série normal</button>' +
              '<button type="button" class="btn secondary block" data-st="D"><strong>D</strong> Drop set (sem timer de descanso)</button>' +
              '<button type="button" class="btn secondary block" data-st="F"><strong>F</strong> Até a falha (+30s de descanso)</button>' +
              (at.exercicios[ei].sets.length > 1 ? '<button type="button" class="btn danger block" data-st="DEL">' + A.icon("lixeira", { size: 16 }) + ' Remover série</button>' : '') +
            '</div>',
            onMount: function (body) {
              body.addEventListener("click", function (ev) {
                var sb = ev.target.closest("[data-st]"); if (!sb) return;
                if (sb.dataset.st === "DEL") at.exercicios[ei].sets.splice(si, 1);
                else {
                  stT.tipo = sb.dataset.st;
                  if (stT.tipo === "W") { stT.pr = false; stT.prTipo = ""; }
                }
                A.save(); A.closeSheet(); A.render(false);
              });
            }
          });
          return;
        }
        case "set-rpe": {
          var stR = at.exercicios[ei].sets[si];
          var rpes = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
          A.openSheet({
            title: "RPE da série",
            html: '<div class="row-wrap" style="justify-content:center">' +
              rpes.map(function (v) { return '<button type="button" class="chip' + (stR.rpe === v ? " on" : "") + '" data-rpe="' + v + '">' + A.fmtNum(v, v % 1 ? 1 : 0) + '</button>'; }).join("") +
              '<button type="button" class="chip" data-rpe="">Limpar</button></div>',
            onMount: function (body) {
              body.addEventListener("click", function (ev) {
                var rb = ev.target.closest("[data-rpe]"); if (!rb) return;
                stR.rpe = rb.dataset.rpe ? +rb.dataset.rpe : null;
                A.save(); A.closeSheet(); A.render(false);
              });
            }
          });
          return;
        }
        case "set-done": {
          var exD = at.exercicios[ei], stD = exD.sets[si];
          if (!stD.done) {
            // Se campos vazios e houver anterior, copia anterior automaticamente
            var prevD = A.lastSetsForEx(exD.exId, at.rotinaId);
            var pvD = prevD[si] || prevD[prevD.length - 1];
            if (!stD.reps && pvD && pvD.reps) {
              stD.reps = String(pvD.reps);
              if (!stD.kg && pvD.kg > 0) stD.kg = A.fmtKg(pvD.kg);
            }
            if (!(A.parseNum(stD.reps) > 0)) { A.toast("Preencha as repetições"); return; }
            stD.done = true;
            A.vibrate(15);
            var prHit = A.checkSetPR(exD.exId, stD);
            stD.pr = !!prHit;
            stD.prTipo = prHit ? prHit.tipo : "";
            var rSec = A.smartRestSec(exD.descanso, stD.tipo);
            if (rSec > 0) A.restStart(rSec, ei);
            else if (stD.tipo === "D") A.restStop();
            A.save(); A.render(false);
            if (prHit) {
              A.vibrate([20, 40, 20]);
              A.toast("Novo PR: " + (A.parseNum(stD.kg) > 0 ? A.fmtKg(A.parseNum(stD.kg)) + " kg × " : "") + stD.reps);
              var prBadgeEl = view.querySelector('[data-row="' + ei + '-' + si + '"] + tr .rs-pr');
              if (prBadgeEl) prBadgeEl.classList.add("pop");
            }
          } else {
            stD.done = false; stD.pr = false; stD.prTipo = "";
            A.save(); A.render(false);
          }
          return;
        }
        case "act-rest-edit": {
          var exR = at.exercicios[ei], curR = exR.descanso;
          A.openSheet({
            title: "Descanso: " + exR.nome,
            html: '<div class="stack" style="align-items:center">' +
              '<div class="stepper"><button type="button" id="ar-m" aria-label="Diminuir descanso">' + A.icon("minus", { size: 18 }) + '</button><span class="step-val num" id="ar-v">' + A.mmss(curR) + '</span><button type="button" id="ar-p" aria-label="Aumentar descanso">' + A.icon("plus", { size: 18 }) + '</button></div>' +
              '<p class="fs-xs txt-dim m-0">W = 50% (mín 30s) · D = 0s · F = +30s</p>' +
              '<button type="button" class="btn primary block" id="ar-ok">Salvar</button></div>',
            onMount: function (body) {
              body.querySelector("#ar-m").addEventListener("click", function () { curR = Math.max(0, curR - 15); body.querySelector("#ar-v").textContent = A.mmss(curR); });
              body.querySelector("#ar-p").addEventListener("click", function () { curR = Math.min(300, curR + 15); body.querySelector("#ar-v").textContent = A.mmss(curR); });
              body.querySelector("#ar-ok").addEventListener("click", function () { exR.descanso = curR; A.save(); A.closeSheet(); A.render(false); });
            }
          });
          return;
        }
        case "act-ex-menu": {
          var exM = at.exercicios[ei];
          A.openSheet({
            title: exM.nome,
            html: '<div class="stack">' +
              '<div class="switch-row"><strong class="fs-sm">Mostrar coluna RPE</strong><button type="button" class="switch" role="switch" id="am-rpe" aria-checked="' + (exM.rpeOn ? "true" : "false") + '" aria-label="Mostrar RPE"></button></div>' +
              '<div class="field"><label class="field-label" for="am-nota">Nota deste exercício</label><textarea class="input" id="am-nota" placeholder="Ex.: carga subiu fácil">' + A.esc(exM.nota || "") + '</textarea></div>' +
              '<button type="button" class="btn secondary block" id="am-save-nota">Salvar nota</button>' +
              '<button type="button" class="btn danger block" id="am-del">' + A.icon("lixeira", { size: 16 }) + ' Remover exercício</button>' +
            '</div>',
            onMount: function (body) {
              body.querySelector("#am-rpe").addEventListener("click", function (ev) {
                exM.rpeOn = !exM.rpeOn; ev.currentTarget.setAttribute("aria-checked", exM.rpeOn ? "true" : "false");
                A.save(); A.render(false);
              });
              body.querySelector("#am-save-nota").addEventListener("click", function () {
                exM.nota = body.querySelector("#am-nota").value.trim(); A.save(); A.closeSheet(); A.render(false);
              });
              body.querySelector("#am-del").addEventListener("click", function () {
                A.confirmSheet({
                  title: "Remover exercício?",
                  body: "Remover “" + exM.nome + "” deste treino ativo?",
                  confirmText: "Remover", danger: true,
                  onConfirm: function () { at.exercicios.splice(ei, 1); A.save(); A.render(false); }
                });
              });
            }
          });
          return;
        }
        case "sum-copy":
          A.shareText(A.summaryText());
          return;
      }
    });
  }

  A.tabs.treino = renderTreino;
})(window);
