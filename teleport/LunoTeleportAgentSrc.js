class LunoTeleportAgentSrc {
  constructor() {}

  static VERSION = '1.0.0';

  static agentBoot(cfg) {
    var NS = '__lunoTp';
    var VER = '1.0.0';
    var hostOrigin = (cfg && cfg.lunoOrigin) || 'http://localhost:8080';
    var lunoUrl = (cfg && cfg.lunoUrl) || (hostOrigin + '/');
    var popupMode = !(cfg && cfg.popupMode === false);

    if (window.__LUNO_TELEPORT__ && typeof window.__LUNO_TELEPORT__.reconnect === 'function') {
      window.__LUNO_TELEPORT__.reconnect(cfg);
      return;
    }

    var sid = 'tp_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
    var hostWin = null;
    var connected = false;
    var helloTimer = null;
    var pingTimer = null;
    var refCounter = 0;
    var refMap = new Map();
    var elToRef = new WeakMap();
    var watchers = new Map();
    var mounts = new Map();
    var overlays = new Map();
    var extensions = new Map();

    function showToast(msg, borderColor, actionLabel, actionFn) {
      try {
        var hostId = '__luno_tp_toast_host__';
        var existing = document.getElementById(hostId);
        if (existing) existing.remove();
        var host = document.createElement('div');
        host.id = hostId;
        host.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:2147483647;pointer-events:auto;';
        var sh = host.attachShadow({ mode: 'open' });
        var box = document.createElement('div');
        var col = borderColor || '#00f2fe';
        box.style.cssText = 'background:#0d1117;color:#f0f6fc;border:2px solid ' + col + ';border-radius:10px;padding:8px 13px;font-family:monospace;font-size:12px;font-weight:700;box-shadow:0 8px 28px rgba(0,0,0,0.75);display:flex;align-items:center;gap:10px;max-width:340px;';
        var span = document.createElement('span');
        span.textContent = msg;
        box.appendChild(span);
        if (actionLabel && typeof actionFn === 'function') {
          var btn = document.createElement('button');
          btn.textContent = actionLabel;
          btn.style.cssText = 'background:' + col + ';color:#070a13;border:none;border-radius:6px;padding:4px 9px;font-family:monospace;font-size:11px;font-weight:800;cursor:pointer;';
          btn.onclick = function() { host.remove(); actionFn(); };
          box.appendChild(btn);
        }
        sh.appendChild(box);
        (document.body || document.documentElement).appendChild(host);
        if (!actionLabel) {
          setTimeout(function() { if (host.parentNode) host.remove(); }, 2800);
        }
      } catch (e) {}
    }

    function sendMsg(type, payload, id) {
      if (!hostWin || hostWin.closed) return false;
      try {
        var env = {};
        env[NS] = 1;
        env.sid = sid;
        env.type = type;
        env.ts = Date.now();
        if (id !== undefined) env.id = id;
        env.payload = payload || {};
        hostWin.postMessage(env, hostOrigin);
        return true;
      } catch (e) {
        return false;
      }
    }

    function makeRef(el) {
      if (!el || el.nodeType !== 1) return null;
      var existing = elToRef.get(el);
      if (existing && refMap.get(existing) === el) return existing;
      refCounter += 1;
      var r = 'r' + refCounter;
      refMap.set(r, el);
      elToRef.set(el, r);
      if (refMap.size > 1500) {
        var keys = Array.from(refMap.keys());
        for (var i = 0; i < 400; i++) {
          var k = keys[i];
          var node = refMap.get(k);
          if (!node || !node.isConnected) refMap.delete(k);
        }
      }
      return r;
    }

    function getRef(r) {
      var el = refMap.get(r);
      if (!el) throw new Error('UNKNOWN_REF: ' + r);
      if (!el.isConnected) {
        refMap.delete(r);
        throw new Error('STALE_REF: ' + r);
      }
      return el;
    }

    function isVisible(el) {
      if (!el || !el.isConnected) return false;
      var cs = window.getComputedStyle(el);
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
      var r = el.getBoundingClientRect();
      return (r.width > 0 || r.height > 0);
    }

    function isLikelyHash(str) {
      if (!str || str.length > 42) return true;
      if (/^[a-z]{1,4}_[a-zA-Z0-9_-]{6,}$/.test(str)) return true;
      if (/[0-9]{4,}/.test(str)) return true;
      if (/^css-|^sc-|^q-box|^_ngcontent|^ng-tns/.test(str)) return true;
      return false;
    }

    function cssEsc(v) {
      if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(v);
      return String(v).replace(/([!"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~])/g, '\\$1');
    }

    function isUnique(sel) {
      try {
        return document.querySelectorAll(sel).length === 1;
      } catch (e) {
        return false;
      }
    }

    function shortSel(el) {
      if (!el || el.nodeType !== 1) return '';
      var tag = el.tagName.toLowerCase();
      if (el.id && !isLikelyHash(el.id)) {
        var byId = '#' + cssEsc(el.id);
        if (isUnique(byId)) return byId;
      }
      var keyAttrs = ['data-testid', 'data-test-id', 'data-id', 'aria-label', 'name', 'placeholder'];
      for (var i = 0; i < keyAttrs.length; i++) {
        var aName = keyAttrs[i];
        var aVal = el.getAttribute(aName);
        if (aVal && aVal.length <= 60) {
          var cand = tag + '[' + aName + '="' + aVal.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]';
          if (isUnique(cand)) return cand;
        }
      }
      var parts = [];
      var cur = el;
      var guard = 0;
      while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement && guard < 5) {
        guard += 1;
        var t = cur.tagName.toLowerCase();
        if (cur.id && !isLikelyHash(cur.id)) {
          parts.unshift('#' + cssEsc(cur.id));
          break;
        }
        var clsStr = '';
        if (cur.classList && cur.classList.length) {
          var good = [];
          for (var c = 0; c < cur.classList.length && good.length < 2; c++) {
            var cn = cur.classList[c];
            if (cn && !isLikelyHash(cn)) good.push('.' + cssEsc(cn));
          }
          clsStr = good.join('');
        }
        var seg = t + clsStr;
        var parent = cur.parentElement;
        if (parent) {
          var same = 0;
          var idx = 0;
          for (var s = 0; s < parent.children.length; s++) {
            if (parent.children[s].tagName === cur.tagName) {
              same += 1;
              if (parent.children[s] === cur) idx = same;
            }
          }
          if (same > 1 && !clsStr) seg += ':nth-of-type(' + idx + ')';
        }
        parts.unshift(seg);
        var joined = parts.join(' > ');
        if (isUnique(joined)) return joined;
        cur = cur.parentElement;
      }
      return parts.join(' > ');
    }

    function cleanText(str, maxLen) {
      var s = String(str || '').replace(/\s+/g, ' ').trim();
      var lim = typeof maxLen === 'number' ? maxLen : 160;
      if (lim > 0 && s.length > lim) return s.slice(0, lim) + '...';
      return s;
    }

    function roundRect(el) {
      var r = el.getBoundingClientRect();
      return {
        x: Math.round(r.left),
        y: Math.round(r.top),
        w: Math.round(r.width),
        h: Math.round(r.height)
      };
    }

    function describeEl(el, fields, maxText) {
      var fList = Array.isArray(fields) && fields.length
        ? fields
        : ['ref', 'sel', 'tag', 'id', 'role', 'aria', 'text', 'rect'];
      var out = {};
      for (var i = 0; i < fList.length; i++) {
        var f = fList[i];
        if (f === 'ref') out.ref = makeRef(el);
        else if (f === 'sel') out.sel = shortSel(el);
        else if (f === 'tag') out.tag = el.tagName.toLowerCase();
        else if (f === 'id') { if (el.id) out.id = el.id; }
        else if (f === 'cls') {
          var cn = typeof el.className === 'string' ? el.className.trim() : '';
          if (cn) out.cls = cn.length > 120 ? cn.slice(0, 120) + '...' : cn;
        } else if (f === 'role') {
          var rl = el.getAttribute('role');
          if (rl) out.role = rl;
        } else if (f === 'aria') {
          var al = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
          if (al) out.aria = cleanText(al, 80);
        } else if (f === 'text') {
          var tx = cleanText(el.innerText || el.textContent || '', maxText);
          if (tx) out.text = tx;
        } else if (f === 'val') {
          if ('value' in el && el.value !== undefined) out.val = cleanText(el.value, maxText);
        } else if (f === 'href') {
          if (el.href) out.href = String(el.href).slice(0, 240);
        } else if (f === 'src') {
          if (el.src) out.src = String(el.src).slice(0, 240);
        } else if (f === 'rect') out.rect = roundRect(el);
        else if (f === 'visible') out.visible = isVisible(el);
        else if (f === 'editable') out.editable = Boolean(el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT');
        else if (f === 'childCount') out.childCount = el.children ? el.children.length : 0;
        else if (f === 'attrs') {
          var amap = {};
          for (var a = 0; a < el.attributes.length; a++) {
            var at = el.attributes[a];
            if (/^(id|role|type|name|placeholder|contenteditable|aria-|data-)/i.test(at.name)) {
              amap[at.name] = cleanText(at.value, 100);
            }
          }
          out.attrs = amap;
        }
      }
      return out;
    }

    function resolveRoot(rootSpec, pipeVars) {
      if (!rootSpec) return document;
      if (typeof rootSpec === 'string') {
        if (refMap.has(rootSpec)) return getRef(rootSpec);
        if (pipeVars && pipeVars[rootSpec]) {
          var pv = pipeVars[rootSpec];
          if (pv && pv.ref) return getRef(pv.ref);
          if (pv && Array.isArray(pv.items) && pv.items[0] && pv.items[0].ref) return getRef(pv.items[0].ref);
        }
        var found = document.querySelector(rootSpec);
        if (!found) throw new Error('ROOT_NOT_FOUND: ' + rootSpec);
        return found;
      }
      return document;
    }

    function resolveTargets(p, pipeVars) {
      var list = [];
      if (p.ref) {
        list.push(getRef(p.ref));
      } else if (Array.isArray(p.refs)) {
        for (var i = 0; i < p.refs.length; i++) {
          try { list.push(getRef(p.refs[i])); } catch (e) {}
        }
      } else if (p.from && pipeVars && pipeVars[p.from]) {
        var val = pipeVars[p.from];
        var arr = Array.isArray(val) ? val : (Array.isArray(val.items) ? val.items : (val.ref ? [val] : []));
        for (var j = 0; j < arr.length; j++) {
          if (arr[j] && arr[j].ref) {
            try { list.push(getRef(arr[j].ref)); } catch (e) {}
          }
        }
      } else if (p.sel) {
        var root = resolveRoot(p.root, pipeVars);
        var qs = root.querySelectorAll(p.sel);
        for (var k = 0; k < qs.length; k++) list.push(qs[k]);
      }
      return list;
    }

    function resolveSingle(p, pipeVars) {
      var arr = resolveTargets(p, pipeVars);
      if (!arr.length) throw new Error('TARGET_NOT_FOUND: ' + (p.ref || p.sel || p.from || 'none'));
      return arr[0];
    }

    function opPage() {
      var ae = document.activeElement;
      return {
        url: location.href,
        origin: location.origin,
        host: location.host,
        title: document.title,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        scroll: { x: Math.round(window.scrollX), y: Math.round(window.scrollY), h: document.documentElement.scrollHeight },
        activeEl: ae && ae !== document.body ? describeEl(ae, ['ref', 'sel', 'tag', 'id', 'role', 'editable'], 60) : null,
        framesCount: document.querySelectorAll('iframe').length,
        extensions: Array.from(extensions.keys())
      };
    }

    function opOutline(p, pipeVars) {
      var root = resolveRoot(p.root, pipeVars);
      var startEl = root === document ? document.body : root;
      if (!startEl) return { nodes: [], truncated: false };
      var maxDepth = typeof p.depth === 'number' ? p.depth : 4;
      var maxNodes = typeof p.maxNodes === 'number' ? p.maxNodes : 100;
      var visibleOnly = p.visibleOnly !== false;
      var interestingTags = { MAIN: 1, HEADER: 1, NAV: 1, ARTICLE: 1, SECTION: 1, ASIDE: 1, FOOTER: 1, FORM: 1, DIALOG: 1, TEXTAREA: 1, INPUT: 1, BUTTON: 1, H1: 1, H2: 1, H3: 1 };
      var nodes = [];
      var truncated = false;

      function walk(el, depth) {
        if (nodes.length >= maxNodes) { truncated = true; return; }
        if (!el || el.nodeType !== 1) return;
        var tag = el.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG') return;
        if (el.id && el.id.indexOf('__luno_tp_') === 0) return;
        if (visibleOnly && !isVisible(el)) return;

        var role = el.getAttribute('role') || '';
        var aria = el.getAttribute('aria-label') || '';
        var isEdit = Boolean(el.isContentEditable || tag === 'TEXTAREA' || tag === 'INPUT');
        var isInteresting = Boolean(interestingTags[tag] || role || isEdit || (el.id && !isLikelyHash(el.id)) || el.getAttribute('data-testid'));
        var nextDepth = depth;

        if (isInteresting && el !== document.body) {
          var rec = {
            d: depth,
            ref: makeRef(el),
            tag: tag.toLowerCase(),
            sel: shortSel(el),
            rect: roundRect(el)
          };
          if (role) rec.role = role;
          if (aria) rec.aria = cleanText(aria, 60);
          if (isEdit) rec.editable = true;
          var directText = cleanText(el.innerText || '', 80);
          if (directText) rec.text = directText;
          nodes.push(rec);
          nextDepth = depth + 1;
        }
        if (nextDepth <= maxDepth) {
          for (var i = 0; i < el.children.length; i++) {
            walk(el.children[i], nextDepth);
            if (nodes.length >= maxNodes) { truncated = true; return; }
          }
        }
      }

      walk(startEl, 0);
      return { totalReturned: nodes.length, truncated: truncated, nodes: nodes };
    }

    function opQuery(p, pipeVars) {
      if (!p.sel) throw new Error('MISSING_SEL');
      var root = resolveRoot(p.root, pipeVars);
      var all = root.querySelectorAll(p.sel);
      var limit = typeof p.limit === 'number' ? p.limit : 40;
      var visOnly = Boolean(p.visibleOnly);
      var items = [];
      var totalMatched = 0;
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.id && el.id.indexOf('__luno_tp_') === 0) continue;
        if (visOnly && !isVisible(el)) continue;
        totalMatched += 1;
        if (items.length < limit) {
          items.push(describeEl(el, p.fields, p.maxText));
        }
      }
      return {
        sel: p.sel,
        totalMatched: totalMatched,
        returned: items.length,
        truncated: totalMatched > items.length,
        items: items
      };
    }

    function opFindText(p, pipeVars) {
      var pat = p.pattern || p.text || '';
      if (!pat) throw new Error('MISSING_PATTERN');
      var root = resolveRoot(p.root, pipeVars);
      var startEl = root === document ? document.body : root;
      if (!startEl) return { items: [], totalMatched: 0 };
      var rx = null;
      var m = typeof pat === 'string' ? pat.match(/^\/(.+)\/([gimsuy]*)$/) : null;
      if (m) rx = new RegExp(m[1], m[2] || 'i');
      var needle = String(pat).toLowerCase();
      var visOnly = p.visibleOnly !== false;
      var limit = typeof p.limit === 'number' ? p.limit : 20;
      var tagFilter = p.tag ? String(p.tag).toUpperCase() : null;
      var matches = [];

      function textMatch(s) {
        if (!s) return false;
        return rx ? rx.test(s) : s.toLowerCase().indexOf(needle) !== -1;
      }

      var all = startEl.querySelectorAll(tagFilter || '*');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        var t = el.tagName;
        if (t === 'SCRIPT' || t === 'STYLE' || t === 'NOSCRIPT') continue;
        if (el.id && el.id.indexOf('__luno_tp_') === 0) continue;
        if (visOnly && !isVisible(el)) continue;
        var txt = cleanText(el.innerText || el.textContent || '', 300);
        if (!textMatch(txt)) continue;
        var childMatches = false;
        for (var c = 0; c < el.children.length; c++) {
          var ch = el.children[c];
          if ((!visOnly || isVisible(ch)) && textMatch(cleanText(ch.innerText || ch.textContent || '', 300))) {
            childMatches = true;
            break;
          }
        }
        if (childMatches) continue;
        var item = describeEl(el, ['ref', 'sel', 'tag', 'role', 'aria', 'text', 'rect', 'editable'], p.maxText || 160);
        var crumbs = [];
        var anc = el.parentElement;
        for (var a = 0; a < 3 && anc && anc !== document.body; a++) {
          crumbs.push(anc.tagName.toLowerCase() + (anc.getAttribute('role') ? '[' + anc.getAttribute('role') + ']' : '') + (anc.id && !isLikelyHash(anc.id) ? '#' + anc.id : ''));
          anc = anc.parentElement;
        }
        item.ancestors = crumbs;
        matches.push(item);
        if (matches.length >= limit) break;
      }
      return { pattern: pat, returned: matches.length, items: matches };
    }

    function opTree(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      var maxDepth = typeof p.depth === 'number' ? p.depth : 3;
      var maxNodes = typeof p.maxNodes === 'number' ? p.maxNodes : 80;
      var includeText = p.includeText !== false;
      var count = 0;

      function build(node, d) {
        if (!node || node.nodeType !== 1 || count >= maxNodes) return null;
        count += 1;
        var obj = {
          ref: makeRef(node),
          tag: node.tagName.toLowerCase()
        };
        if (node.id) obj.id = node.id;
        var rl = node.getAttribute('role');
        if (rl) obj.role = rl;
        var al = node.getAttribute('aria-label');
        if (al) obj.aria = cleanText(al, 60);
        var dt = node.getAttribute('data-testid');
        if (dt) obj.testid = dt;
        if (node.isContentEditable) obj.editable = true;
        if (includeText && node.children.length === 0) {
          var tx = cleanText(node.textContent || '', 90);
          if (tx) obj.text = tx;
        }
        if (d < maxDepth && node.children.length > 0) {
          obj.children = [];
          for (var i = 0; i < node.children.length && count < maxNodes; i++) {
            var ch = build(node.children[i], d + 1);
            if (ch) obj.children.push(ch);
          }
          if (node.children.length > obj.children.length) obj.moreChildren = node.children.length - obj.children.length;
        } else if (node.children.length > 0) {
          obj.childCount = node.children.length;
        }
        return obj;
      }
      return { tree: build(el, 0), nodeCount: count, truncated: count >= maxNodes };
    }

    function opAncestors(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      var depth = typeof p.depth === 'number' ? p.depth : 6;
      var chain = [];
      var cur = el;
      for (var i = 0; i <= depth && cur && cur.nodeType === 1 && cur !== document.documentElement; i++) {
        chain.push(describeEl(cur, ['ref', 'sel', 'tag', 'id', 'cls', 'role', 'aria', 'attrs', 'rect'], 60));
        cur = cur.parentElement;
      }
      return { count: chain.length, chain: chain };
    }

    function opStyles(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      var cs = window.getComputedStyle(el);
      var props = Array.isArray(p.props) && p.props.length ? p.props : ['display', 'position', 'zIndex', 'overflow', 'visibility', 'opacity', 'width', 'height'];
      var out = {};
      for (var i = 0; i < props.length; i++) out[props[i]] = cs[props[i]];
      return { ref: makeRef(el), styles: out };
    }

    function opAttrs(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      var out = {};
      if (Array.isArray(p.names) && p.names.length) {
        for (var i = 0; i < p.names.length; i++) out[p.names[i]] = el.getAttribute(p.names[i]);
      } else {
        for (var a = 0; a < el.attributes.length; a++) {
          out[el.attributes[a].name] = cleanText(el.attributes[a].value, 160);
        }
      }
      return { ref: makeRef(el), attrs: out };
    }

    function opWaitFor(p, pipeVars) {
      var timeoutMs = typeof p.timeoutMs === 'number' ? p.timeoutMs : 5000;
      var pollMs = typeof p.pollMs === 'number' ? p.pollMs : 120;
      var deadline = Date.now() + timeoutMs;
      return new Promise(function(resolve) {
        function check() {
          try {
            var hit = null;
            if (p.sel) {
              var q = opQuery({ sel: p.sel, root: p.root, visibleOnly: p.visibleOnly !== false, limit: 1 }, pipeVars);
              if (q.items.length) hit = q.items[0];
            } else if (p.text || p.pattern) {
              var f = opFindText({ pattern: p.text || p.pattern, root: p.root, visibleOnly: p.visibleOnly !== false, limit: 1 }, pipeVars);
              if (f.items.length) hit = f.items[0];
            }
            if (hit) return resolve({ found: true, item: hit });
          } catch (e) {}
          if (Date.now() >= deadline) return resolve({ found: false, timeoutMs: timeoutMs });
          setTimeout(check, pollMs);
        }
        check();
      });
    }

    function opHighlight(p, pipeVars) {
      var targets = resolveTargets(p, pipeVars);
      var color = p.color || '#00f2fe';
      var ms = typeof p.ms === 'number' ? p.ms : 2500;
      var label = p.label || '';
      var hid = p.id || ('hl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5));
      var wrap = document.createElement('div');
      wrap.id = '__luno_tp_' + hid;
      wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;';
      var count = 0;
      for (var i = 0; i < targets.length && i < 25; i++) {
        var r = targets[i].getBoundingClientRect();
        if (r.width <= 0 && r.height <= 0) continue;
        count += 1;
        var box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;border:2px solid ' + color + ';background:' + color + '1a;border-radius:4px;box-sizing:border-box;box-shadow:0 0 12px ' + color + '88;';
        if (label) {
          var tag = document.createElement('div');
          tag.textContent = label + (targets.length > 1 ? ' #' + count : '');
          tag.style.cssText = 'position:absolute;top:-19px;left:0;background:' + color + ';color:#070a13;font-family:monospace;font-size:10px;font-weight:800;padding:1px 5px;border-radius:3px;white-space:nowrap;';
          box.appendChild(tag);
        }
        wrap.appendChild(box);
      }
      (document.body || document.documentElement).appendChild(wrap);
      overlays.set(hid, wrap);
      if (ms > 0) {
        setTimeout(function() {
          if (wrap.parentNode) wrap.remove();
          overlays.delete(hid);
        }, ms);
      }
      return { id: hid, highlighted: count };
    }

    function opUnhighlight(p) {
      if (p.id && overlays.has(p.id)) {
        var w = overlays.get(p.id);
        if (w && w.parentNode) w.remove();
        overlays.delete(p.id);
        return { removed: 1 };
      }
      var n = overlays.size;
      overlays.forEach(function(w) { if (w && w.parentNode) w.remove(); });
      overlays.clear();
      return { removed: n };
    }

    function opScroll(p, pipeVars) {
      if (p.ref || p.sel || p.from) {
        var el = resolveSingle(p, pipeVars);
        el.scrollIntoView({ behavior: p.behavior || 'smooth', block: p.block || 'center' });
        return { scrolledTo: makeRef(el), rect: roundRect(el) };
      }
      if (typeof p.byY === 'number' || typeof p.byX === 'number') {
        window.scrollBy({ left: p.byX || 0, top: p.byY || 0, behavior: p.behavior || 'smooth' });
      } else {
        window.scrollTo({ left: p.x || 0, top: p.y || 0, behavior: p.behavior || 'smooth' });
      }
      return { scroll: { x: Math.round(window.scrollX), y: Math.round(window.scrollY) } };
    }

    function opClick(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      if (typeof el.focus === 'function') el.focus();
      el.click();
      return { clicked: makeRef(el), sel: shortSel(el) };
    }

    function opFocus(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      if (typeof el.focus === 'function') el.focus();
      return { focused: document.activeElement === el, ref: makeRef(el) };
    }

    function opType(p, pipeVars) {
      var el = resolveSingle(p, pipeVars);
      var text = String(p.text !== undefined ? p.text : '');
      var mode = p.mode || 'append';
      if (typeof el.focus === 'function') el.focus();

      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        var desc = Object.getOwnPropertyDescriptor(proto, 'value');
        var cur = el.value || '';
        var next = mode === 'replace' ? text : (cur + text);
        if (desc && desc.set) desc.set.call(el, next);
        else el.value = next;
        el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return { typed: true, mode: mode, length: next.length, ref: makeRef(el) };
      }

      if (el.isContentEditable) {
        if (mode === 'replace') {
          var sel = window.getSelection();
          var rng = document.createRange();
          rng.selectNodeContents(el);
          sel.removeAllRanges();
          sel.addRange(rng);
        } else if (mode === 'append') {
          var sel2 = window.getSelection();
          var rng2 = document.createRange();
          rng2.selectNodeContents(el);
          rng2.collapse(false);
          sel2.removeAllRanges();
          sel2.addRange(rng2);
        }
        var ok = false;
        try { ok = document.execCommand('insertText', false, text); } catch (e) {}
        if (!ok) {
          el.textContent = mode === 'replace' ? text : ((el.textContent || '') + text);
          el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
        }
        return { typed: true, mode: mode, editable: true, ref: makeRef(el) };
      }
      throw new Error('NOT_EDITABLE_TARGET');
    }

    function opWatch(p, pipeVars) {
      var wid = p.watchId || ('w_' + Date.now());
      if (watchers.has(wid)) {
        try { watchers.get(wid).disconnect(); } catch (e) {}
        watchers.delete(wid);
      }
      var root = resolveRoot(p.root, pipeVars);
      var target = root === document ? document.body : root;
      var throttleMs = typeof p.throttleMs === 'number' ? p.throttleMs : 350;
      var timer = null;
      var pendingAdded = 0;
      var pendingRemoved = 0;

      var obs = new MutationObserver(function(muts) {
        for (var i = 0; i < muts.length; i++) {
          pendingAdded += muts[i].addedNodes.length;
          pendingRemoved += muts[i].removedNodes.length;
        }
        if (timer) return;
        timer = setTimeout(function() {
          timer = null;
          var summary = { event: 'watch', watchId: wid, added: pendingAdded, removed: pendingRemoved };
          pendingAdded = 0;
          pendingRemoved = 0;
          if (p.sel) {
            try { summary.query = opQuery({ sel: p.sel, root: p.root, limit: p.limit || 15, fields: p.fields }, pipeVars); } catch (e) {}
          }
          sendMsg('TP_EVENT', summary);
        }, throttleMs);
      });

      obs.observe(target, { childList: true, subtree: p.subtree !== false, characterData: Boolean(p.characterData) });
      watchers.set(wid, obs);
      return { watching: true, watchId: wid };
    }

    function opUnwatch(p) {
      if (p.watchId && p.watchId !== 'all') {
        var o = watchers.get(p.watchId);
        if (o) { o.disconnect(); watchers.delete(p.watchId); return { stopped: 1 }; }
        return { stopped: 0 };
      }
      var n = watchers.size;
      watchers.forEach(function(o) { try { o.disconnect(); } catch (e) {} });
      watchers.clear();
      return { stopped: n };
    }

    function opMount(p, pipeVars) {
      var slotId = p.slotId || 'default';
      if (mounts.has(slotId)) {
        var old = mounts.get(slotId);
        if (old && old.parentNode) old.remove();
        mounts.delete(slotId);
      }
      var host = document.createElement('div');
      host.id = '__luno_tp_mount_' + slotId;
      var anc = p.anchor || {};
      if (anc.sel || anc.ref) {
        var refEl = resolveSingle(anc, pipeVars);
        var pos = anc.position || 'after';
        if (pos === 'before') refEl.parentNode.insertBefore(host, refEl);
        else if (pos === 'inside') refEl.appendChild(host);
        else refEl.parentNode.insertBefore(host, refEl.nextSibling);
      } else {
        host.style.cssText = 'position:fixed;z-index:2147483645;' +
          (anc.top !== undefined ? ('top:' + anc.top + ';') : '') +
          (anc.right !== undefined ? ('right:' + anc.right + ';') : (anc.left === undefined ? 'right:16px;' : '')) +
          (anc.bottom !== undefined ? ('bottom:' + anc.bottom + ';') : (anc.top === undefined ? 'bottom:56px;' : '')) +
          (anc.left !== undefined ? ('left:' + anc.left + ';') : '');
        (document.body || document.documentElement).appendChild(host);
      }
      var sh = host.attachShadow({ mode: 'open' });
      if (p.css) {
        var st = document.createElement('style');
        st.textContent = p.css;
        sh.appendChild(st);
      }
      var wrap = document.createElement('div');
      wrap.innerHTML = p.html || '';
      sh.appendChild(wrap);
      sh.addEventListener('click', function(ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-tp-action]') : null;
        if (btn) {
          sendMsg('TP_EVENT', {
            event: 'ui-action',
            slotId: slotId,
            action: btn.getAttribute('data-tp-action'),
            data: btn.getAttribute('data-tp-data') || ''
          });
        }
      });
      mounts.set(slotId, host);
      return { mounted: true, slotId: slotId };
    }

    function opUnmount(p) {
      if (p.slotId && p.slotId !== 'all') {
        var h = mounts.get(p.slotId);
        if (h && h.parentNode) h.remove();
        mounts.delete(p.slotId);
        return { removed: h ? 1 : 0 };
      }
      var n = mounts.size;
      mounts.forEach(function(h) { if (h && h.parentNode) h.remove(); });
      mounts.clear();
      return { removed: n };
    }

    function getExtCtx(pipeVars) {
      return {
        sid: sid,
        query: function(opts) { return opQuery(opts, pipeVars); },
        findText: function(opts) { return opFindText(opts, pipeVars); },
        outline: function(opts) { return opOutline(opts, pipeVars); },
        highlight: function(opts) { return opHighlight(opts, pipeVars); },
        mount: function(opts) { return opMount(opts, pipeVars); },
        unmount: function(opts) { return opUnmount(opts); },
        makeRef: makeRef,
        getRef: getRef,
        shortSel: shortSel,
        isVisible: isVisible,
        describeEl: describeEl,
        emit: function(evName, data) { sendMsg('TP_EVENT', { event: evName, data: data }); }
      };
    }

    async function runOp(cmd, pipeVars) {
      if (!cmd || !cmd.op) throw new Error('MISSING_OP');
      var op = cmd.op;
      if (op === 'page') return opPage();
      if (op === 'outline') return opOutline(cmd, pipeVars);
      if (op === 'query') return opQuery(cmd, pipeVars);
      if (op === 'findText') return opFindText(cmd, pipeVars);
      if (op === 'tree') return opTree(cmd, pipeVars);
      if (op === 'ancestors') return opAncestors(cmd, pipeVars);
      if (op === 'styles') return opStyles(cmd, pipeVars);
      if (op === 'attrs') return opAttrs(cmd, pipeVars);
      if (op === 'waitFor') return await opWaitFor(cmd, pipeVars);
      if (op === 'highlight') return opHighlight(cmd, pipeVars);
      if (op === 'unhighlight') return opUnhighlight(cmd);
      if (op === 'scroll') return opScroll(cmd, pipeVars);
      if (op === 'click') return opClick(cmd, pipeVars);
      if (op === 'focus') return opFocus(cmd, pipeVars);
      if (op === 'type') return opType(cmd, pipeVars);
      if (op === 'watch') return opWatch(cmd, pipeVars);
      if (op === 'unwatch') return opUnwatch(cmd);
      if (op === 'mount') return opMount(cmd, pipeVars);
      if (op === 'unmount') return opUnmount(cmd);
      if (op === 'ext.list') {
        var list = [];
        extensions.forEach(function(def, name) {
          list.push({ name: name, version: def.version || '1.0.0', description: def.description || '', commands: Object.keys(def.commands || {}) });
        });
        return { extensions: list };
      }
      if (op === 'ext.call') {
        var extDef = extensions.get(cmd.ext);
        if (!extDef) throw new Error('EXT_NOT_FOUND: ' + cmd.ext);
        var fn = extDef.commands && extDef.commands[cmd.cmd];
        if (typeof fn !== 'function') throw new Error('EXT_CMD_NOT_FOUND: ' + cmd.ext + '.' + cmd.cmd);
        return await fn(cmd.params || {}, getExtCtx(pipeVars));
      }
      if (op === 'pipe') {
        var vars = {};
        var steps = Array.isArray(cmd.steps) ? cmd.steps : [];
        var lastVal = null;
        for (var s = 0; s < steps.length; s++) {
          var step = steps[s];
          try {
            lastVal = await runOp(step, vars);
            if (step.as) vars[step.as] = lastVal;
          } catch (stepErr) {
            throw new Error('PIPE_STEP_' + s + ' (' + (step.op || '?') + '): ' + stepErr.message);
          }
        }
        if (Array.isArray(cmd.return)) {
          var picked = {};
          for (var r = 0; r < cmd.return.length; r++) picked[cmd.return[r]] = vars[cmd.return[r]];
          return picked;
        }
        return Object.keys(vars).length ? vars : lastVal;
      }
      throw new Error('UNKNOWN_OP: ' + op);
    }

    function sendHello() {
      sendMsg('TP_HELLO', {
        url: location.href,
        origin: location.origin,
        host: location.host,
        title: document.title,
        agentVersion: VER,
        viewport: { w: window.innerWidth, h: window.innerHeight },
        extensions: Array.from(extensions.keys())
      });
    }

    function startHandshake() {
      if (helloTimer) clearInterval(helloTimer);
      var tries = 0;
      sendHello();
      helloTimer = setInterval(function() {
        tries += 1;
        if (connected || !hostWin || hostWin.closed || tries > 30) {
          clearInterval(helloTimer);
          helloTimer = null;
          return;
        }
        sendHello();
      }, 400);
    }

    function openBridgeWindow() {
      connected = false;
      var sep = lunoUrl.indexOf('?') === -1 ? '?' : '&';
      var targetUrl = lunoUrl + sep + 'tp_relay=1&sid=' + encodeURIComponent(sid);
      var features = popupMode ? 'popup=yes,width=440,height=740' : '';
      hostWin = window.open(targetUrl, 'luno_teleport_bridge', features);
      if (!hostWin) {
        showToast('🌙 Popup blocked — tap to link Luno:', '#ff9800', 'Open Luno', function() { openBridgeWindow(); });
        return false;
      }
      startHandshake();
      showToast('🌀 Linking to Luno...', '#00f2fe');
      return true;
    }

    window.addEventListener('message', async function(ev) {
      var d = ev && ev.data;
      if (!d || d[NS] !== 1) return;
      if (ev.origin !== hostOrigin) return;
      if (d.sid && d.sid !== sid) return;

      if (d.type === 'TP_WELCOME') {
        connected = true;
        if (helloTimer) { clearInterval(helloTimer); helloTimer = null; }
        showToast('✅ Linked to Luno (' + (d.payload && d.payload.viaRelay ? 'Sliver Relay' : 'Direct') + ')', '#3fb950');
        return;
      }
      if (d.type === 'TP_PING') {
        sendMsg('TP_PONG', { url: location.href, title: document.title }, d.id);
        return;
      }
      if (d.type === 'TP_CMD') {
        var t0 = Date.now();
        try {
          var result = await runOp(d.payload, {});
          sendMsg('TP_RES', { ok: true, data: result, ms: Date.now() - t0 }, d.id);
        } catch (err) {
          sendMsg('TP_RES', { ok: false, error: err && err.message ? err.message : String(err), ms: Date.now() - t0 }, d.id);
        }
      }
    });

    pingTimer = setInterval(function() {
      if (connected && hostWin && !hostWin.closed) {
        sendMsg('TP_PING', { url: location.href, title: document.title });
      }
    }, 10000);

    window.addEventListener('pagehide', function() {
      sendMsg('TP_BYE', { url: location.href });
    });

    function registerExtension(name, def) {
      if (!name || !def) return false;
      extensions.set(name, def);
      if (typeof def.init === 'function') {
        try { def.init(getExtCtx({})); } catch (e) {}
      }
      if (connected) {
        sendMsg('TP_EVENT', {
          event: 'ext-registered',
          name: name,
          version: def.version || '1.0.0',
          commands: Object.keys(def.commands || {})
        });
      }
      showToast('🧩 Extension loaded: ' + name, '#d2a8ff');
      return true;
    }

    var api = {
      version: VER,
      sid: sid,
      registerExtension: registerExtension,
      run: function(cmd) { return runOp(cmd, {}); },
      reconnect: function(newCfg) {
        if (newCfg && newCfg.lunoOrigin) hostOrigin = newCfg.lunoOrigin;
        if (newCfg && newCfg.lunoUrl) lunoUrl = newCfg.lunoUrl;
        if (hostWin && !hostWin.closed) {
          startHandshake();
          try { hostWin.focus(); } catch (e) {}
          showToast('🌀 Re-pinged Luno bridge', '#00f2fe');
        } else {
          openBridgeWindow();
        }
      },
      disconnect: function() {
        sendMsg('TP_BYE', { manual: true });
        connected = false;
        opUnwatch({ watchId: 'all' });
        opUnmount({ slotId: 'all' });
        opUnhighlight({});
        if (helloTimer) clearInterval(helloTimer);
        if (pingTimer) clearInterval(pingTimer);
      }
    };

    window.__LUNO_TELEPORT__ = api;

    if (Array.isArray(window.__LUNO_TP_PENDING_EXTS__)) {
      for (var pe = 0; pe < window.__LUNO_TP_PENDING_EXTS__.length; pe++) {
        var item = window.__LUNO_TP_PENDING_EXTS__[pe];
        if (item && item.name && item.def) registerExtension(item.name, item.def);
      }
      window.__LUNO_TP_PENDING_EXTS__ = [];
    }

    openBridgeWindow();
  }

  static buildBookmarkletCode(options = {}) {
    var origin = options.lunoOrigin || (typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost:8080');
    var pathname = options.lunoPath || (typeof window !== 'undefined' && window.location ? window.location.pathname : '/');
    var lunoUrl = options.lunoUrl || (origin + pathname);
    var cfg = {
      lunoOrigin: origin,
      lunoUrl: lunoUrl,
      popupMode: options.popupMode !== false
    };

    var rawFn = LunoTeleportAgentSrc.agentBoot.toString().trim();
    if (/^static\s+/.test(rawFn)) rawFn = rawFn.replace(/^static\s+/, '');
    if (!/^function\b/.test(rawFn)) rawFn = 'function ' + rawFn;

    var compact = rawFn
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return '(' + compact + ')(' + JSON.stringify(cfg) + ');void(0);';
  }

  static buildBookmarkletHref(options = {}) {
    return 'javascript:' + encodeURIComponent(LunoTeleportAgentSrc.buildBookmarkletCode(options));
  }

  static buildExtensionBookmarkletHref(extName, defFnSource) {
    var code = '(function(){var n=' + JSON.stringify(extName) + ',d=(' + defFnSource + ')();' +
      'if(window.__LUNO_TELEPORT__&&window.__LUNO_TELEPORT__.registerExtension){window.__LUNO_TELEPORT__.registerExtension(n,d);}' +
      'else{window.__LUNO_TP_PENDING_EXTS__=window.__LUNO_TP_PENDING_EXTS__||[];window.__LUNO_TP_PENDING_EXTS__.push({name:n,def:d});alert("Queued Luno extension "+n+" — now click Luno Link!");}' +
      '})();void(0);';
    return 'javascript:' + encodeURIComponent(code);
  }
}

globalThis.LunoTeleportAgentSrc = LunoTeleportAgentSrc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoTeleportAgentSrc;