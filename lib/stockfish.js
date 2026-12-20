(function (global) {
  'use strict';
  var onStateChange = function () {};
  function notify() { onStateChange(); }
  /* ---------- Stockfish 19 (NNUE, WebAssembly) ---------- */
  var SF_FILE = 'stockfish-19-lite-single';
  var SF_SRC = [
    { js: SF_FILE + '.js', wasm: SF_FILE + '.wasm' },
    { js: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/' + SF_FILE + '.js', wasm: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/' + SF_FILE + '.wasm' },
    { js: 'https://unpkg.com/stockfish@19.0.1/bin/' + SF_FILE + '.js', wasm: 'https://unpkg.com/stockfish@19.0.1/bin/' + SF_FILE + '.wasm' }
  ];
  var SF = { state: 'idle', w: null, cur: null, chain: Promise.resolve(), p: null };
  function sfFetchText(url, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error('waktu habis')); }, ms);
      fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (txt) { clearTimeout(t); res(txt); }, function (e) { clearTimeout(t); rej(e); });
    });
  }
  function sfHandshake(w) {
    return new Promise(function (res, rej) {
      var stage = 0, t = setTimeout(function () { fail(new Error('mesin tidak menjawab')); }, 45000);
      function fail(e) { clearTimeout(t); try { w.terminate(); } catch (x) {} rej(e); }
      w.onerror = function () { fail(new Error('worker gagal')); };
      w.onmessage = function (e) {
        var l = String(e.data);
        if (stage === 0 && /uciok/.test(l)) { stage = 1; w.postMessage('setoption name Hash value 32'); w.postMessage('setoption name Skill Level value 20'); w.postMessage('isready'); }
        else if (stage === 1 && /readyok/.test(l)) { clearTimeout(t); stage = 2; res(w); }
      };
      w.postMessage('uci');
    });
  }
  function sfTry(s) {
    return sfFetchText(s.js, 25000).then(function (code) {
      if (code.length < 4000 || /^\s*</.test(code)) throw new Error('berkas bukan mesin');
      var wasm = new URL(s.wasm, location.href).href;
      var pre = 'var __SFW=' + JSON.stringify(wasm) + ';(function(){try{WebAssembly.instantiateStreaming=function(r,i){return Promise.resolve(r).then(function(x){return x.arrayBuffer();}).then(function(b){return WebAssembly.instantiate(b,i);});};}catch(e){}' +
        'var f=self.fetch;if(f)self.fetch=function(u,o){return f.call(self,__SFW,o);};})();\n';
      var url = URL.createObjectURL(new Blob([pre, code], { type: 'text/javascript' }));
      return sfHandshake(new Worker(url));
    });
  }
  function sfOnMsg(e) {
    var m = /^bestmove\s+(\S+)/.exec(String(e.data));
    if (m && SF.cur) { var c = SF.cur; SF.cur = null; c.res(m[1]); }
  }
  function sfLoad() {
    if (SF.p) return SF.p;
    SF.state = 'loading'; notify();
    var i = 0;
    function next() {
      if (i >= SF_SRC.length) return Promise.reject(new Error('gagal memuat mesin'));
      var cs = SF_SRC[i++];
      return sfTry(cs).catch(function () { return next(); });
    }
    SF.p = next().then(function (w) {
      SF.w = w; SF.state = 'ready'; w.onmessage = sfOnMsg; notify(); return w;
    }, function (e) { SF.state = 'error'; SF.p = null; notify(); throw e; });
    return SF.p;
  }
  function sfAbort() { if (SF.w && SF.cur) SF.w.postMessage('stop'); }
  function sfBest(moves, ms, elo) {
    function run() {
      return new Promise(function (res, rej) {
        if (!SF.w) { rej(new Error('mesin belum siap')); return; }
        var guard = setTimeout(function () { if (SF.cur && SF.cur.res === wrapped) { SF.cur = null; rej(new Error('mesin tidak menjawab')); } }, ms + 15000);
        function wrapped(v) { clearTimeout(guard); res(v); }
        SF.cur = { res: wrapped };
        SF.w.postMessage('setoption name UCI_LimitStrength value ' + (elo ? 'true' : 'false'));
        if (elo) SF.w.postMessage('setoption name UCI_Elo value ' + elo);
        SF.w.postMessage('position startpos' + (moves.length ? ' moves ' + moves.join(' ') : ''));
        SF.w.postMessage('go movetime ' + ms);
      });
    }
    var p = SF.chain.then(run, run);
    SF.chain = p.then(function () {}, function () {});
    return p;
  }
  function uciOf(m) { return sqn(m.from) + sqn(m.to) + (m.promo || ''); }

  global.ViChessStockfish = {
    get state() { return SF.state; },
    setOnStateChange: function (fn) { onStateChange = typeof fn === 'function' ? fn : function () {}; },
    load: sfLoad,
    abort: sfAbort,
    best: sfBest,
    file: SF_FILE,
    sources: SF_SRC.slice()
  };
})(window);
