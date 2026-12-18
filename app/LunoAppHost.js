/**
 * LunoAppHost — Luno-Side App Connection & Execution Controller
 * Discovers and runs code inside live Luno apps with strict preference order:
 *   1. Iframe or window opened by THIS Luno instance (same-origin)
 *   2. Any live same-origin tab running the target app (via BroadcastChannel)
 *   3. Optional LunoExtension fallback (only if the Chrome extension is installed)
 */
class LunoAppHost {
  static VERSION = '1.0.0';
  static CHANNEL_NAME = 'luno_app_bridge_v1';
  static _initialized = false;
  static _bc = null;
  static _hostId = null;
  static _iframes = new Map();       // projectLower -> iframeEl
  static _openedWindows = new Map(); // projectLower -> Window
  static _apps = new Map();          // appId -> { info, win, transport, lastSeen }
  static _pending = new Map();       // reqId -> { resolve, timer }
  static _readyWaiters = [];         // [{ projectLower, hostIdOnly, resolve, timer }]
  static _listeners = new Set();
  static _recentEvents = [];
  static _reqSeq = 0;

  static get hostId() {
    if (!LunoAppHost._hostId) {
      try {
        const saved = sessionStorage.getItem('luno_cockpit_host_id');
        if (saved) LunoAppHost._hostId = saved;
      } catch (_) {}
      if (!LunoAppHost._hostId) {
        LunoAppHost._hostId = 'luno_' + Math.random().toString(36).slice(2, 8) + '_' + Date.now().toString(36);
        try { sessionStorage.setItem('luno_cockpit_host_id', LunoAppHost._hostId); } catch (_) {}
      }
    }
    return LunoAppHost._hostId;
  }

