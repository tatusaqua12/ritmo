/*! RITMO 2.0 · app.js (ponte de autoatualização para aparelhos com index.html antigo em cache) */
(function (root) {
  "use strict";

  // Se o novo index.html já carregou os módulos v2, não faz nada duplicado
  if (root.RITMO_APP && root.RITMO_BOOT_V2) return;

  // Caso clássico de atualização PWA no iOS: index.html v1 em cache carregou o novo app.js.
  // Em vez de travar em tela branca, limpa o cache antigo, atualiza o SW e recarrega a casca nova.
  function paintUpdating(showBtn) {
    try {
      document.documentElement.setAttribute("data-theme", "dark");
      document.documentElement.style.backgroundColor = "#0B0D10";
      document.body.style.margin = "0";
      document.body.style.backgroundColor = "#0B0D10";
      document.body.style.color = "#F3F5F8";
      document.body.style.fontFamily = "-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif";
      document.body.innerHTML =
        '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box">' +
          '<div style="max-width:360px;width:100%;padding:24px;border-radius:18px;background:#181C22;border:1px solid #2A3039;text-align:center">' +
            '<div style="font-size:20px;font-weight:700;letter-spacing:-.02em;margin-bottom:8px">RITMO 2.2</div>' +
            '<p style="margin:0 0 18px;font-size:14px;color:#B6BFCB;line-height:1.45">Atualizando o app no aparelho… seus dados salvos continuam intactos.</p>' +
            (showBtn
              ? '<button type="button" id="ritmo-up-btn" style="width:100%;min-height:46px;border:0;border-radius:12px;background:#3DDC84;color:#0B0D10;font-weight:700;font-size:15px;cursor:pointer">Abrir RITMO 2.2</button>'
              : '') +
          '</div>' +
        '</div>';
      var b = document.getElementById("ritmo-up-btn");
      if (b) b.addEventListener("click", forceReload);
    } catch (e) {}
  }

  function forceReload() {
    var base = location.pathname.replace(/\/index\.html$/, "/");
    var hash = location.hash || "#hoje";
    location.replace(base + "?v=9" + hash);
  }

  function healUpgrade() {
    var tries = 0;
    try { tries = parseInt(sessionStorage.getItem("ritmo:upgrade-v9") || "0", 10) || 0; } catch (e) {}
    paintUpdating(tries >= 2);

    var tasks = [];
    if ("serviceWorker" in navigator) {
      tasks.push(
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function (reg) {
          return reg.update().catch(function () {});
        }).catch(function () {})
      );
    }
    if (root.caches && caches.keys) {
      tasks.push(
        caches.keys().then(function (keys) {
          return Promise.all(keys.filter(function (k) {
            return k.indexOf("ritmo-cache-") === 0 && k !== "ritmo-cache-v9";
          }).map(function (k) { return caches.delete(k); }));
        }).catch(function () {})
      );
    }

    if (tries >= 2) return;
    try { sessionStorage.setItem("ritmo:upgrade-v9", String(tries + 1)); } catch (e) {}

    Promise.all(tasks).then(function () {
      setTimeout(forceReload, 250);
    }, function () {
      setTimeout(forceReload, 250);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", healUpgrade);
  } else {
    healUpgrade();
  }
})(window);
