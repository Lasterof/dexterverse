import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const imdb = (searchParams.get('imdb') || 'tt0773262').trim();
    const type = searchParams.get('type') || 'tv';
    const season = searchParams.get('season') || '1';
    const episode = searchParams.get('episode') || '1';
    // These values are written into the page's script: accept only what an episode address can contain.
    if (!/^tt\d{5,10}$/.test(imdb) || !/^\d{1,2}$/.test(season) || !/^\d{1,3}$/.test(episode)) {
      return new Response('Bad request', { status: 400 });
    }
    const voice = (searchParams.get('voice') || 'tvshows').toLowerCase().trim();
    const isMirror = searchParams.get('mirror') === '1';

    const queryPart = type === 'tv' ? `?season=${encodeURIComponent(season)}&episode=${encodeURIComponent(episode)}` : '';
    const collapsDelive = `https://api.delivembd.ws/embed/imdb/${encodeURIComponent(imdb)}${queryPart}`;
    const collapsKino = `https://api.kinogram.best/embed/imdb/${encodeURIComponent(imdb)}${queryPart}`;
    const collapsEmbess = `https://api.embess.ws/embed/imdb/${encodeURIComponent(imdb)}${queryPart}`;

    const targetList = isMirror
      ? [collapsKino, collapsEmbess, collapsDelive]
      : [collapsDelive, collapsKino, collapsEmbess];

    // Voice track mapping
    let targetTrackName = 'TVShows';
    let orderReplacement = null;
    let autoEnableSubtitles = false;

    if (voice === 'fox') {
      targetTrackName = 'Fox';
      orderReplacement = '"names":["Fox","NovaFilm","Eng.Original"],"order":[1,0,2]';
    } else if (voice === 'original') {
      targetTrackName = 'Eng.Original';
      orderReplacement = '"names":["Eng.Original","NovaFilm","Fox"],"order":[2,0,1]';
      autoEnableSubtitles = true;
    } else if (voice === 'novafilm') {
      targetTrackName = 'NovaFilm';
      orderReplacement = '"names":["NovaFilm","Fox","Eng.Original"],"order":[0,1,2]';
    } else if (voice === 'lostfilm') {
      targetTrackName = 'LostFilm';
      orderReplacement = '"names":["LostFilm","NovaFilm","Fox","Eng.Original"],"order":[0,1,2,3]';
    } else if (voice === 'multi') {
      targetTrackName = 'Многоголосый закадровый';
      orderReplacement = '"names":["Многоголосый закадровый","NovaFilm","Fox","Eng.Original"],"order":[0,1,2,3]';
    } else { // 'tvshows' is default
      targetTrackName = 'TVShows';
      orderReplacement = '"names":["TVShows","NovaFilm","Fox","Eng.Original"],"order":[0,1,2,3]';
    }

    const cleanHtml = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <title>Dexter Player PRO</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0a0a0c; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    #loader { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0a0a0c; color: #fff; z-index: 100; transition: opacity 0.3s; }
    .spinner { width: 44px; height: 44px; border: 3px solid rgba(200, 16, 46, 0.2); border-top-color: #c8102e; border-radius: 50%; animation: spin 0.8s linear infinite; margin-bottom: 12px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
  <script>
    try {
      localStorage.setItem('.track', ${JSON.stringify(targetTrackName)});
    } catch(e) {}
  </script>
</head>
<body>
  <div id="loader">
    <div class="spinner"></div>
    <div style="font-size: 13px; font-weight: 600; color: #9ca3af; letter-spacing: 0.05em; text-transform: uppercase;">Загрузка серии (${targetTrackName})...</div>
  </div>
  <script>
    (async function() {
      var targets = ${JSON.stringify(targetList)};
      var loader = document.getElementById('loader');
      var voiceTarget = ${JSON.stringify(targetTrackName)};
      var orderRep = ${JSON.stringify(orderReplacement)};
      var autoCC = ${JSON.stringify(autoEnableSubtitles)};

      for (var i = 0; i < targets.length; i++) {
        var t = targets[i];
        try {
          var controller = new AbortController();
          var timeout = setTimeout(function() { controller.abort(); }, 5000);
          var res = await fetch(t, { signal: controller.signal });
          clearTimeout(timeout);
          if (!res.ok) continue;
          var html = await res.text();
          if (!html.includes('makePlayer') || html.includes('К сожалению, видео недоступно')) {
            continue;
          }

          // 1. Ensure Base URL for relative assets
          var domain = t.split('/')[2];
          if (!html.includes('<base')) {
            html = html.replace('<head>', '<head><base href="https://' + domain + '/">');
          }

          // 2. Eradicate adsConfig and ads initialization for zero-ad mode
          html = html.replace(/<script data-name="ad">[\\s\\S]*?<\\/script>/gi, '<script data-name="ad">var middleCount = 0; var adsConfig = null;<\\/script>');
          html = html.replace(/ads:\\s*adsConfig,/g, 'ads: null,');
          html = html.replace(/pip:\\s*true/g, 'pip: false');
          html = html.replace(/<script data-name="ss">[\\s\\S]*?<\\/script>/gi, '<script data-name="ss"><\\/script>');
          html = html.replace(/<script data-name="ping">[\\s\\S]*?<\\/script>/gi, '<script data-name="ping"><\\/script>');
          html = html.replace(/reportUrl:\\s*'[^']*'/g, "reportUrl: ''");
          html = html.replace(/stats:\\s*\\[[^\\]]*\\]/g, "stats: []");

          // 3. Inject audio track reordering for chosen voice studio
          if (orderRep) {
            html = html.replace(/"names":\\["NovaFilm","Fox","Eng\\.Original"\\],"order":\\[0,1,2\\]/g, orderRep);
          }

          // 4. Inject Safety Shield (blocks popups, alerts, top redirects, touch ads)
          var shield = '<script>' +
            'try {' +
            // Sandboxed (opaque origin): storage, cookies and service workers throw. Give the player harmless stand-ins.
            '  try { Object.defineProperty(Navigator.prototype, "serviceWorker", { get: function(){ return undefined; }, configurable: true }); } catch(e){}' +
            '  try { window.localStorage.getItem("x"); } catch(e) { var mkStore = function(){ var m = {}; return { getItem: function(k){ return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function(k, v){ m[k] = String(v); }, removeItem: function(k){ delete m[k]; }, clear: function(){ m = {}; }, key: function(i){ return Object.keys(m)[i] || null; }, get length(){ return Object.keys(m).length; } }; }; try { Object.defineProperty(window, "localStorage", { value: mkStore(), configurable: true }); Object.defineProperty(window, "sessionStorage", { value: mkStore(), configurable: true }); } catch(e2){} }' +
            '  try { document.cookie; } catch(e) { var jar = ""; Object.defineProperty(Document.prototype, "cookie", { get: function(){ return jar; }, set: function(v){ jar = jar ? jar + "; " + String(v).split(";")[0] : String(v).split(";")[0]; }, configurable: true }); }' +
            '  window.adsConfig = null; window.ads = null;' +
            '  var dummyWin = { closed: true, focus: function(){}, blur: function(){}, close: function(){}, location: { href: "" } };' +
            '  window.open = function() { return dummyWin; };' +
            '  window.alert = function() { return true; };' +
            '  window.confirm = function() { return false; };' +
            '  window.prompt = function() { return null; };' +
            '  try { localStorage.setItem(".track", ' + JSON.stringify(voiceTarget) + '); } catch(e){}' +
            '  Object.defineProperty(window, "adsConfig", { get: function() { return null; }, set: function(){}, configurable: false });' +
            '  var adHosts = ["suprion", "mail.ru/vast", "vpaid", "vast", "adbetnet", "trvid1", "cdn4ads", "ailtuvhxtaxbc", "maobtqwrqrzxm", "crwdcntrl", "lotame", "histats"];' +
            '  var origF = window.fetch;' +
            '  if (origF) { window.fetch = function(url) { try { var s = String(url).toLowerCase(); for (var i=0;i<adHosts.length;i++) { if (s.indexOf(adHosts[i]) !== -1) return Promise.resolve(new Response("<VAST version=\\\\"3.0\\\\"></VAST>", { headers: {"Content-Type": "application/xml"} })); } } catch(e){} return origF.apply(this, arguments); }; }' +
            '  var origX = window.XMLHttpRequest && window.XMLHttpRequest.prototype && window.XMLHttpRequest.prototype.open;' +
            '  if (origX) { window.XMLHttpRequest.prototype.open = function(m, u) { try { var su = String(u).toLowerCase(); for (var j=0;j<adHosts.length;j++) { if (su.indexOf(adHosts[j]) !== -1) { u = "data:text/xml;charset=utf-8,<VAST version=\\\\"3.0\\\\"></VAST>"; break; } } } catch(e){} return origX.apply(this, arguments); }; }' +
            '  var blockT = function(e) { try { var el = e.target; var a = el && el.closest ? el.closest("a") : null; if (a && a.href) { var h = String(a.href).toLowerCase(); if (h.indexOf("casino") !== -1 || h.indexOf("1x") !== -1 || h.indexOf("adbetnet") !== -1 || h.indexOf("cdn4ads") !== -1 || h.indexOf("vavada") !== -1) { e.preventDefault(); e.stopPropagation(); return false; } } } catch(err){} };' +
            '  document.addEventListener("touchstart", blockT, true);' +
            '  document.addEventListener("touchend", blockT, true);' +
            '  document.addEventListener("click", blockT, true);' +
            '  var sendPlayNotice = function() { try { window.parent.postMessage({ event: "play", type: "play" }, "*"); } catch(e){} };' +
            '  document.addEventListener("play", sendPlayNotice, true);' +
            '  document.addEventListener("click", sendPlayNotice, true);' +
            '  document.addEventListener("touchend", sendPlayNotice, true);' +
            '  window.addEventListener("message", function(ev) { if (ev.data && (ev.data.event === "play" || ev.data.action === "play")) { sendPlayNotice(); } });' +
            '} catch(e){}' +
            '<\\/script>';
          html = html.replace('<head>', '<head>' + shield);

          if (loader) loader.style.display = 'none';
          document.open();
          document.write(html);
          document.close();
          return;
        } catch (err) {
          // Continue to next mirror
        }
      }

      // If all upstream clean targets fail, show clean notification
      if (loader) {
        loader.innerHTML = '<div style="padding:20px;text-align:center;"><div style="color:#c8102e;font-size:16px;font-weight:bold;margin-bottom:8px;">Серия обрабатывается сервером</div><div style="color:#9ca3af;font-size:12px;">Попробуйте обновить плеер кнопкой перезагрузки</div></div>';
      }
    })();
  </script>
</body>
</html>`;

    return new Response(cleanHtml, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        // Upstream player code runs in here: give it an opaque origin so it can't
        // read the site's cookies/storage or script the parent page.
        'Content-Security-Policy': 'sandbox allow-scripts allow-presentation allow-forms'
      }
    });
  } catch (err) {
    return new Response(
      '<!DOCTYPE html><html><body style="background:#0a0a0c;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;"><div style="padding:20px;"><h3 style="color:#c8102e;">Ошибка загрузки видео</h3></div></body></html>',
      { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}