  static init() {
    if (LunoAppHost._initialized || typeof window === 'undefined') return;
    LunoAppHost._initialized = true;
    void LunoAppHost.hostId;

    window.addEventListener('message', LunoAppHost._onWindowMessage);
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        LunoAppHost._bc = new BroadcastChannel(LunoAppHost.CHANNEL_NAME);
        LunoAppHost._bc.onmessage = (ev) => LunoAppHost._onEnvelope(ev.data, null, 'bc');
      } catch (_) {}
    }

    // Discover already-open same-origin apps quietly on boot
    setTimeout(() => { LunoAppHost.discoverApps('', { timeoutMs: 250 }).catch(() => {}); }, 200);
  }

  static tagUrlWithHost(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return rawUrl;
    try {
      const u = new URL(rawUrl, window.location.origin);
      if (u.origin === window.location.origin) {
        u.searchParams.set('lunoHost', LunoAppHost.hostId);
      }
      return u.toString();
    } catch (_) {
      return rawUrl;
    }
  }

  static openAppWindow(projectName, rawUrl) {
    LunoAppHost.init();
    const url = LunoAppHost.tagUrlWithHost(rawUrl);
    const key = String(projectName || '').toLowerCase();
    const winName = key ? ('luno_app_' + key) : '_blank';
    const win = window.open(url, winName);
    if (win && key) {
      LunoAppHost._openedWindows.set(key, win);
    }
    return win;
  }

  static registerIframe(projectName, iframeEl) {
    LunoAppHost.init();
    const key = String(projectName || '').toLowerCase();
    if (!key) return;
    if (iframeEl) {
      LunoAppHost._iframes.set(key, iframeEl);
    } else {
      LunoAppHost._iframes.delete(key);
    }
  }

  static unregisterIframe(projectName) {
    const key = String(projectName || '').toLowerCase();
    LunoAppHost._iframes.delete(key);
  }

  static _onWindowMessage(ev) {
    const d = ev && ev.data;
    if (!d || d.__lunoApp !== 1) return;
    if (window.location.origin && ev.origin && ev.origin !== 'null' && ev.origin !== window.location.origin) return;
    LunoAppHost._onEnvelope(d, ev.source || null, 'window');
  }

  static _onEnvelope(d, sourceWin, transport) {
    if (!d || d.__lunoApp !== 1) return;
    const now = Date.now();

    if (d.type === 'APP_HELLO' || d.type === 'APP_PONG') {
      const info = d.info || {};
      if (!info.appId) return;
      const existing = LunoAppHost._apps.get(info.appId);
      const entry = {
        info,
        win: sourceWin || (existing && existing.win) || null,
        transport: sourceWin ? 'window' : (existing?.win ? 'window' : transport),
        lastSeen: now
      };
      LunoAppHost._apps.set(info.appId, entry);

      if (d.reqId && LunoAppHost._pending.has(d.reqId)) {
        const p = LunoAppHost._pending.get(d.reqId);
        if (p.collectList) {
          p.collectList.set(info.appId, entry);
        } else {
          clearTimeout(p.timer);
          LunoAppHost._pending.delete(d.reqId);
          p.resolve({ ok: true, entry });
        }
      }

      if (d.type === 'APP_HELLO') {
        const pLow = String(info.project || '').toLowerCase();
        for (let i = LunoAppHost._readyWaiters.length - 1; i >= 0; i--) {
          const w = LunoAppHost._readyWaiters[i];
          if ((!w.projectLower || w.projectLower === pLow) && (!w.hostIdOnly || info.lunoHostId === LunoAppHost.hostId)) {
            clearTimeout(w.timer);
            LunoAppHost._readyWaiters.splice(i, 1);
            w.resolve(entry);
          }
        }
        LunoAppHost._notify('app-connected', entry);
      }
      return;
    }

    if (d.type === 'APP_BYE') {
      if (d.appId) {
        LunoAppHost._apps.delete(d.appId);
        LunoAppHost._notify('app-disconnected', { appId: d.appId, project: d.project || '' });
      }
      return;
    }

    if (d.type === 'APP_EXEC_RES' || d.type === 'APP_RELOADING') {
      const p = d.reqId ? LunoAppHost._pending.get(d.reqId) : null;
      if (p) {
        clearTimeout(p.timer);
        LunoAppHost._pending.delete(d.reqId);
        p.resolve(d);
      }
      return;
    }

    if (d.type === 'APP_EVENT') {
      LunoAppHost._recentEvents.unshift({
        appId: d.appId,
        project: d.project,
        event: d.event,
        data: d.data,
        ts: d.ts || now
      });
      if (LunoAppHost._recentEvents.length > 40) LunoAppHost._recentEvents.pop();
      LunoAppHost._notify('app-event', d);
    }
  }

  static _postToWindow(win, msg) {
    if (!win) return false;
    try {
      if (win.closed) return false;
      const targetOrigin = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : '*';
      win.postMessage(msg, targetOrigin);
      return true;
    } catch (_) {
      return false;
    }
  }

  static _broadcast(msg) {
    if (LunoAppHost._bc) {
      try { LunoAppHost._bc.postMessage(msg); return true; } catch (_) {}
    }
    return false;
  }

  static _rankCandidates(entries, projectName) {
    const wantProj = String(projectName || '').toLowerCase();
    const myHostId = LunoAppHost.hostId;
    const trackedIframeWin = wantProj ? (LunoAppHost._iframes.get(wantProj)?.contentWindow || null) : null;
    const trackedOpenedWin = wantProj ? (LunoAppHost._openedWindows.get(wantProj) || null) : null;

    const score = (entry) => {
      const info = entry.info || {};
      let s = 0;
      if (wantProj && String(info.project || '').toLowerCase() === wantProj) s += 1000;
      if (trackedIframeWin && entry.win === trackedIframeWin) s += 500;
      if (trackedOpenedWin && !trackedOpenedWin.closed && entry.win === trackedOpenedWin) s += 450;
      if (info.lunoHostId && info.lunoHostId === myHostId) s += 300;
      if (info.isIframe) s += 40;
      if (entry.win && !entry.win.closed) s += 20;
      return s;
    };

    return entries
      .filter(e => !wantProj || String(e.info?.project || '').toLowerCase() === wantProj)
      .sort((a, b) => {
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return (b.info?.bootedAt || 0) - (a.info?.bootedAt || 0);
      });
  }

  static async discoverApps(projectName = '', opts = {}) {
    LunoAppHost.init();
    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 280;
    const reqId = 'disc_' + (++LunoAppHost._reqSeq) + '_' + Date.now().toString(36);
    const collected = new Map();

    const discoverMsg = {
      __lunoApp: 1,
      type: 'APP_DISCOVER',
      reqId,
      hostId: LunoAppHost.hostId,
      project: projectName || ''
    };

    const donePromise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        LunoAppHost._pending.delete(reqId);
        resolve(Array.from(collected.values()));
      }, timeoutMs);
      LunoAppHost._pending.set(reqId, { collectList: collected, timer, resolve });
    });

    // Ping tracked iframes & Luno-opened windows directly first
    LunoAppHost._iframes.forEach((iframeEl, key) => {
      if (!iframeEl || !iframeEl.isConnected) {
        LunoAppHost._iframes.delete(key);
        return;
      }
      if (iframeEl.contentWindow) {
        LunoAppHost._postToWindow(iframeEl.contentWindow, discoverMsg);
      }
    });

    LunoAppHost._openedWindows.forEach((win, key) => {
      if (!win || win.closed) {
        LunoAppHost._openedWindows.delete(key);
        return;
      }
      LunoAppHost._postToWindow(win, discoverMsg);
    });

    // Also ping all same-origin tabs via BroadcastChannel
    LunoAppHost._broadcast(discoverMsg);

    const liveEntries = await donePromise;
    return LunoAppHost._rankCandidates(liveEntries, projectName);
  }

  static _extRpc(op, args = {}, opts = {}) {
    const reqId = 'apphost_ext_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 2500;
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onRes);
        resolve({ ok: false, noExtension: true, error: 'LunoExtension not detected' });
      }, timeoutMs);
      function onRes(ev) {
        const d = ev && ev.data;
        if (!d || d.type !== 'LUNO_EXT_RPC_RES' || d.requestId !== reqId) return;
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('message', onRes);
        resolve(d);
      }
      window.addEventListener('message', onRes);
      window.postMessage({
        type: 'LUNO_EXT_RPC_REQ',
        requestId: reqId,
        tabId: opts.tabId || null,
        urlMatch: opts.urlMatch || null,
        op,
        args
      }, '*');
    });
  }

  static waitForAppHello(projectName, timeoutMs = 8000, hostIdOnly = false) {
    return new Promise((resolve) => {
      const pLow = String(projectName || '').toLowerCase();
      const timer = setTimeout(() => {
        const idx = LunoAppHost._readyWaiters.findIndex(w => w.timer === timer);
        if (idx !== -1) LunoAppHost._readyWaiters.splice(idx, 1);
        resolve(null);
      }, timeoutMs);
      LunoAppHost._readyWaiters.push({ projectLower: pLow, hostIdOnly, resolve, timer });
    });
  }

  static async reloadApp(targetEntry, projectName, timeoutMs = 8000) {
    const waitPromise = LunoAppHost.waitForAppHello(projectName, timeoutMs, false);
    const reqId = 'rel_' + (++LunoAppHost._reqSeq) + '_' + Date.now().toString(36);
    const msg = {
      __lunoApp: 1,
      type: 'APP_RELOAD',
      reqId,
      targetAppId: targetEntry.info.appId,
      project: projectName || ''
    };
    if (targetEntry.win && !targetEntry.win.closed) {
      LunoAppHost._postToWindow(targetEntry.win, msg);
    } else {
      LunoAppHost._broadcast(msg);
    }
    const freshEntry = await waitPromise;
    return freshEntry;
  }

  static async listConnectedApps(projectName = '') {
    const sameOrigin = await LunoAppHost.discoverApps(projectName, { timeoutMs: 260 });
    const list = sameOrigin.map((e, idx) => ({
      rank: idx + 1,
      transport: e.info.lunoHostId === LunoAppHost.hostId
        ? (e.info.isIframe ? 'luno-iframe' : 'luno-window')
        : 'same-origin-bc',
      ownedByThisLuno: e.info.lunoHostId === LunoAppHost.hostId,
      ...e.info
    }));

    const extCheck = await LunoAppHost._extRpc('findAppTabs', { project: projectName || '' }, { timeoutMs: 1200 });
    if (extCheck && extCheck.ok && Array.isArray(extCheck.result)) {
      extCheck.result.forEach(t => {
        if (!list.some(item => item.url === t.url)) {
          list.push({
            rank: list.length + 1,
            transport: 'extension-tab',
            ownedByThisLuno: false,
            tabId: t.id,
            project: t.project || projectName || '',
            title: t.title || '',
            url: t.url || ''
          });
        }
      });
    }
    return list;
  }

  static async execInApp(code, options = {}) {
    LunoAppHost.init();
    const opts = options || {};
    const projectName = opts.project || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : '');
    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 15000;

    if (!projectName || projectName === 'Luno') {
      return {
        ok: false,
        error: 'Target project is set to [Luno]. Switch Luno Target to a sibling app (or set data-project="AppName") to use RUN: APP — or use RUN: LUNO for Luno itself.'
      };
    }

    // 1. Discover live same-origin app instances (prioritizing Luno-opened iframe / window)
    let ranked = await LunoAppHost.discoverApps(projectName, { timeoutMs: 300 });
    let target = ranked[0] || null;

    // 2. If reload requested on a live same-origin target, reload & await APP_HELLO
    if (target && opts.reload) {
      const reloaded = await LunoAppHost.reloadApp(target, projectName, 8000);
      if (reloaded) {
        target = reloaded;
      } else {
        ranked = await LunoAppHost.discoverApps(projectName, { timeoutMs: 400 });
        target = ranked[0] || target;
      }
    }

    // 3. Execute on same-origin target if found
    if (target) {
      const reqId = 'exec_' + (++LunoAppHost._reqSeq) + '_' + Date.now().toString(36);
      const execMsg = {
        __lunoApp: 1,
        type: 'APP_EXEC',
        reqId,
        hostId: LunoAppHost.hostId,
        targetAppId: target.info.appId,
        project: projectName,
        code: String(code || ''),
        input: opts.input !== undefined ? opts.input : opts.prev,
        prev: opts.prev !== undefined ? opts.prev : opts.input,
        steps: opts.steps || {},
        stepId: opts.stepId || null,
        stepIndex: opts.stepIndex !== undefined ? opts.stepIndex : 0
      };

      const res = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          LunoAppHost._pending.delete(reqId);
          resolve({ ok: false, error: `Timeout waiting for [${projectName}] app response (${timeoutMs}ms)` });
        }, timeoutMs);
        LunoAppHost._pending.set(reqId, { resolve, timer });

        let sent = false;
        if (target.win && !target.win.closed) {
          sent = LunoAppHost._postToWindow(target.win, execMsg);
        }
        if (!sent) {
          sent = LunoAppHost._broadcast(execMsg);
        }
        if (!sent) {
          clearTimeout(timer);
          LunoAppHost._pending.delete(reqId);
          resolve({ ok: false, error: `Could not post command to [${projectName}] window.` });
        }
      });

      const via = target.info.lunoHostId === LunoAppHost.hostId
        ? (target.info.isIframe ? 'luno-iframe' : 'luno-window')
        : 'same-origin-tab';

      return {
        ok: Boolean(res && res.ok),
        result: res ? res.result : undefined,
        logs: (res && Array.isArray(res.logs)) ? res.logs : [],
        error: res && !res.ok ? (res.error || 'App execution failed') : null,
        ms: res && typeof res.ms === 'number' ? res.ms : 0,
        via,
        info: (res && res.info) || target.info
      };
    }

    // 4. Fallback: LunoExtension (only if installed — no bookmarklet fallback)
    const extRes = await LunoAppHost._extRpc('execInApp', {
      project: projectName,
      code: String(code || ''),
      input: opts.input !== undefined ? opts.input : opts.prev,
      prev: opts.prev !== undefined ? opts.prev : opts.input,
      steps: opts.steps || {},
      stepId: opts.stepId || null,
      stepIndex: opts.stepIndex !== undefined ? opts.stepIndex : 0,
      reload: Boolean(opts.reload)
    }, { timeoutMs: Math.max(timeoutMs, 8000) });

    if (extRes && extRes.ok && extRes.result) {
      const r = extRes.result;
      return {
        ok: Boolean(r.ok),
        result: r.result,
        logs: Array.isArray(r.logs) ? r.logs : [],
        error: r.ok ? null : (r.error || 'Extension app execution failed'),
        ms: r.ms || 0,
        via: 'luno-extension',
        info: r.info || { project: projectName, tabId: r.tabId, url: r.url }
      };
    }

    const extHint = (extRes && !extRes.noExtension && extRes.error)
      ? ` (Extension: ${extRes.error})`
      : '';

    return {
      ok: false,
      error: `No running instance of [${projectName}] found${extHint}. Open [${projectName}] using "Open ${projectName} ↗" or "In-Page" in Luno's header.`
    };
  }

  static subscribe(fn) {
    if (typeof fn === 'function') LunoAppHost._listeners.add(fn);
    return () => LunoAppHost._listeners.delete(fn);
  }

  static _notify(kind, detail) {
    LunoAppHost._listeners.forEach(fn => {
      try { fn({ kind, detail }); } catch (_) {}
    });
  }
}

globalThis.LunoAppHost = LunoAppHost;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoAppHost;