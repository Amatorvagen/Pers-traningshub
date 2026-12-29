/* Säsongernas färger, samma som i Gläntan. Källan är https://glantan.vercel.app/sasonger.json (shared/sasonger.json i
   Amatorvagen/pers-lista). Sätter css-variablerna --bg, --band, --ink … på <html>, attributet data-sasong och theme-color.
   Senast hämtade färger ligger i localStorage; går filen inte att nå används de, annars färgerna här nedanför.
   Ändra inte färger här: gör det i källan, så följer båda apparna med. */
(function () {
  var URL_ = "https://glantan.vercel.app/sasonger.json", KEY = "hub_sasonger";
  var RESERV = {"version":1,"grund":{"topp":"#D3E0D2","farger":{"bg":"#EDE6D9","band":"#D3E0D2","card":"#F6F1E8","white":"#FFFFFF","ink":"#26332B","ink2":"#3E5A48","mut":"#5C665F","faint":"#5F6962","line":"#DCD3C2","forest":"#2F4A3A","onforest":"#FFFFFF","soft":"#DCE7D8","ring":"#A9BBAA","ringk":"#778C78","warn":"#8A4B2A","shadow":"rgba(47, 74, 58, .14)"}},"sasonger":[{"id":"winter","from":"12-01","tom":"02-29","topp":"#B4CBD7","farger":{"bg":"#DCE6EB","band":"#C2D5DE","card":"#F0F5F7","ink":"#1E2F35","ink2":"#2F4F55","mut":"#44565D","faint":"#51646B","line":"#C6D3D9","forest":"#1F4B45","soft":"#CFE0E4","ring":"#9DB4BD","ringk":"#64808A","shadow":"rgba(28, 58, 70, .16)"}}]};
  var FARG = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%\/]+\))$/i;
  function ok(d) { return !!(d && d.version === 1 && d.grund && d.grund.farger && FARG.test(d.grund.farger.bg) && Array.isArray(d.sasonger)); }
  function nu(d, dag) {
    var p = function (n) { return (n < 10 ? "0" : "") + n; }, m = p(dag.getMonth() + 1) + "-" + p(dag.getDate());
    return d.sasonger.filter(function (s) { return s.from <= s.tom ? m >= s.from && m <= s.tom : m >= s.from || m <= s.tom; })[0] || null;
  }
  function satt(d) {
    var s = nu(d, new Date()), h = document.documentElement, f = Object.assign({}, d.grund.farger, s ? s.farger : {});
    Object.keys(f).forEach(function (k) { if (/^[a-z0-9]+$/.test(k) && FARG.test(f[k])) h.style.setProperty("--" + k, f[k]); });
    h.setAttribute("data-sasong", s ? s.id : "grund");
    var t = document.querySelector('meta[name="theme-color"]'); if (t) t.content = (s && s.topp) || d.grund.topp;
  }
  var data = RESERV;
  try { var c = JSON.parse(localStorage.getItem(KEY)); if (ok(c)) data = c; } catch (e) {}
  satt(data);
  function hamta() { fetch(URL_).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (!ok(d)) return; data = d; satt(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }).catch(function () {}); }
  hamta();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { satt(data); hamta(); } });
})();
