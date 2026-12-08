class LunoTeleportDocsTab {
  constructor() {}

  static _unsub = null;
  static _popupMode = true;
  static _lastResult = null;
  static _dslText = JSON.stringify({
    op: 'pipe',
    steps: [
      { op: 'page', as: 'page' },
      { op: 'outline', depth: 3, maxNodes: 50, as: 'outline' }
    ],
    return: ['page', 'outline']
  }, null, 2);

  static _getPageKitDefSource() {
    var fn = function() {
      return {
        version: '1.0.0',
        description: 'Quick structural extractors (headings, images, links, badge)',
        commands: {
          headings: function(p, ctx) {
            return ctx.query({ sel: 'h1,h2,h3,h4', visibleOnly: true, limit: (p && p.limit) || 40, fields: ['ref', 'sel', 'tag', 'text', 'rect'] });
          },
          images: function(p, ctx) {
            return ctx.query({ sel: 'img', visibleOnly: true, limit: (p && p.limit) || 30, fields: ['ref', 'sel', 'src', 'aria', 'rect'] });
          },
          links: function(p, ctx) {
            return ctx.query({ sel: 'a[href]', visibleOnly: true, limit: (p && p.limit) || 40, fields: ['ref', 'sel', 'text', 'href'] });
          },
          badge: function(p, ctx) {
            var label = (p && p.text) || '🌙 Luno Connected';
            return ctx.mount({
              slotId: 'page_kit_badge',
              html: '<div style="background:#0d1117;color:#00f2fe;border:1.5px solid #00f2fe;border-radius:16px;padding:4px 10px;font-family:monospace;font-size:11px;font-weight:700;display:flex;align-items:center;gap:6px;box-shadow:0 4px 14px rgba(0,0,0,0.6);"><span>' + label + '</span><button data-tp-action="ping-luno" style="background:#238636;color:#fff;border:none;border-radius:10px;padding:2px 7px;font-size:10px;cursor:pointer;font-family:monospace;">Ping</button></div>',
              anchor: { bottom: '14px', left: '14px' }
            });
          }
        }
      };
    };
    return fn.toString().replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  static mountUI(container) {
    if (!container) return;
    if (LunoTeleportDocsTab._unsub) {
      try { LunoTeleportDocsTab._unsub(); } catch (e) {}
      LunoTeleportDocsTab._unsub = null;
    }

    if (typeof LunoTeleportHost !== 'undefined' && typeof LunoTeleportHost.init === 'function') {
      LunoTeleportHost.init();
    }

    var m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement)
      ? LunoUIComponents.makeElement
      : function(tag, attrs) {
          var el = document.createElement(tag || 'div');
          if (attrs && typeof attrs === 'object') Object.assign(el, attrs);
          for (var i = 2; i < arguments.length; i++) {
            var c = arguments[i];
            if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
          }
          return el;
        };

    var origin = (typeof window !== 'undefined' && window.location) ? window.location.origin : 'http://localhost:8080';
    var pathname = (typeof window !== 'undefined' && window.location) ? window.location.pathname : '/';
    var lunoUrl = origin + pathname;

    var hasAgent = typeof LunoTeleportAgentSrc !== 'undefined';
    var baseHref = hasAgent
      ? LunoTeleportAgentSrc.buildBookmarkletHref({ lunoOrigin: origin, lunoUrl: lunoUrl, popupMode: LunoTeleportDocsTab._popupMode })
      : '#';
    var baseCodeLen = hasAgent
      ? LunoTeleportAgentSrc.buildBookmarkletCode({ lunoOrigin: origin, lunoUrl: lunoUrl, popupMode: LunoTeleportDocsTab._popupMode }).length
      : 0;
    var pageKitHref = hasAgent
      ? LunoTeleportAgentSrc.buildExtensionBookmarkletHref('page-kit', LunoTeleportDocsTab._getPageKitDefSource())
      : '#';

    container.innerHTML = '';

    var wrap = m('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '0.85rem', fontFamily: 'monospace' }
    });

    // 1. Setup & Draggable Bookmarklet Card
    var bmLink = m('a', {
      href: baseHref,
      title: 'Drag this link onto your browser bookmarks toolbar (do not just click it here)',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.55rem 0.95rem',
        background: 'linear-gradient(135deg, #003847 0%, #1e1b4b 100%)',
        color: '#00f2fe',
        border: '2px solid #00f2fe',
        borderRadius: '20px',
        fontWeight: 'bold',
        fontSize: '0.88rem',
        textDecoration: 'none',
        cursor: 'grab',
        boxShadow: '0 4px 14px rgba(0, 242, 254, 0.25)',
        userSelect: 'none'
      },
      onclick: function(e) {
        e.preventDefault();
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Drag "🌙 Luno Link" to your bookmarks toolbar, then click it on Quora, AI Studio, or any site!', 'info', '🌀');
        }
      }
    }, '🌙 Luno Link');

    var extLink = m('a', {
      href: pageKitHref,
      title: 'Optional extension bookmarklet — drag to bookmarks toolbar and click after Luno Link',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding: '0.45rem 0.85rem',
        background: '#1f104d',
        color: '#d2a8ff',
        border: '1.5px solid #8257e5',
        borderRadius: '20px',
        fontWeight: 'bold',
        fontSize: '0.8rem',
        textDecoration: 'none',
        cursor: 'grab',
        userSelect: 'none'
      },
      onclick: function(e) {
        e.preventDefault();
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Drag "🌙+ Page Kit" to your bookmarks toolbar to add headings/images/links/badge verbs to any linked site.', 'info', '🧩');
        }
      }
    }, '🌙+ Page Kit');

    var popupToggle = m('input', {
      type: 'checkbox',
      checked: LunoTeleportDocsTab._popupMode,
      style: { accentColor: '#00f2fe', cursor: 'pointer' },
      onchange: function(e) {
        LunoTeleportDocsTab._popupMode = Boolean(e.target.checked);
        LunoTeleportDocsTab.mountUI(container);
      }
    });

    var setupCard = m('div', {
      style: {
        background: '#161b22',
        border: '2px solid #00f2fe',
        borderRadius: '10px',
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
        boxShadow: '0 4px 16px rgba(0,242,254,0.15)'
      }
    },
      m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' } },
        m('strong', { style: { color: '#00f2fe', fontSize: '1rem' } }, '🌀 Luno Teleport — Cross-Site DOM Bridge'),
        m('span', { style: { fontSize: '0.68rem', color: '#7ee787', background: '#0d2818', border: '1px solid #238636', padding: '0.15rem 0.5rem', borderRadius: '10px' } },
          'Target Origin: ' + origin + ' (' + (baseCodeLen / 1024).toFixed(1) + ' KB)'
        )
      ),
      m('ol', { style: { margin: 0, paddingLeft: '1.25rem', fontSize: '0.77rem', color: '#cbd5e1', lineHeight: '1.5' } },
        m('li', {}, 'Drag the ', m('strong', { style: { color: '#00f2fe' } }, '🌙 Luno Link'), ' pill below onto your browser bookmarks toolbar.'),
        m('li', {}, 'Visit any site (e.g. ', m('strong', {}, 'Quora'), ' or ', m('strong', {}, 'Google AI Studio'), ') and click ', m('strong', { style: { color: '#00f2fe' } }, '🌙 Luno Link'), '.'),
        m('li', {}, 'If Luno is already open in your sliver window, the tiny relay bridges directly into this tab via BroadcastChannel; otherwise Luno boots connected automatically.')
      ),
      m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', padding: '0.55rem 0.7rem', background: '#070a13', border: '1px solid #21262d', borderRadius: '8px' } },
        bmLink,
        m('button', {
          style: { padding: '0.42rem 0.7rem', background: '#21262d', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' },
          onclick: function() {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(baseHref);
              if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Copied 🌙 Luno Link bookmarklet URL!', 'success', '📋');
            }
          }
        }, '📋 Copy URL'),
        m('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: '#94a3b8', cursor: 'pointer', marginLeft: 'auto' } },
          popupToggle,
          'Sliver Popup (440×740)'
        )
      ),
      m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', fontSize: '0.73rem', color: '#94a3b8' } },
        m('span', { style: { color: '#d2a8ff', fontWeight: 'bold' } }, 'Optional Extension Pack:'),
        extLink,
        m('span', { style: { fontSize: '0.68rem', color: '#8b949e' } }, '(Drag to toolbar; adds headings, images, links & badge verbs to active session)')
      )
    );

    // 2. Live Connected Sessions Card
    var sessionsBox = m('div', { id: 'tp-sessions-list', style: { display: 'flex', flexDirection: 'column', gap: '0.45rem' } });
    var eventsBox = m('div', { id: 'tp-events-list', style: { display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '110px', overflowY: 'auto' } });

    var sessionsCard = m('div', {
      style: { background: '#161b22', border: '1px solid #30363d', borderRadius: '10px', padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }
    },
      m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' } },
        m('strong', { style: { color: '#3fb950', fontSize: '0.9rem' } }, '🔗 Connected Remote Tabs'),
        m('button', {
          style: { padding: '0.25rem 0.6rem', background: '#21262d', color: '#00f2fe', border: '1px solid #30363d', borderRadius: '5px', fontSize: '0.7rem', cursor: 'pointer', fontFamily: 'monospace' },
          onclick: function() { renderSessions(); }
        }, '↻ Refresh')
      ),
      sessionsBox,
      m('div', { style: { borderTop: '1px solid #21262d', paddingTop: '0.45rem', marginTop: '0.15rem' } },
        m('div', { style: { fontSize: '0.7rem', color: '#8b949e', fontWeight: 'bold', marginBottom: '0.25rem' } }, 'Recent Teleport Events (watch / ui-action / ext-registered):'),
        eventsBox
      )
    );

    // 3. Interactive DOM DSL Console Card
    var dslTextarea = m('textarea', {
      style: {
        width: '100%',
        height: '130px',
        background: '#070a13',
        color: '#7ee787',
        border: '1px solid #30363d',
        borderRadius: '6px',
        padding: '0.55rem',
        fontFamily: 'monospace',
        fontSize: '0.74rem',
        boxSizing: 'border-box',
        outline: 'none'
      },
      value: LunoTeleportDocsTab._dslText,
      oninput: function(e) { LunoTeleportDocsTab._dslText = e.target.value; }
    });

    var outputPre = m('pre', {
      style: {
        background: '#070a13',
        border: '1px solid #1e293b',
        borderRadius: '6px',
        padding: '0.65rem',
        color: '#cbd5e1',
        fontSize: '0.72rem',
        maxHeight: '260px',
        overflowY: 'auto',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        margin: 0
      },
      textContent: LunoTeleportDocsTab._lastResult ? JSON.stringify(LunoTeleportDocsTab._lastResult, null, 2) : '// Connect a remote tab with 🌙 Luno Link, then run any DSL preset or JSON command above.'
    });

    async function runDslJson(objOverride) {
      var cmdObj = objOverride;
      if (!cmdObj) {
        try {
          cmdObj = JSON.parse(dslTextarea.value);
        } catch (parseErr) {
          outputPre.style.color = '#ff7b72';
          outputPre.textContent = '❌ Invalid JSON: ' + parseErr.message;
          return;
        }
      } else {
        dslTextarea.value = JSON.stringify(cmdObj, null, 2);
        LunoTeleportDocsTab._dslText = dslTextarea.value;
      }

      outputPre.style.color = '#00f2fe';
      outputPre.textContent = '⚡ Dispatching Teleport DSL command...';

      if (typeof LunoTeleportHost === 'undefined') {
        outputPre.style.color = '#ff7b72';
        outputPre.textContent = '❌ LunoTeleportHost not loaded — refresh Luno once.';
        return;
      }

      var res = await LunoTeleportHost.run(cmdObj);
      LunoTeleportDocsTab._lastResult = res;
      outputPre.style.color = res && res.ok ? '#7ee787' : '#ff7b72';
      outputPre.textContent = JSON.stringify(res, null, 2);
    }

    var makePresetBtn = function(label, cmdObjOrFn) {
      return m('button', {
        style: {
          padding: '0.28rem 0.55rem',
          background: '#0d1117',
          color: '#00f2fe',
          border: '1px solid #30363d',
          borderRadius: '5px',
          fontSize: '0.7rem',
          fontWeight: 'bold',
          cursor: 'pointer',
          fontFamily: 'monospace'
        },
        onclick: function() {
          var cmd = typeof cmdObjOrFn === 'function' ? cmdObjOrFn() : cmdObjOrFn;
          if (cmd) runDslJson(cmd);
        }
      }, label);
    };

    var presetsRow = m('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap' } },
      makePresetBtn('📄 Page Info', { op: 'page' }),
      makePresetBtn('🗺️ Outline', { op: 'outline', depth: 3, maxNodes: 60 }),
      makePresetBtn('✍️ Editors + Highlight', {
        op: 'pipe',
        steps: [
          { op: 'query', sel: '[contenteditable="true"], textarea, input[type="text"]', visibleOnly: true, limit: 20, as: 'editors' },
          { op: 'highlight', from: 'editors', color: '#3fb950', label: 'Editor', ms: 3000 }
        ],
        return: ['editors']
      }),
      makePresetBtn('🔘 Buttons', { op: 'query', sel: 'button, [role="button"]', visibleOnly: true, limit: 25, fields: ['ref', 'sel', 'text', 'aria', 'rect'] }),
      makePresetBtn('🔍 Find Text...', function() {
        var q = prompt('Text or /regex/i to find on the remote page:', '');
        if (!q) return null;
        return {
          op: 'pipe',
          steps: [
            { op: 'findText', pattern: q, limit: 15, as: 'hits' },
            { op: 'highlight', from: 'hits', color: '#facc15', label: 'Match', ms: 3000 }
          ],
          return: ['hits']
        };
      }),
      makePresetBtn('🧩 List Extensions', { op: 'ext.list' })
    );

    var consoleCard = m('div', {
      style: { background: '#161b22', border: '1px solid #8257e5', borderRadius: '10px', padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }
    },
      m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' } },
        m('strong', { style: { color: '#d2a8ff', fontSize: '0.9rem' } }, '🧪 Interactive DOM DSL Console'),
        m('div', { style: { display: 'flex', gap: '0.35rem' } },
          m('button', {
            style: { padding: '0.35rem 0.75rem', background: '#238636', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 'bold', cursor: 'pointer', fontFamily: 'monospace' },
            onclick: function() { runDslJson(); }
          }, '▶ Run DSL'),
          m('button', {
            style: { padding: '0.35rem 0.7rem', background: '#271052', color: '#d2a8ff', border: '1px solid #8257e5', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 'bold', cursor: 'pointer', fontFamily: 'monospace' },
            onclick: function() {
              if (!LunoTeleportDocsTab._lastResult) {
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Run a DSL command first!', 'info', 'ℹ️');
                return;
              }
              if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                var sess = typeof LunoTeleportHost !== 'undefined' ? LunoTeleportHost.getActiveSession() : null;
                var title = '🌀 Teleport DSL Result' + (sess ? (' [' + (sess.host || sess.title) + ']') : '');
                OutboxQueue.addBundle(title, JSON.stringify(LunoTeleportDocsTab._lastResult, null, 2), { priority: 'high', type: 'teleport' });
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Sent Teleport result to Outbox!', 'success', '📤');
              }
            }
          }, '📤 Outbox')
        )
      ),
      presetsRow,
      dslTextarea,
      outputPre
    );

    function renderSessions() {
      var list = (typeof LunoTeleportHost !== 'undefined' && LunoTeleportHost.listSessions) ? LunoTeleportHost.listSessions() : [];
      sessionsBox.innerHTML = '';

      if (list.length === 0) {
        sessionsBox.appendChild(m('div', {
          style: { padding: '0.7rem', background: '#070a13', border: '1px dashed #30363d', borderRadius: '6px', color: '#8b949e', fontSize: '0.74rem' }
        }, 'No remote tabs linked yet. Drag 🌙 Luno Link to your bookmarks toolbar and click it on any site.'));
      } else {
        list.forEach(function(s) {
          var statusCol = s.alive ? '#3fb950' : '#ff9800';
          var extBadge = s.extensions && s.extensions.length
            ? m('span', { style: { fontSize: '0.65rem', color: '#d2a8ff', background: '#271052', border: '1px solid #8257e5', padding: '1px 6px', borderRadius: '8px' } }, '🧩 ' + s.extensions.join(', '))
            : null;

          sessionsBox.appendChild(m('div', {
            style: {
              background: s.isActive ? 'rgba(0, 242, 254, 0.08)' : '#0d1117',
              border: '1.5px solid ' + (s.isActive ? '#00f2fe' : '#21262d'),
              borderRadius: '8px',
              padding: '0.55rem 0.7rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.45rem',
              cursor: 'pointer'
            },
            onclick: function() {
              if (typeof LunoTeleportHost !== 'undefined') LunoTeleportHost.setActive(s.sid);
            }
          },
            m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.18rem', flex: '1 1 200px', minWidth: 0 } },
              m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' } },
                m('span', { style: { color: statusCol, fontWeight: 'bold', fontSize: '0.72rem' } }, s.alive ? '● LIVE' : '○ STALE'),
                m('strong', { style: { color: '#f0f6fc', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, s.title || s.host),
                m('span', { style: { fontSize: '0.64rem', color: '#7dd3fc', background: '#082f49', padding: '1px 6px', borderRadius: '8px' } }, s.viaRelay ? 'Sliver Relay' : 'Direct'),
                extBadge
              ),
              m('span', { style: { fontSize: '0.68rem', color: '#8b949e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, s.url || s.origin)
            ),
            m('div', { style: { display: 'flex', gap: '0.3rem', flexWrap: 'wrap' } },
              m('button', {
                style: { padding: '0.25rem 0.5rem', background: '#003847', color: '#00f2fe', border: '1px solid #00f2fe', borderRadius: '5px', fontSize: '0.68rem', cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' },
                onclick: async function(e) {
                  e.stopPropagation();
                  await LunoTeleportHost.highlight('main, [role="main"], body', { color: '#00f2fe', label: '🌙 Luno Linked!', ms: 1800 }, { sid: s.sid });
                }
              }, '✨ Flash'),
              m('button', {
                style: { padding: '0.25rem 0.5rem', background: '#161b22', color: '#3fb950', border: '1px solid #238636', borderRadius: '5px', fontSize: '0.68rem', cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' },
                onclick: async function(e) {
                  e.stopPropagation();
                  var pRes = await LunoTeleportHost.ping({ sid: s.sid });
                  if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
                    ClientApp.showToast(pRes.ok ? ('🏓 Pong from ' + s.host + ' (' + pRes.ms + 'ms)') : ('⚠️ Ping failed: ' + pRes.error), pRes.ok ? 'success' : 'error', '🏓');
                  }
                }
              }, '🏓 Ping'),
              m('button', {
                style: { padding: '0.25rem 0.5rem', background: '#271052', color: '#d2a8ff', border: '1px solid #8257e5', borderRadius: '5px', fontSize: '0.68rem', cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' },
                onclick: async function(e) {
                  e.stopPropagation();
                  var res = await LunoTeleportHost.run({
                    op: 'pipe',
                    steps: [
                      { op: 'page', as: 'page' },
                      { op: 'outline', depth: 3, maxNodes: 60, as: 'outline' }
                    ],
                    return: ['page', 'outline']
                  }, { sid: s.sid });
                  if (res && res.ok && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                    OutboxQueue.addBundle('🌀 Page Outline: ' + (s.host || s.title), JSON.stringify(res.data, null, 2), { priority: 'high', type: 'teleport' });
                    if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Staged page outline to Outbox!', 'success', '📤');
                  }
                }
              }, '🗺️ Outline ➔ Outbox')
            )
          ));
        });
      }

      var evs = (typeof LunoTeleportHost !== 'undefined' && LunoTeleportHost.recentEvents) ? LunoTeleportHost.recentEvents : [];
      eventsBox.innerHTML = '';
      if (evs.length === 0) {
        eventsBox.appendChild(m('div', { style: { fontSize: '0.68rem', color: '#64748b' } }, 'No events yet.'));
      } else {
        evs.slice(0, 8).forEach(function(ev) {
          eventsBox.appendChild(m('div', {
            style: { fontSize: '0.68rem', color: '#cbd5e1', background: '#070a13', border: '1px solid #1e293b', borderRadius: '4px', padding: '0.25rem 0.45rem' }
          }, '[' + new Date(ev.ts).toLocaleTimeString() + '] ' + (ev.host || ev.sid) + ' → ' + JSON.stringify(ev.payload)));
        });
      }
    }

    wrap.appendChild(setupCard);
    wrap.appendChild(sessionsCard);
    wrap.appendChild(consoleCard);
    container.appendChild(wrap);

    renderSessions();
    if (typeof LunoTeleportHost !== 'undefined' && LunoTeleportHost.subscribe) {
      LunoTeleportDocsTab._unsub = LunoTeleportHost.subscribe(function() {
        if (sessionsBox.isConnected) renderSessions();
      });
    }
  }
}

globalThis.LunoTeleportDocsTab = LunoTeleportDocsTab;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoTeleportDocsTab;