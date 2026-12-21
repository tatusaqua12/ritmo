/*! RITMO 2.0 · tab-hoje.js */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;
  var openDesc = {};
  var otherDayOpen = false;
  var editingEntrega = false;

  function currentBlock() {
    var d = A.D(), p = A.parts();
    if (p.date !== d.data) return { cur: -1, next: -1, other: true, min: p.min };
    var cur = -1, next = -1;
    d.agenda.forEach(function (a, i) {
      var s = A.toMin(a[0]), e = a[1] ? A.toMin(a[1]) : s + 1;
      if (p.min >= s && p.min < e) cur = i;
      else if (p.min < s && next < 0) next = i;
    });
    return { cur: cur, next: next, other: false, min: p.min };
  }

  function renderHoje(view) {
    var d = A.D(), t = A.today(), ddToday = A.dia(t), ddPlan = A.dia(d.data);
    var b = currentBlock(), K = A.SVG(), esc = A.esc;

    var agora, fim = "", prox = "", badge = "";
    if (b.other) {
      agora = "Diga “Bom dia” ao RITMO";
      fim = d.data ? "Este plano é de " + A.fmtShortDM(d.data) + "." : "Sem plano carregado para hoje.";
    } else if (b.cur > -1) {
      var curItem = d.agenda[b.cur];
      agora = curItem[2];
      if (curItem[1]) {
        badge = '<span class="tag accent num">' + Math.max(0, A.toMin(curItem[1]) - b.min) + " min</span>";
        fim = "Parar às " + curItem[1];
      }
      if (d.agenda[b.cur + 1]) prox = "Depois: " + d.agenda[b.cur + 1][2];
    } else if (b.next > -1) {
      agora = "Margem livre";
      fim = "Próximo: " + d.agenda[b.next][2] + " às " + d.agenda[b.next][0];
    } else {
      agora = "Dia encerrado";
      fim = "Faça o check-in e diga “Fechar o dia”.";
    }

    // 4 Anéis
    var agDone = b.other ? 0 : ddPlan.agenda.length;
    var agTotal = d.agenda.length;
    var metas = A.getMetas();
    var dietTot = A.dayDietTotals(t);
    var semana = A.weekTrainings();
    var habits = A.allHabits(false).filter(function (h) { return A.habitDueOn(h, t); });
    var habDone = habits.filter(function (h) { return ddToday.habitos[h.id]; }).length;
    var anim = !A.ringsAnimatedOnce;
    A.ringsAnimatedOnce = true;

    var ringsHtml =
      '<div class="rings-grid">' +
      ringTile("hoje", "Agenda", K.ring(agDone, Math.max(1, agTotal), { size: 68, stroke: 7, color: "var(--c-brand)", label: agTotal ? Math.round(agDone / agTotal * 100) + "%" : "—", animate: anim }), agDone + "/" + agTotal, false) +
      ringTile("dieta", "Calorias", K.ring(dietTot.kcal, Math.max(1, metas.kcal), { size: 68, stroke: 7, color: "var(--c-kcal)", label: Math.round(Math.min(999, dietTot.kcal / Math.max(1, metas.kcal) * 100)) + "%", animate: anim }), (dietTot.est ? "~" : "") + A.fmtNum(dietTot.kcal, 0) + " kcal", false) +
      ringTile("treino", "Treino", K.ring(semana.count, Math.max(1, metas.treinosSemana), { size: 68, stroke: 7, color: "var(--c-treino)", label: semana.count + "/" + metas.treinosSemana, animate: anim }), semana.count + "/" + metas.treinosSemana + " sem", semana.trainedToday) +
      ringTile("habitos", "Hábitos", K.ring(habDone, Math.max(1, habits.length), { size: 68, stroke: 7, color: "var(--c-habitos)", label: habits.length ? habDone + "/" + habits.length : "—", animate: anim }), habDone + "/" + habits.length, false) +
      '</div>';

    // Entrega principal
    var localEntrega = ddToday.entrega || "";
    var ritmoEntrega = !b.other ? (d.entrega || "") : "";
    var shownEntrega = localEntrega || ritmoEntrega;
    var entregaHtml;
    if (editingEntrega) {
      entregaHtml =
        '<div class="stack">' +
          '<input type="text" class="input" id="entrega-inp" placeholder="' + esc(d.entregaHint) + '" value="' + esc(shownEntrega) + '" maxlength="160" aria-label="Entrega principal">' +
          '<div class="row">' +
            '<button type="button" class="btn sm primary grow" data-act="entrega-save">Salvar</button>' +
            '<button type="button" class="btn sm ghost-muted" data-act="entrega-cancel">Cancelar</button>' +
          '</div>' +
        '</div>';
    } else {
      entregaHtml =
        '<p class="card-title-lg">' + esc(shownEntrega || d.entregaHint) + '</p>' +
        (localEntrega && ritmoEntrega && localEntrega !== ritmoEntrega
          ? '<p class="fs-xs txt-dim mt-2 mb-0">RITMO sugeriu: ' + esc(ritmoEntrega) + ' <button type="button" class="inline-link" data-act="entrega-use-ritmo">Usar</button></p>'
          : '');
    }

    // Agenda / Timeline
    var timelineBlock = "";
    if (!d.agenda.length) {
      timelineBlock =
        '<div class="empty-state">' + A.icon("tab_hoje", { size: 40 }) +
        '<strong>Sem agenda para hoje</strong>' +
        '<span>Peça “Bom dia” ao RITMO para carregar o plano.</span></div>';
    } else if (b.other && !otherDayOpen) {
      timelineBlock =
        '<div class="row-between">' +
          '<span class="fs-sm txt-muted">Plano de ' + esc(A.fmtShortDM(d.data)) + ' (' + d.agenda.length + ' blocos)</span>' +
          '<button type="button" class="btn sm secondary" data-act="toggle-other">Abrir consulta</button>' +
        '</div>';
    } else {
      var listItems = d.agenda.map(function (a, i) {
        var s = A.toMin(a[0]), e = a[1] ? A.toMin(a[1]) : s + 1, cls = [];
        if (!b.other && b.min >= e) cls.push("past");
        var isNow = !b.other && i === b.cur;
        if (isNow) cls.push("now");
        var on = ddPlan.agenda.indexOf(i) > -1;
        if (on) cls.push("done");
        var dur = A.fmtDur(a[0], a[1]);
        var desc = a[4] || "", isOpen = !!openDesc[i];
        return '<li class="' + cls.join(" ") + '" data-cat="' + esc(A.safeCat(a[3])) + '">' +
          '<div class="tl-time"><strong class="num">' + esc(a[0]) + '</strong>' + (dur ? '<span class="num">' + esc(dur) + '</span>' : '') + '</div>' +
          '<div class="tl-body">' +
            '<span class="tl-title">' + esc(a[2]) + '</span>' +
            (isNow ? '<div class="tl-now-row"><span class="tag accent">Agora</span><span class="tl-now-line"></span></div>' : '') +
            (desc ? '<button type="button" class="tl-desc-btn' + (isOpen ? ' on' : '') + '" data-act="desc" data-i="' + i + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' + (isOpen ? 'Ocultar detalhes' : 'Ver detalhes') + A.icon(isOpen ? "chevron_cima" : "chevron_baixo", { size: 14 }) + '</button>' : '') +
            (desc && isOpen ? '<p class="tl-desc-txt">' + esc(desc) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="tick-wrap round" role="checkbox" aria-checked="' + (on ? "true" : "false") + '" data-act="ag" data-i="' + i + '" aria-label="Marcar ' + esc(a[2]) + '"' + (b.other ? ' disabled' : '') + '>' +
            '<span class="tick-box">' + (on ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span>' +
          '</button>' +
        '</li>';
      }).join("");
      var progPct = agTotal ? Math.round(agDone / agTotal * 100) : 0;
      timelineBlock =
        (b.other ? '<div class="row-between mb-2"><span class="tag warn">Plano de ' + esc(A.fmtShortDM(d.data)) + ' · somente leitura</span><button type="button" class="btn sm ghost-muted" data-act="toggle-other">Recolher</button></div>' : '') +
        '<div class="prog-track"><div class="prog-fill" style="width:' + progPct + '%"></div></div>' +
        '<ol class="timeline">' + listItems + '</ol>' +
        (d.aperto ? '<p class="aperto-note">' + esc(d.aperto) + '</p>' : '');
    }

    view.innerHTML =
      '<section class="card hero">' +
        '<div class="card-head"><h2>Agora</h2>' + badge + '</div>' +
        '<p class="hero-title">' + esc(agora) + '</p>' +
        '<p class="fs-sm txt-muted num m-0">' + esc(fim) + '</p>' +
        (prox ? '<p class="fs-xs txt-dim mt-1 mb-0">' + esc(prox) + '</p>' : '') +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Resumo do dia</h2><span class="fs-xs txt-dim">Toque para abrir</span></div>' +
        ringsHtml +
      '</section>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Entrega principal</h2>' +
          (!editingEntrega ? '<button type="button" class="icon-btn dim" data-act="entrega-edit" aria-label="Editar entrega principal">' + A.icon("editar", { size: 18 }) + '</button>' : '') +
        '</div>' +
        entregaHtml +
      '</section>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Agenda</h2><span class="fs-sm txt-muted num fw-semi">' + (b.other ? d.agenda.length + ' itens' : agDone + '/' + agTotal) + '</span></div>' +
        timelineBlock +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Atalhos rápidos</h2></div>' +
        '<div class="chip-scroll">' +
          '<button type="button" class="chip shortcut" data-act="goto" data-tab="manha">' + A.icon("tab_manha", { size: 16 }) + ' Manhã</button>' +
          '<button type="button" class="chip shortcut" data-act="quick-train">' + A.icon("play", { size: 16 }) + ' Treinar</button>' +
          '<button type="button" class="chip shortcut" data-act="quick-water">' + A.icon("agua", { size: 16 }) + ' +250 ml</button>' +
          '<button type="button" class="chip shortcut" data-act="goto" data-tab="dieta">' + A.icon("check", { size: 16 }) + ' Refeição</button>' +
          '<button type="button" class="chip shortcut" data-act="goto" data-tab="checkin">' + A.icon("tab_checkin", { size: 16 }) + ' Check-in</button>' +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head"><h2>Falar com o RITMO</h2></div>' +
        '<p class="fs-sm txt-muted mt-0 mb-3">Copia agenda, treino, dieta e check-in para colar no chat.</p>' +
        '<button type="button" class="btn secondary block" data-act="share">' + A.icon("copiar", { size: 18 }) + ' Copiar resumo do dia</button>' +
        (d.atualizado ? '<p class="footer-note num">Plano atualizado em ' + esc(d.atualizado) + '</p>' : '') +
      '</section>';

    if (editingEntrega) {
      var inp = view.querySelector("#entrega-inp");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
        inp.addEventListener("keydown", function (e) {
          if (e.key === "Enter") { e.preventDefault(); saveEntrega(inp.value); }
          if (e.key === "Escape") { editingEntrega = false; renderHoje(view); }
        });
        inp.addEventListener("blur", function () {
          setTimeout(function () {
            if (editingEntrega) saveEntrega(inp.value);
          }, 120);
        });
      }
    }
    bindEvents(view);
  }

  function ringTile(tab, label, svg, sub, showCheck) {
    return '<button type="button" class="ring-tile" data-act="goto" data-tab="' + tab + '" aria-label="Abrir ' + label + '">' +
      '<span class="ring-tile-svg">' + svg + (showCheck ? '<span class="ring-tile-check" aria-hidden="true">' + A.icon("check", { size: 12, strokeWidth: 3 }) + '</span>' : '') + '</span>' +
      '<span class="ring-tile-name">' + A.esc(label) + '</span>' +
      '<span class="ring-tile-val num">' + A.esc(sub) + '</span>' +
    '</button>';
  }

  function saveEntrega(val) {
    A.dia(A.today()).entrega = String(val || "").trim();
    editingEntrega = false;
    A.save();
    A.render(false);
  }

  function bindEvents(view) {
    if (view._hojeBound) return;
    view._hojeBound = true;
    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "hoje") return;
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.dataset.act;
      if (act === "goto") { A.goTab(btn.dataset.tab); return; }
      if (act === "share") { A.shareText(A.summaryText()); return; }
      if (act === "ag") {
        var d = A.D();
        if (A.parts().date !== d.data) return;
        var dd = A.dia(d.data), i = +btn.dataset.i, idx = dd.agenda.indexOf(i);
        if (idx > -1) dd.agenda.splice(idx, 1); else dd.agenda.push(i);
        A.save(); A.render(false); return;
      }
      if (act === "desc") {
        var di = +btn.dataset.i;
        openDesc[di] = !openDesc[di];
        A.render(false); return;
      }
      if (act === "toggle-other") {
        otherDayOpen = !otherDayOpen;
        A.render(false); return;
      }
      if (act === "entrega-edit") {
        editingEntrega = true;
        A.render(false); return;
      }
      if (act === "entrega-save") {
        var inp = view.querySelector("#entrega-inp");
        saveEntrega(inp ? inp.value : ""); return;
      }
      if (act === "entrega-cancel") {
        editingEntrega = false;
        A.render(false); return;
      }
      if (act === "entrega-use-ritmo") {
        A.dia(A.today()).entrega = "";
        A.save(); A.toast("Entrega restaurada do RITMO"); A.render(false); return;
      }
      if (act === "quick-water") {
        var dt = A.ensureDiaDieta(A.today());
        dt.agua.ml += 250;
        dt.agua.log.push(250);
        A.save();
        A.toast("+250 ml de água", "Desfazer", function () {
          var last = dt.agua.log.pop();
          if (last) dt.agua.ml = Math.max(0, dt.agua.ml - last);
          A.save(); A.render(false);
        });
        A.render(false); return;
      }
      if (act === "quick-train") {
        if (A.S.ativo) A.navigate("#treino/ativo", true);
        else A.goTab("treino");
        return;
      }
    });
  }

  A.tabs.hoje = renderHoje;
})(window);
