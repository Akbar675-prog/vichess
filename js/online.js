'use strict';
var pvpT = null, pvpBusy = false;
function pvpSearch() {
  if (guest || !VC.ok()) { toast('Masuk dengan akun untuk bermain melawan pemain lain.'); setMode('login'); show('email'); return; }
  if (pvpBusy) return; pvpBusy = true;
  openSheet('<h3>Mencari lawan…</h3><p class="sub">Menunggu pemain lain menekan Memulai permainan (' + timeName(pvpTc) + ', berating).</p><div class="btns"><button class="btn ghost" data-a="x">Batal</button></div>', {
    lock: true,
    bind: function (r) { r.querySelector('[data-a="x"]').onclick = function () { pvpStop(); closeSheet(); }; }
  });
  function poll() {
    if (!pvpBusy) return;
    VC.pvpFind(pvpTc).then(function (d) {
      if (!pvpBusy) return;
      if (d && d.status === 'matched') /* null = belum ada lawan, coba lagi */ { pvpStop(); closeSheet(); pvpEnter(d.match_id); return; }
      pvpT = setTimeout(poll, 2000);
    }).catch(function (e) { pvpStop(); closeSheet(); toast(e.code === 'PGRST202' ? 'Waktu ini belum aktif di server. Pilih 10 menit.' : VC.errText(e)); });
  }
  poll();
}
function pvpStop() { pvpBusy = false; clearTimeout(pvpT); VC.pvpCancel(); }
function pvpEnter(id) {
  VC.pvpGet(id).then(function (m) {
    var you = m.white_id === profile.id ? 'w' : 'b', oppId = you === 'w' ? m.black_id : m.white_id;
    return VC.oppProfile(oppId).then(function (op) {
      var names = {}, elos = {};
      names[you] = profile.name; elos[you] = fmtElo(profile);
      names[you === 'w' ? 'b' : 'w'] = op.name; elos[you === 'w' ? 'b' : 'w'] = fmtElo({ elo: op.elo, games: 9 });
      startGame({ mode: 'online', mid: id, you: you, names: names, elos: elos, oppAv: op.avatar_url, row: m });
    });
  }).catch(function (e) { toast(VC.errText(e)); });
}
function onlineBoot(m) {
  G.netN = 0; G.drawAsked = false; onlineSync(m);
  VC.watch(G.mid, onlineSync);
  G.poll = setInterval(function () { if (!G || G.mode !== 'online' || G.over) { clearInterval(G.poll); return; } VC.pvpGet(G.mid).then(onlineSync).catch(function () {}); }, 4000);
}
function onlineSync(m) {
  if (!G || G.mode !== 'online' || !m) return;
  var list = m.moves ? m.moves.trim().split(/\s+/) : [];
  while (G.netN < list.length && !G.over) {
    var u = list[G.netN++], mv = G.legal.filter(function (x) { return uciOf(x) === u; })[0];
    if (!mv) break; applyMove(mv, true);
  }
  G.clocks.w = m.w_ms; G.clocks.b = m.b_ms; G.last = Date.now(); renderClocks();
  var other = G.you === 'w' ? 'b' : 'w';
  if (m.draw_offer === other && !G.drawAsked && !G.over) {
    G.drawAsked = true;
    openSheet('<h3>Lawan menawarkan remis</h3><div class="btns"><div class="row2"><button class="btn ghost" data-a="no">Tolak</button><button class="btn" data-a="ok">Terima</button></div></div>', {
      lock: true,
      bind: function (r) {
        r.querySelector('[data-a="no"]').onclick = function () { closeSheet(); G.drawAsked = false; VC.pvpAct(G.mid, 'draw_no').catch(function () {}); };
        r.querySelector('[data-a="ok"]').onclick = function () { closeSheet(); VC.pvpAct(G.mid, 'draw_yes').catch(function (e) { toast(VC.errText(e)); }); };
      }
    });
  } else if (!m.draw_offer) G.drawAsked = false;
  if (m.status === 'done' && !G.over) { clearInterval(G.poll); finishGame(m.result, m.reason, true); }
}

