class LunoTeleportHost {
  constructor() {}

  static VERSION = '1.0.0';
  static CHANNEL_NAME = 'luno_teleport_v1';
  static _initialized = false;
  static _bc = null;
  static _sessions = new Map();
  static _pending = new Map();
  static _listeners = new Set();
  static _reqSeq = 0;
  static activeSid = null;
  static recentEvents = [];
  static isRelayWindow = false;

  static init() {
    if (LunoTeleportHost._initialized) return;
    LunoTeleportHost._initialized = true;
    if (typeof window === 'undefined') return;

    window.addEventListener('message', LunoTeleportHost._onWindowMessage);

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        LunoTeleportHost._bc = new BroadcastChannel(LunoTeleportHost.CHANNEL_NAME);
        LunoTeleportHost._bc.onmessage = LunoTeleportHost._onBroadcastMessage;
      } catch (e) {}
    }

    setInterval(function() {
      var now = Date.now();
      var changed = false;
      LunoTeleportHost._sessions.forEach(function(sess, sid) {
        if (!sess.viaRelay && sess.win && sess.win.closed) {
          LunoTeleportHost._sessions.delete(sid);
          if (LunoTeleportHost.activeSid === sid) LunoTeleportHost._pickNextActive();
          changed = true;
          return;
        }
        if (now - sess.lastSeen > 35000 && sess.alive) {
          sess.alive = false;
          changed = true;
        }
      });
      if (changed) LunoTeleportHost._notify('sessions-changed');
    }, 5000);
  }

  static async checkAndRunRelayPage() {
    if (typeof window === 'undefined' || !window.location) return false;
    var params = new URLSearchParams(window.location.search || '');
    if (params.get('tp_relay') !== '1') return false;
    var sid = params.get('sid') || '';

    if (typeof BroadcastChannel === 'undefined' || !window.opener) {
      return false;
    }

    var hostFound = await new Promise(function(resolve) {
      var probeBc = new BroadcastChannel(LunoTeleportHost.CHANNEL_NAME);
      var settled = false;
      var timer = setTimeout(function() {
        if (settled) return;
        settled = true;
        try { probeBc.close(); } catch (e) {}
        resolve(false);
      }, 280);

      probeBc.onmessage = function(ev) {
        var d = ev && ev.data;
        if (d && d.__lunoTpBc === 1 && d.type === 'BC_HOST_HERE') {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { probeBc.close(); } catch (e) {}
          resolve(true);
        }
      };

      probeBc.postMessage({ __lunoTpBc: 1, type: 'BC_FIND_HOST', sid: sid, ts: Date.now() });
    });

    if (!hostFound) {
      return false;
    }

    LunoTeleportHost.isRelayWindow = true;
    LunoTeleportHost._mountRelayBridgeUI(sid);
    return true;
  }

  static _mountRelayBridgeUI(initialSid) {
    var bc = new BroadcastChannel(LunoTeleportHost.CHANNEL_NAME);
    var openerWin = window.opener;
    var peerOrigin = '*';
    var boundSid = initialSid || '';
    var msgCount = 0;

    document.title = '🌀 Luno Teleport Relay';
    var root = document.getElementById('app-root') || document.body;
    root.innerHTML = [
      '<div style="min-height:100vh;background:#070a13;color:#e2e8f0;font-family:monospace;padding:1rem;box-sizing:border-box;display:flex;flex-direction:column;gap:0.75rem;">',
      '  <div style="border:2px solid #00f2fe;border-radius:10px;background:#0d1117;padding:0.9rem;display:flex;flex-direction:column;gap:0.55rem;">',
      '    <div style="display:flex;justify-content:space-between;align-items:center;">',
      '      <strong style="color:#00f2fe;font-size:0.95rem;">🌀 Teleport Sliver Relay</strong>',
      '      <span id="tp-relay-dot" style="font-size:0.72rem;color:#3fb950;background:#0d2818;border:1px solid #238636;padding:2px 8px;border-radius:10px;font-weight:bold;">● Bridging</span>',
      '    </div>',
      '    <div id="tp-relay-target" style="font-size:0.76rem;color:#cbd5e1;word-break:break-all;">Waiting for target page handshake...</div>',
      '    <div style="font-size:0.7rem;color:#8b949e;line-height:1.4;">',
      '      Connected to your already-open Luno Cockpit tab via same-origin BroadcastChannel. Keep this small window open in the background to maintain the postMessage pipe.',
      '    </div>',
      '    <div id="tp-relay-stats" style="font-size:0.72rem;color:#7ee787;">Messages relayed: 0</div>',
      '    <div style="display:flex;gap:0.45rem;margin-top:0.2rem;">',
      '      <button id="tp-relay-open-full" style="flex:1;padding:0.45rem;background:#21262d;color:#00f2fe;border:1px solid #00f2fe;border-radius:6px;cursor:pointer;font-family:monospace;font-size:0.74rem;font-weight:bold;">Open Full Luno Here</button>',
      '      <button id="tp-relay-close" style="padding:0.45rem 0.7rem;background:#2c080a;color:#ff7b72;border:1px solid #da3633;border-radius:6px;cursor:pointer;font-family:monospace;font-size:0.74rem;font-weight:bold;">✖ Close</button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    var targetEl = document.getElementById('tp-relay-target');
    var statsEl = document.getElementById('tp-relay-stats');
    var openFullBtn = document.getElementById('tp-relay-open-full');
    var closeBtn = document.getElementById('tp-relay-close');

    if (openFullBtn) {
      openFullBtn.onclick = function() {
        try { bc.close(); } catch (e) {}
        var cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
        if (typeof ClientApp !== 'undefined' && ClientApp.init) {
          LunoTeleportHost.isRelayWindow = false;
          ClientApp.init();
        }
      };
    }
    if (closeBtn) {
      closeBtn.onclick = function() {
        try { bc.postMessage({ __lunoTpBc: 1, type: 'BC_FROM_AGENT', origin: peerOrigin, env: { __lunoTp: 1, sid: boundSid, type: 'TP_BYE', payload: { relayClosed: true } } }); } catch (e) {}
        window.close();
      };
    }

    window.addEventListener('message', function(ev) {
      var d = ev && ev.data;
      if (!d || d.__lunoTp !== 1) return;
      if (ev.source !== openerWin) return;
      peerOrigin = ev.origin;
      if (d.sid) boundSid = d.sid;
      msgCount += 1;
      if (statsEl) statsEl.textContent = 'Messages relayed: ' + msgCount;
      if (d.type === 'TP_HELLO' && d.payload && targetEl) {
        targetEl.textContent = 'Target: ' + (d.payload.title || d.payload.host || d.payload.url) + ' (' + (d.payload.origin || peerOrigin) + ')';
      }
      bc.postMessage({ __lunoTpBc: 1, type: 'BC_FROM_AGENT', origin: ev.origin, env: d });
    });

    bc.onmessage = function(ev) {
      var m = ev && ev.data;
      if (!m || m.__lunoTpBc !== 1) return;
      if (m.type === 'BC_TO_AGENT' && m.env && (!boundSid || m.env.sid === boundSid)) {
        if (!openerWin || openerWin.closed) return;
        msgCount += 1;
        if (statsEl) statsEl.textContent = 'Messages relayed: ' + msgCount;
        try {
          openerWin.postMessage(m.env, m.targetOrigin || peerOrigin || '*');
        } catch (e) {}
      }
    };

    window.addEventListener('pagehide', function() {
      try {
        bc.postMessage({ __lunoTpBc: 1, type: 'BC_FROM_AGENT', origin: peerOrigin, env: { __lunoTp: 1, sid: boundSid, type: 'TP_BYE', payload: { relayClosed: true } } });
        bc.close();
      } catch (e) {}
    });
  }

  static _onWindowMessage(ev) {
    var d = ev && ev.data;
    if (!d || d.__lunoTp !== 1) return;
    LunoTeleportHost._handleAgentEnvelope(d, ev.origin, ev.source, false);
  }

  static _onBroadcastMessage(ev) {
    var m = ev && ev.data;
    if (!m || m.__lunoTpBc !== 1) return;
    if (m.type === 'BC_FIND_HOST' && !LunoTeleportHost.isRelayWindow) {
      if (LunoTeleportHost._bc) {
        LunoTeleportHost._bc.postMessage({ __lunoTpBc: 1, type: 'BC_HOST_HERE', hostVersion: LunoTeleportHost.VERSION, ts: Date.now() });
      }
      return;
    }
    if (m.type === 'BC_FROM_AGENT' && m.env) {
      LunoTeleportHost._handleAgentEnvelope(m.env, m.origin || '*', null, true);
    }
  }

  static _handleAgentEnvelope(d, origin, sourceWin, viaRelay) {
    var sid = d.sid;
    if (!sid) return;
    var now = Date.now();

    if (d.type === 'TP_HELLO') {
      var p = d.payload || {};
      var sess = {
        sid: sid,
        origin: origin || p.origin || '*',
        win: sourceWin || null,
        viaRelay: Boolean(viaRelay),
        url: p.url || '',
        host: p.host || '',
        title: p.title || p.host || 'Remote Page',
        agentVersion: p.agentVersion || '1.0.0',
        viewport: p.viewport || null,
        extensions: Array.isArray(p.extensions) ? p.extensions.slice() : [],
        connectedAt: LunoTeleportHost._sessions.has(sid) ? LunoTeleportHost._sessions.get(sid).connectedAt : now,
        lastSeen: now,
        alive: true
      };
      LunoTeleportHost._sessions.set(sid, sess);
      LunoTeleportHost.activeSid = sid;

      LunoTeleportHost._postToSession(sess, {
        __lunoTp: 1,
        sid: sid,
        type: 'TP_WELCOME',
        ts: now,
        payload: { hostVersion: LunoTeleportHost.VERSION, viaRelay: Boolean(viaRelay) }
      });

      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast('🌀 Teleport linked: ' + sess.title.slice(0, 40), 'success', '🌀');
      }
      LunoTeleportHost._notify('connected', sess);
      return;
    }

    var existing = LunoTeleportHost._sessions.get(sid);
    if (!existing) return;
    if (!viaRelay && existing.origin && existing.origin !== '*' && origin !== existing.origin) return;
    existing.lastSeen = now;
    existing.alive = true;

    if (d.type === 'TP_BYE') {
      LunoTeleportHost._sessions.delete(sid);
      if (LunoTeleportHost.activeSid === sid) LunoTeleportHost._pickNextActive();
      LunoTeleportHost._notify('disconnected', existing);
      return;
    }

    if (d.type === 'TP_PING') {
      if (d.payload && d.payload.url) existing.url = d.payload.url;
      if (d.payload && d.payload.title) existing.title = d.payload.title;
      LunoTeleportHost._postToSession(existing, { __lunoTp: 1, sid: sid, id: d.id, type: 'TP_PONG', ts: now, payload: {} });
      return;
    }

    if (d.type === 'TP_PONG') {
      if (d.payload && d.payload.url) existing.url = d.payload.url;
      if (d.payload && d.payload.title) existing.title = d.payload.title;
      var pendPing = d.id ? LunoTeleportHost._pending.get(d.id) : null;
      if (pendPing) {
        clearTimeout(pendPing.timer);
        LunoTeleportHost._pending.delete(d.id);
        pendPing.resolve({ ok: true, sid: sid, data: d.payload || {}, ms: now - pendPing.t0 });
      }
      return;
    }

    if (d.type === 'TP_RES') {
      var pend = d.id ? LunoTeleportHost._pending.get(d.id) : null;
      if (pend) {
        clearTimeout(pend.timer);
        LunoTeleportHost._pending.delete(d.id);
        var resPayload = d.payload || {};
        pend.resolve({
          ok: Boolean(resPayload.ok),
          data: resPayload.data,
          error: resPayload.error || null,
          ms: typeof resPayload.ms === 'number' ? resPayload.ms : (now - pend.t0),
          sid: sid
        });
      }
      return;
    }

    if (d.type === 'TP_EVENT') {
      var evObj = {
        sid: sid,
        title: existing.title,
        host: existing.host,
        ts: now,
        payload: d.payload || {}
      };
      if (evObj.payload.event === 'ext-registered' && evObj.payload.name) {
        if (existing.extensions.indexOf(evObj.payload.name) === -1) {
          existing.extensions.push(evObj.payload.name);
        }
      }
      LunoTeleportHost.recentEvents.unshift(evObj);
      if (LunoTeleportHost.recentEvents.length > 50) LunoTeleportHost.recentEvents.pop();
      LunoTeleportHost._notify('event', evObj);
    }
  }

  static _postToSession(sess, env) {
    if (sess.viaRelay) {
      if (LunoTeleportHost._bc) {
        LunoTeleportHost._bc.postMessage({ __lunoTpBc: 1, type: 'BC_TO_AGENT', targetOrigin: sess.origin, env: env });
        return true;
      }
      return false;
    }
    if (sess.win && !sess.win.closed) {
      sess.win.postMessage(env, sess.origin || '*');
      return true;
    }
    return false;
  }

  static _pickNextActive() {
    var keys = Array.from(LunoTeleportHost._sessions.keys());
    LunoTeleportHost.activeSid = keys.length ? keys[keys.length - 1] : null;
  }

  static listSessions() {
    var out = [];
    LunoTeleportHost._sessions.forEach(function(s) {
      out.push({
        sid: s.sid,
        url: s.url,
        origin: s.origin,
        host: s.host,
        title: s.title,
        viewport: s.viewport,
        extensions: s.extensions.slice(),
        connectedAt: s.connectedAt,
        lastSeen: s.lastSeen,
        alive: s.alive,
        viaRelay: s.viaRelay,
        isActive: s.sid === LunoTeleportHost.activeSid
      });
    });
    return out;
  }

  static getActiveSession(opts) {
    var o = opts || {};
    if (o.sid && LunoTeleportHost._sessions.has(o.sid)) {
      return LunoTeleportHost._sessions.get(o.sid);
    }
    if (o.match) {
      var needle = String(o.match).toLowerCase();
      var found = null;
      LunoTeleportHost._sessions.forEach(function(s) {
        if (!found && ((s.url || '').toLowerCase().indexOf(needle) !== -1 || (s.title || '').toLowerCase().indexOf(needle) !== -1 || (s.host || '').toLowerCase().indexOf(needle) !== -1)) {
          found = s;
        }
      });
      if (found) return found;
    }
    if (LunoTeleportHost.activeSid && LunoTeleportHost._sessions.has(LunoTeleportHost.activeSid)) {
      return LunoTeleportHost._sessions.get(LunoTeleportHost.activeSid);
    }
    var first = LunoTeleportHost._sessions.values().next();
    return first && !first.done ? first.value : null;
  }

  static setActive(sid) {
    if (LunoTeleportHost._sessions.has(sid)) {
      LunoTeleportHost.activeSid = sid;
      LunoTeleportHost._notify('active-changed', LunoTeleportHost._sessions.get(sid));
      return true;
    }
    return false;
  }

  static send(payload, opts) {
    var o = opts || {};
    var sess = LunoTeleportHost.getActiveSession(o);
    if (!sess) {
      return Promise.resolve({
        ok: false,
        error: 'NO_TELEPORT_SESSION: No remote tab is connected. Open Docs -> Teleport and click the Luno Link bookmarklet on your target page.'
      });
    }

    var reqId = 'req_' + (++LunoTeleportHost._reqSeq) + '_' + Date.now().toString(36);
    var timeoutMs = typeof o.timeoutMs === 'number' ? o.timeoutMs : 15000;

    return new Promise(function(resolve) {
      var timer = setTimeout(function() {
        LunoTeleportHost._pending.delete(reqId);
        resolve({ ok: false, sid: sess.sid, error: 'TELEPORT_TIMEOUT after ' + timeoutMs + 'ms' });
      }, timeoutMs);

      LunoTeleportHost._pending.set(reqId, { resolve: resolve, timer: timer, t0: Date.now(), sid: sess.sid });

      var posted = LunoTeleportHost._postToSession(sess, {
        __lunoTp: 1,
        sid: sess.sid,
        id: reqId,
        type: o.msgType || 'TP_CMD',
        ts: Date.now(),
        payload: payload || {}
      });

      if (!posted) {
        clearTimeout(timer);
        LunoTeleportHost._pending.delete(reqId);
        resolve({ ok: false, sid: sess.sid, error: 'TELEPORT_POST_FAILED: Target window is closed or unreachable.' });
      }
    });
  }

  static ping(opts) {
    return LunoTeleportHost.send({}, Object.assign({}, opts || {}, { msgType: 'TP_PING', timeoutMs: 4000 }));
  }

  static run(opOrSteps, opts) {
    var payload = Array.isArray(opOrSteps) ? { op: 'pipe', steps: opOrSteps } : opOrSteps;
    return LunoTeleportHost.send(payload, opts);
  }

  static page(opts) { return LunoTeleportHost.send({ op: 'page' }, opts); }
  static outline(params, opts) { return LunoTeleportHost.send(Object.assign({ op: 'outline' }, params || {}), opts); }
  static query(sel, params, opts) { return LunoTeleportHost.send(Object.assign({ op: 'query', sel: sel }, params || {}), opts); }
  static findText(pattern, params, opts) { return LunoTeleportHost.send(Object.assign({ op: 'findText', pattern: pattern }, params || {}), opts); }
  static tree(target, params, opts) {
    var t = typeof target === 'string' ? (target.charAt(0) === 'r' && /^r\d+$/.test(target) ? { ref: target } : { sel: target }) : (target || {});
    return LunoTeleportHost.send(Object.assign({ op: 'tree' }, t, params || {}), opts);
  }
  static ancestors(target, params, opts) {
    var t = typeof target === 'string' ? (target.charAt(0) === 'r' && /^r\d+$/.test(target) ? { ref: target } : { sel: target }) : (target || {});
    return LunoTeleportHost.send(Object.assign({ op: 'ancestors' }, t, params || {}), opts);
  }
  static highlight(target, params, opts) {
    var t = typeof target === 'string' ? (target.charAt(0) === 'r' && /^r\d+$/.test(target) ? { ref: target } : { sel: target }) : (target || {});
    return LunoTeleportHost.send(Object.assign({ op: 'highlight' }, t, params || {}), opts);
  }
  static click(target, opts) {
    var t = typeof target === 'string' ? (target.charAt(0) === 'r' && /^r\d+$/.test(target) ? { ref: target } : { sel: target }) : (target || {});
    return LunoTeleportHost.send(Object.assign({ op: 'click' }, t), opts);
  }
  static type(target, text, params, opts) {
    var t = typeof target === 'string' ? (target.charAt(0) === 'r' && /^r\d+$/.test(target) ? { ref: target } : { sel: target }) : (target || {});
    return LunoTeleportHost.send(Object.assign({ op: 'type', text: text }, t, params || {}), opts);
  }
  static watch(watchId, params, opts) { return LunoTeleportHost.send(Object.assign({ op: 'watch', watchId: watchId }, params || {}), opts); }
  static unwatch(watchId, opts) { return LunoTeleportHost.send({ op: 'unwatch', watchId: watchId || 'all' }, opts); }
  static mount(slotId, params, opts) { return LunoTeleportHost.send(Object.assign({ op: 'mount', slotId: slotId }, params || {}), opts); }
  static unmount(slotId, opts) { return LunoTeleportHost.send({ op: 'unmount', slotId: slotId || 'all' }, opts); }
  static ext(extName, cmd, params, opts) { return LunoTeleportHost.send({ op: 'ext.call', ext: extName, cmd: cmd, params: params || {} }, opts); }

  static subscribe(fn) {
    if (typeof fn === 'function') LunoTeleportHost._listeners.add(fn);
    return function() { LunoTeleportHost._listeners.delete(fn); };
  }

  static _notify(kind, detail) {
    LunoTeleportHost._listeners.forEach(function(fn) {
      try { fn({ kind: kind, detail: detail, sessions: LunoTeleportHost.listSessions() }); } catch (e) {}
    });
  }
}

globalThis.LunoTeleportHost = LunoTeleportHost;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoTeleportHost;