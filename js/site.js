/* TMS site script: video windows and the mailto contact form. No dependencies. */
(function () {
  'use strict';
  var zh = /^zh/i.test(document.documentElement.lang);

  /* ---- video windows ---------------------------------------------------
     Markup ships with `controls` so the films are usable without JS.
     With JS: posters first, files load only when a window nears the viewport,
     playback stops when it leaves, every window has its own Pause/Play button,
     and nothing autoplays when the visitor asked for reduced motion or data saving. */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection || {};
  function autoplayAllowed() { return !(reduce && reduce.matches) && !conn.saveData; }

  var wins = Array.prototype.slice.call(document.querySelectorAll('[data-video]'));
  wins.forEach(function (win) {
    var v = win.querySelector('video');
    if (!v) return;
    v.removeAttribute('controls');
    v.muted = true;
    var name = win.getAttribute('data-video') || 'video';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vbtn';
    btn.innerHTML = '<i aria-hidden="true"></i><span></span>';
    var bar = document.createElement('span');
    bar.className = 'vload';
    bar.setAttribute('aria-hidden', 'true');
    win.appendChild(bar);
    win.appendChild(btn);

    var manual = win.hasAttribute('data-manual'); /* poster only until the visitor presses Play */
    var state = { userPaused: manual || !autoplayAllowed(), inView: false };
    win._state = state;

    function label() {
      var paused = v.paused;
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      btn.setAttribute('aria-label', (zh ? (paused ? '播放' : '暫停') : (paused ? 'Play ' : 'Pause ')) + name);
      btn.lastChild.textContent = zh ? (paused ? '播放' : '暫停') : (paused ? 'Play' : 'Pause');
    }
    function play() {
      if (v.readyState < 3) win.classList.add('is-loading');
      var p = v.play();
      if (p && p.catch) p.catch(function () { win.classList.remove('is-loading'); label(); });
    }
    win._sync = function () {
      if (state.inView && !state.userPaused && !document.hidden) play();
      else v.pause();
    };
    btn.addEventListener('click', function () {
      state.userPaused = !v.paused;
      if (state.userPaused) v.pause(); else play();
    });
    ['play', 'pause', 'playing', 'waiting', 'canplay', 'error'].forEach(function (ev) {
      v.addEventListener(ev, function () {
        if (ev === 'playing' || ev === 'canplay' || ev === 'pause' || ev === 'error') win.classList.remove('is-loading');
        if (ev === 'waiting' && !v.paused) win.classList.add('is-loading');
        label();
      });
    });
    var src = v.querySelector('source');
    if (src) src.addEventListener('error', function () { btn.hidden = true; win.classList.remove('is-loading'); });
    label();
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var win = e.target;
        win._state.inView = e.isIntersecting && e.intersectionRatio >= 0.2;
        win._sync();
      });
    }, { threshold: [0, 0.2, 0.6] });
    wins.forEach(function (w) { if (w._state) io.observe(w); });
  }
  document.addEventListener('visibilitychange', function () {
    wins.forEach(function (w) { if (w._sync) w._sync(); });
  });
  if (reduce && reduce.addEventListener) {
    reduce.addEventListener('change', function () {
      wins.forEach(function (w) { if (w._state) { w._state.userPaused = w.hasAttribute('data-manual') || !autoplayAllowed(); w._sync(); } });
    });
  }

  /* ---- contact form: opens the visitor's mail app with the fields filled in ---- */
  var form = document.querySelector('form[data-mailto]');
  if (form) {
    document.querySelectorAll('a[data-intent]').forEach(function (a) {
      a.addEventListener('click', function () {
        var r = form.querySelector('input[name="request"][value="' + a.getAttribute('data-intent') + '"]');
        if (r) r.checked = true;
      });
    });
    var m = /[?&]request=(drawing|tool|process)/.exec(location.search);
    if (m) { var pre = form.querySelector('input[name="request"][value="' + m[1] + '"]'); if (pre) pre.checked = true; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(form);
      var tool = f.get('request') === 'tool', proc = f.get('request') === 'process';
      var subject = (zh ? (tool ? '寄刀具測試' : proc ? '改善現有製程' : '寄圖面打樣') : tool ? 'Tool for testing' : proc ? 'Process we already run' : 'Drawing for prototyping') +
        (f.get('company') ? ' - ' + f.get('company') : '');
      var body = (zh ? [
        '需求：' + (tool ? '寄刀具來測試' : proc ? '改善現有的加工製程' : '寄圖面打樣'),
        '姓名：' + (f.get('name') || ''),
        '公司：' + (f.get('company') || ''),
        'Email：' + (f.get('email') || ''),
        (tool ? '刀具與工件材料：' : proc ? '材料、零件與目前刀具：' : '材料與零件：') + (f.get('subject') || ''),
        '',
        f.get('message') || '',
        '',
        tool ? '' : proc ? '（請在這封信附上圖面與目前的程式條件）' : '（請在這封信附上圖面）'
      ] : [
        'Request: ' + (tool ? 'Send a tool for testing' : proc ? 'Improve a process we already run' : 'Send a drawing for prototyping'),
        'Name: ' + (f.get('name') || ''),
        'Company: ' + (f.get('company') || ''),
        'Email: ' + (f.get('email') || ''),
        (tool ? 'Tool and workpiece material: ' : proc ? 'Material, part and current tool: ' : 'Material and part: ') + (f.get('subject') || ''),
        '',
        f.get('message') || '',
        '',
        tool ? '' : proc ? '(Please attach the drawing and your current program conditions to this email.)' : '(Please attach the drawing to this email.)'
      ]).join('\r\n');
      location.href = 'mailto:' + form.getAttribute('data-mailto') +
        '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      var note = form.querySelector('[data-sent]');
      if (note) note.hidden = false;
    });
  }
})();
