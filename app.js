(function () {
  "use strict";
  var D = window.RITMO, TZ = "America/Cancun", KEY = "ritmo:v1";
  var view = document.getElementById("view");
  var CHK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4 6.5 11.7 12.8 4.8"/></svg>';
  var CHEV = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 6.2 3.5 3.6 3.5-3.6"/></svg>';
  var openDesc = {};

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function parts(d) {
    var p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(d || new Date()).forEach(function (x) { p[x.type] = x.value; });
    var h = p.hour === "24" ? "00" : p.hour;
    return { date: p.year + "-" + p.month + "-" + p.day, hm: h + ":" + p.minute, min: +h * 60 + +p.minute };
  }
  function today() { return parts().date; }
  function toMin(s) { var a = s.split(":"); return +a[0] * 60 + +a[1]; }
  function fmtDur(a, b) {
    if (!b) return "";
    var m = toMin(b) - toMin(a);
    if (m <= 0) return "";
    var h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? h + "h" + String(r).padStart(2, "0") : h + "h") : m + "m";
  }
  function addDays(iso, n) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dow(iso) { return (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7; } // 0 = segunda
  function fmtDate(iso, opt) { return new Date(iso + "T12:00:00Z").toLocaleDateString("pt-BR", Object.assign({ timeZone: "UTC" }, opt || { weekday: "long", day: "2-digit", month: "2-digit" })); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function toast(msg) { var t = document.getElementById("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 2200); }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

  // ---------- estado salvo no aparelho ----------
  var S = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.dias) return s; } catch (e) {}
    return { dias: {}, rotinas: [], sessoes: [], ativo: null, descanso: 90 };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("Não consegui salvar neste aparelho"); } }
  function dia(iso) { iso = iso || today(); if (!S.dias[iso]) S.dias[iso] = { agenda: [], habitos: {}, checkin: {} }; return S.dias[iso]; }

  // ---------- cabeçalho ----------
  function header() {
    var p = parts();
    document.getElementById("hdr-date").textContent = cap(fmtDate(p.date)) + " • Cancún";
    document.getElementById("hdr-clock").textContent = p.hm;
  }

  // ---------- aba HOJE ----------
  function currentBlock() {
    var p = parts(); if (p.date !== D.data) return { cur: -1, next: -1, other: true };
    var cur = -1, next = -1;
    D.agenda.forEach(function (a, i) {
      var s = toMin(a[0]), e = a[1] ? toMin(a[1]) : s + 1;
      if (p.min >= s && p.min < e) cur = i; else if (p.min < s && next < 0) next = i;
    });
    return { cur: cur, next: next, min: p.min };
  }
  function renderHoje() {
    var b = currentBlock(), dd = dia(D.data);
    var agora, fim = "", prox = "", badge = "";
    if (b.other) { agora = "Diga “Bom dia” ao RITMO"; fim = "Este plano é de " + fmtDate(D.data, { day: "2-digit", month: "2-digit" }) + "."; }
    else if (b.cur > -1) {
      var a = D.agenda[b.cur]; agora = a[2];
      if (a[1]) { badge = '<span class="pill num">' + (toMin(a[1]) - b.min) + " min</span>"; fim = "Parar às " + a[1]; }
      if (D.agenda[b.cur + 1]) prox = "Depois: " + D.agenda[b.cur + 1][2];
    } else if (b.next > -1) { agora = "Margem livre"; fim = "Próximo: " + D.agenda[b.next][2] + " às " + D.agenda[b.next][0]; }
    else { agora = "Dia encerrado"; fim = "Faça o check-in e diga “Fechar o dia”."; }

    var done = dd.agenda.length, total = D.agenda.length;
    var items = D.agenda.map(function (a, i) {
      var s = toMin(a[0]), e = a[1] ? toMin(a[1]) : s + 1, cls = [];
      if (!b.other && b.min >= e) cls.push("past");
      var isNow = i === b.cur; if (isNow) cls.push("now");
      var on = dd.agenda.indexOf(i) > -1; if (on) cls.push("done");
      var dur = fmtDur(a[0], a[1]);
      var desc = a[4] || "", isOpen = !!openDesc[i];
      if (isOpen) cls.push("open");
      return '<li class="' + cls.join(" ") + '" data-k="' + a[3] + '">' +
        '<div class="tcol"><span class="t num">' + a[0] + "</span>" + (dur ? '<span class="dur num">' + dur + "</span>" : "") + "</div>" +
        '<div class="rail"><span class="dot"></span></div>' +
        '<div class="body"><span class="n">' + esc(a[2]) + "</span>" +
        (isNow ? '<div class="now-tag"><span class="pill">Agora</span><span class="now-line"></span></div>' : "") +
        (desc ? '<button type="button" class="desc-btn' + (isOpen ? " on" : "") + '" data-act="desc" data-i="' + i + '" aria-expanded="' + (isOpen ? "true" : "false") + '">' + (isOpen ? "Ocultar detalhes" : "Ver detalhes") + CHEV + "</button>" : "") +
        (desc && isOpen ? '<p class="desc-txt">' + esc(desc) + "</p>" : "") + "</div>" +
        '<button type="button" class="tick round' + (on ? " on" : "") + '" data-act="ag" data-i="' + i + '" aria-label="Marcar ' + esc(a[2]) + '">' + (on ? CHK : "") + "</button></li>";
    }).join("");

    var semana = weekTrainings();
    view.innerHTML =
      '<section class="card hero"><h2>Agora ' + badge + '</h2><p class="big">' + esc(agora) + '</p><p class="muted small num">' + esc(fim) + "</p>" + (prox ? '<p class="dim xs">' + esc(prox) + "</p>" : "") + "</section>" +
      '<section class="card"><h2>Entrega principal</h2><p class="big">' + esc(D.entrega || "Defina em 1 linha") + "</p>" + (D.entrega ? "" : '<p class="muted small">' + esc(D.entregaHint) + "</p>") + "</section>" +
      '<section class="card full"><h2>Agenda <span class="num">' + done + "/" + total + '</span></h2><div class="bar"><i style="width:' + Math.round(done / total * 100) + '%"></i></div><ol class="timeline">' + items + '</ol><p class="aperto">' + esc(D.aperto) + "</p></section>" +
      '<section class="card"><h2>Treino da semana <span class="num">' + semana.count + " / " + D.metas.treinosSemana + "</span></h2>" + weekStrip(semana.days) + '<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="goto" data-tab="treino">Abrir treino</button></div></section>' +
      '<section class="card"><h2>Refeições <span class="num">' + D.metas.kcal.toLocaleString("pt-BR") + ' kcal</span></h2>' +
      '<div class="macros"><div class="macro-box"><strong class="num">' + D.metas.p + 'g</strong><span>Proteína</span></div><div class="macro-box"><strong class="num">' + D.metas.c + 'g</strong><span>Carboidrato</span></div><div class="macro-box"><strong class="num">' + D.metas.g + 'g</strong><span>Gordura</span></div></div>' +
      '<p class="dim xs" style="margin-top:10px">Referência provisória, até chegar o plano em PDF.</p></section>' +
      '<section class="card full"><h2>Falar com o RITMO</h2><p class="small muted">Copia um resumo do dia para colar no chat do OpenBot.</p><div class="row" style="margin-top:8px"><button class="btn grow" data-act="share">Copiar resumo do dia</button></div><p class="footer num">Plano atualizado em ' + esc(D.atualizado) + "</p></section>";
  }

  // ---------- aba TREINO ----------
  function weekTrainings() {
    var t = today(), mon = addDays(t, -dow(t)), days = [];
    S.sessoes.forEach(function (s) { var k = Math.round((new Date(s.data + "T12:00:00Z") - new Date(mon + "T12:00:00Z")) / 864e5); if (k >= 0 && k < 7 && days.indexOf(k) < 0) days.push(k); });
    return { days: days, count: days.length };
  }
  function weekStrip(days) {
    var t = dow(today());
    return '<div class="week">' + ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map(function (n, i) {
      return '<div class="' + (i === t ? "today " : "") + (days.indexOf(i) > -1 ? "on" : "") + '">' + n + "</div>";
    }).join("") + "</div>";
  }
  function e1rm(kg, reps) { kg = +kg || 0; reps = +reps || 0; return kg > 0 ? kg * (1 + reps / 30) : reps; }
  function lastSets(nome) {
    for (var i = S.sessoes.length - 1; i >= 0; i--) {
      var ex = S.sessoes[i].exercicios.filter(function (e) { return e.nome === nome; })[0];
      if (ex && ex.sets.length) return ex.sets;
    }
    return [];
  }
  // Recorde separado: com carga (1RM estimado) e peso corporal (repetições)
  function bestOf(nome, weighted) {
    var b = 0;
    S.sessoes.forEach(function (s) { s.exercicios.forEach(function (e) { if (e.nome === nome) e.sets.forEach(function (x) {
      if (weighted === undefined || (+x.kg > 0) === weighted) b = Math.max(b, e1rm(x.kg, x.reps));
    }); }); });
    return b;
  }
  function allExercises() {
    var set = {};
    D.exerciciosBase.forEach(function (n) { set[n] = 1; });
    S.rotinas.forEach(function (r) { r.exercicios.forEach(function (n) { set[n] = 1; }); });
    S.sessoes.forEach(function (s) { s.exercicios.forEach(function (e) { set[e.nome] = 1; }); });
    return Object.keys(set).sort();
  }
  function newExercise(nome) {
    var prev = lastSets(nome), n = Math.max(prev.length, 3), sets = [];
    for (var i = 0; i < n; i++) sets.push({ kg: "", reps: "", done: false });
    return { nome: nome, joelho: false, sets: sets };
  }
  function startWorkout(rotinaId) {
    var r = S.rotinas.filter(function (x) { return x.id === rotinaId; })[0];
    S.ativo = { inicio: Date.now(), data: today(), rotina: r ? r.nome : "Treino livre", exercicios: r ? r.exercicios.map(newExercise) : [] };
    save(); render();
  }
  function renderTreino() {
    if (S.ativo) return renderAtivo();
    var semana = weekTrainings();
    var rot = S.rotinas.length ? S.rotinas.map(function (r) {
      return '<li><div><span class="list-title">' + esc(r.nome) + '</span><span class="dim xs num" style="display:block">' + r.exercicios.length + (r.exercicios.length === 1 ? " exercício" : " exercícios") + '</span></div><span class="row"><button class="btn sm ghost" data-act="rot-edit" data-id="' + r.id + '">Editar</button><button class="btn sm primary" data-act="start" data-id="' + r.id + '">Iniciar</button></span></li>';
    }).join("") : '<li class="muted small">Nenhuma rotina ainda. Crie a sua abaixo (ex.: “Treino A • Peito e tríceps”).</li>';

    var hist = S.sessoes.slice(-6).reverse().map(function (s) {
      var vol = 0, sets = 0; s.exercicios.forEach(function (e) { e.sets.forEach(function (x) { sets++; vol += (+x.kg || 0) * (+x.reps || 0); }); });
      return '<li><div><span class="list-title">' + esc(s.rotina) + '</span><span class="dim xs" style="display:block">' + cap(fmtDate(s.data, { weekday: "short", day: "2-digit", month: "2-digit" })) + '</span></div><span class="muted xs num" style="text-align:right">' + Math.round((s.fim - s.inicio) / 60000) + " min • " + sets + (sets === 1 ? " série" : " séries") + (vol ? "<br>" + Math.round(vol).toLocaleString("pt-BR") + " kg" : "") + "</span></li>";
    }).join("") || '<li class="muted small">Seus treinos finalizados aparecem aqui.</li>';

    var prs = allExercises().map(function (n) { var b = bestOf(n); return b ? [n, b] : null; }).filter(Boolean).slice(0, 8).map(function (x) {
      var best = null; S.sessoes.forEach(function (s) { s.exercicios.forEach(function (e) { if (e.nome === x[0]) e.sets.forEach(function (st) { if (Math.abs(e1rm(st.kg, st.reps) - x[1]) < 1e-9) best = st; }); }); });
      return '<li><span class="list-title">' + esc(x[0]) + '</span><span class="pill amber num">' + (best && +best.kg ? best.kg + " kg × " + best.reps : (best ? best.reps + " reps" : "")) + "</span></li>";
    }).join("") || '<li class="muted small">Recordes pessoais aparecem depois do primeiro treino.</li>';

    var editing = S._edit ? S.rotinas.filter(function (r) { return r.id === S._edit; })[0] : null;
    view.innerHTML =
      '<section class="card full"><h2>Semana <span class="num">' + semana.count + " / " + D.metas.treinosSemana + " (máx " + D.metas.treinosMax + ")</span></h2>" + weekStrip(semana.days) +
      '<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="start" data-id="">Começar treino livre</button></div></section>' +
      '<section class="card"><h2>Minhas rotinas</h2><ul class="list">' + rot + "</ul></section>" +
      '<section class="card"><h2>' + (editing ? "Editar rotina" : "Nova rotina") + '</h2>' +
      '<input type="text" id="rot-nome" placeholder="Nome (ex.: Treino A • Costas)" value="' + esc(editing ? editing.nome : "") + '">' +
      '<p class="xs muted" style="margin:10px 0 6px">Um exercício por linha</p><textarea id="rot-ex" placeholder="Puxada frontal&#10;Remada baixa&#10;Rosca direta">' + esc(editing ? editing.exercicios.join("\n") : "") + "</textarea>" +
      '<div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="rot-save">Salvar rotina</button>' + (editing ? '<button class="btn ghost" data-act="rot-cancel">Cancelar</button><button class="btn danger" data-act="rot-del">Apagar</button>' : "") + "</div></section>" +
      '<section class="card"><h2>Últimos treinos</h2><ul class="list">' + hist + "</ul></section>" +
      '<section class="card"><h2>Recordes pessoais</h2><ul class="list">' + prs + "</ul></section>" +
      '<section class="card"><h2>Descanso padrão</h2><div class="row"><button class="btn sm" data-act="rest-def" data-d="-15">-15s</button><strong class="grow rest-val num">' + mmss(S.descanso) + '</strong><button class="btn sm" data-act="rest-def" data-d="15">+15s</button></div><p class="xs dim" style="margin-top:8px">O cronômetro começa sozinho ao marcar uma série.</p></section>';
  }
  function renderAtivo() {
    var A = S.ativo, mins = Math.floor((Date.now() - A.inicio) / 60000);
    var exHtml = A.exercicios.map(function (e, ei) {
      var prev = lastSets(e.nome);
      var rows = e.sets.map(function (st, si) {
        var p = prev[si] || prev[prev.length - 1], pTxt = p ? ((+p.kg ? p.kg + "×" : "") + (p.reps || "–")) : "—";
        var best = bestOf(e.nome, +st.kg > 0), isPr = st.done && best > 0 && e1rm(st.kg, st.reps) > best;
        return '<tr class="' + (st.done ? "done" : "") + '"><td class="idx num">' + (si + 1) + '</td><td class="prev num" data-act="prev" data-e="' + ei + '" data-s="' + si + '" title="Toque para copiar">' + pTxt + "</td>" +
          '<td><input type="number" class="num" inputmode="decimal" step="0.5" min="0" placeholder="0" value="' + esc(st.kg) + '" data-f="kg" data-e="' + ei + '" data-s="' + si + '"></td>' +
          '<td><input type="number" class="num" inputmode="numeric" min="0" placeholder="0" value="' + esc(st.reps) + '" data-f="reps" data-e="' + ei + '" data-s="' + si + '"></td>' +
          '<td><button type="button" class="tick' + (st.done ? " on" : "") + '" data-act="set" data-e="' + ei + '" data-s="' + si + '" aria-label="Série feita">' + (st.done ? CHK : "") + "</button>" + (isPr ? '<span class="pr">PR</span>' : "") + "</td></tr>";
      }).join("");
      return '<div class="ex"><h3><span>' + esc(e.nome) + '</span><span class="row"><button class="btn sm' + (e.joelho ? " knee" : " ghost") + '" data-act="knee" data-e="' + ei + '">' + (e.joelho ? "Joelho incomodou" : "Joelho ok") + '</button><button class="btn sm ghost" data-act="ex-del" data-e="' + ei + '" aria-label="Remover exercício">✕</button></span></h3>' +
        '<table class="sets"><thead><tr><th>Série</th><th>Anterior</th><th>kg</th><th>Reps</th><th>✓</th></tr></thead><tbody>' + rows + "</tbody></table>" +
        '<div class="row" style="margin-top:8px"><button class="btn sm ghost grow" data-act="set-add" data-e="' + ei + '">+ Adicionar série</button>' + (e.sets.length > 1 ? '<button class="btn sm ghost" data-act="set-del" data-e="' + ei + '">- Série</button>' : "") + "</div>" +
        (e.joelho ? '<p class="warn">' + esc(D.avisoJoelho) + "</p>" : "") + "</div>";
    }).join("") || '<p class="muted small">Adicione o primeiro exercício abaixo.</p>';

    view.innerHTML =
      '<section class="card full"><h2>' + esc(A.rotina) + ' <span class="pill num" id="w-time">' + mins + ' min</span></h2>' +
      '<p class="xs dim" style="margin-bottom:10px">Toque em “Anterior” para copiar. Marque ✓ para iniciar o descanso.</p>' + exHtml +
      '<div class="ex"><datalist id="ex-list">' + allExercises().map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '</datalist>' +
      '<div class="row"><input type="text" id="ex-new" list="ex-list" placeholder="Adicionar exercício" class="grow"><button class="btn" data-act="ex-add">Adicionar</button></div></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn primary grow" data-act="finish">Finalizar treino</button><button class="btn danger" data-act="discard">Descartar</button></div></section>';
  }

  // ---------- aba HÁBITOS ----------
  function streak(id) {
    var d = today(), n = 0;
    if (!(S.dias[d] && S.dias[d].habitos[id])) d = addDays(d, -1);
    while (S.dias[d] && S.dias[d].habitos[id]) { n++; d = addDays(d, -1); }
    return n;
  }
  function renderHabitos() {
    var t = today(), dd = dia(t), feitos = 0;
    var rows = D.habitos.map(function (h) {
      var on = !!dd.habitos[h.id]; if (on) feitos++;
      var st = streak(h.id);
      return '<div class="habit' + (on ? " done" : "") + '"><button type="button" class="tick round' + (on ? " on blue" : "") + '" data-act="hab" data-id="' + h.id + '" aria-label="' + esc(h.nome) + '">' + (on ? CHK : "") + '</button><span class="hname">' + esc(h.nome) + '</span><span class="streak num">' + (st ? st + (st > 1 ? " dias" : " dia") : "") + "</span></div>";
    }).join("");
    var start = addDays(t, -dow(t) - 7 * 15), cells = "", total = D.habitos.length;
    for (var i = 0; i < 16 * 7; i++) {
      var d = addDays(start, i); if (d > t) { cells += '<i style="visibility:hidden"></i>'; continue; }
      var hd = S.dias[d] ? S.dias[d].habitos : {}, c = D.habitos.filter(function (h) { return hd[h.id]; }).length, r = c / total;
      var l = r === 0 ? "" : r < .34 ? "l1" : r < .67 ? "l2" : r < 1 ? "l3" : "l4";
      cells += '<i class="' + l + (d === t ? " t" : "") + '" title="' + d + ": " + c + "/" + total + '"></i>';
    }
    view.innerHTML =
      '<section class="card full"><h2>Hoje <span class="num">' + feitos + "/" + total + '</span></h2><div class="bar" style="margin-bottom:8px"><i style="width:' + Math.round(feitos / total * 100) + '%"></i></div>' + rows +
      '<p class="xs dim" style="margin-top:10px">Alongamentos: sem forçar, pare se o puxão voltar.</p></section>' +
      '<section class="card full"><h2>Últimas 16 semanas</h2><div class="heat">' + cells + '</div><p class="xs dim" style="margin-top:6px">Quanto mais intenso o azul, mais hábitos concluídos no dia.</p></section>';
  }

  // ---------- aba CHECK-IN ----------
  var ESCALAS = [
    ["energia", "Energia", ["muito baixa", "baixa", "ok", "boa", "ótima"]],
    ["fome", "Fome", ["nenhuma", "pouca", "normal", "muita", "demais"]],
    ["digestao", "Digestão", ["ruim", "pesada", "ok", "boa", "ótima"]],
    ["joelho", "Joelho", ["sem dor", "leve", "moderada", "forte", "muita dor"]],
    ["rendimento", "Rendimento no trabalho", ["muito baixo", "baixo", "ok", "bom", "ótimo"]]
  ];
  function renderCheckin() {
    var t = today(), c = dia(t).checkin;
    var scales = ESCALAS.map(function (e) {
      var v = c[e[0]], isKnee = e[0] === "joelho";
      return '<div class="lbl"><span>' + e[1] + "</span><small>" + (v ? e[2][v - 1] : "") + '</small></div><div class="scale">' + [1, 2, 3, 4, 5].map(function (n) {
        var cls = v === n ? (isKnee && n >= 4 ? "danger-on" : "on") : "";
        return '<button type="button" class="num ' + cls + '" data-act="ck" data-k="' + e[0] + '" data-v="' + n + '" title="' + e[2][n - 1] + '">' + n + "</button>";
      }).join("") + '</div><div class="scale-ends"><span class="num">1 · ' + e[2][0] + '</span><span class="num">5 · ' + e[2][4] + "</span></div>";
    }).join("");
    view.innerHTML =
      '<section class="card full"><h2>Check-in de hoje</h2>' + scales +
      '<div class="lbl" style="margin-top:4px"><span>Horas de sono (última noite)</span></div><input type="number" class="num" style="margin-top:6px" inputmode="decimal" step="0.5" min="0" max="14" id="ck-sono" value="' + esc(c.sono || "") + '" placeholder="ex.: 7">' +
      '<div class="lbl" style="margin-top:12px"><span>Observações</span></div><textarea style="margin-top:6px" id="ck-nota" placeholder="Como foi o dia?">' + esc(c.nota || "") + "</textarea>" +
      (c.joelho >= 3 ? '<p class="warn">' + esc(D.avisoJoelho) + "</p>" : "") +
      '<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="share">Copiar resumo para o RITMO</button></div></section>' +
      '<section class="card full"><h2>Energia × treino • 14 dias</h2>' + chart14() + insight() + "</section>" +
      '<section class="card full"><h2>Backup</h2><p class="small muted">Seus registros ficam salvos neste aparelho. Exporte de vez em quando.</p><div class="row" style="margin-top:10px"><button class="btn grow" data-act="export">Exportar</button><label class="btn ghost grow">Importar<input type="file" id="imp" accept="application/json" hidden></label></div></section>';
  }
  function trainedOn(d) { return S.sessoes.some(function (s) { return s.data === d; }); }
  function chart14() {
    var t = today(), W = 340, H = 136, pad = 20, n = 14, step = (W - pad * 2) / (n - 1), pts = [], bars = "", labels = "", grid = "";
    [1, 3, 5].forEach(function (lv) {
      var y = H - 36 - (lv - 1) * ((H - 56) / 4);
      grid += '<line x1="' + pad + '" y1="' + y + '" x2="' + (W - pad) + '" y2="' + y + '" stroke="#E2E8F0" stroke-width="1"/>';
    });
    for (var i = 0; i < n; i++) {
      var d = addDays(t, i - n + 1), x = pad + i * step, c = S.dias[d] && S.dias[d].checkin, e = c && c.energia;
      if (trainedOn(d)) bars += '<rect x="' + (x - 6) + '" y="' + (H - 28) + '" width="12" height="8" rx="3" fill="#16A34A"/>';
      if (e) pts.push([x, H - 36 - (e - 1) * ((H - 56) / 4)]);
      if (i % 2 === 0 || i === n - 1) labels += '<text x="' + x + '" y="' + (H - 6) + '" font-size="10" text-anchor="middle" fill="#64748B">' + d.slice(8) + "</text>";
    }
    var line = pts.length > 1 ? '<polyline fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map(function (p) { return p.join(","); }).join(" ") + '"/>' : "";
    var dots = pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5"/>'; }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Energia e treinos nos últimos 14 dias">' +
      '<text x="2" y="13" font-size="10" fill="#64748B">energia 1–5</text>' + grid + line + dots + bars + labels + "</svg>" +
      '<div class="legend"><span><i style="background:#2563EB"></i>Energia</span><span><i class="sq" style="background:#16A34A"></i>Dia com treino</span></div>';
  }
  function insight() {
    var com = [], sem = [];
    Object.keys(S.dias).forEach(function (d) { var e = S.dias[d].checkin && S.dias[d].checkin.energia; if (e) (trainedOn(d) ? com : sem).push(e); });
    if (com.length < 3 || sem.length < 3) return '<p class="xs dim" style="margin-top:8px">Com 3 dias de check-in com treino e 3 sem treino, mostro a comparação aqui.</p>';
    var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
    return '<p class="small muted num" style="margin-top:8px">Energia média: <strong style="color:var(--ink)">' + avg(com).toFixed(1) + '</strong> nos dias com treino e <strong style="color:var(--ink)">' + avg(sem).toFixed(1) + "</strong> sem treino (" + com.length + " e " + sem.length + " dias).</p>";
  }

  // ---------- resumo para o RITMO ----------
  function summary() {
    var t = today(), dd = dia(t), c = dd.checkin, L = ["RITMO • resumo de " + fmtDate(t, { day: "2-digit", month: "2-digit" })];
    if (t === D.data) {
      var feitos = dd.agenda.map(function (i) { return D.agenda[i][2]; });
      L.push("Agenda feita: " + (feitos.length ? feitos.join(", ") : "nada marcado"));
    }
    var hab = D.habitos.filter(function (h) { return dd.habitos[h.id]; }).map(function (h) { return h.nome; });
    L.push("Hábitos: " + (hab.length ? hab.join(", ") : "nenhum marcado"));
    var ses = S.sessoes.filter(function (s) { return s.data === t; });
    ses.forEach(function (s) {
      L.push("Treino: " + s.rotina + " (" + Math.round((s.fim - s.inicio) / 60000) + " min)");
      s.exercicios.forEach(function (e) { L.push("- " + e.nome + ": " + (e.sets.length ? e.sets.map(function (x) { return (+x.kg ? x.kg + "kg×" : "") + x.reps; }).join(", ") : "sem séries") + (e.joelho ? " (joelho incomodou)" : "")); });
    });
    if (!ses.length) L.push("Treino: não registrado hoje");
    ESCALAS.forEach(function (e) { if (c[e[0]]) L.push(e[1] + ": " + c[e[0]] + "/5 (" + e[2][c[e[0]] - 1] + ")"); });
    if (c.sono) L.push("Sono: " + c.sono + " h");
    if (c.nota) L.push("Obs.: " + c.nota);
    return L.join("\n");
  }
  function share() {
    var txt = summary();
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast("Resumo copiado. Cole no chat do RITMO."); }, function () { prompt("Copie o resumo:", txt); });
  }

  // ---------- cronômetro de descanso ----------
  var restEnd = 0, restTimer = null;
  function beep() {
    try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.value = .15; o.start(); o.stop(a.currentTime + .35); } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  }
  function restStart(sec) { restEnd = Date.now() + sec * 1000; document.getElementById("rest").hidden = false; restTick(); clearInterval(restTimer); restTimer = setInterval(restTick, 250); }
  function restStop() { clearInterval(restTimer); document.getElementById("rest").hidden = true; }
  function restTick() { var left = (restEnd - Date.now()) / 1000; document.getElementById("rest-time").textContent = mmss(left); if (left <= 0) { restStop(); beep(); toast("Descanso acabou"); } }

  // ---------- navegação e eventos ----------
  var tab = location.hash.replace("#", "") || "hoje";
  var R = { hoje: renderHoje, treino: renderTreino, habitos: renderHabitos, checkin: renderCheckin };
  if (!R[tab]) tab = "hoje";
  function render() {
    header();
    document.querySelectorAll(".tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === tab); });
    R[tab]();
  }
  function go(t) { tab = t; history.replaceState(null, "", "#" + t); window.scrollTo(0, 0); render(); }

  document.querySelector(".tabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) go(b.dataset.tab); });
  document.getElementById("rest").addEventListener("click", function (e) {
    var a = e.target.closest("[data-act]"); if (!a) return;
    if (a.dataset.act === "rest-plus") restEnd += 15000;
    if (a.dataset.act === "rest-minus") restEnd -= 15000;
    if (a.dataset.act === "rest-skip") return restStop();
    restTick();
  });

  view.addEventListener("click", function (e) {
    var a = e.target.closest("[data-act]"); if (!a) return;
    var act = a.dataset.act, A = S.ativo, ei = +a.dataset.e, si = +a.dataset.s;
    switch (act) {
      case "goto": return go(a.dataset.tab);
      case "share": return share();
      case "ag": { var dd = dia(D.data), i = +a.dataset.i, k = dd.agenda.indexOf(i); if (k > -1) dd.agenda.splice(k, 1); else dd.agenda.push(i); break; }
      case "desc": { var di = +a.dataset.i; openDesc[di] = !openDesc[di]; renderHoje(); return; }
      case "hab": { var h = dia().habitos; h[a.dataset.id] = !h[a.dataset.id]; break; }
      case "ck": { var c = dia().checkin, v = +a.dataset.v; c[a.dataset.k] = c[a.dataset.k] === v ? undefined : v; break; }
      case "start": startWorkout(a.dataset.id); return;
      case "rot-edit": S._edit = a.dataset.id; save(); render(); document.getElementById("rot-nome").scrollIntoView({ behavior: "smooth", block: "center" }); return;
      case "rot-cancel": S._edit = null; break;
      case "rot-del": if (confirm("Apagar esta rotina? Os treinos já feitos continuam no histórico.")) { S.rotinas = S.rotinas.filter(function (r) { return r.id !== S._edit; }); S._edit = null; } break;
      case "rot-save": {
        var nome = document.getElementById("rot-nome").value.trim(), ex = document.getElementById("rot-ex").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
        if (!nome || !ex.length) { toast("Dê um nome e pelo menos 1 exercício"); return; }
        if (S._edit) S.rotinas.forEach(function (r) { if (r.id === S._edit) { r.nome = nome; r.exercicios = ex; } });
        else S.rotinas.push({ id: uid(), nome: nome, exercicios: ex });
        S._edit = null; toast("Rotina salva"); break;
      }
      case "rest-def": S.descanso = Math.max(15, Math.min(600, S.descanso + +a.dataset.d)); break;
      case "prev": { var p = lastSets(A.exercicios[ei].nome), pv = p[si] || p[p.length - 1]; if (pv) { A.exercicios[ei].sets[si].kg = pv.kg; A.exercicios[ei].sets[si].reps = pv.reps; } break; }
      case "set": {
        var st = A.exercicios[ei].sets[si];
        if (!st.done && !st.reps) { toast("Preencha as repetições"); return; }
        st.done = !st.done; if (st.done) restStart(S.descanso); break;
      }
      case "set-add": { var ss = A.exercicios[ei].sets, last = ss[ss.length - 1] || {}; ss.push({ kg: last.kg || "", reps: "", done: false }); break; }
      case "set-del": A.exercicios[ei].sets.pop(); break;
      case "knee": A.exercicios[ei].joelho = !A.exercicios[ei].joelho; break;
      case "ex-del": if (confirm("Remover " + A.exercicios[ei].nome + " deste treino?")) A.exercicios.splice(ei, 1); break;
      case "ex-add": { var inp = document.getElementById("ex-new"), n = inp.value.trim(); if (!n) return; A.exercicios.push(newExercise(n)); break; }
      case "finish": {
        var ex2 = A.exercicios.map(function (x) { return { nome: x.nome, joelho: x.joelho, sets: x.sets.filter(function (s) { return s.done; }).map(function (s) { return { kg: s.kg, reps: s.reps }; }) }; }).filter(function (x) { return x.sets.length || x.joelho; });
        if (!ex2.some(function (x) { return x.sets.length; })) { toast("Marque pelo menos 1 série feita"); return; }
        S.sessoes.push({ id: uid(), data: A.data, inicio: A.inicio, fim: Date.now(), rotina: A.rotina, exercicios: ex2 });
        S.ativo = null; restStop(); toast("Treino salvo"); break;
      }
      case "discard": if (confirm("Descartar este treino?")) { S.ativo = null; restStop(); } break;
      case "export": {
        var blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }), url = URL.createObjectURL(blob), l = document.createElement("a");
        l.href = url; l.download = "ritmo-backup-" + today() + ".json"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); return;
      }
      default: return;
    }
    save(); render();
  });

  view.addEventListener("input", function (e) {
    var t = e.target;
    if (t.dataset.f && S.ativo) { S.ativo.exercicios[+t.dataset.e].sets[+t.dataset.s][t.dataset.f] = t.value; save(); }
    if (t.id === "ck-nota") { dia().checkin.nota = t.value; save(); }
    if (t.id === "ck-sono") { dia().checkin.sono = t.value; save(); }
  });
  view.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "ex-new") { e.preventDefault(); view.querySelector('[data-act="ex-add"]').click(); } });
  view.addEventListener("change", function (e) {
    if (e.target.id !== "imp" || !e.target.files[0]) return;
    var r = new FileReader();
    r.onload = function () {
      try { var s = JSON.parse(r.result); if (!s.dias || !s.sessoes) throw 0; if (confirm("Substituir os dados deste aparelho pelo backup?")) { S = s; save(); render(); toast("Backup importado"); } }
      catch (x) { toast("Arquivo inválido"); }
    };
    r.readAsText(e.target.files[0]);
  });

  setInterval(function () {
    header();
    var focused = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (tab === "hoje") renderHoje();
    else if (tab === "treino" && S.ativo && !focused) { var w = document.getElementById("w-time"); if (w) w.textContent = Math.floor((Date.now() - S.ativo.inicio) / 60000) + " min"; }
  }, 30000);
  render();
  if ("serviceWorker" in navigator) {
    var swReloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (swReloading) return;
      swReloading = true;
      location.reload();
    });
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function (reg) {
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") reg.update().catch(function () {});
      });
    }).catch(function () {});
  }
})();
