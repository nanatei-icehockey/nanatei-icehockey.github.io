/* 速報: スマホのゲームシート入力から届いたスコアと得点経過を、ページを開いたまま表示する。
 *
 * 受け取り役（Google Apps Script）の URL は live-config.js（build.py が data/live.json から作る）。
 * 書き換えるのは「まだ結果が入っていない試合」だけ。結果が確定して build.py で反映された試合は
 * ページそのものが正しいので触らない（data-final="1" の付いたもの）。
 */
(function () {
  var cfg = window.NANATEI_LIVE || {};
  if (!cfg.endpoint) return;
  var cards = document.querySelectorAll("[data-game]:not([data-final])");
  var boxes = document.querySelectorAll("[data-live-goals]");
  if (!cards.length && !boxes.length) return;

  var INTERVAL = 20000;
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  // 試合当日（日本時間0時）より前に送られた内容は、大会前の試し入力なので出さない
  var fresh = function (el, g) {
    var d = el.getAttribute("data-date");
    return !d || !g.updated || new Date(g.updated) >= new Date(d + "T00:00:00+09:00");
  };
  var label = function (g) { return g.status === "done" ? "速報 試合終了" : "LIVE " + (g.period ? g.period + "P" : ""); };

  function paintCard(el, g) {
    var score = el.querySelector(".game-score, .match-score");
    if (score) {
      score.textContent = g.score[0] + " – " + g.score[1];
      score.classList.remove("pending");
    }
    var badge = el.querySelector(".badge");
    if (badge) {
      badge.textContent = label(g);
      badge.classList.add("badge--live");
    }
    el.classList.add("is-live");
  }

  function paintGoals(box, g) {
    if (!g.goals || !g.goals.length) {
      box.innerHTML = '<p class="live-head"><span class="live-dot"></span>' + esc(label(g)) + "　得点はまだありません</p>";
      return;
    }
    var rows = g.goals.map(function (x) {
      var assists = [x.a1 && ("#" + x.a1 + " " + (x.a1Name || "")), x.a2 && ("#" + x.a2 + " " + (x.a2Name || ""))].filter(Boolean);
      return '<li><span class="t">' + esc(x.p) + "P " + esc(x.time) + "</span>" +
        '<span class="d"><span class="tm">' + esc(x.teamShort) + "</span><b>#" + esc(x.g) + " " + esc(x.gName || "") + "</b>" +
        (assists.length ? "<small>A " + esc(assists.join("、")) + "</small>" : "") +
        (x.gs && x.gs !== "EQ" ? '<span class="gs">' + esc(x.gs) + "</span>" : "") +
        '</span><span class="s">' + esc(x.running) + "</span></li>";
    }).join("");
    box.innerHTML = '<p class="live-head"><span class="live-dot"></span>' + esc(label(g)) +
      '　<small>スコアラーの入力から自動表示（確定前の速報）</small></p><ul class="live-list">' + rows + "</ul>";
  }

  function tick() {
    if (document.hidden) return;
    fetch(cfg.endpoint, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var games = (data && data.games) || {};
        cards.forEach(function (el) {
          var g = games[el.getAttribute("data-game")];
          if (g && g.score && fresh(el, g)) paintCard(el, g);
        });
        boxes.forEach(function (box) {
          var g = games[box.getAttribute("data-live-goals")];
          if (g && g.score && fresh(box, g)) paintGoals(box, g);
        });
      })
      .catch(function () { /* 電波が悪いときは次の回に任せる */ });
  }
  tick();
  setInterval(tick, INTERVAL);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
})();
