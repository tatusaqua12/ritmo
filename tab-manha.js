/*! RITMO 2.1 · tab-manha.js (Guia da manhã, Mobilidade, Inclinação NHS, Calistenia, Pausas, DemoGif e Minha semana) */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;

  var MEDIA_CACHE = "ritmo-media-v1";
  var GIFS = {
    mobilidade: { file: "mobilidade_matinal.gif", w: 680, h: 1010, sizeTxt: "1,5 MB", title: "Mobilidade em 10 min", desc: "Até 2 minutos por movimento, incluindo pausas. Faça devagar, sem dor." },
    cadeira: { file: "cadeira.gif", w: 720, h: 620, sizeTxt: "1,7 MB", title: "Inclinação na cadeira · 2×15 s/lado", phases: "INÍCIO → INCLINAÇÃO → VOLTA", desc: "Apoie um pé inteiro no chão e o outro no calcanhar. Incline-se pelo quadril até a tensão leve e volte." },
    chao: { file: "flexao.gif", w: 720, h: 620, sizeTxt: "1,6 MB", title: "Inclinação no chão · 5 reps lentas", phases: "INÍCIO → INCLINAÇÃO → VOLTA", desc: "Sentado sobre uma toalha dobrada, joelhos flexionados. Incline só até onde for confortável e volte sem segurar." },
    joelhos: { file: "joelhos_na_barra.gif", w: 434, h: 389, sizeTxt: "0,4 MB", title: "Elevação de joelhos na barra", desc: "Sem balanço, eleve os joelhos aproximando suavemente a pelve das costelas (pausa 1 s no topo). Desça com controle." }
  };

  var MOB_MOVES = [
    { id: "circulos", nome: "Círculos de braços", txt: "Mantenha os ombros relaxados. Faça círculos pequenos e aumente aos poucos. Alterne o sentido após 1 minuto." },
    { id: "gato_vaca", nome: "Gato e vaca", txt: "Em quatro apoios, arredonde as costas e depois estenda suavemente. Faça de 8 a 12 repetições confortáveis." },
    { id: "rotacao", nome: "Rotação do tronco", txt: "Com os pés firmes, cruze os braços e gire o peito com suavidade. Volte ao centro. Faça de 6 a 10 por lado." },
    { id: "dobradica", nome: "Dobradiça de quadril", txt: "Flexione um pouco os joelhos. Leve o quadril para trás e mantenha as costas alinhadas. Volte devagar. Faça de 8 a 12." },
    { id: "tornozelo", nome: "Tornozelo na parede", txt: "Com um pé à frente, avance o joelho na direção dos dedos, mantendo o calcanhar apoiado. Troque de lado após 1 minuto." }
  ];

  var CALI_EX = [
    { id: "barra_fixa", nome: "Barra fixa", txt: "Segure a barra com as mãos um pouco além da largura dos ombros. Mantenha o corpo estável, puxe os cotovelos para baixo e suba sem impulso. Desça devagar. Use assistência se precisar.", gif: null },
    { id: "paralelas", nome: "Paralelas", txt: "Com os braços apoiados nas barras, mantenha os ombros longe das orelhas. Dobre os cotovelos até uma profundidade confortável e empurre as barras para voltar. Evite despencar na descida.", gif: null },
    { id: "elevacao_joelhos_barra", nome: "Elevação de joelhos na barra", txt: "Comece sem balanço. Solte o ar e eleve os joelhos enquanto aproxima suavemente a pelve das costelas (pausa 1 s no topo). Desça com controle. Se o corpo girar, reduza a altura ou encerre a série.", gif: "joelhos" }
  ];

  var FOCO_CHIPS = [
    ["costas", "Costas"],
    ["peito", "Peito/Tríceps"],
    ["pernas", "Pernas"],
    ["outro", "Outro"],
    ["descanso", "Descanso"]
  ];

  var CHAIR_LABELS = ["E1", "D1", "E2", "D2"];
  var CHAIR_NAMES = ["Esquerda 1", "Direita 1", "Esquerda 2", "Direita 2"];

  // Estado local transitório de UI
  var mobExpanded = {};
  var caliDraftReps = { barra_fixa: 5, paralelas: 5, elevacao_joelhos_barra: 5 };
  var walkWarnedInicio = 0;
  var chairTimer = { endAt: 0, idx: -1 };
  var weekOffset = 0;
  var editingCell = null; // { weekKey, idx, field }
  var gifsBusy = false;

  function renderManha(view, route) {
    bindEvents(view);
    if (route.sub === "semana") return renderSemana(view);
    return renderGuia(view);
  }

  function manhaRead(iso) {
    var d = A.S.dias[iso];
    return (d && d.manha) ? d.manha : A.emptyManha();
  }

  function topSeg(activeSub) {
    return '<div class="segmented seg-compact" role="radiogroup" aria-label="Visão da Manhã">' +
      '<button type="button" role="radio" aria-checked="' + (activeSub !== "semana" ? "true" : "false") + '" data-mact="nav-sub" data-v="">Guia</button>' +
      '<button type="button" role="radio" aria-checked="' + (activeSub === "semana" ? "true" : "false") + '" data-mact="nav-sub" data-v="semana">Minha semana</button>' +
    '</div>';
  }

  // ---------- #manha (Guia) ----------
  function renderGuia(view) {
    var t = A.today(), esc = A.esc;
    var m = manhaRead(t);
    var focoInfo = A.effectiveFocoManha(t);
    var foco = focoInfo.foco;
    var metas = A.getMetas();

    // Regra de poupança (Pág. 5)
    var ruleMsg = "";
    if (foco === "costas") ruleMsg = "Se o treino incluir costas, poupe as puxadas (barra fixa) de manhã.";
    else if (foco === "peito") ruleMsg = "Em dias de peito ou tríceps, dispense as paralelas.";
    else if (foco === "pernas") ruleMsg = "Em dia de pernas, deixe a caminhada leve.";

    var focoDetectTxt = "";
    if (focoInfo.auto && focoInfo.fonte) focoDetectTxt = "Detectado: " + focoInfo.fonte;
    else if (!focoInfo.auto && foco) focoDetectTxt = "Definido manualmente";
    else focoDetectTxt = "Escolha o treino de hoje";

    // Progresso da manhã (passo atual pelo relógio desde Iniciar manhã)
    var nowMs = Date.now();
    var elapsedMin = m.inicio ? Math.max(0, (nowMs - m.inicio) / 60000) : -1;
    var curStep = elapsedMin < 0 ? -1 : (elapsedMin < 30 ? 0 : (elapsedMin < 40 ? 1 : (elapsedMin < 60 ? 2 : -1)));

    // Cronômetro caminhada
    var walkRunning = !!(m.caminhada.cronoInicio && m.caminhada.cronoInicio > 0);
    var walkElapsedSec = walkRunning ? Math.max(0, (nowMs - m.caminhada.cronoInicio) / 1000) : 0;

    // Timer 10 min mobilidade
    var mobRunning = !!(m.mobilidade.timerFim && m.mobilidade.timerFim > nowMs);
    var mobLeftSec = mobRunning ? Math.max(0, (m.mobilidade.timerFim - nowMs) / 1000) : 600;
    var mobDoneCount = A.MANHA_MOB_IDS.filter(function (id) { return !!m.mobilidade.feitos[id]; }).length;

    // Timer 15s cadeira
    var chairRunning = chairTimer.endAt > nowMs;
    var chairLeftSec = chairRunning ? Math.max(0, (chairTimer.endAt - nowMs) / 1000) : 15;
    var nextChairIdx = -1;
    for (var ci = 0; ci < 4; ci++) { if (!m.inclinacao.cadeira[ci]) { nextChairIdx = ci; break; } }

    var antesCard =
      '<section class="card">' +
        '<div class="card-head"><h2>Antes da academia</h2>' +
          (!focoInfo.auto ? '<button type="button" class="inline-link" data-mact="foco-auto">auto</button>' : '<span class="tag">auto</span>') +
        '</div>' +
        '<div class="chip-scroll" role="group" aria-label="Treino de hoje">' +
          FOCO_CHIPS.map(function (ch) {
            var on = foco === ch[0];
            return '<button type="button" class="chip' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" data-mact="set-foco" data-v="' + ch[0] + '">' + esc(ch[1]) + '</button>';
          }).join("") +
        '</div>' +
        '<p class="fs-xs txt-muted mt-2 mb-0">' + esc(focoDetectTxt) + '</p>' +
        (ruleMsg ? '<div class="manha-rule mt-2">' + A.icon("alerta", { size: 17 }) + '<span>' + esc(ruleMsg) + '</span></div>' : '') +
        '<div class="switch-row mt-2" data-mact="toggle-musc-manha" role="presentation">' +
          '<div class="stack-sm grow"><strong class="fs-sm">Musculação nesta manhã</strong><span class="fs-xs txt-dim">Só caminhada leve + mobilidade</span></div>' +
          '<button type="button" class="switch" role="switch" id="sw-musc-manha" aria-checked="' + (m.musculacaoManha ? "true" : "false") + '" aria-label="Musculação nesta manhã" data-mact="toggle-musc-manha"></button>' +
        '</div>' +
        '<p class="fs-xs txt-dim mt-2 mb-0">Mantenha intensidade confortável. Alterne dias mais leves e evite fazer barras e paralelas até a falha antes da musculação. Hidrate-se, descanse e coma antes de treinar se sentir necessidade.</p>' +
      '</section>';

    var guiaCard =
      '<section class="card">' +
        '<div class="card-head"><h2>Guia 00–60 min</h2>' +
          (m.inicio
            ? '<div class="row" style="gap:6px"><span class="tag manha num" id="manha-elapsed-val">' + A.mmss(elapsedMin * 60) + '</span><button type="button" class="btn sm ghost-muted" data-mact="manha-reset">Encerrar</button></div>'
            : '<button type="button" class="btn sm primary" data-mact="manha-start">' + A.icon("play", { size: 14 }) + ' Iniciar manhã</button>') +
        '</div>' +
        '<ol class="manha-tl">' +
          '<li class="manha-step' + (curStep === 0 ? " now" : "") + '">' +
            '<div class="manha-step-head">' +
              '<div class="row-wrap" style="gap:6px"><span class="manha-step-time num">00–30 min</span><strong class="fs-md">Caminhada</strong>' + (foco === "pernas" ? '<span class="tag manha">Leve hoje</span>' : '') + (curStep === 0 ? '<span class="tag accent">Agora</span>' : '') + '</div>' +
              A.icon("caminhada", { size: 18 }) +
            '</div>' +
            '<p class="fs-sm txt-muted m-0">Comece devagar no plano. Mantenha um ritmo que permita conversar. Nos últimos 5 minutos, reduza a velocidade. Não é preciso usar a inclinação máxima.</p>' +
            '<div class="row-wrap" style="justify-content:space-between">' +
              '<div class="stepper">' +
                '<button type="button" data-mact="walk-step" data-d="-5" aria-label="Diminuir 5 minutos">' + A.icon("minus", { size: 16 }) + '</button>' +
                '<span class="step-val num" id="walk-min-val">' + (m.caminhada.min != null && m.caminhada.min > 0 ? m.caminhada.min + " min" : "—") + '</span>' +
                '<button type="button" data-mact="walk-step" data-d="5" aria-label="Aumentar 5 minutos">' + A.icon("plus", { size: 16 }) + '</button>' +
              '</div>' +
              '<button type="button" class="btn sm ' + (walkRunning ? "danger" : "secondary") + '" data-mact="walk-crono">' +
                A.icon(walkRunning ? "pause" : "timer", { size: 15 }) +
                ' <span class="num" id="walk-crono-val">' + (walkRunning ? "Parar · " + A.mmss(walkElapsedSec) : "Cronômetro") + '</span>' +
              '</button>' +
            '</div>' +
          '</li>' +

          '<li class="manha-step' + (curStep === 1 ? " now" : "") + '">' +
            '<div class="manha-step-head">' +
              '<div class="row-wrap" style="gap:6px"><span class="manha-step-time num">30–40 min</span><strong class="fs-md">Mobilidade</strong>' + (curStep === 1 ? '<span class="tag accent">Agora</span>' : '') + '</div>' +
              '<span class="fs-xs txt-muted num fw-semi">' + mobDoneCount + '/5 ✓</span>' +
            '</div>' +
            '<p class="fs-sm txt-muted m-0">Escolha os movimentos confortáveis da página 6. Se fizer os alongamentos da página 7, use parte desses 10 minutos.</p>' +
            '<div class="row-between">' +
              '<button type="button" class="btn sm ' + (mobRunning ? "danger" : "secondary") + '" data-mact="mob-timer">' +
                A.icon(mobRunning ? "pause" : "play", { size: 14 }) +
                ' <span class="num" id="mob-timer-val">' + (mobRunning ? A.mmss(mobLeftSec) : "10:00") + '</span>' +
              '</button>' +
              (m.mobilidade.timerOk && !mobRunning ? '<span class="tag manha">10 min concluídos ✓</span>' : '') +
            '</div>' +
          '</li>' +

          '<li class="manha-step' + (curStep === 2 ? " now" : "") + '">' +
            '<div class="manha-step-head">' +
              '<div class="row-wrap" style="gap:6px"><span class="manha-step-time num">40–60 min</span><strong class="fs-md">Calistenia opcional</strong>' + (curStep === 2 ? '<span class="tag accent">Agora</span>' : '') + '</div>' +
            '</div>' +
            '<p class="fs-sm txt-muted m-0">Escolha um ou dois exercícios da página 8. Inclua os descansos nesses 20 minutos. Se estiver cansado, termine antes.</p>' +
          '</li>' +
        '</ol>' +
        '<div class="row-between mt-3" style="padding-top:10px;border-top:1px solid var(--border)">' +
          '<span class="fs-xs txt-muted">Depois da manhã ativa, faça a primeira refeição (cardápio de 4 ou 3 refeições).</span>' +
          '<button type="button" class="btn sm ghost" data-mact="go-dieta">Dieta ' + A.icon("chevron_dir", { size: 14 }) + '</button>' +
        '</div>' +
      '</section>';

    var mobRows = MOB_MOVES.map(function (mv, idx) {
      var done = !!m.mobilidade.feitos[mv.id];
      var open = mobExpanded[mv.id] !== undefined ? mobExpanded[mv.id] : !done;
      return '<div class="mob-row' + (done ? " done" : "") + '">' +
        '<span class="mob-num num">' + (idx + 1) + '</span>' +
        '<button type="button" class="mob-toggle-btn" data-mact="mob-exp" data-id="' + mv.id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          '<strong class="fs-md' + (done ? " txt-muted" : " txt-ink") + '">' + esc(mv.nome) + '</strong>' +
          (open ? '<span class="fs-sm txt-muted">' + esc(mv.txt) + '</span>' : '<span class="fs-xs txt-dim">Ver instrução</span>') +
        '</button>' +
        '<button type="button" class="tick-wrap round" role="checkbox" aria-checked="' + (done ? "true" : "false") + '" data-mact="mob-done" data-id="' + mv.id + '" aria-label="Marcar ' + esc(mv.nome) + '">' +
          '<span class="tick-box">' + (done ? A.icon("check", { size: 16, strokeWidth: 2.5 }) : '') + '</span>' +
        '</button>' +
      '</div>';
    }).join("");

    var mobCard =
      '<section class="card">' +
        '<div class="card-head"><h2>Mobilidade em 10 min</h2><span class="fs-xs txt-muted num fw-semi">' + mobDoneCount + '/5</span></div>' +
        '<p class="fs-sm txt-muted mt-0 mb-2">Até 2 minutos por movimento, incluindo pausas. Faça devagar, sem dor.</p>' +
        '<div class="knee-banner mb-3">' + A.icon("alerta", { size: 19 }) + '<strong>Pule qualquer movimento que reproduza o puxão até os pés.</strong></div>' +
        '<div class="mob-list">' + mobRows + '</div>' +
        '<button type="button" class="btn secondary block mt-3" data-mact="demo" data-gif="mobilidade">' + A.icon("demo", { size: 17 }) + ' Ver demonstração · ' + GIFS.mobilidade.sizeTxt + '</button>' +
      '</section>';

    var chairBtnLabel = chairRunning
      ? ((CHAIR_NAMES[chairTimer.idx] || "Segure") + " · " + A.mmss(chairLeftSec))
      : (nextChairIdx >= 0 ? ("▶ 15 s (" + CHAIR_LABELS[nextChairIdx] + ")") : "Concluído ✓");

    var inclCard =
      '<section class="card">' +
        '<div class="card-head"><h2>Inclinação para a frente</h2></div>' +
        '<p class="fs-sm txt-ink fw-semi mt-0 mb-3">Após a caminhada, se o médico liberou, incline o tronco pelo quadril. O ponto laranja marca o eixo do movimento. Pare na tensão leve.</p>' +
        '<div class="alert-urgent mb-3" role="note" aria-labelledby="nhs-alert-title">' +
          '<h3 id="nhs-alert-title">' + A.icon("alerta", { size: 18 }) + ' Sinais de urgência</h3>' +
          '<p>Se a dor nas costas voltar com sintomas nas duas pernas, pare e procure atendimento de urgência. Fraqueza progressiva, dormência na região íntima ou dificuldade para urinar também exigem urgência.</p>' +
          '<div class="ext-links">' +
            '<a class="ext-link" href="https://www.nhs.uk/conditions/back-pain/" target="_blank" rel="noopener noreferrer">' + A.icon("link", { size: 13 }) + ' nhs.uk/conditions/back-pain/</a>' +
            '<a class="ext-link" href="https://www.nhs.uk/conditions/sciatica/" target="_blank" rel="noopener noreferrer">' + A.icon("link", { size: 13 }) + ' nhs.uk/conditions/sciatica/</a>' +
          '</div>' +
        '</div>' +
        '<div class="incl-grid">' +
          '<div class="incl-card">' +
            '<div class="row" style="gap:6px">' + A.icon("cadeira", { size: 18 }) + '<strong class="fs-sm">Na cadeira · 2×15 s/lado</strong></div>' +
            '<p class="fs-xs txt-muted m-0">Apoie um pé inteiro no chão e o outro no calcanhar. Deixe o joelho da frente levemente dobrado. Incline-se um pouco, mantenha e volte. Troque de perna.</p>' +
            '<div class="phase-chips"><span class="phase-chip">INÍCIO</span><span>→</span><span class="phase-chip">INCLINAÇÃO</span><span>→</span><span class="phase-chip">VOLTA</span></div>' +
            '<div class="incl-ticks">' + CHAIR_LABELS.map(function (lbl, i) {
              var on = !!m.inclinacao.cadeira[i];
              return '<button type="button" class="incl-tick' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" data-mact="chair-tick" data-i="' + i + '" aria-label="Cadeira ' + CHAIR_NAMES[i] + '">' + lbl + '</button>';
            }).join("") + '</div>' +
            '<button type="button" class="btn sm ' + (chairRunning ? "danger" : "primary") + ' block" data-mact="chair-timer"' + (!chairRunning && nextChairIdx < 0 ? " disabled" : "") + '><span class="num" id="chair-timer-val">' + esc(chairBtnLabel) + '</span></button>' +
            '<button type="button" class="btn sm secondary block" data-mact="demo" data-gif="cadeira">' + A.icon("demo", { size: 15 }) + ' Ver demonstração · ' + GIFS.cadeira.sizeTxt + '</button>' +
          '</div>' +

          '<div class="incl-card">' +
            '<div class="row" style="gap:6px">' + A.icon("corpo", { size: 18 }) + '<strong class="fs-sm">No chão · 5 reps lentas</strong></div>' +
            '<p class="fs-xs txt-muted m-0">Sente-se sobre uma toalha dobrada, com os joelhos flexionados. Incline-se só até onde for confortável e volte sem segurar. Deixe os pés relaxados, longe da parede.</p>' +
            '<div class="phase-chips"><span class="phase-chip">INÍCIO</span><span>→</span><span class="phase-chip">INCLINAÇÃO</span><span>→</span><span class="phase-chip">VOLTA</span></div>' +
            '<div class="floor-dots" role="group" aria-label="Repetições no chão">' + [1, 2, 3, 4, 5].map(function (n) {
              var on = m.inclinacao.chao >= n;
              return '<button type="button" class="floor-dot num' + (on ? " on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '" data-mact="floor-dot" data-n="' + n + '" aria-label="' + n + ' de 5 repetições">' + n + '</button>';
            }).join("") + '</div>' +
            '<button type="button" class="btn sm secondary block" data-mact="floor-add"' + (m.inclinacao.chao >= 5 ? " disabled" : "") + '>+1 (' + m.inclinacao.chao + '/5)</button>' +
            '<button type="button" class="btn sm secondary block" data-mact="demo" data-gif="chao">' + A.icon("demo", { size: 15 }) + ' Ver demonstração · ' + GIFS.chao.sizeTxt + '</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    // Calistenia com reordenação de exercício poupado
    var caliOrder = CALI_EX.slice().sort(function (a, b) {
      var aSp = (foco === "costas" && a.id === "barra_fixa") || (foco === "peito" && a.id === "paralelas");
      var bSp = (foco === "costas" && b.id === "barra_fixa") || (foco === "peito" && b.id === "paralelas");
      if (aSp === bSp) return 0;
      return aSp ? 1 : -1;
    });

    var caliCard;
    if (m.musculacaoManha) {
      caliCard =
        '<section class="card">' +
          '<div class="card-head"><h2>Calistenia</h2><span class="tag manha">Poupada</span></div>' +
          '<p class="fs-sm txt-muted m-0">Hoje: caminhada leve e mobilidade.</p>' +
        '</section>';
    } else {
      var caliItemsHtml = caliOrder.map(function (ex) {
        var sets = m.calistenia[ex.id] || [];
        var total = sets.reduce(function (s, v) { return s + v; }, 0);
        var pct = Math.min(100, Math.round((total / 20) * 100));
        var spareTag = "";
        var spared = false;
        if (foco === "costas" && ex.id === "barra_fixa") { spareTag = '<span class="tag manha">Poupe hoje</span>'; spared = true; }
        if (foco === "peito" && ex.id === "paralelas") { spareTag = '<span class="tag manha">Dispense hoje</span>'; spared = true; }
        var draft = caliDraftReps[ex.id] || 5;

        return '<div class="cali-card' + (spared ? " spared" : "") + '">' +
          '<div class="row-between" style="flex-wrap:wrap;gap:6px">' +
            '<div class="row-wrap" style="gap:6px"><strong class="fs-md">' + esc(ex.nome) + '</strong>' + spareTag + '</div>' +
            '<span class="fs-sm txt-muted num fw-semi">' + total + ' / 20 reps hoje</span>' +
          '</div>' +
          '<p class="fs-xs txt-muted m-0">' + esc(ex.txt) + '</p>' +
          (sets.length
            ? '<div class="row-wrap" style="gap:6px"><span class="fs-xs txt-dim">Séries:</span>' + sets.map(function (r, si) {
                return '<button type="button" class="cali-set-chip num" data-mact="cali-edit" data-ex="' + ex.id + '" data-i="' + si + '" aria-label="Editar série ' + (si + 1) + ': ' + r + ' reps">' + r + '</button>';
              }).join("") + '</div>'
            : '') +
          '<div class="row-wrap" style="justify-content:space-between">' +
            '<div class="stepper">' +
              '<button type="button" data-mact="cali-step" data-ex="' + ex.id + '" data-d="-1" aria-label="Menos 1 rep">' + A.icon("minus", { size: 15 }) + '</button>' +
              '<span class="step-val num" id="cali-draft-' + ex.id + '">' + draft + '</span>' +
              '<button type="button" data-mact="cali-step" data-ex="' + ex.id + '" data-d="1" aria-label="Mais 1 rep">' + A.icon("plus", { size: 15 }) + '</button>' +
            '</div>' +
            '<button type="button" class="btn sm ' + (total >= 20 ? "secondary" : "primary") + '" data-mact="cali-log" data-ex="' + ex.id + '">Registrar série</button>' +
          '</div>' +
          '<div class="prog-track cali-prog"><div class="prog-fill" style="width:' + pct + '%"></div></div>' +
          (total >= 20
            ? '<p class="fs-xs txt-muted m-0"><strong>As 20 repetições por exercício são um limite opcional para a manhã inteira. Pare antes da falha. Se a técnica piorar, encerre sem tentar completar o número.</strong></p>'
            : (total >= 16 ? '<p class="fs-xs txt-dim m-0">Perto do limite opcional. Pare antes da falha.</p>' : '')) +
          (ex.gif ? '<button type="button" class="btn sm secondary block" data-mact="demo" data-gif="' + ex.gif + '">' + A.icon("demo", { size: 15 }) + ' Ver demonstração · ' + GIFS[ex.gif].sizeTxt + '</button>' : '') +
        '</div>';
      }).join("");

      caliCard =
        '<section class="card">' +
          '<div class="card-head"><h2>Calistenia</h2><span class="fs-xs txt-dim">Não entra no mapa muscular</span></div>' +
          '<p class="fs-sm txt-muted mt-0 mb-3">Escolha apenas movimentos que já consegue fazer com controle e sem dor. Comece com uma série fácil. Descanse de 1 a 2 minutos ou mais, se precisar. Repita só se ainda estiver confortável.</p>' +
          '<div class="stack">' + caliItemsHtml + '</div>' +
        '</section>';
    }

    var pausasCard =
      '<section class="card">' +
        '<div class="card-head"><h2>' + A.icon("monitor", { size: 17 }) + ' Pausas no computador</h2><span class="fs-sm txt-muted num fw-semi">' + m.pausas + ' hoje</span></div>' +
        '<p class="fs-sm txt-muted mt-0 mb-3">Entre blocos longos no computador, reserve 10 a 15 minutos para levantar, andar ou mudar de posição.</p>' +
        '<div class="row">' +
          '<button type="button" class="btn secondary grow" data-mact="pausa-add">' + A.icon("plus", { size: 16 }) + ' Registrar pausa</button>' +
          (m.pausas > 0 ? '<button type="button" class="btn ghost-muted" data-mact="pausa-sub" aria-label="Remover 1 pausa">−1</button>' : '') +
        '</div>' +
      '</section>';

    var offlineCard =
      '<section class="card full">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:10px">' +
          '<div class="stack-sm grow" style="min-width:0">' +
            '<strong class="fs-sm">Demonstrações animadas offline</strong>' +
            '<span class="fs-xs txt-dim">Baixa os 4 GIFs sob demanda (não pesa no primeiro carregamento).</span>' +
          '</div>' +
          '<button type="button" class="btn sm ' + (A.S.config.manha.gifsOffline ? "ghost" : "secondary") + '" id="btn-gifs-offline" data-mact="cache-gifs"' + (gifsBusy ? " disabled" : "") + '>' +
            (gifsBusy ? "Guardando…" : (A.S.config.manha.gifsOffline ? "Guardadas ✓" : "Guardar demonstrações · 5,2 MB")) +
          '</button>' +
        '</div>' +
      '</section>';

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left"><h1 class="view-title">Manhã</h1></div>' +
        topSeg("") +
      '</div>' +
      '<p class="full fs-sm txt-muted m-0">Use a manhã para acordar o corpo. Reserve energia para a musculação, seu treino principal de 40 a 80 minutos, cinco vezes por semana.</p>' +
      '<div class="manha-col">' + antesCard + guiaCard + pausasCard + '</div>' +
      '<div class="manha-col">' + mobCard + inclCard + caliCard + '</div>' +
      offlineCard;

    syncGifsOfflineState();
  }

  // ---------- #manha/semana (Minha semana · Pág. 9) ----------
  function renderSemana(view) {
    var t = A.today(), esc = A.esc;
    var refIso = A.addDays(t, weekOffset * 7);
    var wkObj = A.ensureSemana(refIso);
    var wkKey = wkObj.key;
    var wk = wkObj.data;
    var startIso = wk.inicio;
    var endIso = A.addDays(startIso, 6);
    var metas = A.getMetas();
    var wkNum = wkKey.split("-W")[1];

    // Conta dias distintos com sessão de musculação nesta semana (calistenia NÃO conta)
    var trainedDays = {};
    (A.S.sessoes || []).forEach(function (ss) {
      var k = A.diffDays(startIso, ss.data);
      if (k >= 0 && k < 7) trainedDays[ss.data] = true;
    });
    var muscCount = Object.keys(trainedDays).length;

    function buildDayView(i) {
      var iso = A.addDays(startIso, i);
      var isToday = iso === t;
      var slot = wk.dias[i] || { manha: null, musculacao: null, sentir: "" };
      var manhaAuto = A.manhaAutoResumo(iso);
      var muscAuto = A.musculacaoAutoResumo(iso);
      var manhaManual = typeof slot.manha === "string";
      var muscManual = typeof slot.musculacao === "string";
      var manhaShown = manhaManual ? slot.manha : (manhaAuto || "—");
      var muscShown = muscManual ? slot.musculacao : (muscAuto || "—");
      var ck = A.S.dias[iso] && A.S.dias[iso].checkin;
      var hintParts = [];
      if (ck && ck.energia) hintParts.push("Energia " + ck.energia);
      if (ck && ck.joelho) hintParts.push("Joelho " + ck.joelho);
      var sentirHint = hintParts.join(" · ");
      return {
        i: i, iso: iso, dayLabel: A.WEEK_SHORT[i] + " " + iso.slice(8, 10),
        isToday: isToday, slot: slot,
        manhaManual: manhaManual, manhaShown: manhaShown,
        muscManual: muscManual, muscShown: muscShown,
        sentirHint: sentirHint
      };
    }

    var rows = [0, 1, 2, 3, 4, 5, 6].map(buildDayView);

    function fieldControl(r, field, manual, shown) {
      var isEdit = editingCell && editingCell.weekKey === wkKey && editingCell.idx === r.i && editingCell.field === field;
      if (isEdit) {
        return '<div class="stack-sm grow">' +
          '<input type="text" class="input" id="wk-edit-inp" maxlength="200" value="' + esc(manual ? r.slot[field] : (shown === "—" ? "" : shown)) + '" placeholder="Digite o resumo">' +
          '<div class="row-wrap" style="gap:6px">' +
            '<button type="button" class="btn sm primary" data-mact="wk-save-cell" data-wk="' + wkKey + '" data-i="' + r.i + '" data-f="' + field + '">Salvar</button>' +
            (manual ? '<button type="button" class="btn sm ghost" data-mact="wk-auto-cell" data-wk="' + wkKey + '" data-i="' + r.i + '" data-f="' + field + '">Voltar ao automático</button>' : '') +
            '<button type="button" class="btn sm ghost-muted" data-mact="wk-cancel-cell">Cancelar</button>' +
          '</div>' +
        '</div>';
      }
      return '<div class="row-between grow" style="align-items:flex-start;gap:6px">' +
        '<span class="fs-sm ' + (shown === "—" ? "txt-dim" : "txt-ink") + ' mono-wrap">' + esc(shown) + '</span>' +
        '<div class="row" style="gap:4px;flex:none">' +
          '<span class="tag' + (manual ? " manha" : "") + '">' + (manual ? "editado" : "auto") + '</span>' +
          '<button type="button" class="icon-btn dim" data-mact="wk-edit-cell" data-wk="' + wkKey + '" data-i="' + r.i + '" data-f="' + field + '" aria-label="Editar ' + field + ' de ' + esc(r.dayLabel) + '">' + A.icon("editar", { size: 15 }) + '</button>' +
        '</div>' +
      '</div>';
    }

    var cardsHtml = rows.map(function (r) {
      return '<div class="week-day-card' + (r.isToday ? " today" : "") + '">' +
        '<div class="row-between"><strong class="fs-md num">' + esc(r.dayLabel) + '</strong>' + (r.isToday ? '<span class="tag manha">hoje</span>' : '') + '</div>' +
        '<div class="week-field-row"><span class="fs-xs txt-muted fw-semi" style="padding-top:6px">Manhã</span>' + fieldControl(r, "manha", r.manhaManual, r.manhaShown) + '</div>' +
        '<div class="week-field-row"><span class="fs-xs txt-muted fw-semi" style="padding-top:6px">Musculação</span>' + fieldControl(r, "musculacao", r.muscManual, r.muscShown) + '</div>' +
        '<div class="field"><label class="fs-xs txt-muted fw-semi" for="sentir-m-' + r.i + '">Como me senti</label><input type="text" class="input" maxlength="200" id="sentir-m-' + r.i + '" data-wk-sentir="' + r.i + '" data-wk="' + wkKey + '" value="' + esc(r.slot.sentir || "") + '" placeholder="' + esc(r.sentirHint || "Energia, joelho, sono...") + '"></div>' +
      '</div>';
    }).join("");

    var tableRowsHtml = rows.map(function (r) {
      return '<tr class="' + (r.isToday ? "today" : "") + '">' +
        '<td style="white-space:nowrap"><strong class="num">' + esc(r.dayLabel) + '</strong>' + (r.isToday ? '<br><span class="tag manha mt-1">hoje</span>' : '') + '</td>' +
        '<td>' + fieldControl(r, "manha", r.manhaManual, r.manhaShown) + '</td>' +
        '<td>' + fieldControl(r, "musculacao", r.muscManual, r.muscShown) + '</td>' +
        '<td><input type="text" class="input" maxlength="200" style="min-height:40px;padding:6px 10px" data-wk-sentir="' + r.i + '" data-wk="' + wkKey + '" value="' + esc(r.slot.sentir || "") + '" placeholder="' + esc(r.sentirHint || "Energia, joelho, sono...") + '" aria-label="Como me senti em ' + esc(r.dayLabel) + '"></td>' +
      '</tr>';
    }).join("");

    view.innerHTML =
      '<div class="view-head">' +
        '<div class="view-head-left"><h1 class="view-title">Manhã</h1></div>' +
        topSeg("semana") +
      '</div>' +
      '<p class="full fs-sm txt-muted m-0">Anote o treino que você já segue, os minutos de caminhada e como se sentiu. Distribua os cinco treinos de musculação conforme sua agenda e recuperação.</p>' +

      '<section class="card full">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
          '<div class="row" style="gap:6px">' +
            '<button type="button" class="icon-btn" data-mact="wk-nav" data-d="-1" aria-label="Semana anterior">' + A.icon("chevron_dir", { size: 18, cls: "rot-180" }) + '</button>' +
            '<strong class="fs-md num">Semana ' + esc(wkNum) + ' · ' + A.fmtShortDM(startIso) + '–' + A.fmtShortDM(endIso) + '</strong>' +
            '<button type="button" class="icon-btn" data-mact="wk-nav" data-d="1" aria-label="Próxima semana">' + A.icon("chevron_dir", { size: 18 }) + '</button>' +
          '</div>' +
          '<span class="tag manha num">Musculação ' + muscCount + '/' + metas.treinosSemana + '</span>' +
        '</div>' +
      '</section>' +

      '<div class="full week-cards">' + cardsHtml + '</div>' +
      '<section class="card full week-table-wrap">' +
        '<table class="week-table"><thead><tr><th>Dia</th><th>Manhã</th><th>Musculação</th><th>Como me senti</th></tr></thead><tbody>' + tableRowsHtml + '</tbody></table>' +
      '</section>' +

      '<div class="full">' +
        '<button type="button" class="btn primary block" data-mact="wk-copy" data-wk="' + wkKey + '">' + A.icon("copiar", { size: 17 }) + ' Copiar semana para o RITMO</button>' +
      '</div>';

    var editInp = view.querySelector("#wk-edit-inp");
    if (editInp) {
      editInp.focus();
      editInp.setSelectionRange(editInp.value.length, editInp.value.length);
      editInp.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          var saveBtn = view.querySelector("[data-mact='wk-save-cell']");
          if (saveBtn) saveBtn.click();
        }
        if (ev.key === "Escape") { editingCell = null; A.render(false); }
      });
    }
    // Rotaciona seta "Semana anterior"
    var rot = view.querySelector(".rot-180");
    if (rot) rot.style.transform = "rotate(180deg)";
  }

  function buildWeekSummary(wkKey) {
    var wkObj = A.ensureSemana(wkKey);
    var wk = wkObj.data;
    var startIso = wk.inicio;
    var endIso = A.addDays(startIso, 6);
    var metas = A.getMetas();
    var trained = {};
    (A.S.sessoes || []).forEach(function (ss) {
      var k = A.diffDays(startIso, ss.data);
      if (k >= 0 && k < 7) trained[ss.data] = true;
    });
    var L = ["RITMO • minha semana " + wkKey + " (" + A.fmtShortDM(startIso) + "–" + A.fmtShortDM(endIso) + ")"];
    for (var i = 0; i < 7; i++) {
      var iso = A.addDays(startIso, i);
      var slot = wk.dias[i] || {};
      var mTxt = typeof slot.manha === "string" ? (slot.manha || "—") : (A.manhaAutoResumo(iso) || "—");
      var tTxt = typeof slot.musculacao === "string" ? (slot.musculacao || "—") : (A.musculacaoAutoResumo(iso) || "—");
      var sTxt = (slot.sentir || "").trim() || "—";
      L.push(A.WEEK_SHORT[i] + " " + iso.slice(8, 10) + " | Manhã: " + mTxt + " | Musculação: " + tTxt + " | Senti: " + sTxt);
    }
    L.push("Musculação: " + Object.keys(trained).length + "/" + metas.treinosSemana);
    return L.join("\n");
  }

  // ---------- DemoGif (lazy-load + zoom + prefers-reduced-motion) ----------
  function openDemoSheet(key) {
    var info = GIFS[key];
    if (!info) return;
    var esc = A.esc;
    var reduce = A.reducedMotion();
    var natural = false;

    function imgHtml() {
      return '<div class="demo-box loading" id="demo-box" style="aspect-ratio:' + info.w + '/' + info.h + '">' +
        '<div class="demo-skeleton" style="aspect-ratio:' + info.w + '/' + info.h + '">Carregando demonstração (' + esc(info.sizeTxt) + ')…</div>' +
        '<img id="demo-img" src="assets/' + esc(info.file) + '" width="' + info.w + '" height="' + info.h + '" alt="Demonstração animada: ' + esc(info.title) + '" decoding="async">' +
      '</div>';
    }

    A.openSheet({
      title: info.title,
      cls: "sheet-media",
      html:
        '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
          '<button type="button" class="btn sm secondary" id="demo-zoom-btn"' + (reduce ? " hidden" : "") + '>' + A.icon("ampliar", { size: 15 }) + ' <span>Tamanho real</span></button>' +
          '<span class="fs-xs txt-dim">' + esc(info.w + "×" + info.h + " · " + info.sizeTxt) + '</span>' +
        '</div>' +
        '<div class="demo-stage" id="demo-stage">' +
          (reduce
            ? '<div class="stack" style="align-items:center;text-align:center;padding:24px">' +
                A.icon("demo", { size: 36 }) +
                '<p class="fs-sm txt-muted m-0">Movimento reduzido ativo no aparelho. O GIF não pode ser pausado automaticamente.</p>' +
                '<button type="button" class="btn primary" id="demo-play-btn">Reproduzir animação (' + esc(info.sizeTxt) + ')</button>' +
              '</div>'
            : imgHtml()) +
        '</div>' +
        (info.phases ? '<div class="phase-chips"><span class="phase-chip">INÍCIO</span><span>→</span><span class="phase-chip">INCLINAÇÃO</span><span>→</span><span class="phase-chip">VOLTA</span></div>' : '') +
        '<p class="fs-sm txt-muted m-0">' + esc(info.desc) + '</p>',
      onMount: function (body) {
        var stage = body.querySelector("#demo-stage");
        var zoomBtn = body.querySelector("#demo-zoom-btn");

        function wireImg() {
          var box = body.querySelector("#demo-box");
          var img = body.querySelector("#demo-img");
          if (!img || !box) return;
          img.addEventListener("load", function () { box.classList.remove("loading"); });
          img.addEventListener("error", function () {
            if (zoomBtn) zoomBtn.hidden = true;
            stage.innerHTML =
              '<div class="empty-state">' +
                A.icon("demo", { size: 40 }) +
                '<strong>Demonstração indisponível offline</strong>' +
                '<span>Abra uma vez com internet para guardar.</span>' +
              '</div>';
          });
          if (img.complete && img.naturalWidth > 0) box.classList.remove("loading");
        }

        if (reduce) {
          var playBtn = body.querySelector("#demo-play-btn");
          if (playBtn) playBtn.addEventListener("click", function () {
            stage.innerHTML = imgHtml();
            if (zoomBtn) zoomBtn.hidden = false;
            wireImg();
          });
        } else {
          wireImg();
        }

        if (zoomBtn) {
          zoomBtn.addEventListener("click", function () {
            natural = !natural;
            stage.classList.toggle("natural", natural);
            var span = zoomBtn.querySelector("span");
            if (span) span.textContent = natural ? "Ajustar à tela" : "Tamanho real";
          });
        }
      },
      onClose: function () {
        // Libera memória e para o GIF ao fechar
        var img = document.getElementById("demo-img");
        if (img) {
          img.removeAttribute("src");
          if (img.parentNode) img.parentNode.removeChild(img);
        }
      }
    });
  }

  // ---------- Cache offline dos 4 GIFs ----------
  function resolveMediaUrls() {
    var files = Object.keys(GIFS).map(function (k) { return "assets/" + GIFS[k].file; });
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        var base = (reg && reg.scope) ? reg.scope : (location.origin + location.pathname.replace(/[^/]*$/, ""));
        return files.map(function (f) { return new URL(f, base).href; });
      }).catch(function () {
        var base = location.origin + location.pathname.replace(/[^/]*$/, "");
        return files.map(function (f) { return new URL(f, base).href; });
      });
    }
    var base = location.origin + location.pathname.replace(/[^/]*$/, "");
    return Promise.resolve(files.map(function (f) { return new URL(f, base).href; }));
  }

  function syncGifsOfflineState() {
    if (!root.caches || !caches.open) return;
    resolveMediaUrls().then(function (urls) {
      return caches.open(MEDIA_CACHE).then(function (c) {
        return Promise.all(urls.map(function (u) { return c.match(u); }));
      }).then(function (hits) {
        var allOk = hits.every(Boolean);
        if (A.S.config.manha.gifsOffline !== allOk) {
          A.S.config.manha.gifsOffline = allOk;
          A.saveDebounced();
        }
        var btn = document.getElementById("btn-gifs-offline");
        if (btn && !gifsBusy) {
          btn.textContent = allOk ? "Guardadas ✓" : "Guardar demonstrações · 5,2 MB";
        }
      });
    }).catch(function () {});
  }

  function cacheAllGifs() {
    if (!root.caches || !caches.open) {
      A.toast("Cache offline indisponível neste navegador");
      return;
    }
    gifsBusy = true;
    var btn = document.getElementById("btn-gifs-offline");
    if (btn) { btn.disabled = true; btn.textContent = "Guardando…"; }
    resolveMediaUrls().then(function (urls) {
      return caches.open(MEDIA_CACHE).then(function (c) {
        return c.addAll(urls);
      });
    }).then(function () {
      gifsBusy = false;
      A.S.config.manha.gifsOffline = true;
      A.save();
      A.toast("Demonstrações guardadas para uso offline");
      if (A.parseRoute().full === "manha") A.render(false);
    }).catch(function () {
      gifsBusy = false;
      A.toast("Sem conexão para guardar demonstrações agora");
      if (btn) { btn.disabled = false; btn.textContent = "Guardar demonstrações · 5,2 MB"; }
    });
  }

  // ---------- Editar/remover série de calistenia ----------
  function openEditCaliSetSheet(exId, idx) {
    var m = A.ensureDiaManha(A.today());
    var sets = m.calistenia[exId];
    if (!sets || sets[idx] == null) return;
    var cur = sets[idx];
    var exMeta = CALI_EX.filter(function (x) { return x.id === exId; })[0];
    A.openSheet({
      title: (exMeta ? exMeta.nome : "Série") + " · Série " + (idx + 1),
      html:
        '<div class="row-between"><span class="fs-md fw-semi">Repetições</span>' +
          '<div class="stepper">' +
            '<button type="button" id="ce-m" aria-label="Menos 1">' + A.icon("minus", { size: 16 }) + '</button>' +
            '<span class="step-val num" id="ce-v">' + cur + '</span>' +
            '<button type="button" id="ce-p" aria-label="Mais 1">' + A.icon("plus", { size: 16 }) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2 mt-2">' +
          '<button type="button" class="btn danger" id="ce-del">Remover</button>' +
          '<button type="button" class="btn primary" id="ce-ok">Salvar</button>' +
        '</div>',
      onMount: function (body) {
        body.querySelector("#ce-m").addEventListener("click", function () { cur = Math.max(1, cur - 1); body.querySelector("#ce-v").textContent = cur; });
        body.querySelector("#ce-p").addEventListener("click", function () { cur = Math.min(100, cur + 1); body.querySelector("#ce-v").textContent = cur; });
        body.querySelector("#ce-ok").addEventListener("click", function () {
          sets[idx] = cur; A.save(); A.closeSheet(); A.render(false);
        });
        body.querySelector("#ce-del").addEventListener("click", function () {
          sets.splice(idx, 1); A.save(); A.closeSheet(); A.toast("Série removida"); A.render(false);
        });
      }
    });
  }

  // ---------- Ticker global (1s, chamado por app-v2.js) ----------
  function tickManhaTimers() {
    var t = A.today();
    var m = A.S.dias[t] && A.S.dias[t].manha;
    var nowMs = Date.now();
    var onGuia = A.parseRoute().full === "manha";

    if (m) {
      // Elapsed desde Iniciar manhã
      if (m.inicio && onGuia) {
        var eEl = document.getElementById("manha-elapsed-val");
        if (eEl) eEl.textContent = A.mmss(Math.max(0, (nowMs - m.inicio) / 1000));
      }

      // Cronômetro caminhada (avisa uma vez aos 25 min)
      if (m.caminhada && m.caminhada.cronoInicio > 0) {
        var wSec = Math.max(0, (nowMs - m.caminhada.cronoInicio) / 1000);
        if (onGuia) {
          var wEl = document.getElementById("walk-crono-val");
          if (wEl) wEl.textContent = "Parar · " + A.mmss(wSec);
        }
        if (wSec >= 25 * 60 && walkWarnedInicio !== m.caminhada.cronoInicio) {
          walkWarnedInicio = m.caminhada.cronoInicio;
          A.vibrate([180, 80, 180]);
          A.toast("Últimos 5 minutos: reduza a velocidade");
          A.announce("Últimos 5 minutos de caminhada: reduza a velocidade");
        }
      }

      // Timer regressivo 10 min mobilidade
      if (m.mobilidade && m.mobilidade.timerFim > 0) {
        var mLeft = (m.mobilidade.timerFim - nowMs) / 1000;
        if (mLeft <= 0) {
          m.mobilidade.timerFim = null;
          m.mobilidade.timerOk = true;
          A.vibrate([200, 100, 200]);
          A.toast("Mobilidade: 10 minutos concluídos");
          A.announce("Mobilidade concluída");
          A.markHabitFromManha("mobilidade", t);
          A.save();
          if (onGuia) A.render(false);
        } else if (onGuia) {
          var mEl = document.getElementById("mob-timer-val");
          if (mEl) mEl.textContent = A.mmss(mLeft);
        }
      }
    }

    // Timer 15s da cadeira
    if (chairTimer.endAt > 0) {
      var cLeft = (chairTimer.endAt - nowMs) / 1000;
      if (cLeft <= 0) {
        var doneIdx = chairTimer.idx;
        chairTimer.endAt = 0;
        chairTimer.idx = -1;
        var mEnsure = A.ensureDiaManha(t);
        if (doneIdx >= 0 && doneIdx < 4) {
          mEnsure.inclinacao.cadeira[doneIdx] = true;
          A.vibrate(200);
          var nextIdx = -1;
          for (var i = 0; i < 4; i++) { if (!mEnsure.inclinacao.cadeira[i]) { nextIdx = i; break; } }
          A.toast(CHAIR_NAMES[doneIdx] + " concluída" + (nextIdx >= 0 ? " · próxima: " + CHAIR_NAMES[nextIdx] : " · 4/4 ✓"));
          if (mEnsure.inclinacao.cadeira.every(Boolean)) {
            A.markHabitFromManha("cadeira", t);
          }
          A.save();
          if (onGuia) A.render(false);
        }
      } else if (onGuia) {
        var cEl = document.getElementById("chair-timer-val");
        if (cEl) cEl.textContent = (CHAIR_NAMES[chairTimer.idx] || "Segure") + " · " + A.mmss(cLeft);
      }
    }
  }
  A.tickManhaTimers = tickManhaTimers;

  // ---------- Delegação de eventos ----------
  function bindEvents(view) {
    if (view._manhaBound) return;
    view._manhaBound = true;

    view.addEventListener("input", function (e) {
      if (A.parseRoute().tab !== "manha") return;
      if (e.target.dataset.wkSentir != null) {
        var wkObj = A.ensureSemana(e.target.dataset.wk);
        var idx = +e.target.dataset.wkSentir;
        wkObj.data.dias[idx].sentir = e.target.value.slice(0, 200);
        A.saveDebounced();
      }
    });

    view.addEventListener("click", function (e) {
      if (A.parseRoute().tab !== "manha") return;
      var btn = e.target.closest("[data-mact]");
      if (!btn) return;
      var act = btn.dataset.mact;
      var t = A.today();

      switch (act) {
        case "nav-sub": {
          var sub = btn.dataset.v;
          editingCell = null;
          A.navigate(sub ? "#manha/" + sub : "#manha", false);
          return;
        }
        case "go-dieta":
          A.goTab("dieta");
          return;
        case "set-foco": {
          var mF = A.ensureDiaManha(t);
          var fVal = btn.dataset.v;
          mF.foco = (mF.focoAuto === false && mF.foco === fVal) ? null : fVal;
          mF.focoAuto = false;
          A.save(); A.render(false);
          return;
        }
        case "foco-auto": {
          var mFA = A.ensureDiaManha(t);
          mFA.focoAuto = true;
          mFA.foco = null;
          A.save(); A.render(false);
          return;
        }
        case "toggle-musc-manha": {
          if (e.target.closest("button") && e.target.closest("button") !== btn && btn.tagName !== "BUTTON") return;
          var mMM = A.ensureDiaManha(t);
          mMM.musculacaoManha = !mMM.musculacaoManha;
          A.save(); A.render(false);
          return;
        }
        case "manha-start": {
          var mSt = A.ensureDiaManha(t);
          mSt.inicio = Date.now();
          A.save(); A.toast("Manhã iniciada"); A.render(false);
          return;
        }
        case "manha-reset": {
          var mRs = A.ensureDiaManha(t);
          mRs.inicio = null;
          A.save(); A.render(false);
          return;
        }
        case "walk-step": {
          var mW = A.ensureDiaManha(t);
          var curMin = mW.caminhada.min != null ? mW.caminhada.min : 0;
          var nextMin = A.clamp(curMin + (+btn.dataset.d), 0, 90);
          mW.caminhada.min = nextMin > 0 ? nextMin : null;
          if (nextMin > 0) A.markHabitFromManha("caminhada", t);
          A.save(); A.render(false);
          return;
        }
        case "walk-crono": {
          var mWC = A.ensureDiaManha(t);
          if (mWC.caminhada.cronoInicio > 0) {
            var mins = Math.max(1, Math.round((Date.now() - mWC.caminhada.cronoInicio) / 60000));
            mWC.caminhada.cronoInicio = null;
            mWC.caminhada.min = A.clamp(mins, 1, 600);
            A.markHabitFromManha("caminhada", t);
            A.toast("Caminhada registrada: " + mWC.caminhada.min + " min");
          } else {
            mWC.caminhada.cronoInicio = Date.now();
            walkWarnedInicio = 0;
          }
          A.save(); A.render(false);
          return;
        }
        case "mob-timer": {
          var mMT = A.ensureDiaManha(t);
          if (mMT.mobilidade.timerFim && mMT.mobilidade.timerFim > Date.now()) {
            mMT.mobilidade.timerFim = null;
          } else {
            mMT.mobilidade.timerFim = Date.now() + 10 * 60 * 1000;
            mMT.mobilidade.timerOk = false;
          }
          A.save(); A.render(false);
          return;
        }
        case "mob-exp": {
          var eid = btn.dataset.id;
          var doneState = !!manhaRead(t).mobilidade.feitos[eid];
          var curOpen = mobExpanded[eid] !== undefined ? mobExpanded[eid] : !doneState;
          mobExpanded[eid] = !curOpen;
          A.render(false);
          return;
        }
        case "mob-done": {
          var mMD = A.ensureDiaManha(t);
          var id = btn.dataset.id;
          mMD.mobilidade.feitos[id] = !mMD.mobilidade.feitos[id];
          mobExpanded[id] = !mMD.mobilidade.feitos[id];
          var doneN = A.MANHA_MOB_IDS.filter(function (k) { return !!mMD.mobilidade.feitos[k]; }).length;
          if (doneN >= 3) A.markHabitFromManha("mobilidade", t);
          A.save(); A.render(false);
          return;
        }
        case "chair-tick": {
          var mCT = A.ensureDiaManha(t);
          var ci = +btn.dataset.i;
          mCT.inclinacao.cadeira[ci] = !mCT.inclinacao.cadeira[ci];
          if (mCT.inclinacao.cadeira.every(Boolean)) A.markHabitFromManha("cadeira", t);
          A.save(); A.render(false);
          return;
        }
        case "chair-timer": {
          if (chairTimer.endAt > Date.now()) {
            chairTimer.endAt = 0;
            chairTimer.idx = -1;
            A.render(false);
            return;
          }
          var mCTm = A.ensureDiaManha(t);
          var next = -1;
          for (var j = 0; j < 4; j++) { if (!mCTm.inclinacao.cadeira[j]) { next = j; break; } }
          if (next < 0) return;
          chairTimer.idx = next;
          chairTimer.endAt = Date.now() + 15000;
          A.render(false);
          return;
        }
        case "floor-dot": {
          var mFD = A.ensureDiaManha(t);
          var n = +btn.dataset.n;
          mFD.inclinacao.chao = (mFD.inclinacao.chao === n) ? n - 1 : n;
          if (mFD.inclinacao.chao >= 5) A.markHabitFromManha("flexao", t);
          A.save(); A.render(false);
          return;
        }
        case "floor-add": {
          var mFA2 = A.ensureDiaManha(t);
          mFA2.inclinacao.chao = Math.min(5, mFA2.inclinacao.chao + 1);
          if (mFA2.inclinacao.chao >= 5) A.markHabitFromManha("flexao", t);
          A.save(); A.render(false);
          return;
        }
        case "cali-step": {
          var exId = btn.dataset.ex;
          caliDraftReps[exId] = A.clamp((caliDraftReps[exId] || 5) + (+btn.dataset.d), 1, 20);
          var vEl = document.getElementById("cali-draft-" + exId);
          if (vEl) vEl.textContent = caliDraftReps[exId];
          return;
        }
        case "cali-log": {
          var mCL = A.ensureDiaManha(t);
          var exKey = btn.dataset.ex;
          var reps = A.clamp(caliDraftReps[exKey] || 5, 1, 20);
          if (!Array.isArray(mCL.calistenia[exKey])) mCL.calistenia[exKey] = [];
          mCL.calistenia[exKey].push(reps);
          A.save();
          A.restStart(90, 0);
          A.toast(reps + " reps registradas · descanso 1:30");
          A.render(false);
          return;
        }
        case "cali-edit":
          openEditCaliSetSheet(btn.dataset.ex, +btn.dataset.i);
          return;
        case "pausa-add": {
          var mP = A.ensureDiaManha(t);
          mP.pausas = Math.min(99, mP.pausas + 1);
          A.save(); A.toast("Pausa registrada (" + mP.pausas + " hoje)"); A.render(false);
          return;
        }
        case "pausa-sub": {
          var mPS = A.ensureDiaManha(t);
          mPS.pausas = Math.max(0, mPS.pausas - 1);
          A.save(); A.render(false);
          return;
        }
        case "demo":
          openDemoSheet(btn.dataset.gif);
          return;
        case "cache-gifs":
          cacheAllGifs();
          return;

        // Minha semana
        case "wk-nav":
          weekOffset += +btn.dataset.d;
          editingCell = null;
          A.render(false);
          return;
        case "wk-edit-cell":
          editingCell = { weekKey: btn.dataset.wk, idx: +btn.dataset.i, field: btn.dataset.f };
          A.render(false);
          return;
        case "wk-cancel-cell":
          editingCell = null;
          A.render(false);
          return;
        case "wk-save-cell": {
          var inp = view.querySelector("#wk-edit-inp");
          var wkS = A.ensureSemana(btn.dataset.wk);
          wkS.data.dias[+btn.dataset.i][btn.dataset.f] = (inp ? inp.value : "").trim().slice(0, 200);
          editingCell = null;
          A.save(); A.render(false);
          return;
        }
        case "wk-auto-cell": {
          var wkA = A.ensureSemana(btn.dataset.wk);
          wkA.data.dias[+btn.dataset.i][btn.dataset.f] = null;
          editingCell = null;
          A.save(); A.toast("Voltou ao automático"); A.render(false);
          return;
        }
        case "wk-copy":
          A.shareText(buildWeekSummary(btn.dataset.wk), "Semana copiada. Cole no chat do RITMO.");
          return;
      }
    });
  }

  A.tabs.manha = renderManha;
})(window);
