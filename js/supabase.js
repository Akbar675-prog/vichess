window.VC = (function () {
  var INLINE = { url: 'ISI_SUPABASE_URL', key: 'ISI_SUPABASE_ANON_KEY' };
  var sb = null, ready = false;

  function init() {
    return fetch('/api/config', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (j) {
        var c = (j && j.url && j.key) ? j : INLINE;
        if (!window.supabase || /^ISI_/.test(c.url) || /^ISI_/.test(c.key)) return false;
        sb = window.supabase.createClient(c.url, c.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
        ready = true; return true;
      });
  }
  function toClient(row, email) {
    return { id: row.id, email: email || '', name: row.name, elo: row.elo, games: row.games, w: row.wins, d: row.draws, l: row.losses,
      title: row.title || null, avatar: row.avatar_url || null, crowns: row.crowns || {}, unlocks: row.unlocks || [],
      bio: row.bio || '', icon: row.icon || '', first: row.first_name || '', last: row.last_name || '', country: row.country || 'ID', loc: row.location || '', theme: row.theme || {}, isAdmin: !!row.is_admin, banned: !!row.banned };
  }
  var ERR = {
    'Invalid login credentials': 'Email atau kata sandi salah.',
    'User already registered': 'Email ini sudah terdaftar. Silakan masuk.',
    'Email not confirmed': 'Email belum dikonfirmasi. Cek kotak masukmu.',
    'not_authenticated': 'Sesi habis. Silakan masuk lagi.',
    'too_fast': 'Terlalu cepat. Tunggu sebentar sebelum menyimpan pertandingan berikutnya.',
    'moves_too_short': 'Catatan langkah terlalu pendek untuk klaim kemenangan.',
    'unknown_bot': 'Bot tidak dikenal.',
    'unknown_event': 'Event tidak dikenal.',
    'not_enough_crowns': 'Mahkota belum cukup untuk hadiah ini.',
    'banned': 'Akun ini diblokir oleh admin.',
    'match_over': 'Pertandingan sudah selesai.',
    'not_your_turn': 'Bukan giliranmu.',
    'too_early': 'Terlalu awal untuk menawarkan remis.'
  };
  function errText(e) {
    var m = (e && (e.message || e.error_description)) || String(e);
    for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k];
    if (/Password should be at least/i.test(m)) return 'Kata sandi minimal 8 karakter.';
    if (/rate limit/i.test(m)) return 'Terlalu banyak percobaan. Coba lagi nanti.';
    if (/fetch|network/i.test(m)) return 'Tidak bisa terhubung ke server.';
    return m;
  }
  function getProfile() {
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) return null;
      return sb.from('profiles').select('*').eq('id', u.id).single().then(function (q) {
        if (q.error) throw q.error; if (q.data.banned) { sb.auth.signOut(); throw new Error('banned'); } return toClient(q.data, u.email);
      });
    });
  }
  function signUp(email, password, name) {
    return sb.auth.signUp({ email: email, password: password, options: { data: { name: name } } }).then(function (r) {
      if (r.error) throw r.error;
      if (r.data.session) return { needsConfirm: false };
      return sb.auth.signInWithPassword({ email: email, password: password }).then(function (x) { return { needsConfirm: !!x.error }; });
    });
  }
  function signIn(email, password) {
    return sb.auth.signInWithPassword({ email: email, password: password }).then(function (r) { if (r.error) throw r.error; });
  }
  function signOut() { return ready ? sb.auth.signOut().catch(function () {}) : Promise.resolve(); }
  function restore() {
    if (!ready) return Promise.resolve(null);
    return sb.auth.getSession().then(function (r) { return r.data.session ? getProfile() : null; }).catch(function () { return null; });
  }
  function resizeSquare(file, size) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(img.width, img.height), c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Gagal memproses gambar')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('File bukan gambar yang valid')); };
      img.src = url;
    });
  }
  function uploadAvatar(file) {
    if (!/^image\//.test(file.type)) return Promise.reject(new Error('Pilih file gambar.'));
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) throw new Error('not_authenticated');
      return resizeSquare(file, 256).then(function (blob) {
        var path = u.id + '/avatar.jpg';
        return sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' }).then(function (up) {
          if (up.error) throw up.error;
          var url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
          return sb.from('profiles').update({ avatar_url: url }).eq('id', u.id).then(function (q) { if (q.error) throw q.error; return url; });
        });
      });
    });
  }
  function updateProfile(f) {
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) throw new Error('not_authenticated');
      return sb.from('profiles').update(f).eq('id', u.id).then(function (q) { if (q.error) throw q.error; });
    });
  }
  function getByName(n) {
    return sb.from('profiles').select('*').eq('name', n).limit(1).then(function (r) {
      if (r.error) throw r.error;
      return r.data && r.data[0] ? toClient(r.data[0], '') : null;
    });
  }
  function updateName(n) {
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) throw new Error('not_authenticated');
      return sb.from('profiles').update({ name: n }).eq('id', u.id).then(function (q) { if (q.error) throw q.error; });
    });
  }
  function saveCrowns(c) {
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) return;
      return sb.from('profiles').update({ crowns: c }).eq('id', u.id);
    }).catch(function () {});
  }
  function submitBotGame(botId, result, color, moves) {
    return sb.rpc('submit_bot_game', { p_bot_id: botId, p_result: result, p_color: color, p_moves: moves || '' }).then(function (r) {
      if (r.error) throw r.error; return Array.isArray(r.data) ? r.data[0] : r.data;
    });
  }
  function leaderboard(n) {
    return sb.from('profiles').select('id,name,elo,games,title,avatar_url').order('elo', { ascending: false }).limit(n || 20).then(function (r) {
      if (r.error) throw r.error; return r.data;
    });
  }
  function rpc(fn, args) { return sb.rpc(fn, args || {}).then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function claimEvent(id) { return rpc('claim_event_reward', { p_event: id }); }
  function histLoad(n) {
  return sb.from('game_history').select('data').order('ts', { ascending: false }).limit(n || 60).then(function (r) {
    if (r.error) throw r.error;
    return r.data.map(function (x) { return x.data; });
  });
}
  function histSave(item) {
  return sb.auth.getUser().then(function (r) {
    var u = r.data && r.data.user; if (!u) return;
    return sb.from('game_history').upsert({ user_id: u.id, id: item.id, ts: item.ts, data: item }, { onConflict: 'user_id,id' }).then(function (q) {
      if (q.error) throw q.error;
    });
  });
  }
  function histBySid(uid, sid) {
    return sb.from('game_history').select('data').eq('user_id', uid).eq('data->>sid', sid).limit(1).then(function (r) {
      if (r.error) throw r.error; return r.data[0] ? r.data[0].data : null;
    });
  }
  function reviewBySid(sid) { return rpc('review_by_sid', { p_sid: sid }); }
  function adminHistory(uid) { return rpc('admin_history', { p_user: uid }); }
  function puzzleLoad(uid) {
    return sb.from('puzzle_progress').select('data').eq('user_id', uid).maybeSingle().then(function (r) {
      if (r.error) throw r.error; return r.data ? r.data.data : null;
    });
  }
  function puzzleSave(uid, d) {
    return sb.from('puzzle_progress').upsert({ user_id: uid, xp: d.xp, data: d }, { onConflict: 'user_id' }).then(function (r) {
      if (r.error) throw r.error;
    });
  }
  function token() {
    if (!ready) return Promise.resolve('');
    return sb.auth.getSession().then(function (r) { return r.data.session ? r.data.session.access_token : ''; });
  }
  var chans = {};
  function pvpFind(sec) { return rpc('pvp_find', sec && sec !== 600 ? { p_seconds: sec } : {}); }
  function pvpCancel() { return rpc('pvp_cancel').catch(function () {}); }
  function pvpMove(id, u, s) { return rpc('pvp_move', { p_id: id, p_uci: u, p_san: s }); }
  function pvpAct(id, a, x, y) { return rpc('pvp_act', { p_id: id, p_act: a, p_res: x || null, p_reason: y || null }); }
  function pvpGet(id) { return sb.from('matches').select('*').eq('id', id).single().then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function oppProfile(id) { return sb.from('profiles').select('id,name,elo,title,avatar_url').eq('id', id).single().then(function (r) { if (r.error) throw r.error; return r.data; }); }
  function watch(id, cb) { try { chans[id] = sb.channel('m' + id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches', filter: 'id=eq.' + id }, function (p) { cb(p.new); }).subscribe(); } catch (e) {} }
  function unwatch(id) { if (chans[id]) { try { sb.removeChannel(chans[id]); } catch (e) {} delete chans[id]; } }
  return { adminHistory: adminHistory, histBySid: histBySid, reviewBySid: reviewBySid, token: token, puzzleLoad: puzzleLoad, puzzleSave: puzzleSave, pvpFind: pvpFind, histLoad: histLoad, histSave: histSave, pvpCancel: pvpCancel, pvpMove: pvpMove, pvpAct: pvpAct, pvpGet: pvpGet, oppProfile: oppProfile, watch: watch, unwatch: unwatch,
    init: init, ok: function () { return ready; }, signUp: signUp, signIn: signIn, signOut: signOut, restore: restore, getProfile: getProfile,
    uploadAvatar: uploadAvatar, updateName: updateName, updateProfile: updateProfile, getByName: getByName, saveCrowns: saveCrowns, claimEvent: claimEvent, submitBotGame: submitBotGame, leaderboard: leaderboard, errText: errText };
})();
