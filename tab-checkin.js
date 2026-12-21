/*! RITMO 2.0 · tab-checkin.js */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;
  var selectedDayIso = "";

  function trainedOn(iso) { return A.S.sessoes.some(function (s) { return s.data === iso; }); }

  function renderCheckin(view) {
    bindEvents(view);
    var t = A.today(), c = A.dia(t).checkin, esc = A.esc;
    var sonoVal = c.sono != null && c.sono !== "" ? (A.parseNum(c.sono) || 0) : 7;

    var scalesHtml = A.ESCALAS.map(function (e) {
      var k = e[0], label = e[1], names = e[2], v = c[k], isKnee = k === "joelho";
      return '<div class="scale-group">' +
        '<div class="row-between"><span class="fs-md fw-semi">' + esc(label) + '</span><span class="fs-xs txt-muted">' + esc(v ? names[v - 1] : "") + '</span></div>' +
        '<div class="scale-row" role="radiogroup" aria-label="' + esc(label) + '">' +
          [1, 2, 3, 4, 5].map(function (n) {
            var checked = v === n;
            var cls = "scale-btn num" + (isKnee && n >= 4 ? " knee-danger" : "");
            return '<button type="button" class="' + cls + '" role="radio" aria-checked="' + (checked ? "true" : "false") + '" data-cact="ck" data-k="' + k + '" data-v="' + n + '" aria-label="' + esc(label + " " + n + ": " + names[n - 1]) + '">' + n + '</button>';
          }).join("") +
        '</div>' +
        '<div class="scale-ends"><span class="num">1 · ' + esc(names[0]) + '</span><span class="num">5 · ' + esc(names[4]) + '</span></div>' +
      '</div>';
    }).join("");

    var lastBkp = A.S.meta.ultimoBackup;
    var bkpAge = lastBkp ? A.diffDays(lastBkp, t) : null;
    var bkpMsg = lastBkp
      ? "Último backup: " + A.fmtShortDM(lastBkp) + (bkpAge === 0 ? " (hoje)" : " (há " + bkpAge + (bkpAge === 1 ? " dia)" : " dias)"))
      : "Nenhum backup exportado ainda.";
    var bkpWarn = !lastBkp || bkpAge > 14;

    view.innerHTML =
      '<div class="view-head"><div class="view-head-left"><h1 class="view-title">Check-in</h1></div></div>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Check-in de hoje</h2></div>' +
        scalesHtml +
        '<div class="row-between mt-2 mb-3">' +
          '<span class="fs-md fw-semi">Sono (última noite)</span>' +
          '<div class="stepper">' +
            '<button type="button" data-cact="sono-step" data-d="-0.5" aria-label="Diminuir meia hora">' + A.icon("minus", { size: 16 }) + '</button>' +
            '<span class="step-val num" id="ck-sono-val">' + esc(c.sono ? A.fmtNum(A.parseNum(c.sono), 1) + " h" : "—") + '</span>' +
            '<button type="button" data-cact="sono-step" data-d="0.5" aria-label="Aumentar meia hora">' + A.icon("plus", { size: 16 }) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="ck-nota">Observações</label><textarea class="input" id="ck-nota" placeholder="Como foi o dia?">' + esc(c.nota || "") + '</textarea></div>' +
        (c.joelho >= 3 ? '<div class="mt-3"><div class="knee-banner">' + A.icon("joelho", { size: 20 }) + '<span>' + esc(A.D().avisoJoelho) + '</span></div></div>' : '') +
        '<button type="button" class="btn primary block mt-3" data-cact="share">' + A.icon("copiar", { size: 16 }) + ' Copiar resumo para o RITMO</button>' +
      '</section>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>14 dias</h2><span class="fs-xs txt-dim">Toque numa coluna</span></div>' +
        chartSmallMultiples(t) +
        '<p class="fs-xs txt-ink num mt-2 mb-0" id="sm-tip">' + esc(dayDetailText(selectedDayIso || t)) + '</p>' +
        insightHtml() +
      '</section>' +

      '<section class="card full">' +
        '<div class="card-head"><h2>Backup</h2></div>' +
        '<p class="fs-sm txt-muted mt-0 mb-2">Seus dados ficam neste aparelho. Import aceita backups v1 e v2.</p>' +
        '<div class="grid-2">' +
          '<button type="button" class="btn secondary" data-cact="export">' + A.icon("baixar", { size: 16 }) + ' Exportar JSON</button>' +
          '<label class="btn secondary" style="cursor:pointer">' + A.icon("enviar", { size: 16 }) + ' Importar JSON<input type="file" id="imp-json" accept="application/json,.json" hidden></label>' +
        '</div>' +
        '<p class="fs-xs ' + (bkpWarn ? "txt-knee" : "txt-dim") + ' mt-3 mb-0 num">' + esc(bkpMsg) + (bkpAge != null && bkpAge > 14 ? " · Vale exportar uma cópia." : "") + '</p>' +
      '</section>';

    // Garantir sonoVal acessível se o usuário nunca clicou no stepper
    view._sonoCur = sonoVal;
  }

  function dayDetailText(iso) {
    if (!iso || !A.isValidIso(iso)) return "";
    var c = (A.S.dias[iso] && A.S.dias[iso].checkin) || {};
    var dt = A.dayDietTotals(iso);
    var tr = trainedOn(iso);
    var parts = [
      A.cap(A.fmtDate(iso, { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "")),
      "Energia " + (c.energia || "—"),
      "Sono " + (c.sono ? A.fmtNum(A.parseNum(c.sono), 1) + " h" : "—"),
      "Treino " + (tr ? "✓" : "—"),
      "Proteína " + (dt.p ? dt.p + " g" : "—")
    ];
    return parts.join(" · ");
  }

  function chartSmallMultiples(t) {
    var W = 360, n = 14, padL = 62, padR = 10, colW = (W - padL - padR) / n;
    var metas = A.getMetas();
    var pGoal = Math.max(1, metas.p);
    var days = [];
    for (var i = 0; i < n; i++) {
      var iso = A.addDays(t, i - n + 1);
      var c = (A.S.dias[iso] && A.S.dias[iso].checkin) || {};
      var dt = A.dayDietTotals(iso);
      days.push({
        iso: iso,
        x: padL + i * colW + colW / 2,
        colX: padL + i * colW,
        energia: c.energia || null,
        sono: c.sono ? Math.min(10, Math.max(0, A.parseNum(c.sono) || 0)) : null,
        treino: trainedOn(iso),
        protPct: dt.p ? Math.min(130, (dt.p / pGoal) * 100) : 0,
        protG: dt.p || 0
      });
    }

    var rowH = 38, gap = 8;
    var y0 = 8; // Energia
    var y1 = y0 + rowH + gap; // Sono
    var y2 = y1 + rowH + gap; // Treino
    var y3 = y2 + 28 + gap; // Proteína
    var H = y3 + rowH + 22;

    var out = '<svg class="sm-multi-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Mini-gráficos de 14 dias: energia, sono, treino e proteína">';

    // Hitboxes de seleção por coluna
    days.forEach(function (d) {
      var sel = selectedDayIso === d.iso;
      out += '<rect class="' + (sel ? "sm-day-sel" : "sm-day-hit") + '" x="' + d.colX.toFixed(1) + '" y="2" width="' + colW.toFixed(1) + '" height="' + (H - 18) + '" rx="4" data-cact="sm-day" data-iso="' + d.iso + '" tabindex="0" role="button" aria-label="' + A.esc(dayDetailText(d.iso)) + '"/>';
    });

    // Labels das faixas
    out += '<text x="2" y="' + (y0 + 22) + '" font-size="11" font-weight="600" fill="var(--muted)">Energia</text>';
    out += '<text x="2" y="' + (y1 + 22) + '" font-size="11" font-weight="600" fill="var(--muted)">Sono</text>';
    out += '<text x="2" y="' + (y2 + 18) + '" font-size="11" font-weight="600" fill="var(--muted)">Treino</text>';
    out += '<text x="2" y="' + (y3 + 22) + '" font-size="11" font-weight="600" fill="var(--muted)">Proteína</text>';

    // Linhas de base
    out += '<line x1="' + padL + '" y1="' + (y0 + rowH) + '" x2="' + (W - padR) + '" y2="' + (y0 + rowH) + '" stroke="var(--border)" stroke-width="1"/>';
    out += '<line x1="' + padL + '" y1="' + (y1 + rowH) + '" x2="' + (W - padR) + '" y2="' + (y1 + rowH) + '" stroke="var(--border)" stroke-width="1"/>';
    out += '<line x1="' + padL + '" y1="' + (y3 + rowH) + '" x2="' + (W - padR) + '" y2="' + (y3 + rowH) + '" stroke="var(--border)" stroke-width="1"/>';
    // Linha tracejada 100% proteína
    var p100y = y3 + rowH - (100 / 130) * (rowH - 4);
    out += '<line x1="' + padL + '" y1="' + p100y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + p100y.toFixed(1) + '" stroke="var(--c-prot)" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3"/>';

    // Energia (linha quebrando em nulos)
    var segs = [], cur = [];
    days.forEach(function (d) {
      if (d.energia) {
        var py = y0 + rowH - 4 - ((d.energia - 1) / 4) * (rowH - 10);
        cur.push([d.x, py]);
      } else {
        if (cur.length) segs.push(cur);
        cur = [];
      }
    });
    if (cur.length) segs.push(cur);
    segs.forEach(function (s) {
      if (s.length > 1) {
        var path = s.map(function (pt, idx) { return (idx ? "L" : "M") + pt[0].toFixed(1) + "," + pt[1].toFixed(1); }).join("");
        out += '<path d="' + path + '" fill="none" stroke="var(--c-brand)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
      }
      s.forEach(function (pt) {
        out += '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="3" fill="var(--c-brand)"/>';
      });
    });

    // Sono (barras)
    days.forEach(function (d) {
      if (d.sono == null || d.sono <= 0) return;
      var bh = Math.max(3, (d.sono / 10) * (rowH - 4));
      out += '<rect x="' + (d.x - 5).toFixed(1) + '" y="' + (y1 + rowH - bh).toFixed(1) + '" width="10" height="' + bh.toFixed(1) + '" rx="2.5" fill="var(--c-fat)" opacity="0.9"/>';
    });

    // Treino (quadrados)
    days.forEach(function (d) {
      out += d.treino
        ? '<rect x="' + (d.x - 5.5).toFixed(1) + '" y="' + (y2 + 8) + '" width="11" height="11" rx="2.5" fill="var(--c-treino)"/>'
        : '<rect x="' + (d.x - 5.5).toFixed(1) + '" y="' + (y2 + 8) + '" width="11" height="11" rx="2.5" fill="none" stroke="var(--border-ctrl)" stroke-width="1"/>';
    });

    // Proteína (barras)
    days.forEach(function (d) {
      if (!d.protPct) return;
      var bh = Math.max(3, (d.protPct / 130) * (rowH - 4));
      out += '<rect x="' + (d.x - 5).toFixed(1) + '" y="' + (y3 + rowH - bh).toFixed(1) + '" width="10" height="' + bh.toFixed(1) + '" rx="2.5" fill="var(--c-prot)" opacity="0.9"/>';
    });

    // Eixo X (dias a cada 2)
    days.forEach(function (d, i) {
      if (i % 2 === 0 || i === n - 1) {
        out += '<text x="' + d.x.toFixed(1) + '" y="' + (H - 4) + '" font-size="10" text-anchor="middle" fill="var(--dim)">' + d.iso.slice(8, 10) + '</text>';
      }
    });

    out += '</svg>';
    return out;
  }

  function insightHtml() {
    var com = [], sem = [];
    Object.keys(A.S.dias).forEach(function (iso) {
      var e = A.S.dias[iso].checkin && A.S.dias[iso].checkin.energia;
      if (e) (trainedOn(iso) ? com : sem).push(e);
    });
    if (com.length < 3 || sem.length < 3) {
      var faltaCom = Math.max(0, 3 - com.length), faltaSem = Math.max(0, 3 - sem.length);
      var msg = "Faltam " + (faltaCom ? faltaCom + " dia(s) com treino" : "") + (faltaCom && faltaSem ? " e " : "") + (faltaSem ? faltaSem + " dia(s) sem treino" : "") + " com energia preenchida para comparar.";
      return '<p class="fs-xs txt-dim mt-2 mb-0">' + msg + '</p>';
    }
    var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
    return '<p class="fs-sm txt-muted num mt-2 mb-0">Energia média: <strong class="txt-ink">' + A.fmtNum(avg(com), 1) + '</strong> com treino vs <strong class="txt-ink">' + A.fmtNum(avg(sem), 1) + '</strong> sem (' + com.length + ' e ' + sem.length + ' dias).</p>';
  }

  function bindEvents(view) {
    if (view._ckBound) return;
    view._ckBound = true;

    view.addEventListener("input", function (e) {
      if (A.parseRoute().tab !== "checkin") return;
      if (e.target.id === "ck-nota") {
        A.dia(A.today()).checkin.nota = e.target.value;
        A.saveDebounced();
      }
    });

    view.addEventListener("change", function (e) {
      if (A.parseRoute().tab !== "checkin") return;
      if (e.target.id === "imp-json" && e.target.files && e.target.files[0]) {
        A.importBackupFile(e.target.files[0]);
        e.target.value = "";
      }
    });

    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "checkin") return;
      var btn = e.target.closest("[data-cact]"); if (!btn) return;
      var act = btn.dataset.cact;
      if (act === "ck") {
        var c = A.dia(A.today()).checkin, v = +btn.dataset.v, k = btn.dataset.k;
        if (c[k] === v) delete c[k]; else c[k] = v;
        A.save(); A.render(false); return;
      }
      if (act === "sono-step") {
        var ck = A.dia(A.today()).checkin;
        var cur = ck.sono ? (A.parseNum(ck.sono) || 7) : 7;
        var next = A.clamp(Math.round((cur + +btn.dataset.d) * 2) / 2, 0, 14);
        ck.sono = String(next);
        A.save(); A.render(false); return;
      }
      if (act === "sm-day") {
        selectedDayIso = btn.dataset.iso;
        A.render(false); return;
      }
      if (act === "share") { A.shareText(A.summaryText()); return; }
      if (act === "export") { A.exportBackup(); return; }
    });
  }

  A.tabs.checkin = renderCheckin;
})(window);
