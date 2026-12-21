/*! RITMO 2.0 · app.js (bootstrapper, eventos globais, timers e Service Worker) */
(function (root) {
  "use strict";
  var A = root.RITMO_APP;

  function boot() {
    A.initTabIcons();
    A.setTheme(A.S.config.tema);
    A.initSheetControls();

    // Eventos globais do shell
    var header = document.getElementById("app-header");
    if (header) {
      header.addEventListener("click", function (e) {
        var b = e.target.closest("[data-shell='theme']");
        if (b) A.setTheme(A.S.config.tema === "dark" ? "light" : "dark");
      });
    }

    var tabs = document.getElementById("app-tabs");
    if (tabs) {
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-tab]");
        if (b) A.goTab(b.dataset.tab);
      });
    }

    var dock = document.getElementById("float-dock");
    if (dock) {
      dock.addEventListener("click", function (e) {
        var b = e.target.closest("[data-shell]");
        if (!b) return;
        var act = b.dataset.shell;
        if (act === "open-active") A.navigate("#treino/ativo", true);
        if (act === "rest-minus") A.restAdjust(-15);
        if (act === "rest-plus") A.restAdjust(15);
        if (act === "rest-skip") A.restStop();
        if (act === "rest-expand") A.openRestSheet();
      });
    }

    var sheetRoot = document.getElementById("sheet-root");
    if (sheetRoot) {
      sheetRoot.addEventListener("click", function (e) {
        if (e.target.closest("[data-shell='sheet-close']")) A.closeSheet();
      });
    }

    var toastActBtn = document.getElementById("toast-act");
    if (toastActBtn) {
      toastActBtn.addEventListener("click", function () {
        if (A.triggerToastAction) A.triggerToastAction();
      });
    }

    window.addEventListener("popstate", function () { A.render(true); });
    window.addEventListener("hashchange", function () { A.render(true); });

    // Se havia hash vazio, vai para ultimaAba
    if (!location.hash) {
      var target = A.S.config.ultimaAba || "hoje";
      history.replaceState(null, "", "#" + target);
    }

    // Retoma timer de descanso se ainda não venceu após reload
    if (A.resumeRestIfRunning) A.resumeRestIfRunning();

    A.render(true);

    if (A.justMigrated) {
      A.justMigrated = false;
      setTimeout(function () { A.toast("Seus dados foram atualizados para o RITMO 2.0"); }, 400);
    }

    // Ticker leve de 1 s (atualiza só nós numéricos sem perder foco)
    var lastHm = A.parts().hm;
    setInterval(function () {
      var curHm = A.parts().hm;
      if (curHm !== lastHm) {
        lastHm = curHm;
        A.header();
      }
      if (A.S.ativo) {
        var route = A.parseRoute();
        if (route.full === "treino/ativo" && A.updateActiveMetricsDOM) {
          A.updateActiveMetricsDOM();
        } else {
          A.updateFloatBar();
        }
      }
    }, 1000);

    // Service Worker offline-first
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
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
