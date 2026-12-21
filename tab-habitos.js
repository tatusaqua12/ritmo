/*! RITMO 2.0 · tab-habitos.js */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;
  var editMode = false;
  var heatTip = "";
  var HAB_ICONS = ["check", "chama", "agua", "relogio", "corpo", "estrela", "nota", "tab_treino"];

  function renderHabitos(view) {
    bindEvents(view);
    var t = A.today(), dd = A.dia(t), esc = A.esc;
    var all = A.allHabits(editMode);
    var activeToday = A.allHabits(false).filter(function (h) { return A.habitDueOn(h, t); });
    var feitos = activeToday.filter(function (h) { return !!dd.habitos[h.id]; }).length;
    var total = activeToday.length;
    var pct = total ? Math.round(feitos / total * 100) : 0;

    var rowsHtml = all.length ? all.map(function (h, idx) {
      var on = !!dd.habitos[h.id];
      var due = A.habitDueOn(h, t);
      var st = A.habitStreak(h);
      var schedTxt = h.dias.length === 7 ? "" : h.dias.map(function (d) { return A.WEEK_SHORT[d]; }).join(", ");
      if (editMode) {
        return '<div class="habit-row">' +
          '<div class="row" style="gap:2px">' +
            '<button type="button" class="icon-btn dim" data-hact="up" data-id="' + esc(h.id) + '"' + (idx === 0 ? " disabled" : "") + ' aria-label="Mover para cima">' + A.icon("seta_cima", { size: 17 }) + '</button>' +
            '<button type="button" class="icon-btn dim" data-hact="down" data-id="' + esc(h.id) + '"' + (idx === all.length - 1 ? " disabled" : "") + ' aria-label="Mover para baixo">' + A.icon("seta_baixo", { size: 17 }) + '</button>' +
          '</div>' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<strong class="fs-sm truncate' + (h.oculto ? " txt-dim" : "") + '">' + esc(h.nome) + (h.oculto ? " (oculto)" : "") + '</strong>' +
            '<span class="fs-xs txt-dim">' + (h.custom ? "Meu" : "RITMO") + (schedTxt ? " · " + esc(schedTxt) : " · Todos os dias") + '</span>' +
          '</div>' +
          '<div class="row" style="gap:4px">' +
            (h.custom
              ? '<button type="button" class="icon-btn dim" data-hact="edit" data-id="' + esc(h.id) + '" aria-label="Editar hábito">' + A.icon("editar", { size: 17 }) + '</button>' +
                '<button type="button" class="icon-btn danger" data-hact="del" data-id="' + esc(h.id) + '" aria-label="Apagar hábito">' + A.icon("lixeira", { size: 17 }) + '</button>'
              : '<button type="button" class="btn sm secondary" data-hact="toggle-hide" data-id="' + esc(h.id) + '">' + (h.oculto ? "Mostrar" : "Ocultar") + '</button>') +
          '</div>' +
        '</div>';
      }
      return '<div class="habit-row' + (on ? " done" : "") + (due ? "" : '" style="opacity:.6') + '">' +
        '<button type="button" class="tick-wrap round" role="checkbox" aria-checked="' + (on ? "true" : "false") + '" data-hact="toggle" data-id="' + esc(h.id) + '" aria-label="' + esc(h.nome) + '">' +
          '<span class="tick-box">' + (on ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span>' +
        '</button>' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<span class="habit-name fs-md truncate">' + esc(h.nome) + '</span>' +
          (!due ? '<span class="fs-xs txt-dim">Previsto: ' + esc(schedTxt) + '</span>' : (schedTxt ? '<span class="fs-xs txt-dim">' + esc(schedTxt) + '</span>' : '')) +
        '</div>' +
        '<span class="habit-streak num' + (st >= 3 ? " hot" : "") + '">' + (st >= 3 ? A.icon("chama", { size: 14 }) : '') + (st ? st + (st > 1 ? " dias" : " dia") : "") + '</span>' +
      '</div>';
    }).join("") : '<div class="empty-state"><strong>Nenhum hábito ativo</strong><span>Adicione um hábito abaixo ou reexiba em Editar.</span></div>';

    // Heatmap 16 semanas
    var start = A.addDays(t, -A.dow(t) - 7 * 15);
    var activeAll = A.allHabits(false);
    var cells = "", months = [];
    var lastMonth = "";
    for (var col = 0; col < 16; col++) {
      var colDate = A.addDays(start, col * 7);
      var mLbl = A.fmtDate(colDate, { month: "short" }).replace(".", "");
      months.push(mLbl !== lastMonth ? mLbl : "");
      lastMonth = mLbl;
      for (var row = 0; row < 7; row++) {
        var d = A.addDays(start, col * 7 + row);
        if (d > t) { cells += '<i class="heat-cell fut"></i>'; continue; }
        var dueList = activeAll.filter(function (h) { return A.habitDueOn(h, d); });
        var hd = A.S.dias[d] ? A.S.dias[d].habitos : {};
        var c = dueList.filter(function (h) { return hd[h.id]; }).length;
        var denom = dueList.length || 1;
        var ratio = c / denom;
        var lv = c === 0 ? "" : (ratio < 0.34 ? "l1" : (ratio < 0.67 ? "l2" : (ratio < 1 ? "l3" : "l4")));
        var tip = A.cap(A.fmtDate(d, { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "")) + " · " + c + " de " + dueList.length;
        cells += '<button type="button" class="heat-cell ' + lv + (d === t ? " today" : "") + '" data-hact="heat-tip" data-tip="' + esc(tip) + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"></button>';
      }
    }

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left"><h1 class="view-title">Hábitos</h1></div>' +
        '<button type="button" class="btn sm ' + (editMode ? "primary" : "secondary") + '" data-hact="mode-edit">' + (editMode ? "Concluir" : "Editar") + '</button>' +
      '</div>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Hoje</h2><span class="fs-sm txt-muted num fw-semi">' + feitos + '/' + total + '</span></div>' +
        '<div class="prog-track mb-2"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
        '<div>' + rowsHtml + '</div>' +
        '<button type="button" class="btn secondary block mt-3" data-hact="add">' + A.icon("plus", { size: 16 }) + ' Novo hábito</button>' +
        '<p class="fs-xs txt-dim mt-2 mb-0">Alongamentos: sem forçar, pare se o puxão voltar.</p>' +
      '</section>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Últimas 16 semanas</h2><span class="fs-xs txt-muted num" id="heat-tip">' + esc(heatTip || "Toque num dia") + '</span></div>' +
        '<div class="heat-wrap">' +
          '<div class="heat-months">' + months.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join("") + '</div>' +
          '<div class="heat-body">' +
            '<div class="heat-days"><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span><span>D</span></div>' +
            '<div class="heat-grid">' + cells + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="heat-scale"><span>menos</span><i style="background:var(--heat-0)"></i><i style="background:var(--heat-1)"></i><i style="background:var(--heat-2)"></i><i style="background:var(--heat-3)"></i><i style="background:var(--heat-4)"></i><span>mais</span></div>' +
      '</section>';
  }

  function openHabitSheet(existing) {
    var esc = A.esc;
    var nome = existing ? existing.nome : "";
    var dias = existing && Array.isArray(existing.dias) ? existing.dias.slice() : [0, 1, 2, 3, 4, 5, 6];
    var icone = existing ? (existing.icone || "check") : "check";

    A.openSheet({
      title: existing ? "Editar hábito" : "Novo hábito",
      html:
        '<div class="field"><label class="field-label" for="hb-nome">Nome *</label><input type="text" class="input" id="hb-nome" value="' + esc(nome) + '" placeholder="Ex.: Beber 3 L de água"></div>' +
        '<div class="field"><span class="field-label">Dias da semana</span><div class="row-wrap" id="hb-dias">' +
          A.WEEK_SHORT.map(function (lbl, i) {
            return '<button type="button" class="chip' + (dias.indexOf(i) > -1 ? " on" : "") + '" data-wd="' + i + '">' + lbl + '</button>';
          }).join("") +
        '</div></div>' +
        '<div class="field"><span class="field-label">Ícone</span><div class="row-wrap" id="hb-icos">' +
          HAB_ICONS.map(function (ic) {
            return '<button type="button" class="chip' + (icone === ic ? " on" : "") + '" data-ic="' + ic + '" aria-label="' + ic + '">' + A.icon(ic, { size: 16 }) + '</button>';
          }).join("") +
        '</div></div>' +
        '<button type="button" class="btn primary block" id="hb-save">Salvar hábito</button>',
      onMount: function (body) {
        body.querySelector("#hb-dias").addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-wd]"); if (!b) return;
          var wd = +b.dataset.wd, idx = dias.indexOf(wd);
          if (idx > -1) { if (dias.length > 1) dias.splice(idx, 1); }
          else { dias.push(wd); dias.sort(); }
          body.querySelectorAll("#hb-dias .chip").forEach(function (x) { x.classList.toggle("on", dias.indexOf(+x.dataset.wd) > -1); });
        });
        body.querySelector("#hb-icos").addEventListener("click", function (ev) {
          var b = ev.target.closest("[data-ic]"); if (!b) return;
          icone = b.dataset.ic;
          body.querySelectorAll("#hb-icos .chip").forEach(function (x) { x.classList.toggle("on", x.dataset.ic === icone); });
        });
        body.querySelector("#hb-save").addEventListener("click", function () {
          var clean = body.querySelector("#hb-nome").value.trim();
          if (!clean) { A.toast("Dê um nome ao hábito"); return; }
          if (existing) {
            var tgt = A.S.config.habitosCustom.filter(function (x) { return x.id === existing.id; })[0];
            if (tgt) { tgt.nome = clean; tgt.dias = dias; tgt.icone = icone; }
            A.toast("Hábito atualizado");
          } else {
            A.S.config.habitosCustom.push({ id: A.uid("h_"), nome: clean, dias: dias, icone: icone, criadoEm: Date.now() });
            A.toast("Hábito criado");
          }
          A.save(); A.closeSheet(); A.render(false);
        });
      }
    });
  }

  function moveHabit(id, delta) {
    var list = A.allHabits(true).map(function (h) { return h.id; });
    var idx = list.indexOf(id), target = idx + delta;
    if (idx < 0 || target < 0 || target >= list.length) return;
    var tmp = list[idx]; list[idx] = list[target]; list[target] = tmp;
    A.S.config.habitosOrdem = list;
    A.save(); A.render(false);
  }

  function bindEvents(view) {
    if (view._habBound) return;
    view._habBound = true;
    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "habitos") return;
      var btn = e.target.closest("[data-hact]"); if (!btn) return;
      var act = btn.dataset.hact, id = btn.dataset.id;

      switch (act) {
        case "mode-edit": editMode = !editMode; A.render(false); return;
        case "toggle": {
          var h = A.dia(A.today()).habitos;
          h[id] = !h[id];
          A.save(); A.render(false); return;
        }
        case "add": openHabitSheet(null); return;
        case "edit":
          openHabitSheet(A.S.config.habitosCustom.filter(function (x) { return x.id === id; })[0]);
          return;
        case "del":
          A.confirmSheet({
            title: "Apagar hábito?",
            body: "Remover este hábito personalizado? O histórico de dias concluídos é mantido.",
            confirmText: "Apagar", danger: true,
            onConfirm: function () {
              A.S.config.habitosCustom = A.S.config.habitosCustom.filter(function (x) { return x.id !== id; });
              A.save(); A.toast("Hábito apagado"); A.render(false);
            }
          });
          return;
        case "toggle-hide": {
          var list = A.S.config.habitosOcultos;
          var pos = list.indexOf(id);
          if (pos > -1) list.splice(pos, 1); else list.push(id);
          A.save(); A.render(false); return;
        }
        case "up": moveHabit(id, -1); return;
        case "down": moveHabit(id, 1); return;
        case "heat-tip":
          heatTip = btn.dataset.tip;
          var el = view.querySelector("#heat-tip");
          if (el) el.textContent = heatTip;
          return;
      }
    });
  }

  A.tabs.habitos = renderHabitos;
})(window);
