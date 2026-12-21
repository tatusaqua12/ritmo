/*! RITMO 2.0 · app-core.js (estado, migração v1->v2, domínio, roteador, shell) */
(function (root) {
  "use strict";

  var TZ = "America/Cancun";
  var KEY_V2 = "ritmo:v2";
  var KEY_V1 = "ritmo:v1";
  var KEY_BEFORE_IMP = "ritmo:v2:antes-import";
  var DEFAULT_KNEE = "Se o joelho doer, tire o exercício que provoca. Se persistir, procure avaliação profissional.";
  var DEFAULT_METAS = { kcal: 2700, p: 180, c: 315, g: 80, treinosSemana: 5, treinosMax: 6, agua: 3000 };
  var ALLOWED_CATS = { foco: 1, comida: 1, mov: 1, admin: 1, treino: 1, casa: 1, descanso: 1, sono: 1 };
  var TABS = ["hoje", "manha", "treino", "dieta", "habitos", "checkin"];
  var MANHA_MOB_IDS = ["circulos", "gato_vaca", "rotacao", "dobradica", "tornozelo"];
  var MANHA_CALI_IDS = ["barra_fixa", "paralelas", "elevacao_joelhos_barra"];
  var MANHA_FOCOS = { costas: 1, peito: 1, pernas: 1, outro: 1, descanso: 1 };
  var WEEK_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  var ESCALAS = [
    ["energia", "Energia", ["muito baixa", "baixa", "ok", "boa", "ótima"]],
    ["fome", "Fome", ["nenhuma", "pouca", "normal", "muita", "demais"]],
    ["digestao", "Digestão", ["ruim", "pesada", "ok", "boa", "ótima"]],
    ["joelho", "Joelho", ["sem dor", "leve", "moderada", "forte", "muita dor"]],
    ["rendimento", "Rendimento no trabalho", ["muito baixo", "baixo", "ok", "bom", "ótimo"]]
  ];

  var A = {};
  A.TZ = TZ;
  A.WEEK_SHORT = WEEK_SHORT;
  A.ESCALAS = ESCALAS;
  A.TABS = TABS;
  A.MANHA_MOB_IDS = MANHA_MOB_IDS;
  A.MANHA_CALI_IDS = MANHA_CALI_IDS;
  A.tabs = {};
  A.ringsAnimatedOnce = false;
  A.justMigrated = false;

  // ---------- referências globais ----------
  function D() {
    var d = root.RITMO || {};
    return {
      versao: d.versao || 1,
      data: typeof d.data === "string" ? d.data : "",
      atualizado: typeof d.atualizado === "string" ? d.atualizado : "",
      entrega: typeof d.entrega === "string" ? d.entrega : "",
      entregaHint: typeof d.entregaHint === "string" ? d.entregaHint : "Defina em 1 linha. Ex.: enviar a proposta ao cliente",
      agenda: Array.isArray(d.agenda) ? d.agenda : [],
      aperto: typeof d.aperto === "string" ? d.aperto : "",
      metas: d.metas && typeof d.metas === "object" ? d.metas : {},
      dieta: d.dieta && typeof d.dieta === "object" ? d.dieta : {},
      habitos: Array.isArray(d.habitos) ? d.habitos : [],
      exerciciosBase: Array.isArray(d.exerciciosBase) ? d.exerciciosBase : [],
      avisoJoelho: typeof d.avisoJoelho === "string" && d.avisoJoelho.trim() ? d.avisoJoelho : DEFAULT_KNEE
    };
  }
  A.D = D;
  A.SVG = function () { return root.RITMO_SVG; };
  A.DIET_DATA = function () { return root.RITMO_DIET || { aguaMeta: 3000, modos: { "4": [], "3": [] }, opcoes: {}, alimentos: [], preparo: { airfryer: [], cooktop: [], limpezaMin: 10 } }; };

  // ---------- utilitários ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }
  function uid(prefix) {
    return (prefix || "") + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function parseNum(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var s = String(v).trim().replace(",", ".");
    if (!s) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function round1(n) { return Math.round((+n || 0) * 10) / 10; }
  function round2(n) { return Math.round((+n || 0) * 100) / 100; }
  function fmtNum(n, dec) {
    if (n == null || !isFinite(n)) return "";
    return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec != null ? dec : 1 });
  }
  function fmtKg(n) {
    if (n == null || !isFinite(n) || n === 0) return n === 0 ? "0" : "";
    return Number(n) % 1 === 0 ? String(Number(n)) : String(round1(n)).replace(".", ",");
  }
  function fmtMXN(v) {
    if (v == null || !isFinite(v)) return "";
    try {
      return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(v) + " MXN";
    } catch (e) {
      return "$" + round2(v).toFixed(2) + " MXN";
    }
  }
  function fmtL(ml) {
    return ((+ml || 0) / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + " L";
  }
  function mmss(s) {
    s = Math.max(0, Math.round(+s || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
    return m + ":" + String(r).padStart(2, "0");
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }
  function icon(name, opts) { return root.RITMO_SVG.icon(name, opts); }
  var hasOwn = Object.prototype.hasOwnProperty;
  function safeCat(c) { return typeof c === "string" && hasOwn.call(ALLOWED_CATS, c) ? c : "admin"; }
  function safeGroup(g) { return typeof g === "string" && hasOwn.call(root.RITMO_SVG.GROUPS, g) ? g : null; }
  function safeEquip(eq) { return typeof eq === "string" && hasOwn.call(root.RITMO_SVG.EQUIP, eq) ? eq : "peso_corporal"; }
  function vibrate(pat) { try { if (navigator.vibrate) navigator.vibrate(pat); } catch (e) {} }

  function parts(d) {
    var p = {};
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(d || new Date()).forEach(function (x) { p[x.type] = x.value; });
    var h = p.hour === "24" ? "00" : p.hour;
    return { date: p.year + "-" + p.month + "-" + p.day, hm: h + ":" + p.minute, min: +h * 60 + +p.minute };
  }
  function today() { return parts().date; }
  function toMin(s) {
    if (!s || typeof s !== "string") return 0;
    var a = s.split(":");
    return (+a[0] || 0) * 60 + (+a[1] || 0);
  }
  function fmtDur(a, b) {
    if (!b) return "";
    var m = toMin(b) - toMin(a);
    if (m <= 0) return "";
    var h = Math.floor(m / 60), r = m % 60;
    return h ? (r ? h + "h" + String(r).padStart(2, "0") : h + "h") : m + "m";
  }
  function isValidIso(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function addDays(iso, n) {
    if (!isValidIso(iso)) iso = today();
    var d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function diffDays(a, b) {
    if (!isValidIso(a) || !isValidIso(b)) return 0;
    return Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
  }
  function dow(iso) {
    if (!isValidIso(iso)) iso = today();
    return (new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  }
  function weekStart(iso) { return addDays(iso || today(), -dow(iso || today())); }
  function isoWeekKey(iso) {
    if (!isValidIso(iso)) iso = today();
    var d = new Date(iso + "T12:00:00Z"), day = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - day + 3);
    var y = d.getUTCFullYear(), j = new Date(Date.UTC(y, 0, 4));
    var w = 1 + Math.round(((d - j) / 864e5 - 3 + ((j.getUTCDay() + 6) % 7)) / 7);
    return y + "-W" + String(w).padStart(2, "0");
  }
  function mondayOfIsoWeek(key) {
    var m = /^(\d{4})-W(\d{2})$/.exec(String(key || ""));
    if (!m) return weekStart(today());
    var y = +m[1], w = +m[2];
    var jan4 = new Date(Date.UTC(y, 0, 4));
    var jan4Dow = (jan4.getUTCDay() + 6) % 7;
    var mon1 = new Date(jan4.getTime() - jan4Dow * 864e5);
    return new Date(mon1.getTime() + (w - 1) * 7 * 864e5).toISOString().slice(0, 10);
  }
  function fmtDate(iso, opt) {
    if (!isValidIso(iso)) return "";
    return new Date(iso + "T12:00:00Z").toLocaleDateString("pt-BR", Object.assign({ timeZone: "UTC" }, opt || { weekday: "short", day: "2-digit", month: "2-digit" }));
  }
  function fmtShortDM(iso) {
    if (!isValidIso(iso)) return "";
    return iso.slice(8, 10) + "/" + iso.slice(5, 7);
  }
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }

  A.esc = esc; A.norm = norm; A.uid = uid; A.clamp = clamp; A.parseNum = parseNum;
  A.round1 = round1; A.round2 = round2; A.fmtNum = fmtNum; A.fmtKg = fmtKg;
  A.fmtMXN = fmtMXN; A.fmtL = fmtL; A.mmss = mmss; A.cap = cap; A.icon = icon;
  A.safeCat = safeCat; A.safeGroup = safeGroup; A.safeEquip = safeEquip; A.vibrate = vibrate;
  A.parts = parts; A.today = today; A.toMin = toMin; A.fmtDur = fmtDur;
  A.isValidIso = isValidIso; A.addDays = addDays; A.diffDays = diffDays; A.dow = dow;
  A.weekStart = weekStart; A.isoWeekKey = isoWeekKey; A.mondayOfIsoWeek = mondayOfIsoWeek;
  A.fmtDate = fmtDate; A.fmtShortDM = fmtShortDM; A.reducedMotion = reducedMotion;

  // ---------- exercício lookup ----------
  var LIB = [];
  var LIB_BY_ID = {};
  var LIB_BY_NORM = {};

  function initExerciseIndex() {
    LIB = Array.isArray(root.RITMO_EXERCISES) ? root.RITMO_EXERCISES : [];
    LIB_BY_ID = {};
    LIB_BY_NORM = {};
    LIB.forEach(function (ex) {
      LIB_BY_ID[ex.id] = ex;
      LIB_BY_NORM[norm(ex.nome)] = ex;
    });
    var aliases = root.RITMO_EXERCISE_ALIASES || {};
    Object.keys(aliases).forEach(function (k) {
      var target = LIB_BY_ID[aliases[k]];
      if (target) LIB_BY_NORM[norm(k)] = target;
    });
  }
  initExerciseIndex();

  function emptyV2() {
    var d = D();
    var dt = A.DIET_DATA();
    return {
      meta: { schema: 2, rev: "2.1", criadoEm: Date.now(), migradoDe: null, migradoEm: null, ultimoBackup: null },
      config: {
        tema: "dark",
        descansoPadrao: 90,
        metas: null,
        dieta: {
          modoPadrao: d.dieta.modo === "3" ? "3" : "4",
          whey: !!d.dieta.whey,
          aguaMeta: parseNum(d.metas.agua) || dt.aguaMeta || 3000,
          plano: dt.versaoPlano || "pdf-2026-12-17"
        },
        manha: { gifsOffline: false },
        cozinha: { ultimaTemp: null, beterrabaPronta: true },
        habitosCustom: [],
        habitosOcultos: [],
        habitosOrdem: [],
        ultimaAba: "hoje"
      },
      dias: {},
      semanas: {},
      exPessoais: [],
      exOverrides: {},
      rotinas: [],
      sessoes: [],
      ativo: null,
      alimentos: [],
      despensa: [],
      compras: [],
      preparos: []
    };
  }

  function emptyManha() {
    var feitos = {};
    MANHA_MOB_IDS.forEach(function (id) { feitos[id] = false; });
    return {
      foco: null,
      focoAuto: true,
      musculacaoManha: false,
      inicio: null,
      caminhada: { min: null, cronoInicio: null },
      mobilidade: { feitos: feitos, timerFim: null, timerOk: false },
      inclinacao: { cadeira: [false, false, false, false], chao: 0 },
      calistenia: { barra_fixa: [], paralelas: [], elevacao_joelhos_barra: [] },
      pausas: 0
    };
  }

  function sanitizeManha(raw) {
    if (!raw || typeof raw !== "object") return null;
    var m = emptyManha();
    m.foco = (typeof raw.foco === "string" && hasOwn.call(MANHA_FOCOS, raw.foco)) ? raw.foco : null;
    m.focoAuto = raw.focoAuto === undefined ? true : !!raw.focoAuto;
    m.musculacaoManha = !!raw.musculacaoManha;
    m.inicio = (raw.inicio != null && isFinite(+raw.inicio) && +raw.inicio > 0) ? +raw.inicio : null;
    if (raw.caminhada && typeof raw.caminhada === "object") {
      var cm = parseNum(raw.caminhada.min);
      m.caminhada.min = (cm != null && cm >= 0) ? clamp(Math.round(cm), 0, 600) : null;
      var ci = +raw.caminhada.cronoInicio;
      m.caminhada.cronoInicio = (raw.caminhada.cronoInicio != null && isFinite(ci) && ci > 0) ? ci : null;
    }
    if (raw.mobilidade && typeof raw.mobilidade === "object") {
      if (raw.mobilidade.feitos && typeof raw.mobilidade.feitos === "object") {
        MANHA_MOB_IDS.forEach(function (id) { m.mobilidade.feitos[id] = !!raw.mobilidade.feitos[id]; });
      }
      var tf = +raw.mobilidade.timerFim;
      m.mobilidade.timerFim = (raw.mobilidade.timerFim != null && isFinite(tf) && tf > 0) ? tf : null;
      m.mobilidade.timerOk = !!raw.mobilidade.timerOk;
    }
    if (raw.inclinacao && typeof raw.inclinacao === "object") {
      var cad = Array.isArray(raw.inclinacao.cadeira) ? raw.inclinacao.cadeira : [];
      m.inclinacao.cadeira = [0, 1, 2, 3].map(function (i) { return !!cad[i]; });
      var ch = parseNum(raw.inclinacao.chao);
      m.inclinacao.chao = ch != null ? clamp(Math.round(ch), 0, 5) : 0;
    }
    if (raw.calistenia && typeof raw.calistenia === "object") {
      MANHA_CALI_IDS.forEach(function (cid) {
        var arr = raw.calistenia[cid];
        m.calistenia[cid] = Array.isArray(arr) ? arr.map(parseNum).filter(function (v) { return v != null && v >= 1; }).map(function (v) { return clamp(Math.round(v), 1, 100); }) : [];
      });
    }
    var p = parseNum(raw.pausas);
    m.pausas = p != null ? clamp(Math.round(p), 0, 99) : 0;
    return m;
  }

  function sanitizeRefeicao(raw) {
    if (!raw || typeof raw !== "object") return {};
    var out = { feita: !!raw.feita };
    if (typeof raw.opcaoId === "string") out.opcaoId = raw.opcaoId.slice(0, 80);
    else if (raw.opcaoId === null) out.opcaoId = null;
    if (typeof raw.hora === "string" && raw.hora) out.hora = raw.hora.slice(0, 10);
    if (raw.livre) out.livre = true;
    if (raw.kcalEst !== undefined && raw.kcalEst !== null && raw.kcalEst !== "") {
      var ke = parseNum(raw.kcalEst);
      if (ke != null && ke >= 0) out.kcalEst = ke;
    } else if (raw.kcalEst === "") {
      out.kcalEst = "";
    }
    if (raw.macros && typeof raw.macros === "object") {
      var mk = parseNum(raw.macros.kcal), mp = parseNum(raw.macros.p), mc = parseNum(raw.macros.c), mg = parseNum(raw.macros.g);
      if (mk != null && mp != null && mc != null && mg != null) {
        out.macros = { kcal: mk, p: mp, c: mc, g: mg, est: !!raw.macros.est };
      }
    }
    if (raw.troca && typeof raw.troca === "object" && typeof raw.troca.de === "string" && typeof raw.troca.para === "string") {
      var tg = parseNum(raw.troca.gramas);
      out.troca = {
        de: raw.troca.de.slice(0, 80),
        para: raw.troca.para.slice(0, 80),
        gramas: tg != null ? clamp(round1(tg), 0, 5000) : 0,
        est: !!raw.troca.est
      };
    } else if (raw.troca === null) {
      out.troca = null;
    }
    return out;
  }

  function sanitizeDia(raw) {
    var d = raw && typeof raw === "object" ? raw : {};
    var ag = Array.isArray(d.agenda) ? d.agenda.filter(function (x) { return typeof x === "number" && x >= 0; }) : [];
    var hab = {};
    if (d.habitos && typeof d.habitos === "object") {
      Object.keys(d.habitos).forEach(function (k) { if (d.habitos[k]) hab[k] = true; });
    }
    var ck = {};
    if (d.checkin && typeof d.checkin === "object") {
      ["energia", "fome", "digestao", "joelho", "rendimento"].forEach(function (k) {
        var n = parseNum(d.checkin[k]);
        if (n != null && n >= 1 && n <= 5) ck[k] = Math.round(n);
      });
      if (d.checkin.sono != null && d.checkin.sono !== "") ck.sono = String(d.checkin.sono).slice(0, 10);
      if (typeof d.checkin.nota === "string") ck.nota = d.checkin.nota;
    }
    var dieta = null;
    if (d.dieta && typeof d.dieta === "object") {
      var refs = {};
      if (d.dieta.refeicoes && typeof d.dieta.refeicoes === "object") {
        Object.keys(d.dieta.refeicoes).forEach(function (mid) {
          if (mid === "__proto__" || mid === "constructor" || mid === "prototype") return;
          refs[mid] = sanitizeRefeicao(d.dieta.refeicoes[mid]);
        });
      }
      var extras = Array.isArray(d.dieta.extras) ? d.dieta.extras.filter(function (ex) {
        return ex && typeof ex === "object" && typeof ex.nome === "string";
      }).map(function (ex) {
        return {
          id: typeof ex.id === "string" ? ex.id : uid("x_"),
          foodId: typeof ex.foodId === "string" ? ex.foodId : null,
          nome: ex.nome.slice(0, 160),
          estado: typeof ex.estado === "string" ? ex.estado : null,
          gramas: parseNum(ex.gramas),
          unidades: parseNum(ex.unidades),
          porcoes: parseNum(ex.porcoes) || 1,
          est: ex.est !== false,
          kcal: parseNum(ex.kcal) || 0,
          p: parseNum(ex.p) || 0,
          c: parseNum(ex.c) || 0,
          g: parseNum(ex.g) || 0,
          refeicao: typeof ex.refeicao === "string" ? ex.refeicao : null
        };
      }) : [];
      dieta = {
        modo: d.dieta.modo === "3" ? "3" : "4",
        refeicoes: refs,
        extras: extras,
        agua: d.dieta.agua && typeof d.dieta.agua === "object" ? {
          ml: Math.max(0, +d.dieta.agua.ml || 0),
          log: Array.isArray(d.dieta.agua.log) ? d.dieta.agua.log.filter(function (x) { return +x > 0; }).map(Number) : []
        } : { ml: 0, log: [] },
        livre: typeof d.dieta.livre === "string" ? d.dieta.livre : null
      };
      if (typeof d.dieta.whey === "boolean") dieta.whey = d.dieta.whey;
    }
    return {
      agenda: ag,
      habitos: hab,
      checkin: ck,
      entrega: typeof d.entrega === "string" ? d.entrega : "",
      dieta: dieta,
      manha: sanitizeManha(d.manha)
    };
  }

  function sanitizeSet(x) {
    var tipo = (x && (x.tipo === "W" || x.tipo === "D" || x.tipo === "F" || x.tipo === "N")) ? x.tipo : "N";
    var rpe = x && x.rpe != null ? parseNum(x.rpe) : null;
    if (rpe != null) rpe = clamp(Math.round(rpe * 2) / 2, 6, 10);
    return {
      tipo: tipo,
      kg: x ? parseNum(x.kg) : null,
      reps: x ? parseNum(x.reps) : null,
      rpe: rpe
    };
  }

  function withDerivedSession(ss) {
    var vol = 0, series = 0;
    (ss.exercicios || []).forEach(function (ex) {
      (ex.sets || []).forEach(function (st) {
        if (st.tipo === "W") return;
        series++;
        var kg = parseNum(st.kg) || 0;
        var reps = parseNum(st.reps) || 0;
        if (kg > 0 && reps > 0) vol += kg * reps;
      });
    });
    ss.volume = Math.round(vol * 10) / 10;
    ss.series = series;
    if (!Array.isArray(ss.prs)) ss.prs = [];
    return ss;
  }
  A.withDerivedSession = withDerivedSession;

  function normalizeV2(raw) {
    var s = emptyV2();
    var r = raw && typeof raw === "object" ? raw : {};
    if (r.meta && typeof r.meta === "object") {
      s.meta.schema = 2;
      s.meta.rev = typeof r.meta.rev === "string" ? r.meta.rev.slice(0, 16) : "2.1";
      s.meta.criadoEm = +r.meta.criadoEm || Date.now();
      s.meta.migradoDe = typeof r.meta.migradoDe === "string" ? r.meta.migradoDe : null;
      s.meta.migradoEm = r.meta.migradoEm ? +r.meta.migradoEm : null;
      s.meta.ultimoBackup = isValidIso(r.meta.ultimoBackup) ? r.meta.ultimoBackup : null;
    }
    if (r.config && typeof r.config === "object") {
      s.config.tema = r.config.tema === "light" ? "light" : "dark";
      s.config.descansoPadrao = clamp(+r.config.descansoPadrao || 90, 15, 600);
      if (r.config.metas && typeof r.config.metas === "object") {
        s.config.metas = {
          kcal: clamp(Math.round(+r.config.metas.kcal || DEFAULT_METAS.kcal), 800, 10000),
          p: clamp(Math.round(+r.config.metas.p || DEFAULT_METAS.p), 30, 500),
          c: clamp(Math.round(+r.config.metas.c || DEFAULT_METAS.c), 20, 1000),
          g: clamp(Math.round(+r.config.metas.g || DEFAULT_METAS.g), 15, 400),
          agua: clamp(Math.round(+r.config.metas.agua || DEFAULT_METAS.agua), 500, 10000)
        };
      }
      if (r.config.dieta && typeof r.config.dieta === "object") {
        s.config.dieta.modoPadrao = r.config.dieta.modoPadrao === "3" ? "3" : "4";
        s.config.dieta.whey = !!r.config.dieta.whey;
        s.config.dieta.aguaMeta = clamp(Math.round(+r.config.dieta.aguaMeta || s.config.dieta.aguaMeta || 3000), 500, 10000);
        if (typeof r.config.dieta.plano === "string" && r.config.dieta.plano) {
          s.config.dieta.plano = r.config.dieta.plano.slice(0, 40);
        }
      }
      if (r.config.manha && typeof r.config.manha === "object") {
        s.config.manha.gifsOffline = !!r.config.manha.gifsOffline;
      }
      if (r.config.cozinha && typeof r.config.cozinha === "object") {
        if (typeof r.config.cozinha.beterrabaPronta === "boolean") {
          s.config.cozinha.beterrabaPronta = r.config.cozinha.beterrabaPronta;
        }
        var ut = r.config.cozinha.ultimaTemp;
        if (ut && typeof ut === "object") {
          var tc = parseNum(ut.c);
          if (tc != null && tc >= -10 && tc <= 30 && isValidIso(ut.data)) {
            s.config.cozinha.ultimaTemp = { c: round1(tc), data: ut.data };
          }
        }
      }
      s.config.habitosCustom = Array.isArray(r.config.habitosCustom) ? r.config.habitosCustom.filter(function (h) {
        return h && typeof h.id === "string" && typeof h.nome === "string" && h.nome.trim();
      }) : [];
      s.config.habitosOcultos = Array.isArray(r.config.habitosOcultos) ? r.config.habitosOcultos.filter(function (x) { return typeof x === "string"; }) : [];
      s.config.habitosOrdem = Array.isArray(r.config.habitosOrdem) ? r.config.habitosOrdem.filter(function (x) { return typeof x === "string"; }) : [];
      s.config.ultimaAba = TABS.indexOf(r.config.ultimaAba) > -1 ? r.config.ultimaAba : "hoje";
    }
    if (r.dias && typeof r.dias === "object") {
      Object.keys(r.dias).forEach(function (iso) {
        if (isValidIso(iso)) s.dias[iso] = sanitizeDia(r.dias[iso]);
      });
    }
    if (r.semanas && typeof r.semanas === "object") {
      Object.keys(r.semanas).forEach(function (wk) {
        if (!/^\d{4}-W\d{2}$/.test(wk)) return;
        var rawWk = r.semanas[wk];
        if (!rawWk || typeof rawWk !== "object") return;
        var rawDias = Array.isArray(rawWk.dias) ? rawWk.dias : [];
        var normDias = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
          var item = rawDias[i] && typeof rawDias[i] === "object" ? rawDias[i] : {};
          return {
            manha: typeof item.manha === "string" ? item.manha.slice(0, 200) : null,
            musculacao: typeof item.musculacao === "string" ? item.musculacao.slice(0, 200) : null,
            sentir: typeof item.sentir === "string" ? item.sentir.slice(0, 200) : ""
          };
        });
        var comp = {};
        if (rawWk.compras && typeof rawWk.compras === "object") {
          Object.keys(rawWk.compras).forEach(function (ck) {
            if (ck === "__proto__" || ck === "constructor" || ck === "prototype") return;
            if (typeof rawWk.compras[ck] === "boolean") comp[ck] = rawWk.compras[ck];
          });
        }
        s.semanas[wk] = {
          inicio: isValidIso(rawWk.inicio) ? rawWk.inicio : mondayOfIsoWeek(wk),
          dias: normDias,
          compras: comp
        };
      });
    }
    s.exPessoais = Array.isArray(r.exPessoais) ? r.exPessoais.filter(function (e) {
      return e && typeof e.id === "string" && typeof e.nome === "string" && e.nome.trim();
    }).map(function (e) {
      return {
        id: e.id,
        nome: e.nome.trim(),
        grupo: safeGroup(e.grupo),
        sec: Array.isArray(e.sec) ? e.sec.map(safeGroup).filter(Boolean) : [],
        eq: safeEquip(e.eq),
        joelho: !!e.joelho,
        dica: typeof e.dica === "string" ? e.dica : "",
        descanso: e.descanso != null && isFinite(+e.descanso) ? clamp(+e.descanso, 0, 600) : null,
        revisar: !!e.revisar,
        criadoEm: +e.criadoEm || Date.now()
      };
    }) : [];
    var cleanOverrides = {};
    if (r.exOverrides && typeof r.exOverrides === "object") {
      Object.keys(r.exOverrides).forEach(function (k) {
        if (k === "__proto__" || k === "constructor" || k === "prototype") return;
        var ov = r.exOverrides[k];
        if (ov && typeof ov === "object") cleanOverrides[k] = ov;
      });
    }
    s.exOverrides = cleanOverrides;
    s.rotinas = Array.isArray(r.rotinas) ? r.rotinas.filter(function (rt) {
      return rt && typeof rt.nome === "string";
    }).map(function (rt) {
      return {
        id: rt.id || uid("r_"),
        nome: rt.nome.trim(),
        criadoEm: +rt.criadoEm || Date.now(),
        atualizadoEm: +rt.atualizadoEm || Date.now(),
        exercicios: Array.isArray(rt.exercicios) ? rt.exercicios.filter(function (ex) {
          return ex && typeof ex === "object";
        }).map(function (ex) {
          return {
            exId: String(ex.exId || ""),
            series: clamp(Math.round(+ex.series || 3), 1, 20),
            descanso: ex.descanso != null && isFinite(+ex.descanso) ? clamp(+ex.descanso, 0, 600) : null,
            nota: typeof ex.nota === "string" ? ex.nota : ""
          };
        }) : []
      };
    }) : [];
    s.sessoes = Array.isArray(r.sessoes) ? r.sessoes.filter(function (ss) {
      return ss && typeof ss === "object";
    }).map(function (ss) {
      var obj = {
        id: ss.id || uid("s_"),
        data: isValidIso(ss.data) ? ss.data : today(),
        inicio: +ss.inicio || Date.now(),
        fim: +ss.fim || (+ss.inicio || Date.now()),
        rotinaId: typeof ss.rotinaId === "string" ? ss.rotinaId : null,
        rotina: typeof ss.rotina === "string" ? ss.rotina : "Treino",
        exercicios: Array.isArray(ss.exercicios) ? ss.exercicios.filter(function (ex) {
          return ex && typeof ex === "object";
        }).map(function (ex) {
          return {
            exId: String(ex.exId || ""),
            nome: String(ex.nome || "Exercício"),
            grupo: safeGroup(ex.grupo),
            sec: Array.isArray(ex.sec) ? ex.sec.map(safeGroup).filter(Boolean) : [],
            joelho: !!ex.joelho,
            nota: typeof ex.nota === "string" ? ex.nota : "",
            rpeOn: !!ex.rpeOn,
            sets: Array.isArray(ex.sets) ? ex.sets.filter(function (st) {
              return st && typeof st === "object";
            }).map(sanitizeSet) : []
          };
        }) : [],
        prs: Array.isArray(ss.prs) ? ss.prs : [],
        nota: typeof ss.nota === "string" ? ss.nota : "",
        origem: ss.origem === "v1" ? "v1" : "v2"
      };
      return withDerivedSession(obj);
    }) : [];
    if (r.ativo && typeof r.ativo === "object" && Array.isArray(r.ativo.exercicios)) {
      s.ativo = {
        id: r.ativo.id || uid("a_"),
        inicio: +r.ativo.inicio || Date.now(),
        data: isValidIso(r.ativo.data) ? r.ativo.data : today(),
        rotinaId: typeof r.ativo.rotinaId === "string" ? r.ativo.rotinaId : null,
        rotina: typeof r.ativo.rotina === "string" ? r.ativo.rotina : "Treino livre",
        minimizado: !!r.ativo.minimizado,
        exercicios: r.ativo.exercicios.filter(function (ex) {
          return ex && typeof ex === "object";
        }).map(function (ex) {
          return {
            exId: String(ex.exId || ""),
            nome: String(ex.nome || "Exercício"),
            grupo: safeGroup(ex.grupo),
            sec: Array.isArray(ex.sec) ? ex.sec.map(safeGroup).filter(Boolean) : [],
            joelho: !!ex.joelho,
            nota: typeof ex.nota === "string" ? ex.nota : "",
            rpeOn: !!ex.rpeOn,
            descanso: ex.descanso != null && isFinite(+ex.descanso) ? clamp(+ex.descanso, 0, 600) : 90,
            sets: Array.isArray(ex.sets) ? ex.sets.filter(function (st) {
              return st && typeof st === "object";
            }).map(function (st) {
              return {
                tipo: (st.tipo === "W" || st.tipo === "D" || st.tipo === "F" || st.tipo === "N") ? st.tipo : "N",
                kg: st.kg != null && st.kg !== "" ? String(st.kg) : "",
                reps: st.reps != null && st.reps !== "" ? String(st.reps) : "",
                rpe: st.rpe != null ? parseNum(st.rpe) : null,
                done: !!st.done,
                pr: !!st.pr,
                prTipo: typeof st.prTipo === "string" ? st.prTipo : ""
              };
            }) : []
          };
        }),
        rest: r.ativo.rest && typeof r.ativo.rest === "object" ? {
          fim: +r.ativo.rest.fim || 0,
          total: +r.ativo.rest.total || 90,
          exIdx: +r.ativo.rest.exIdx || 0
        } : { fim: 0, total: 90, exIdx: 0 }
      };
    }
    s.alimentos = Array.isArray(r.alimentos) ? r.alimentos.filter(function (f) {
      return f && typeof f === "object" && typeof f.id === "string" && f.id &&
        f.id !== "__proto__" && f.id !== "constructor" && f.id !== "prototype" && f.nome;
    }).map(function (f) {
      var copy = Object.assign({}, f);
      if (f.per100 && typeof f.per100 === "object") {
        var cleanP = {};
        Object.keys(f.per100).forEach(function (pk) {
          if (pk === "__proto__" || pk === "constructor" || pk === "prototype") return;
          if (f.per100[pk] && typeof f.per100[pk] === "object") cleanP[pk] = f.per100[pk];
        });
        copy.per100 = cleanP;
      }
      return copy;
    }) : [];
    s.despensa = Array.isArray(r.despensa) ? r.despensa.filter(function (x) { return x && typeof x === "object" && x.id && x.item; }).map(function (x) {
      var loc = x.local === "armario" || x.local === "congelador" ? x.local : "frigobar";
      return {
        id: String(x.id),
        item: String(x.item),
        foodId: typeof x.foodId === "string" ? x.foodId : "",
        estado: typeof x.estado === "string" ? x.estado : "cozido",
        qtd: Math.max(0.5, parseNum(x.qtd) || 1),
        unidade: typeof x.unidade === "string" && x.unidade.trim() ? x.unidade.trim() : "porções",
        local: loc,
        preparo: isValidIso(x.preparo) ? x.preparo : null,
        compra: isValidIso(x.compra) ? x.compra : null,
        usarAte: isValidIso(x.usarAte) ? x.usarAte : null
      };
    }) : [];
    s.compras = Array.isArray(r.compras) ? r.compras.filter(function (x) { return x && typeof x === "object" && x.id && x.item; }).map(function (x) {
      var val = parseNum(x.valorMXN);
      var por = parseNum(x.porcoes);
      return {
        id: String(x.id),
        data: isValidIso(x.data) ? x.data : today(),
        loja: typeof x.loja === "string" ? x.loja : "",
        reciboId: typeof x.reciboId === "string" ? x.reciboId : "",
        item: String(x.item),
        qtd: parseNum(x.qtd),
        unidade: typeof x.unidade === "string" ? x.unidade : "",
        valorMXN: val != null && val >= 0 ? round2(val) : null,
        porcoes: por != null && por > 0 ? Math.round(por) : null
      };
    }) : [];
    s.preparos = Array.isArray(r.preparos) ? r.preparos.filter(function (p) { return p && typeof p === "object"; }) : [];
    return s;
  }

  function migrateV1(v1) {
    var s = emptyV2();
    s.meta.migradoDe = KEY_V1;
    s.meta.migradoEm = Date.now();
    s.config.descansoPadrao = clamp(+v1.descanso || 90, 15, 600);

    Object.keys(v1.dias || {}).forEach(function (iso) {
      if (!isValidIso(iso)) return;
      var d = v1.dias[iso] || {};
      s.dias[iso] = sanitizeDia({
        agenda: d.agenda || [],
        habitos: d.habitos || {},
        checkin: d.checkin || {},
        entrega: "",
        dieta: null
      });
    });

    var pessoalByNorm = {};
    function exIdFor(nome) {
      var clean = String(nome || "Exercício").trim() || "Exercício";
      var k = norm(clean);
      var hit = LIB_BY_NORM[k] || pessoalByNorm[k];
      if (hit) return hit.id;
      var ex = {
        id: "u_" + uid(),
        nome: clean,
        grupo: null,
        sec: [],
        eq: "peso_corporal",
        joelho: false,
        dica: "",
        descanso: null,
        revisar: true,
        criadoEm: Date.now()
      };
      s.exPessoais.push(ex);
      pessoalByNorm[k] = ex;
      return ex.id;
    }

    function metaForId(id) {
      if (LIB_BY_ID[id]) return LIB_BY_ID[id];
      for (var i = 0; i < s.exPessoais.length; i++) {
        if (s.exPessoais[i].id === id) return s.exPessoais[i];
      }
      return { id: id, nome: "Exercício", grupo: null, sec: [], eq: "peso_corporal", joelho: false, dica: "", descanso: null };
    }

    s.rotinas = (Array.isArray(v1.rotinas) ? v1.rotinas : []).filter(function (r) {
      return r && typeof r === "object";
    }).map(function (r) {
      return {
        id: r.id || uid("r_"),
        nome: String(r.nome || "Rotina").trim(),
        criadoEm: Date.now(),
        atualizadoEm: Date.now(),
        exercicios: (Array.isArray(r.exercicios) ? r.exercicios : []).filter(Boolean).map(function (n) {
          var exName = typeof n === "string" ? n : (n && n.nome ? n.nome : "");
          return { exId: exIdFor(exName), series: 3, descanso: null, nota: "" };
        })
      };
    });

    s.sessoes = (Array.isArray(v1.sessoes) ? v1.sessoes : []).filter(function (ss) {
      return ss && typeof ss === "object";
    }).map(function (ss) {
      var exs = (Array.isArray(ss.exercicios) ? ss.exercicios : []).filter(function (e) {
        return e && typeof e === "object";
      }).map(function (e) {
        var id = exIdFor(e.nome);
        var meta = metaForId(id);
        return {
          exId: id,
          nome: String(e.nome || meta.nome),
          grupo: meta.grupo || null,
          sec: Array.isArray(meta.sec) ? meta.sec.slice() : [],
          joelho: !!e.joelho,
          nota: "",
          rpeOn: false,
          sets: (Array.isArray(e.sets) ? e.sets : []).filter(function (x) {
            return x && typeof x === "object";
          }).map(function (x) {
            return { tipo: "N", kg: parseNum(x.kg), reps: parseNum(x.reps), rpe: null };
          })
        };
      });
      return withDerivedSession({
        id: ss.id || uid("s_"),
        data: isValidIso(ss.data) ? ss.data : today(),
        inicio: +ss.inicio || Date.now(),
        fim: +ss.fim || (+ss.inicio || Date.now()),
        rotinaId: null,
        rotina: String(ss.rotina || "Treino"),
        exercicios: exs,
        prs: [],
        nota: "",
        origem: "v1"
      });
    });

    if (v1.ativo && typeof v1.ativo === "object" && Array.isArray(v1.ativo.exercicios)) {
      s.ativo = {
        id: uid("a_"),
        inicio: +v1.ativo.inicio || Date.now(),
        data: isValidIso(v1.ativo.data) ? v1.ativo.data : today(),
        rotinaId: null,
        rotina: String(v1.ativo.rotina || "Treino livre"),
        minimizado: false,
        exercicios: v1.ativo.exercicios.filter(function (e) {
          return e && typeof e === "object";
        }).map(function (e) {
          var id = exIdFor(e.nome);
          var meta = metaForId(id);
          return {
            exId: id,
            nome: String(e.nome || meta.nome),
            grupo: meta.grupo || null,
            sec: Array.isArray(meta.sec) ? meta.sec.slice() : [],
            joelho: !!e.joelho,
            nota: "",
            rpeOn: false,
            descanso: s.config.descansoPadrao,
            sets: (Array.isArray(e.sets) ? e.sets : []).filter(function (x) {
              return x && typeof x === "object";
            }).map(function (x) {
              return {
                tipo: "N",
                kg: x.kg != null ? String(x.kg) : "",
                reps: x.reps != null ? String(x.reps) : "",
                rpe: null,
                done: !!x.done,
                pr: false,
                prTipo: ""
              };
            })
          };
        }),
        rest: { fim: 0, total: s.config.descansoPadrao, exIdx: 0 }
      };
    }

    return s;
  }

  function readJSON(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  function load() {
    var v2 = readJSON(KEY_V2);
    if (v2 && v2.meta && v2.meta.schema === 2) {
      try { return normalizeV2(v2); } catch (e) {}
    }
    var v1 = readJSON(KEY_V1);
    if (v1 && v1.dias && typeof v1.dias === "object") {
      try {
        A.justMigrated = true;
        var migrated = migrateV1(v1);
        saveRaw(migrated);
        return migrated;
      } catch (e) {}
    }
    var fresh = emptyV2();
    saveRaw(fresh);
    return fresh;
  }

  function saveRaw(state) {
    try {
      localStorage.setItem(KEY_V2, JSON.stringify(state));
      return true;
    } catch (e) {
      if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
        toast("Espaço cheio: exporte um backup", "Abrir Backup", function () { navigate("#checkin"); });
      } else {
        toast("Não consegui salvar neste aparelho");
      }
      return false;
    }
  }

  var saveTimer = null;
  A.S = load();
  A.save = function () { clearTimeout(saveTimer); saveTimer = null; return saveRaw(A.S); };
  A.saveDebounced = function () {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; saveRaw(A.S); }, 250);
  };
  if (root && typeof root.addEventListener === "function") {
    root.addEventListener("pagehide", function () { if (saveTimer) A.save(); });
  }
  A.migrateV1 = migrateV1;
  A.normalizeV2 = normalizeV2;
  A.sanitizeDia = sanitizeDia;
  A.emptyManha = emptyManha;

  // ---------- dia & metas ----------
  function dia(iso) {
    iso = isValidIso(iso) ? iso : today();
    if (!A.S.dias[iso]) {
      A.S.dias[iso] = { agenda: [], habitos: {}, checkin: {}, entrega: "", dieta: null, manha: null };
    }
    return A.S.dias[iso];
  }
  function ensureDiaDieta(iso) {
    var d = dia(iso);
    if (!d.dieta) {
      d.dieta = {
        modo: A.S.config.dieta.modoPadrao === "3" ? "3" : "4",
        whey: !!A.S.config.dieta.whey,
        refeicoes: {},
        extras: [],
        agua: { ml: 0, log: [] },
        livre: null
      };
    }
    if (!d.dieta.refeicoes) d.dieta.refeicoes = {};
    if (!Array.isArray(d.dieta.extras)) d.dieta.extras = [];
    if (!d.dieta.agua) d.dieta.agua = { ml: 0, log: [] };
    if (!Array.isArray(d.dieta.agua.log)) d.dieta.agua.log = [];
    return d.dieta;
  }
  function ensureDiaManha(iso) {
    var d = dia(iso);
    if (!d.manha || typeof d.manha !== "object") {
      d.manha = emptyManha();
    }
    return d.manha;
  }
  function ensureSemana(isoOrKey) {
    var key = /^\d{4}-W\d{2}$/.test(String(isoOrKey || "")) ? isoOrKey : isoWeekKey(isoOrKey || today());
    if (!A.S.semanas || typeof A.S.semanas !== "object") A.S.semanas = {};
    if (!A.S.semanas[key]) {
      A.S.semanas[key] = {
        inicio: mondayOfIsoWeek(key),
        dias: [0, 1, 2, 3, 4, 5, 6].map(function () { return { manha: null, musculacao: null, sentir: "" }; }),
        compras: {}
      };
    }
    var wk = A.S.semanas[key];
    if (!isValidIso(wk.inicio)) wk.inicio = mondayOfIsoWeek(key);
    if (!Array.isArray(wk.dias) || wk.dias.length !== 7) {
      wk.dias = [0, 1, 2, 3, 4, 5, 6].map(function (i) {
        var cur = Array.isArray(wk.dias) && wk.dias[i] ? wk.dias[i] : {};
        return { manha: typeof cur.manha === "string" ? cur.manha : null, musculacao: typeof cur.musculacao === "string" ? cur.musculacao : null, sentir: typeof cur.sentir === "string" ? cur.sentir : "" };
      });
    }
    if (!wk.compras || typeof wk.compras !== "object") wk.compras = {};
    return { key: key, data: wk };
  }
  function dayWhey(iso) {
    var d = A.S.dias[iso || today()];
    if (d && d.dieta && typeof d.dieta.whey === "boolean") return d.dieta.whey;
    return !!(A.S.config && A.S.config.dieta && A.S.config.dieta.whey);
  }
  A.ensureDiaManha = ensureDiaManha;
  A.ensureSemana = ensureSemana;
  A.dayWhey = dayWhey;
  function getMetas() {
    var dm = D().metas;
    var base = {
      kcal: parseNum(dm.kcal) || DEFAULT_METAS.kcal,
      p: parseNum(dm.p) || DEFAULT_METAS.p,
      c: parseNum(dm.c) || DEFAULT_METAS.c,
      g: parseNum(dm.g) || DEFAULT_METAS.g,
      agua: parseNum(dm.agua) || A.DIET_DATA().aguaMeta || DEFAULT_METAS.agua,
      treinosSemana: parseNum(dm.treinosSemana) || DEFAULT_METAS.treinosSemana,
      treinosMax: parseNum(dm.treinosMax) || DEFAULT_METAS.treinosMax
    };
    var cm = A.S.config.metas;
    var out = {
      kcal: cm && cm.kcal ? cm.kcal : base.kcal,
      p: cm && cm.p ? cm.p : base.p,
      c: cm && cm.c ? cm.c : base.c,
      g: cm && cm.g ? cm.g : base.g,
      agua: cm && cm.agua ? cm.agua : (A.S.config.dieta.aguaMeta || base.agua),
      treinosSemana: base.treinosSemana,
      treinosMax: base.treinosMax,
      base: base,
      overridden: {
        kcal: !!(cm && cm.kcal && cm.kcal !== base.kcal),
        p: !!(cm && cm.p && cm.p !== base.p),
        c: !!(cm && cm.c && cm.c !== base.c),
        g: !!(cm && cm.g && cm.g !== base.g),
        agua: !!(cm && cm.agua ? cm.agua !== base.agua : (A.S.config.dieta.aguaMeta && A.S.config.dieta.aguaMeta !== base.agua))
      }
    };
    return out;
  }
  A.dia = dia;
  A.ensureDiaDieta = ensureDiaDieta;
  A.getMetas = getMetas;

  // ---------- catálogo de exercícios ----------
  function ensureBaseExercises() {
    var base = D().exerciciosBase || [];
    var extra = [];
    base.forEach(function (nome) {
      var k = norm(nome);
      if (LIB_BY_NORM[k]) return;
      var found = A.S.exPessoais.some(function (p) { return norm(p.nome) === k; });
      if (!found) extra.push({ id: "b_" + k.replace(/[^a-z0-9]+/g, "_"), nome: nome, grupo: null, sec: [], eq: "peso_corporal", joelho: false, dica: "", descanso: null, revisar: true, isBase: true });
    });
    return extra;
  }
  function allExercises() {
    var ov = A.S.exOverrides || {};
    var out = LIB.map(function (ex) {
      var o = ov[ex.id];
      return {
        id: ex.id, nome: ex.nome, grupo: ex.grupo, sec: ex.sec || [], eq: ex.eq,
        joelho: o && o.joelho !== undefined ? !!o.joelho : !!ex.joelho,
        dica: ex.dica || "",
        nota: o && o.nota ? o.nota : "",
        descanso: o && o.descanso != null ? o.descanso : null,
        pessoal: false,
        revisar: false
      };
    });
    ensureBaseExercises().forEach(function (ex) { out.push(Object.assign({ pessoal: false }, ex)); });
    A.S.exPessoais.forEach(function (ex) {
      out.push(Object.assign({ pessoal: true, nota: ex.dica || "" }, ex));
    });
    return out;
  }
  function exById(id) {
    var list = allExercises();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function exByName(nome) {
    var k = norm(nome);
    if (LIB_BY_NORM[k]) return exById(LIB_BY_NORM[k].id);
    var all = allExercises();
    for (var i = 0; i < all.length; i++) if (norm(all[i].nome) === k) return all[i];
    return null;
  }
  function exDefaultRest(ex, routineRest) {
    if (routineRest != null && isFinite(+routineRest)) return +routineRest;
    if (ex && ex.descanso != null && isFinite(+ex.descanso)) return +ex.descanso;
    var gr = root.RITMO_GROUP_REST || {};
    if (ex && ex.grupo && gr[ex.grupo] !== undefined) return gr[ex.grupo];
    return A.S.config.descansoPadrao || 90;
  }
  function smartRestSec(baseRest, tipo) {
    var b = +baseRest || 0;
    if (tipo === "D") return 0;
    if (b <= 0) return 0;
    if (tipo === "W") return Math.max(30, Math.round(b * 0.5));
    if (tipo === "F") return b + 30;
    return b;
  }
  function e1rm(kg, reps) {
    kg = parseNum(kg) || 0;
    reps = parseNum(reps) || 0;
    if (kg <= 0 || reps < 1 || reps > 12) return null;
    return round1(kg * (1 + reps / 30));
  }
  function calcHistory(exId, excludeSessionId) {
    var h = {
      e1rm: 0, e1rmSet: null, e1rmData: "",
      maxKg: 0, maxKgSet: null, maxKgData: "",
      bestVol: 0, bestVolData: "",
      maxReps: 0, maxRepsSet: null, maxRepsData: "",
      sessions: []
    };
    A.S.sessoes.forEach(function (ss) {
      if (excludeSessionId && ss.id === excludeSessionId) return;
      var ex = (ss.exercicios || []).filter(function (e) { return e.exId === exId; })[0];
      if (!ex) return;
      var sVol = 0, sMaxKg = 0, sE1rm = 0, sMaxReps = 0, validSets = [];
      (ex.sets || []).forEach(function (st) {
        if (st.tipo === "W") return;
        validSets.push(st);
        var kg = parseNum(st.kg) || 0;
        var reps = parseNum(st.reps) || 0;
        if (kg > 0 && reps > 0) {
          sVol += kg * reps;
          if (kg > sMaxKg) sMaxKg = kg;
          if (kg > h.maxKg) { h.maxKg = kg; h.maxKgSet = st; h.maxKgData = ss.data; }
          var rm = e1rm(kg, reps);
          if (rm != null && rm > sE1rm) sE1rm = rm;
          if (rm != null && rm > h.e1rm) { h.e1rm = rm; h.e1rmSet = st; h.e1rmData = ss.data; }
        } else if (reps > 0) {
          if (reps > sMaxReps) sMaxReps = reps;
          if (reps > h.maxReps) { h.maxReps = reps; h.maxRepsSet = st; h.maxRepsData = ss.data; }
        }
      });
      if (sVol > h.bestVol) { h.bestVol = round1(sVol); h.bestVolData = ss.data; }
      if (ex.sets && ex.sets.length) {
        h.sessions.push({
          id: ss.id, data: ss.data, rotina: ss.rotina, sets: ex.sets,
          validSets: validSets, vol: round1(sVol), maxKg: sMaxKg, e1rm: sE1rm, maxReps: sMaxReps
        });
      }
    });
    h.sessions.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
    return h;
  }
  function checkSetPR(exId, st, excludeSessionId) {
    if (!st || st.tipo === "W") return null;
    var kg = parseNum(st.kg) || 0;
    var reps = parseNum(st.reps) || 0;
    if (reps <= 0) return null;
    var hist = calcHistory(exId, excludeSessionId);
    if (kg > 0) {
      if (hist.e1rm === 0 && hist.maxKg === 0) return null; // primeira vez não explode falso PR? Spec: comparar com histórico
      var rm = e1rm(kg, reps);
      if (rm != null && hist.e1rm > 0 && rm > hist.e1rm) return { tipo: "1RM", label: "PR 1RM", valor: rm };
      if (hist.maxKg > 0 && kg > hist.maxKg) return { tipo: "Carga", label: "PR Carga", valor: kg };
    } else {
      if (hist.maxReps > 0 && reps > hist.maxReps) return { tipo: "Reps", label: "PR Reps", valor: reps };
    }
    return null;
  }
  function lastSetsForEx(exId, rotinaId) {
    var fallback = [];
    for (var i = A.S.sessoes.length - 1; i >= 0; i--) {
      var ss = A.S.sessoes[i];
      var ex = (ss.exercicios || []).filter(function (e) { return e.exId === exId; })[0];
      if (ex && ex.sets && ex.sets.length) {
        if (rotinaId && ss.rotinaId === rotinaId) return ex.sets;
        if (!fallback.length) fallback = ex.sets;
      }
    }
    return fallback;
  }
  function weekTrainings() {
    var t = today(), mon = weekStart(t), days = [];
    A.S.sessoes.forEach(function (ss) {
      var k = diffDays(mon, ss.data);
      if (k >= 0 && k < 7 && days.indexOf(k) < 0) days.push(k);
    });
    return { days: days, count: days.length, trainedToday: days.indexOf(dow(t)) > -1 };
  }
  function heatFromSessionList(sessoes) {
    var list = [];
    sessoes.forEach(function (ss) {
      (ss.exercicios || []).forEach(function (ex) {
        var meta = exById(ex.exId) || ex;
        var g = meta.grupo;
        if (!g) return;
        var count = (ex.sets || []).filter(function (st) { return st.tipo !== "W" && (st.done === undefined || st.done); }).length;
        if (count > 0) list.push({ grupo: g, secundarios: meta.sec || [], series: count });
      });
    });
    return root.RITMO_SVG.heatFromExercises(list);
  }
  function weekHeat() {
    var mon = weekStart(today());
    var sessoes = A.S.sessoes.filter(function (ss) { var k = diffDays(mon, ss.data); return k >= 0 && k < 7; });
    return heatFromSessionList(sessoes);
  }
  function lastKneeCheckin() {
    var keys = Object.keys(A.S.dias).sort().reverse();
    for (var i = 0; i < keys.length; i++) {
      var c = A.S.dias[keys[i]].checkin;
      if (c && c.joelho >= 1) return { data: keys[i], val: c.joelho };
    }
    return null;
  }
  A.allExercises = allExercises; A.exById = exById; A.exByName = exByName;
  A.exDefaultRest = exDefaultRest; A.smartRestSec = smartRestSec;
  A.e1rm = e1rm; A.calcHistory = calcHistory; A.checkSetPR = checkSetPR;
  A.lastSetsForEx = lastSetsForEx; A.weekTrainings = weekTrainings;
  A.heatFromSessionList = heatFromSessionList; A.weekHeat = weekHeat; A.lastKneeCheckin = lastKneeCheckin;

  // ---------- manhã helpers ----------
  function focoFromExercises(exList) {
    var buckets = { costas: 0, peito: 0, pernas: 0, outro: 0 };
    var count = 0;
    (exList || []).forEach(function (ex) {
      var meta = exById(ex.exId) || ex;
      var g = meta.grupo;
      if (!g) return;
      count++;
      if (g === "costas" || g === "biceps") buckets.costas++;
      else if (g === "peito" || g === "triceps" || g === "ombros") buckets.peito++;
      else if (g === "quadriceps" || g === "posterior" || g === "gluteos" || g === "panturrilha") buckets.pernas++;
      else buckets.outro++;
    });
    if (!count) return null;
    var best = "outro", bestN = -1;
    ["costas", "peito", "pernas", "outro"].forEach(function (k) {
      if (buckets[k] > bestN) { best = k; bestN = buckets[k]; }
    });
    return best;
  }
  function detectFocoManha(iso) {
    iso = isValidIso(iso) ? iso : today();
    if (A.S.ativo && A.S.ativo.data === iso && Array.isArray(A.S.ativo.exercicios) && A.S.ativo.exercicios.length) {
      var f1 = focoFromExercises(A.S.ativo.exercicios);
      if (f1) {
        var dt = new Date(A.S.ativo.inicio || Date.now());
        var hm = parts(dt).hm;
        return { foco: f1, fonte: (A.S.ativo.rotina || "Treino ativo") + " (iniciado " + hm + ")" };
      }
    }
    var sesHoje = (A.S.sessoes || []).filter(function (s) { return s.data === iso; });
    if (sesHoje.length) {
      var last = sesHoje[sesHoje.length - 1];
      var f2 = focoFromExercises(last.exercicios);
      if (f2) return { foco: f2, fonte: (last.rotina || "Treino") + " (hoje)" };
    }
    return { foco: null, fonte: "" };
  }
  function effectiveFocoManha(iso) {
    iso = isValidIso(iso) ? iso : today();
    var m = (A.S.dias[iso] && A.S.dias[iso].manha) || null;
    var det = detectFocoManha(iso);
    if (m && m.focoAuto === false) {
      return { foco: m.foco || null, auto: false, fonte: "" };
    }
    return { foco: det.foco, auto: true, fonte: det.fonte };
  }
  function manhaAutoResumo(iso) {
    iso = isValidIso(iso) ? iso : today();
    var m = A.S.dias[iso] && A.S.dias[iso].manha;
    if (!m) return "";
    var out = [];
    if (m.caminhada && m.caminhada.min > 0) out.push("Caminhada " + m.caminhada.min + " min");
    var mobN = 0;
    if (m.mobilidade && m.mobilidade.feitos) {
      MANHA_MOB_IDS.forEach(function (id) { if (m.mobilidade.feitos[id]) mobN++; });
    }
    if (mobN > 0 || (m.mobilidade && m.mobilidade.timerOk)) out.push("Mobilidade " + mobN + "/5");
    var inclOk = m.inclinacao && ((Array.isArray(m.inclinacao.cadeira) && m.inclinacao.cadeira.some(Boolean)) || m.inclinacao.chao > 0);
    if (inclOk) out.push("Inclinação ✓");
    var sumArr = function (a) { return (a || []).reduce(function (s, v) { return s + (+v || 0); }, 0); };
    if (m.calistenia) {
      var b = sumArr(m.calistenia.barra_fixa);
      var pa = sumArr(m.calistenia.paralelas);
      var jo = sumArr(m.calistenia.elevacao_joelhos_barra);
      if (b > 0) out.push("Barra " + b);
      if (pa > 0) out.push("Paralelas " + pa);
      if (jo > 0) out.push("Joelhos " + jo);
    }
    return out.join(" · ");
  }
  function musculacaoAutoResumo(iso) {
    iso = isValidIso(iso) ? iso : today();
    var out = [];
    (A.S.sessoes || []).forEach(function (s) {
      if (s.data !== iso) return;
      var dur = Math.max(1, Math.round((s.fim - s.inicio) / 60000));
      out.push((s.rotina || "Treino") + " · " + dur + " min");
    });
    if (A.S.ativo && A.S.ativo.data === iso) {
      out.push((A.S.ativo.rotina || "Treino") + " · em andamento");
    }
    return out.join(" + ");
  }
  function markHabitFromManha(habId, iso) {
    iso = isValidIso(iso) ? iso : today();
    var baseList = D().habitos || [];
    var hit = null;
    for (var i = 0; i < baseList.length; i++) {
      if (baseList[i].id === habId) { hit = baseList[i]; break; }
    }
    if (!hit) return false;
    var d = dia(iso);
    if (d.habitos[habId]) return false;
    d.habitos[habId] = true;
    toast("Hábito '" + hit.nome + "' marcado");
    return true;
  }
  A.detectFocoManha = detectFocoManha;
  A.effectiveFocoManha = effectiveFocoManha;
  A.manhaAutoResumo = manhaAutoResumo;
  A.musculacaoAutoResumo = musculacaoAutoResumo;
  A.markHabitFromManha = markHabitFromManha;

  // ---------- dieta ----------
  function rowKcal(r) {
    if (!r) return 0;
    return r.kcal != null ? r.kcal : (4 * (+r.p || 0) + 4 * (+r.c || 0) + 9 * (+r.g_ || 0));
  }
  function allFoods(includeLegado) {
    var w = dayWhey(today());
    var base = (A.DIET_DATA().alimentos || []).filter(function (f) {
      if (!includeLegado && f.legado) return false;
      if (f.whey && !w) return false;
      return true;
    });
    return base.concat(A.S.alimentos || []);
  }
  function foodById(id) {
    var base = A.DIET_DATA().alimentos || [];
    for (var i = 0; i < base.length; i++) if (base[i].id === id) return base[i];
    var cust = A.S.alimentos || [];
    for (var j = 0; j < cust.length; j++) if (cust[j].id === id) return cust[j];
    return null;
  }
  function calcFoodMacros(food, qty, unitMode, estado) {
    if (!food) return { kcal: 0, p: 0, c: 0, g: 0, est: true, gramas: 0 };
    qty = +qty || 0;
    if (unitMode === "un" && food.unidade) {
      var u = food.unidade;
      return {
        kcal: rowKcal(u) * qty,
        p: (+u.p || 0) * qty,
        c: (+u.c || 0) * qty,
        g: (u.g_ != null ? +u.g_ : (+u.g || 0)) * qty,
        est: food.est !== false,
        gramas: (u.g || 0) * qty
      };
    }
    var p100 = food.per100 || {};
    var keys = Object.keys(p100);
    var row = (estado && p100[estado]) || (keys.length ? p100[keys[0]] : null);
    if (row) {
      var factor = qty / 100;
      return {
        kcal: rowKcal(row) * factor,
        p: (+row.p || 0) * factor,
        c: (+row.c || 0) * factor,
        g: (row.g_ != null ? +row.g_ : 0) * factor,
        est: food.est !== false,
        gramas: qty
      };
    }
    if (food.unidade) {
      return calcFoodMacros(food, qty, "un", estado);
    }
    return { kcal: 0, p: 0, c: 0, g: 0, est: true, gramas: qty };
  }
  function findOptionById(opId) {
    if (!opId) return null;
    var dd = A.DIET_DATA();
    var sources = [dd.opcoes || {}, dd.opcoesLegado || {}];
    for (var s = 0; s < sources.length; s++) {
      var grp = sources[s];
      var mIds = Object.keys(grp);
      for (var i = 0; i < mIds.length; i++) {
        var list = grp[mIds[i]] || [];
        for (var j = 0; j < list.length; j++) {
          if (list[j] && list[j].id === opId) return list[j];
        }
      }
    }
    return null;
  }
  function isOfficialOption(opId) {
    if (!opId) return false;
    var grp = A.DIET_DATA().opcoes || {};
    var mIds = Object.keys(grp);
    for (var i = 0; i < mIds.length; i++) {
      var list = grp[mIds[i]] || [];
      for (var j = 0; j < list.length; j++) {
        if (list[j] && list[j].id === opId) return true;
      }
    }
    return false;
  }
  function mealOptions(mealId, modoOpt, wheyOpt) {
    var t = today();
    var dToday = A.S.dias[t] && A.S.dias[t].dieta;
    var modo = modoOpt != null ? String(modoOpt) : (dToday ? dToday.modo : A.S.config.dieta.modoPadrao);
    var whey = wheyOpt != null ? !!wheyOpt : dayWhey(t);
    return ((A.DIET_DATA().opcoes && A.DIET_DATA().opcoes[mealId]) || []).filter(function (o) {
      if (o.modos && o.modos.indexOf(modo) < 0) return false;
      if (o.whey && !whey) return false;
      if (o.semWhey && whey) return false;
      return true;
    });
  }
  function defaultOptionFor(mealId, modoOpt, wheyOpt) {
    var ops = mealOptions(mealId, modoOpt, wheyOpt);
    for (var i = 0; i < ops.length; i++) {
      if (ops[i].oficial && !ops[i].troca) return ops[i];
    }
    return ops[0] || null;
  }
  function optionMacros(op, mult) {
    var tot = { kcal: 0, p: 0, c: 0, g: 0, est: false };
    if (!op || !Array.isArray(op.itens)) return tot;
    var effMult = (op.oficial || op.modos) ? 1 : (mult || 1);
    op.itens.forEach(function (it) {
      var f = foodById(it[0]);
      var m = calcFoodMacros(f, it[1] * effMult, it[2], it[3]);
      tot.kcal += m.kcal; tot.p += m.p; tot.c += m.c; tot.g += m.g;
      if (m.est) tot.est = true;
    });
    return tot;
  }
  function mealMultiplier(mealId, modo, op) {
    if (op && (op.oficial || op.modos)) return 1;
    if (mealId === "aolongo") return 1;
    if (modo !== "3") return 1;
    var dd = A.DIET_DATA();
    var lp = dd.legadoPct;
    if (op && !op.oficial && !op.modos && lp && lp["4"] && lp["3"] && lp["4"][mealId] && lp["3"][mealId] != null) {
      return round2(lp["3"][mealId] / lp["4"][mealId]);
    }
    var m4 = (dd.modos["4"] || []).filter(function (m) { return m.id === mealId; })[0];
    var m3 = (dd.modos["3"] || []).filter(function (m) { return m.id === mealId; })[0];
    if (!m4 || !m3 || !m4.pct) return 1;
    return round2(m3.pct / m4.pct);
  }
  function mealTargets(modo) {
    var metas = getMetas();
    var list = A.DIET_DATA().modos[modo === "3" ? "3" : "4"] || [];
    var out = {};
    ["kcal", "p", "c", "g"].forEach(function (k) {
      var total = metas[k];
      var sum = 0;
      list.forEach(function (m) {
        var v = Math.round(total * m.pct);
        if (!out[m.id]) out[m.id] = {};
        out[m.id][k] = v;
        sum += v;
      });
      var diff = total - sum;
      if (diff !== 0 && out.almoco) out.almoco[k] += diff;
    });
    return out;
  }
  function freeMealUsedInWeek(iso) {
    var mon = weekStart(iso || today());
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i);
      var dd = A.S.dias[d];
      if (dd && dd.dieta && dd.dieta.livre) return { data: d, mealId: dd.dieta.livre };
    }
    return null;
  }
  function dayDietTotals(iso) {
    var d = A.S.dias[iso];
    var wFallback = dayWhey(iso);
    if (!d || !d.dieta) return { kcal: 0, p: 0, c: 0, g: 0, est: false, agua: 0, feitas: [], modo: A.S.config.dieta.modoPadrao, whey: wFallback, missingMeals: [] };
    var dt = d.dieta;
    var modo = dt.modo === "3" ? "3" : "4";
    var dd = A.DIET_DATA();
    var meals = (dd.modos[modo] || []).slice();
    if (dd.aoLongoDoDia) meals.push(dd.aoLongoDoDia);
    var tot = { kcal: 0, p: 0, c: 0, g: 0, est: false, agua: (dt.agua && +dt.agua.ml) || 0, feitas: [], modo: modo, whey: wFallback, missingMeals: [] };
    meals.forEach(function (m) {
      var r = dt.refeicoes && dt.refeicoes[m.id];
      if (!r || !r.feita) return;
      tot.feitas.push(m.nome.toLowerCase());
      if (r.livre) {
        if (r.kcalEst && +r.kcalEst > 0) { tot.kcal += +r.kcalEst; tot.est = true; }
        return;
      }
      if (r.macros && typeof r.macros === "object") {
        tot.kcal += +r.macros.kcal || 0;
        tot.p += +r.macros.p || 0;
        tot.c += +r.macros.c || 0;
        tot.g += +r.macros.g || 0;
        if (r.macros.est) tot.est = true;
        return;
      }
      var op = r.opcaoId ? findOptionById(r.opcaoId) : null;
      if (!op) {
        tot.missingMeals.push(m.id);
        return;
      }
      var mult = mealMultiplier(m.id, modo, op);
      var mm = optionMacros(op, mult);
      if (!op.oficial && !op.modos) {
        tot.kcal += Math.round(mm.kcal);
        tot.p += Math.round(mm.p);
        tot.c += Math.round(mm.c);
        tot.g += Math.round(mm.g);
      } else {
        tot.kcal += mm.kcal;
        tot.p += mm.p;
        tot.c += mm.c;
        tot.g += mm.g;
      }
      if (mm.est) tot.est = true;
    });
    (dt.extras || []).forEach(function (ex) {
      tot.kcal += +ex.kcal || 0;
      tot.p += +ex.p || 0;
      tot.c += +ex.c || 0;
      tot.g += +ex.g || 0;
      if (ex.est) tot.est = true;
    });
    tot.kcal = Math.round(tot.kcal);
    tot.p = Math.round(tot.p);
    tot.c = Math.round(tot.c);
    tot.g = Math.round(tot.g);
    return tot;
  }
  function pantryShelfLifeDays(itemName) {
    var s = norm(itemName);
    if (!s) return null;
    if (/(sobra|pote|cozid|pront|preparad|assad|grelhad|refogad)/.test(s)) return 3;
    if (/(frango|pechuga|pollo|moida|molida)/.test(s)) return 1;
    if (/(bife|bistec|alcatra|carne|res|file|contrafile|patinho)/.test(s)) return 3;
    return null;
  }
  A.rowKcal = rowKcal; A.allFoods = allFoods; A.foodById = foodById; A.calcFoodMacros = calcFoodMacros;
  A.findOptionById = findOptionById; A.isOfficialOption = isOfficialOption; A.defaultOptionFor = defaultOptionFor;
  A.mealOptions = mealOptions; A.optionMacros = optionMacros; A.mealMultiplier = mealMultiplier;
  A.mealTargets = mealTargets; A.freeMealUsedInWeek = freeMealUsedInWeek; A.dayDietTotals = dayDietTotals;
  A.pantryShelfLifeDays = pantryShelfLifeDays;

  // ---------- hábitos ----------
  function allHabits(includeHidden) {
    var base = D().habitos.map(function (h) {
      return { id: h.id, nome: h.nome, dias: [0, 1, 2, 3, 4, 5, 6], icone: "check", custom: false };
    });
    var cust = (A.S.config.habitosCustom || []).map(function (h) {
      return {
        id: h.id, nome: h.nome,
        dias: Array.isArray(h.dias) && h.dias.length ? h.dias : [0, 1, 2, 3, 4, 5, 6],
        icone: h.icone || "check",
        custom: true
      };
    });
    var hidden = A.S.config.habitosOcultos || [];
    var merged = base.concat(cust).map(function (h) {
      h.oculto = hidden.indexOf(h.id) > -1;
      return h;
    });
    var order = A.S.config.habitosOrdem || [];
    if (order.length) {
      merged.sort(function (a, b) {
        var ia = order.indexOf(a.id), ib = order.indexOf(b.id);
        if (ia < 0 && ib < 0) return 0;
        if (ia < 0) return 1;
        if (ib < 0) return -1;
        return ia - ib;
      });
    }
    return includeHidden ? merged : merged.filter(function (h) { return !h.oculto; });
  }
  function habitDueOn(h, iso) {
    var wd = dow(iso);
    return !h.dias || !h.dias.length || h.dias.indexOf(wd) > -1;
  }
  function habitStreak(h) {
    var id = typeof h === "string" ? h : h.id;
    var obj = typeof h === "string" ? allHabits(true).filter(function (x) { return x.id === id; })[0] : h;
    var d = today(), n = 0;
    if (!(A.S.dias[d] && A.S.dias[d].habitos[id])) d = addDays(d, -1);
    for (var guard = 0; guard < 366; guard++) {
      if (obj && !habitDueOn(obj, d)) { d = addDays(d, -1); continue; }
      if (A.S.dias[d] && A.S.dias[d].habitos[id]) { n++; d = addDays(d, -1); }
      else break;
    }
    return n;
  }
  A.allHabits = allHabits; A.habitDueOn = habitDueOn; A.habitStreak = habitStreak;

  // ---------- resumo & compartilhamento ----------
  function summaryText() {
    var t = today(), dd = dia(t), d = D(), c = dd.checkin, L = ["RITMO • resumo de " + fmtShortDM(t)];
    if (t === d.data) {
      var feitos = dd.agenda.map(function (i) { return d.agenda[i] ? d.agenda[i][2] : null; }).filter(Boolean);
      L.push("Agenda feita: " + (feitos.length ? feitos.join(", ") : "nada marcado"));
    }
    var manhaTxt = manhaAutoResumo(t);
    if (manhaTxt) L.push("Manhã: " + manhaTxt);
    var hab = allHabits(false).filter(function (h) { return dd.habitos[h.id]; }).map(function (h) { return h.nome; });
    L.push("Hábitos: " + (hab.length ? hab.join(", ") : "nenhum marcado"));
    var ses = A.S.sessoes.filter(function (s) { return s.data === t; });
    ses.forEach(function (s) {
      var dur = Math.max(1, Math.round((s.fim - s.inicio) / 60000));
      L.push("Treino: " + s.rotina + " (" + dur + " min) · " + fmtNum(s.volume || 0, 0) + " kg" + (s.prs && s.prs.length ? " · " + s.prs.length + (s.prs.length === 1 ? " PR" : " PRs") : ""));
      (s.exercicios || []).forEach(function (e) {
        var stTxt = (e.sets || []).map(function (x) {
          var sfx = x.tipo && x.tipo !== "N" ? " (" + x.tipo + ")" : "";
          return ((x.kg > 0 ? fmtKg(x.kg) + "kg×" : "") + (x.reps || 0)) + sfx;
        }).join(", ");
        L.push("- " + e.nome + ": " + (stTxt || "sem séries") + (e.joelho ? " (joelho incomodou)" : ""));
      });
    });
    if (!ses.length) L.push("Treino: não registrado hoje");
    var metas = getMetas(), dt = dayDietTotals(t), freeW = freeMealUsedInWeek(t);
    var wheyLbl = dt.whey ? "com whey" : "sem whey";
    L.push("Dieta (modo " + dt.modo + ", " + wheyLbl + "): " + (dt.est ? "~" : "") + fmtNum(dt.kcal, 0) + "/" + fmtNum(metas.kcal, 0) + " kcal · P " + (dt.est ? "~" : "") + dt.p + "/" + metas.p + " g · C " + (dt.est ? "~" : "") + dt.c + "/" + metas.c + " g · G " + (dt.est ? "~" : "") + dt.g + "/" + metas.g + " g · água " + fmtL(dt.agua) + "/" + fmtL(metas.agua));
    L.push("Refeições feitas: " + (dt.feitas.length ? dt.feitas.join(", ") : "nenhuma") + " · Refeição livre: " + (freeW ? "usada em " + fmtShortDM(freeW.data) : "não usada nesta semana"));
    ESCALAS.forEach(function (e) { if (c[e[0]]) L.push(e[1] + ": " + c[e[0]] + "/5 (" + e[2][c[e[0]] - 1] + ")"); });
    if (c.sono) L.push("Sono: " + c.sono + " h");
    if (c.nota) L.push("Obs.: " + c.nota);
    return L.join("\n");
  }

  function kitchenSummaryText() {
    var t = today(), tomorrow = addDays(t, 1);
    var L = ["RITMO • cozinha " + fmtShortDM(t)];
    var soon = A.S.despensa.filter(function (x) { return x.usarAte && x.usarAte <= tomorrow; });
    if (soon.length) {
      L.push("Usar primeiro: " + soon.map(function (x) { return x.item + " (" + x.qtd + " " + (x.unidade || "porções") + ", até " + fmtShortDM(x.usarAte) + ")"; }).join(" · "));
    }
    var frigo = A.S.despensa.filter(function (x) { return x.local === "frigobar" && (!x.usarAte || x.usarAte > tomorrow); });
    if (frigo.length) {
      L.push("Frigobar: " + frigo.map(function (x) { return x.item + " (" + x.qtd + (x.usarAte ? ", até " + fmtShortDM(x.usarAte) : "") + ")"; }).join(" · "));
    }
    var d7 = 0, d30 = 0, semPreco = [];
    A.S.compras.forEach(function (c) {
      var age = diffDays(c.data, t);
      if (c.valorMXN != null) {
        if (age >= 0 && age < 7) d7 += +c.valorMXN;
        if (age >= 0 && age < 30) d30 += +c.valorMXN;
      } else {
        semPreco.push(c.item + " (" + fmtShortDM(c.data) + ")");
      }
    });
    L.push("Compras 7d: " + fmtMXN(d7) + " · 30d: " + fmtMXN(d30) + (semPreco.length ? " · faltam preços: " + semPreco.join(", ") : ""));
    if (A.S.compras.length) {
      var last = A.S.compras.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; })[0];
      var cpp = last.valorMXN != null && last.porcoes > 0 ? " (" + last.porcoes + " porções, " + fmtMXN(last.valorMXN / last.porcoes) + "/porção)" : "";
      L.push("Última compra: " + fmtShortDM(last.data) + (last.loja ? " " + last.loja : "") + (last.reciboId ? " (recibo " + last.reciboId + ")" : "") + ": " + last.item + " " + (last.qtd || "") + " " + (last.unidade || "") + (last.valorMXN != null ? " " + fmtMXN(last.valorMXN) : " (sem preço)") + cpp);
    }
    return L.join("\n");
  }

  function shareText(txt, msg) {
    if (navigator.share) {
      navigator.share({ text: txt }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        toast(msg || "Resumo copiado. Cole no chat do RITMO.");
      }, function () { showCopySheet(txt); });
    } else {
      showCopySheet(txt);
    }
  }
  function showCopySheet(txt) {
    openSheet({
      title: "Copiar resumo",
      html: '<p class="fs-sm txt-muted m-0">Selecione e copie o texto abaixo:</p><textarea class="input" rows="8" readonly id="copy-area">' + esc(txt) + '</textarea><button type="button" class="btn primary block" id="copy-sel-btn">Selecionar tudo</button>',
      onMount: function (body) {
        var ta = body.querySelector("#copy-area");
        var btn = body.querySelector("#copy-sel-btn");
        if (btn && ta) btn.addEventListener("click", function () { ta.select(); try { document.execCommand("copy"); toast("Resumo copiado."); } catch (e) {} });
      }
    });
  }
  A.summaryText = summaryText; A.kitchenSummaryText = kitchenSummaryText; A.shareText = shareText;

  // ---------- Backup Export / Import ----------
  function exportBackup() {
    A.S.meta.ultimoBackup = today();
    A.save();
    var payload = Object.assign({ app: "RITMO", schema: 2, exportadoEm: new Date().toISOString() }, A.S);
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var l = document.createElement("a");
    l.href = url;
    l.download = "ritmo-backup-" + today() + ".json";
    document.body.appendChild(l);
    l.click();
    l.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Backup exportado (" + l.download + ")");
    if (parseRoute().tab === "checkin") render();
  }
  function importBackupFile(file) {
    if (!file) return;
    var r = new FileReader();
    r.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(r.result); } catch (e) { toast("Arquivo inválido (JSON corrompido)"); return; }
      if (!parsed || typeof parsed !== "object" || !parsed.dias || typeof parsed.dias !== "object" || !Array.isArray(parsed.sessoes)) {
        toast("Arquivo inválido para o RITMO");
        return;
      }
      var isV2 = parsed.schema === 2 || (parsed.meta && parsed.meta.schema === 2);
      var candidate = null;
      try {
        candidate = isV2 ? normalizeV2(parsed) : migrateV1(parsed);
      } catch (e) {
        toast("Arquivo inválido para o RITMO");
        return;
      }
      var nDias = Object.keys(candidate.dias).length;
      var nSes = candidate.sessoes.length;
      var nComp = candidate.compras.length;
      var origin = isV2 ? "Backup v2" : "Backup v1 (será migrado para v2)";
      confirmSheet({
        title: "Importar backup?",
        body: origin + ": " + nDias + " dias, " + nSes + " treinos e " + nComp + " compras. Substituir os dados deste aparelho? Uma cópia de segurança atual será salva localmente.",
        confirmText: "Substituir dados",
        danger: true,
        onConfirm: function () {
          try { localStorage.setItem(KEY_BEFORE_IMP, JSON.stringify(A.S)); } catch (e) {}
          A.S = candidate;
          A.save();
          setTheme(A.S.config.tema);
          toast("Backup importado");
          render();
        }
      });
    };
    r.readAsText(file);
  }
  A.exportBackup = exportBackup; A.importBackupFile = importBackupFile;

  // ---------- toast ----------
  var toastTimer = null;
  var toastActionCb = null;
  function toast(msg, actLabel, actCb) {
    var el = document.getElementById("toast");
    var msgEl = document.getElementById("toast-msg");
    var actEl = document.getElementById("toast-act");
    if (!el || !msgEl) return;
    msgEl.textContent = msg;
    toastActionCb = actCb || null;
    if (actLabel && actCb && actEl) {
      actEl.textContent = actLabel;
      actEl.hidden = false;
    } else if (actEl) {
      actEl.hidden = true;
    }
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; toastActionCb = null; }, actLabel ? 4200 : 2200);
  }
  A.toast = toast;
  A.triggerToastAction = function () {
    var cb = toastActionCb;
    toastActionCb = null;
    var el = document.getElementById("toast");
    if (el) el.hidden = true;
    clearTimeout(toastTimer);
    if (typeof cb === "function") cb();
  };
  A.resumeRestIfRunning = function () {
    var r = getRest();
    if (r && r.fim > Date.now()) {
      restTick();
      clearInterval(restInterval);
      restInterval = setInterval(restTick, 250);
    } else if (r && r.fim > 0 && r.fim <= Date.now()) {
      restStop();
    }
  };
  A.announce = function (msg) {
    var sr = document.getElementById("sr-live");
    if (sr) { sr.textContent = ""; setTimeout(function () { sr.textContent = msg; }, 20); }
  };

  // ---------- sheet modal com focus trap & swipe down ----------
  var activeSheet = null;
  var lastFocused = null;
  function openSheet(opts) {
    var rootEl = document.getElementById("sheet-root");
    var panel = document.getElementById("sheet-panel");
    var titleEl = document.getElementById("sheet-title");
    var oldBodyEl = document.getElementById("sheet-body");
    var closeBtn = document.getElementById("sheet-close-btn");
    if (!rootEl || !panel || !oldBodyEl) return;
    var bodyEl = oldBodyEl.cloneNode(false);
    oldBodyEl.parentNode.replaceChild(bodyEl, oldBodyEl);
    if (activeSheet && activeSheet.onClose) { try { activeSheet.onClose(); } catch (e) {} }
    lastFocused = document.activeElement;
    titleEl.textContent = opts.title || "";
    bodyEl.innerHTML = opts.html || "";
    if (closeBtn) closeBtn.innerHTML = icon("fechar", { size: 22 });
    panel.className = "sheet-panel" + (opts.cls ? " " + opts.cls : "");
    panel.style.transform = "";
    rootEl.hidden = false;
    activeSheet = opts;
    if (typeof opts.onMount === "function") opts.onMount(bodyEl, panel);
    setTimeout(function () {
      var first = bodyEl.querySelector("input, textarea, select, button:not([disabled])");
      if (first) first.focus(); else panel.focus();
    }, 30);
  }
  function closeSheet() {
    var rootEl = document.getElementById("sheet-root");
    var panel = document.getElementById("sheet-panel");
    if (!rootEl || rootEl.hidden) return;
    var cb = activeSheet && activeSheet.onClose;
    activeSheet = null;
    rootEl.hidden = true;
    if (panel) {
      panel.style.transform = "";
      panel.className = "sheet-panel";
    }
    if (cb) { try { cb(); } catch (e) {} }
    if (lastFocused && typeof lastFocused.focus === "function") {
      try { lastFocused.focus(); } catch (e) {}
    }
    lastFocused = null;
  }
  function confirmSheet(opts) {
    openSheet({
      title: opts.title || "Confirmar",
      html: '<p class="fs-md txt-muted m-0">' + esc(opts.body || "") + '</p>' +
        '<div class="grid-2 mt-2">' +
        '<button type="button" class="btn secondary" id="cfm-no">' + esc(opts.cancelText || "Cancelar") + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? "danger" : "primary") + '" id="cfm-yes">' + esc(opts.confirmText || "Confirmar") + '</button></div>',
      onMount: function (body) {
        body.querySelector("#cfm-no").addEventListener("click", function () { closeSheet(); if (opts.onCancel) opts.onCancel(); });
        body.querySelector("#cfm-yes").addEventListener("click", function () { closeSheet(); if (opts.onConfirm) opts.onConfirm(); });
      }
    });
  }
  function initSheetControls() {
    var rootEl = document.getElementById("sheet-root");
    var panel = document.getElementById("sheet-panel");
    var handle = document.getElementById("sheet-handle");
    if (!rootEl || !panel || !handle) return;
    document.addEventListener("keydown", function (e) {
      if (rootEl.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
      if (e.key === "Tab") {
        var focusables = panel.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var startY = null;
    handle.addEventListener("touchstart", function (e) { startY = e.touches[0].clientY; }, { passive: true });
    handle.addEventListener("touchmove", function (e) {
      if (startY == null) return;
      var dy = e.touches[0].clientY - startY;
      if (dy > 0) panel.style.transform = "translateY(" + dy + "px)";
    }, { passive: true });
    handle.addEventListener("touchend", function (e) {
      if (startY == null) return;
      var dy = (e.changedTouches[0] ? e.changedTouches[0].clientY : startY) - startY;
      startY = null;
      if (dy > 80) closeSheet(); else panel.style.transform = "";
    });
  }
  A.openSheet = openSheet; A.closeSheet = closeSheet; A.confirmSheet = confirmSheet;

  // ---------- tema ----------
  function setTheme(t) {
    t = t === "light" ? "light" : "dark";
    A.S.config.tema = t;
    document.documentElement.setAttribute("data-theme", t);
    var meta = document.getElementById("meta-theme-color");
    if (meta) meta.setAttribute("content", t === "light" ? "#F3F4F7" : "#0B0D10");
    var btn = document.getElementById("btn-theme");
    if (btn) {
      btn.innerHTML = icon(t === "dark" ? "sol" : "lua", { size: 22 });
      btn.setAttribute("aria-label", t === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro");
    }
    A.save();
  }
  A.setTheme = setTheme;

  // ---------- timer de descanso global ----------
  var restInterval = null;
  function beep() {
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      var a = new AC(), o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(a.destination); g.gain.value = 0.14;
      o.start(); o.stop(a.currentTime + 0.35);
    } catch (e) {}
    vibrate([200, 100, 200]);
  }
  function getRest() {
    if (A.S.ativo && A.S.ativo.rest) return A.S.ativo.rest;
    return A._rest || (A._rest = { fim: 0, total: 90, exIdx: 0 });
  }
  function restStart(sec, exIdx) {
    sec = Math.round(+sec || 0);
    var r = getRest();
    if (sec <= 0) { restStop(); return; }
    r.total = sec;
    r.fim = Date.now() + sec * 1000;
    r.exIdx = exIdx || 0;
    A.save();
    updateRestUI();
    clearInterval(restInterval);
    restInterval = setInterval(restTick, 250);
  }
  function restStop() {
    var r = getRest();
    r.fim = 0;
    clearInterval(restInterval);
    restInterval = null;
    A.save();
    updateRestUI();
  }
  function restAdjust(deltaSec) {
    var r = getRest();
    if (!r.fim) return;
    r.fim += deltaSec * 1000;
    if (r.fim - Date.now() > r.total * 1000) r.total = Math.ceil((r.fim - Date.now()) / 1000);
    A.save();
    restTick();
  }
  function restTick() {
    var r = getRest();
    if (!r.fim) { updateRestUI(); return; }
    var left = (r.fim - Date.now()) / 1000;
    if (left <= 0) {
      restStop();
      beep();
      toast("Descanso acabou");
      A.announce("Descanso acabou");
      var exp = document.getElementById("rest-exp-time");
      if (exp) closeSheet();
      return;
    }
    updateRestUI(left);
  }
  function updateRestUI(leftOpt) {
    var r = getRest();
    var bar = document.getElementById("rest-bar");
    var left = leftOpt != null ? leftOpt : (r.fim ? (r.fim - Date.now()) / 1000 : 0);
    var running = r.fim > 0 && left > 0;
    var route = parseRoute();
    var showFloat = A.S.ativo && route.full !== "treino/ativo";

    if (bar) {
      bar.hidden = !running || showFloat;
      if (!bar.hidden) {
        var timeEl = document.getElementById("rest-time");
        var ringEl = document.getElementById("rest-ring");
        if (timeEl) {
          timeEl.textContent = mmss(left);
          timeEl.classList.toggle("urgent", left <= 5);
        }
        if (ringEl) {
          ringEl.innerHTML = root.RITMO_SVG.ring(Math.max(0, left), Math.max(1, r.total || 90), {
            size: 28, stroke: 3.5, color: left <= 5 ? "var(--c-warn)" : "var(--c-treino)", text: false, animate: false
          });
        }
      }
    }
    var expTime = document.getElementById("rest-exp-time");
    if (expTime && running) expTime.textContent = mmss(left);
    updateFloatBar(running ? left : 0);
    var hasDock = !!(showFloat || (bar && !bar.hidden));
    document.body.classList.toggle("has-dock", hasDock);
  }
  function openRestSheet() {
    var r = getRest();
    var left = r.fim ? Math.max(0, (r.fim - Date.now()) / 1000) : (r.total || 90);
    var presets = [30, 60, 90, 120, 180];
    openSheet({
      title: "Timer de descanso",
      html: '<div class="stack" style="align-items:center;text-align:center">' +
        '<div class="big-timer num" id="rest-exp-time">' + mmss(left) + '</div>' +
        '<div class="row-wrap" style="justify-content:center">' +
        presets.map(function (p) { return '<button type="button" class="chip" data-rp="' + p + '">' + mmss(p) + '</button>'; }).join("") +
        '</div>' +
        '<div class="row mt-2" style="width:100%">' +
        '<button type="button" class="btn secondary grow" data-ra="-15">-15s</button>' +
        '<button type="button" class="btn secondary grow" data-ra="15">+15s</button>' +
        '<button type="button" class="btn danger" id="rest-exp-skip">Pular</button></div></div>',
      onMount: function (body) {
        body.addEventListener("click", function (e) {
          var rp = e.target.closest("[data-rp]");
          if (rp) { restStart(+rp.dataset.rp, r.exIdx); return; }
          var ra = e.target.closest("[data-ra]");
          if (ra) { restAdjust(+ra.dataset.ra); return; }
          if (e.target.closest("#rest-exp-skip")) { restStop(); closeSheet(); }
        });
      }
    });
  }
  A.restStart = restStart; A.restStop = restStop; A.restAdjust = restAdjust; A.openRestSheet = openRestSheet; A.updateRestUI = updateRestUI;

  // ---------- barra flutuante do treino ativo ----------
  function updateFloatBar(restLeft) {
    var fw = document.getElementById("float-workout");
    var dot = document.getElementById("tab-treino-dot");
    var at = A.S.ativo;
    if (dot) dot.hidden = !at;
    if (!fw) return;
    var route = parseRoute();
    if (!at || route.full === "treino/ativo") {
      fw.hidden = true;
      var rb = document.getElementById("rest-bar");
      document.body.classList.toggle("has-dock", !!(rb && !rb.hidden));
      return;
    }
    var elapsed = Math.max(0, (Date.now() - at.inicio) / 1000);
    var series = 0;
    at.exercicios.forEach(function (ex) {
      ex.sets.forEach(function (st) { if (st.done && st.tipo !== "W") series++; });
    });
    var r = getRest();
    var restOn = restLeft > 0 || (r.fim > Date.now());
    var rLeft = restOn ? (restLeft || (r.fim - Date.now()) / 1000) : 0;
    var rightInfo = restOn
      ? '<span class="row" style="gap:6px">' + root.RITMO_SVG.ring(rLeft, Math.max(1, r.total || 90), { size: 22, stroke: 3, color: "var(--c-treino)", text: false, animate: false }) + '<span class="num fw-semi fs-sm" style="color:var(--c-treino)">' + mmss(rLeft) + '</span></span>'
      : '<span class="fs-xs txt-muted num">' + series + (series === 1 ? " série" : " séries") + '</span>';

    fw.hidden = false;
    document.body.classList.add("has-dock");
    fw.innerHTML =
      '<div class="row grow" style="min-width:0;gap:10px">' +
        '<span class="fw-dot" aria-hidden="true"></span>' +
        '<div class="stack-sm grow" style="min-width:0">' +
          '<strong class="fs-sm truncate">' + esc(at.rotina || "Treino ativo") + '</strong>' +
          '<span class="row" style="gap:8px"><span class="fs-xs txt-muted num" id="fw-elapsed">' + mmss(elapsed) + '</span><span class="txt-dim">·</span>' + rightInfo + '</span>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="btn sm primary ctx-treino" data-shell="open-active">Abrir</button>';
  }
  A.updateFloatBar = updateFloatBar;

  // ---------- roteador ----------
  function parseRoute() {
    var raw = (location.hash || "").replace(/^#/, "").trim();
    var segs = raw ? raw.split("/").filter(Boolean) : [];
    var tab = TABS.indexOf(segs[0]) > -1 ? segs[0] : (A.S.config.ultimaAba || "hoje");
    if (TABS.indexOf(tab) < 0) tab = "hoje";
    var sub = segs[1] || "";
    var param = segs.slice(2).join("/") || "";
    try { param = decodeURIComponent(param); } catch (e) {}
    return { tab: tab, sub: sub, param: param, full: sub ? tab + "/" + sub + (param ? "/" + param : "") : tab };
  }
  function navigate(hash, push) {
    var clean = hash.charAt(0) === "#" ? hash : "#" + hash;
    var segs = clean.slice(1).split("/").filter(Boolean);
    var isChild = segs.length > 1;
    try {
      if (push || isChild) {
        if (location.hash !== clean) history.pushState(null, "", clean);
      } else {
        history.replaceState(null, "", clean);
      }
    } catch (e) {
      location.hash = clean;
    }
    if (TABS.indexOf(segs[0]) > -1 && !isChild) {
      A.S.config.ultimaAba = segs[0];
      A.saveDebounced();
    }
    window.scrollTo(0, 0);
    render(true);
  }
  function goTab(t) {
    if (TABS.indexOf(t) < 0) t = "hoje";
    navigate("#" + t, false);
  }
  function back(fallbackHash) {
    if (history.length > 1) { history.back(); }
    else { navigate(fallbackHash || "#" + parseRoute().tab, false); }
  }
  A.parseRoute = parseRoute; A.navigate = navigate; A.goTab = goTab; A.back = back;

  // ---------- cabeçalho & render ----------
  function header() {
    var p = parts();
    var dateEl = document.getElementById("hdr-date");
    var clockEl = document.getElementById("hdr-clock");
    if (dateEl) dateEl.textContent = cap(fmtDate(p.date, { weekday: "short", day: "2-digit", month: "2-digit" }).replace(/[.,]/g, ""));
    if (clockEl) clockEl.textContent = p.hm;
  }
  function initTabIcons() {
    TABS.forEach(function (t) {
      var span = document.querySelector('[data-tab-ico="' + t + '"]');
      if (span) {
        var liveDot = span.querySelector("#tab-treino-dot");
        span.innerHTML = root.RITMO_SVG.tabIcon(t, { size: 24 });
        if (liveDot) span.appendChild(liveDot);
      }
    });
    var btnTheme = document.getElementById("btn-theme");
    if (btnTheme) {
      var tm = A.S.config.tema;
      btnTheme.innerHTML = icon(tm === "dark" ? "sol" : "lua", { size: 22 });
      btnTheme.setAttribute("aria-label", tm === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro");
    }
  }
  function render(animateView) {
    header();
    var route = parseRoute();
    var view = document.getElementById("view");
    document.body.className = "ctx-" + route.tab;
    document.querySelectorAll(".tabs .tab-btn").forEach(function (b) {
      var on = b.dataset.tab === route.tab;
      b.classList.toggle("on", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (view) {
      if (animateView) {
        view.classList.remove("no-anim");
        void view.offsetWidth; // reinicia transição suave
      } else {
        view.classList.add("no-anim");
      }
      var fn = A.tabs[route.tab];
      if (typeof fn === "function") fn(view, route);
    }
    updateRestUI();
  }
  A.header = header; A.initTabIcons = initTabIcons; A.render = render; A.initSheetControls = initSheetControls;

  // ---------- utilitários de gestos ----------
  A.bindLongPress = function (el, cb, ms) {
    var timer = null;
    ms = ms || 500;
    el.addEventListener("touchstart", function () { timer = setTimeout(cb, ms); }, { passive: true });
    el.addEventListener("touchend", function () { clearTimeout(timer); }, { passive: true });
    el.addEventListener("touchmove", function () { clearTimeout(timer); }, { passive: true });
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); clearTimeout(timer); cb(); });
  };

  root.RITMO_APP = A;
})(window);
