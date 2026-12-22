/*! RITMO 2.0 · app-v2.js (bootstrapper principal, eventos globais, timers e Service Worker) */
(function (root) {
  "use strict";

  var swRegistered = false;
  function registerSW() {
    if (swRegistered || !("serviceWorker" in navigator)) return;
    swRegistered = true;
    var swReloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (swReloading) return;
      swReloading = true;
      location.reload();
    });
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") reg.update().catch(function () {});
      });
    }).catch(function () {});
  }

  function showRecovery(err) {
    try {
      document.documentElement.style.backgroundColor = "#0B0D10";
      document.body.style.backgroundColor = "#0B0D10";
      document.body.style.color = "#F3F5F8";
      var msg = err && err.message ? String(err.message) : "Erro ao abrir o RITMO 2.2";
      var view = document.getElementById("view") || document.body;
      view.innerHTML =
        '<div style="max-width:420px;margin:64px auto;padding:20px;border-radius:16px;background:#181C22;border:1px solid #2A3039;font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#F3F5F8">' +
          '<h2 style="margin:0 0 8px;font-size:18px">Atualizando o RITMO 2.2</h2>' +
          '<p style="margin:0 0 14px;font-size:14px;color:#B6BFCB;line-height:1.45">Toque abaixo para recarregar os arquivos novos (seus dados salvos continuam intactos).</p>' +
          '<p style="margin:0 0 16px;font-size:12px;color:#939DAC;word-break:break-word"></p>' +
          '<button type="button" id="ritmo-recover-btn" style="width:100%;min-height:46px;border:0;border-radius:12px;background:#6EA8FE;color:#0B0D10;font-weight:700;font-size:15px;cursor:pointer">Recarregar RITMO 2.2</button>' +
        '</div>';
      var p = view.querySelectorAll("p")[1];
      if (p) p.textContent = msg;
      var btn = document.getElementById("ritmo-recover-btn");
      if (btn) {
        btn.addEventListener("click", function () {
          var go = function () { location.replace(location.pathname + "?v=" + Date.now() + (location.hash || "#hoje")); };
          if (root.caches && caches.keys) {
            caches.keys().then(function (ks) {
              return Promise.all(ks.filter(function (k) { return k.indexOf("ritmo-cache-") === 0; }).map(function (k) { return caches.delete(k); }));
            }).then(go, go);
          } else go();
        });
      }
    } catch (e) {}
  }

  function boot() {
    registerSW();
    var A = root.RITMO_APP;
    if (!A || !root.RITMO_SVG) {
      showRecovery(new Error("Módulos do RITMO 2.0 incompletos no cache."));
      return;
    }
    try {
      try { sessionStorage.removeItem("ritmo:upgrade-v9"); } catch (e) {}

      // Limpa query ?v=... usada na atualização forçada do cache antigo
      if (location.search && /^\?v=/.test(location.search)) {
        try {
          history.replaceState(null, "", location.pathname + (location.hash || "#" + (A.S.config.ultimaAba || "hoje")));
        } catch (e) {}
      }

      A.initTabIcons();
      A.setTheme(A.S.config.tema);
      A.initSheetControls();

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

      if (!location.hash) {
        var target = A.S.config.ultimaAba || "hoje";
        try { history.replaceState(null, "", "#" + target); } catch (e) { location.hash = "#" + target; }
      }

      if (A.resumeRestIfRunning) A.resumeRestIfRunning();

      A.render(true);

      if (A.justMigrated) {
        A.justMigrated = false;
        setTimeout(function () { A.toast("Seus dados foram atualizados para o RITMO 2.0"); }, 400);
      }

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
        if (A.tickManhaTimers) A.tickManhaTimers();
      }, 1000);
    } catch (err) {
      showRecovery(err);
    }
  }

  root.RITMO_BOOT_V2 = boot;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window);
