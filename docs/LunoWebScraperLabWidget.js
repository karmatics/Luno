class LunoWebScraperLabWidget {
  static _selectedTabId = null;
  static _tabs = [];
  static _lastResult = null;
  static _codeBlocksState = null;

  static extRpc(op, args = {}, opts = {}) {
    const reqId = 'doc_ext_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const timeoutMs = typeof opts.timeoutMs === 'number' ? opts.timeoutMs : 12000;
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onRes);
        resolve({ ok: false, error: `LunoExtension timeout (${timeoutMs}ms). Ensure LunoExtension is reloaded & this Luno tab refreshed.` });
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
        tabId: opts.tabId !== undefined ? opts.tabId : LunoWebScraperLabWidget._selectedTabId,
        urlMatch: opts.urlMatch || null,
        op,
        args
      }, '*');
    });
  }

  static render(el) {
      if (!el) return;
      el.innerHTML = '';

      const m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement)
        ? LunoUIComponents.makeElement
        : (tag, attrs, ...children) => {
            const node = document.createElement(tag || 'div');
            if (attrs && typeof attrs === 'object') {
              for (const [k, v] of Object.entries(attrs)) {
                if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
                else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
                else node[k] = v;
              }
            }
            children.flat().forEach(c => c && node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
            return node;
          };

      const btnStyle = (color = '#00f2fe', bg = '#0d1117') => ({
        padding: '0.35rem 0.62rem',
        background: bg,
        color,
        border: `1px solid ${color}88`,
        borderRadius: '6px',
        fontSize: '0.72rem',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontFamily: 'monospace',
        whiteSpace: 'nowrap'
      });

      const tabSelect = m('select', {
        style: {
          flex: '1 1 260px',
          background: '#0d1117',
          color: '#00f2fe',
          border: '1px solid #00f2fe',
          padding: '0.38rem 0.55rem',
          borderRadius: '6px',
          fontSize: '0.75rem',
          fontFamily: 'monospace',
          fontWeight: 'bold'
        },
        onchange: (e) => {
          LunoWebScraperLabWidget._selectedTabId = e.target.value ? Number(e.target.value) : null;
        }
      });

      const statusLine = m('div', {
        style: { fontSize: '0.72rem', color: '#94a3b8', padding: '0.2rem 0' }
      }, 'Click "↻ Refresh Tabs" to list open AI Studio, Quora, and browser tabs.');

      const outputPre = m('pre', {
        style: {
          background: '#070a13',
          border: '1px solid #1e293b',
          borderRadius: '6px',
          padding: '0.65rem',
          color: '#7ee787',
          fontSize: '0.71rem',
          fontFamily: 'monospace',
          maxHeight: '240px',
          overflowY: 'auto',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          margin: 0
        }
      }, '// Click any highlight, scroll, or inspect button above to talk directly to the selected tab.');

      const blocksListBox = m('div', {
        style: { display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '300px', overflowY: 'auto' }
      });

      const setResult = (label, res) => {
        LunoWebScraperLabWidget._lastResult = { label, res };
        const ok = Boolean(res && res.ok);
        statusLine.style.color = ok ? '#3fb950' : '#ff7b72';
        statusLine.textContent = ok ? `✓ ${label}` : `❌ ${label}: ${res?.error || 'Failed'}`;
        outputPre.style.color = ok ? '#7ee787' : '#ff7b72';
        outputPre.textContent = JSON.stringify(res?.result !== undefined ? res.result : res, null, 2);
      };

      const refreshTabs = async () => {
        statusLine.style.color = '#00f2fe';
        statusLine.textContent = '⚡ Querying open Chrome tabs via LunoExtension...';
        const res = await LunoWebScraperLabWidget.extRpc('listTabs', {}, { tabId: null, timeoutMs: 8000 });
        if (!res || !res.ok) {
          setResult('List Tabs', res);
          return;
        }
        const tabs = (res.result || []).slice().sort((a, b) => {
          const rank = (u) => /aistudio\.google\.com/i.test(u) ? 0 : (/quora\.com/i.test(u) ? 1 : 2);
          return rank(a.url) - rank(b.url);
        });
        LunoWebScraperLabWidget._tabs = tabs;
        tabSelect.innerHTML = '';
        if (tabs.length === 0) {
          tabSelect.appendChild(m('option', { value: '' }, '(No HTTP/HTTPS tabs found)'));
          LunoWebScraperLabWidget._selectedTabId = null;
          return;
        }

        const prevId = LunoWebScraperLabWidget._selectedTabId;
        const preferred = tabs.find(t => t.id === prevId) ||
          tabs.find(t => /aistudio\.google\.com/i.test(t.url) && t.active) ||
          tabs.find(t => /aistudio\.google\.com/i.test(t.url)) ||
          tabs[0];
        LunoWebScraperLabWidget._selectedTabId = preferred.id;

        tabs.forEach(t => {
          const icon = /aistudio\.google\.com/i.test(t.url) ? '🤖 ' : (/quora\.com/i.test(t.url) ? '🔴 ' : '🌐 ');
          const host = (() => { try { return new URL(t.url).hostname; } catch (_) { return ''; } })();
          const label = `${icon}${t.title || host}${t.active ? ' [Active]' : ''} (${host})`;
          tabSelect.appendChild(m('option', { value: String(t.id), selected: t.id === preferred.id }, label));
        });
        statusLine.style.color = '#3fb950';
        statusLine.textContent = `✓ Found ${tabs.length} open tab(s) — selected "${preferred.title || preferred.url}"`;
      };

      const runAction = async (label, op, args = {}, opts = {}) => {
        if (!LunoWebScraperLabWidget._selectedTabId) await refreshTabs();
        if (!LunoWebScraperLabWidget._selectedTabId) return;
        statusLine.style.color = '#00f2fe';
        statusLine.textContent = `⚡ ${label}...`;
        const res = await LunoWebScraperLabWidget.extRpc(op, args, opts);
        setResult(label, res);
        return res;
      };

      const fetchFullCode = async (blk) => {
        const fullRes = await LunoWebScraperLabWidget.extRpc('readCodeBlock', { index: blk.index });
        if (fullRes?.ok && fullRes.result?.code !== undefined) return fullRes.result.code;
        return blk.code || blk.preview || '';
      };

      const renderCodeBlocksList = (data) => {
        blocksListBox.innerHTML = '';
        LunoWebScraperLabWidget._codeBlocksState = data;
        if (!data) return;

        if (data.brokenBlockCount > 0 || data.proseLeakCount > 0) {
          blocksListBox.appendChild(m('div', {
            style: { background: '#2c080a', border: '1px solid #f85149', borderRadius: '6px', padding: '0.45rem 0.65rem', color: '#ff7b72', fontSize: '0.72rem' }
          }, `⚠️ Detected ${data.brokenBlockCount || 0} unclosed/broken code block(s) and ${data.proseLeakCount || 0} leaked container(s) in prose.`));
        }

        if (!data.items || data.items.length === 0) {
          blocksListBox.appendChild(m('div', { style: { color: '#8b949e', fontSize: '0.72rem', padding: '0.35rem' } }, 'No <ms-code-block> elements found on the selected tab.'));
          return;
        }

        data.items.forEach(blk => {
          const row = m('div', {
            style: {
              background: '#0d1117',
              border: `1px solid ${blk.isBroken ? '#f85149' : (blk.hasLunoContainer ? '#3fb95066' : '#30363d')}`,
              borderRadius: '6px',
              padding: '0.45rem 0.65rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.4rem'
            }
          },
            m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: '1 1 220px', minWidth: 0 } },
              m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' } },
                m('strong', { style: { color: '#00f2fe', fontSize: '0.75rem' } }, `#${blk.index} [${blk.headerLabel}]`),
                m('span', { style: { fontSize: '0.67rem', color: '#cbd5e1' } }, `${blk.lines}L • ${blk.chars} chars`),
                m('span', {
                  style: {
                    fontSize: '0.64rem',
                    padding: '0 5px',
                    borderRadius: '8px',
                    background: blk.expanded ? '#0d2818' : '#21262d',
                    color: blk.expanded ? '#3fb950' : '#94a3b8',
                    border: '1px solid #30363d'
                  }
                }, blk.expanded ? 'Expanded' : 'Collapsed'),
                blk.hasLunoContainer ? m('span', {
                  style: { fontSize: '0.64rem', color: '#7ee787', background: '#0d2818', border: '1px solid #238636', padding: '0 5px', borderRadius: '8px' }
                }, '🌙 Luno Container') : null,
                blk.isBroken ? m('span', {
                  title: blk.brokenReason || 'Broken/unclosed block',
                  style: { fontSize: '0.64rem', color: '#ff7b72', background: '#2c080a', border: '1px solid #f85149', padding: '0 5px', borderRadius: '8px' }
                }, '⚠️ Broken') : null
              ),
              m('div', { style: { fontSize: '0.68rem', color: '#8b949e', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, blk.preview)
            ),
            m('div', { style: { display: 'flex', gap: '0.3rem', flexWrap: 'wrap' } },
              m('button', {
                style: btnStyle('#00f2fe', '#003847'),
                onclick: () => runAction(`Highlight Code #${blk.index}`, 'highlight', {
                  selector: 'ms-code-block',
                  index: blk.index,
                  scrollIntoView: true,
                  color: '#00f2fe',
                  label: `Code #${blk.index} (${blk.lines}L)`,
                  ms: 4000
                })
              }, '👁️ Flash'),
              m('button', {
                style: btnStyle('#fbbf24', '#221a06'),
                onclick: async () => {
                  const r = await runAction(`Toggle Code #${blk.index}`, 'toggleCodeBlock', { index: blk.index, scrollIntoView: true });
                  if (r?.ok) {
                    const refreshed = await LunoWebScraperLabWidget.extRpc('inspectCodeBlocks', { includeCode: false });
                    if (refreshed?.ok) renderCodeBlocksList(refreshed.result);
                  }
                }
              }, blk.expanded ? '− Collapse' : '+ Expand'),
              m('button', {
                style: btnStyle('#7ee787', '#0d2818'),
                onclick: async () => {
                  const fullCode = await fetchFullCode(blk);
                  outputPre.style.color = '#7ee787';
                  outputPre.textContent = fullCode || '(empty)';
                  LunoWebScraperLabWidget._lastResult = { label: `Code Block #${blk.index}`, res: { ok: true, result: fullCode } };
                }
              }, '📖 Read'),
              m('button', {
                style: btnStyle('#d2a8ff', '#271052'),
                onclick: async () => {
                  const fullCode = await fetchFullCode(blk);
                  if (fullCode && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                    OutboxQueue.addBundle(`🤖 AI Studio Code #${blk.index} (${blk.headerLabel})`, fullCode, { priority: 'high' });
                    if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast(`Sent Code #${blk.index} (${fullCode.length} chars) to Outbox!`, 'success', '📤');
                  }
                }
              }, '📤 Outbox'),
              blk.hasLunoContainer ? m('button', {
                style: btnStyle('#3fb950', '#0d2818'),
                onclick: async () => {
                  const fullCode = await fetchFullCode(blk);
                  if (fullCode && typeof ClientAppPaster !== 'undefined' && ClientAppPaster.processPastedText) {
                    ClientAppPaster.processPastedText(fullCode);
                  }
                }
              }, '📥 Inbox') : null
            )
          );
          blocksListBox.appendChild(row);
        });
      };

      const collectSelInput = m('input', {
        type: 'text',
        value: 'ms-chat-turn',
        placeholder: 'Optional collectSelector (e.g. ms-chat-turn or .q-box)',
        style: {
          flex: '1 1 200px',
          background: '#0d1117',
          color: '#7ee787',
          border: '1px solid #30363d',
          borderRadius: '6px',
          padding: '0.32rem 0.5rem',
          fontSize: '0.72rem',
          fontFamily: 'monospace'
        }
      });

      const promptTestInput = m('input', {
        type: 'text',
        value: 'Hello from Luno Live Bridge!',
        placeholder: 'Test text to drop into target prompt/editable field...',
        style: {
          flex: '1 1 220px',
          background: '#0d1117',
          color: '#f0f6fc',
          border: '1px solid #30363d',
          borderRadius: '6px',
          padding: '0.32rem 0.5rem',
          fontSize: '0.72rem',
          fontFamily: 'monospace'
        }
      });

      const card = m('div', {
        style: {
          background: '#161b22',
          border: '2px solid #00f2fe',
          borderRadius: '10px',
          padding: '0.95rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
          fontFamily: 'monospace',
          boxShadow: '0 6px 22px rgba(0, 242, 254, 0.14)'
        }
      },
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' } },
          m('strong', { style: { color: '#00f2fe', fontSize: '0.95rem' } }, '🎛️ Live Site Explorer & AI Studio Interactive Lab'),
          m('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap' } },
            m('button', { style: btnStyle('#00f2fe', '#003847'), onclick: refreshTabs }, '↻ Refresh Tabs'),
            m('button', {
              style: btnStyle('#3fb950', '#0d2818'),
              onclick: () => runAction('Toggle Lattice Dictation on Tab', 'launchDictation', { mode: 'toggle' })
            }, '🎙️ Launch Dictation'),
            m('button', {
              style: btnStyle('#d2a8ff', '#271052'),
              onclick: () => runAction('Pop Live Box on Page', 'showPopupBox', {
                title: '🌙 Luno Live Bridge Active',
                message: 'Hello from Luno Docs! Both tabs are connected over LunoExtension SiteBridge.',
                accent: '#00f2fe',
                ms: 6500
              })
            }, '💬 Pop Live Box'),
            m('button', {
              style: btnStyle('#ff7b72', '#2c080a'),
              onclick: async () => {
                await runAction('Clear Highlights', 'unhighlight', {});
                await LunoWebScraperLabWidget.extRpc('hidePopupBox', {});
              }
            }, '🧹 Clear Visuals')
          )
        ),

        m('div', { style: { display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' } },
          m('span', { style: { fontSize: '0.72rem', color: '#94a3b8', fontWeight: 'bold' } }, 'Target Tab:'),
          tabSelect
        ),

        statusLine,

        m('div', { style: { fontSize: '0.7rem', color: '#d2a8ff', fontWeight: 'bold' } }, '1. Poke & Highlight Page Anatomy (Draws live border + returns selector & rect):'),
        m('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap' } },
          m('button', {
            style: btnStyle('#f85149', '#2c080a'),
            onclick: () => runAction('Highlight Prompt Box', 'highlight', { selector: 'ms-prompt-box', color: '#f85149', label: 'Prompt Box', ms: 4000 })
          }, '🔴 Prompt Box'),
          m('button', {
            style: btnStyle('#3fb950', '#0d2818'),
            onclick: () => runAction('Highlight Textarea / Editable', 'highlight', { selector: 'textarea[aria-label="Enter a prompt"], textarea, [contenteditable="true"]', color: '#3fb950', label: 'Prompt Input', scrollIntoView: true, ms: 4000 })
          }, '🟢 Textarea'),
          m('button', {
            style: btnStyle('#a371f7', '#271052'),
            onclick: () => runAction('Highlight Run Button', 'highlight', { selector: 'ms-run-button button, button[aria-label*="Run" i]', color: '#a371f7', label: 'Run ⌘↵', ms: 4000 })
          }, '🟣 Run Button'),
          m('button', {
            style: btnStyle('#fbbf24', '#221a06'),
            onclick: () => runAction('Highlight Attachment Chips', 'highlight', { selector: 'ms-prompt-media', color: '#fbbf24', label: 'Paste Chip', ms: 4000 })
          }, '🟡 Paste Chips'),
          m('button', {
            style: btnStyle('#00f2fe', '#003847'),
            onclick: () => runAction('Highlight Scroll Viewport', 'highlight', { selector: 'ms-autoscroll-container, main', color: '#00f2fe', label: 'Scroll Viewport', ms: 4000 })
          }, '🔵 Scroll Container'),
          m('button', {
            style: btnStyle('#ff9800', '#2b1904'),
            onclick: () => runAction('Highlight Turn Rail Dots', 'highlight', { selector: 'ms-items-scrollbar', color: '#ff9800', label: 'Turn Rail', ms: 4000 })
          }, '🟠 Turn Rail'),
          m('button', {
            style: btnStyle('#38bdf8', '#082f49'),
            onclick: () => runAction('Highlight All Code Blocks', 'highlight', { selector: 'ms-code-block, pre', color: '#38bdf8', label: 'Code Block', ms: 4000 })
          }, '📦 All Code Blocks'),
          m('button', { style: btnStyle('#cbd5e1'), onclick: () => runAction('Inspect Scrollbars', 'inspectScrollbars') }, '🧭 Scrollbars'),
          m('button', { style: btnStyle('#cbd5e1'), onclick: () => runAction('Scrape Page Structure', 'scrapeStructure') }, '🔬 Scrape Structure'),
          m('button', { style: btnStyle('#cbd5e1'), onclick: () => runAction('Find Editables', 'findEditables') }, '✍️ Editables'),
          m('button', { style: btnStyle('#cbd5e1'), onclick: () => runAction('DOM Outline', 'outline', { maxDepth: 7, maxNodes: 80 }) }, '🗺️ Outline')
        ),

        m('div', { style: { fontSize: '0.7rem', color: '#00f2fe', fontWeight: 'bold', marginTop: '0.2rem' } }, '2. Scroll, Scroll-Into-View & Infinite Auto-Scroll (AI Studio & Quora):'),
        m('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' } },
          m('button', { style: btnStyle('#7ee787'), onclick: () => runAction('Scroll Top', 'scroll', { toTop: true }) }, '⬆️ Top'),
          m('button', { style: btnStyle('#7ee787'), onclick: () => runAction('Scroll Up', 'scroll', { byY: -550 }) }, '▲ Up'),
          m('button', { style: btnStyle('#7ee787'), onclick: () => runAction('Scroll Down', 'scroll', { byY: 550 }) }, '▼ Down'),
          m('button', { style: btnStyle('#7ee787'), onclick: () => runAction('Scroll Bottom', 'scroll', { toBottom: true }) }, '⬇️ Bottom'),
          collectSelInput,
          m('button', {
            style: btnStyle('#00f2fe', '#003847'),
            onclick: () => runAction('Auto-Scroll Harvest (6 steps)', 'autoScroll', {
              stepPx: 700,
              pauseMs: 320,
              maxSteps: 6,
              direction: 'down',
              collectSelector: collectSelInput.value.trim() || null
            }, { timeoutMs: 20000 })
          }, '🚀 Auto-Scroll'),
          m('button', { style: btnStyle('#ff7b72', '#2c080a'), onclick: () => runAction('Stop Auto-Scroll', 'stopAutoScroll') }, '⏹️ Stop')
        ),

        m('div', { style: { fontSize: '0.7rem', color: '#fbbf24', fontWeight: 'bold', marginTop: '0.2rem' } }, '3. Prompt Fill, Outbox -> Prompt Drop & Live AI Studio Code-Block Explorer:'),
        m('div', { style: { display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' } },
          promptTestInput,
          m('button', {
            style: btnStyle('#3fb950', '#0d2818'),
            onclick: () => runAction('Fill Prompt Box', 'fillTextField', {
              selector: 'textarea[aria-label="Enter a prompt"], textarea, [contenteditable="true"]',
              text: promptTestInput.value,
              mode: 'replace'
            })
          }, '📝 Fill Prompt Box'),
          m('button', {
            style: btnStyle('#d2a8ff', '#271052'),
            onclick: () => {
              const q = typeof OutboxQueue !== 'undefined' ? OutboxQueue.queue : [];
              if (!q || q.length === 0) {
                statusLine.style.color = '#fbbf24';
                statusLine.textContent = '⚠️ Outbox is empty — queue a prompt or bundle first.';
                return;
              }
              const compiled = q.map(it => String(it.payload || '').trim()).filter(Boolean).join('\n\n');
              runAction(`Drop Outbox (${q.length} item(s)) into Prompt Box`, 'fillTextField', {
                selector: 'textarea[aria-label="Enter a prompt"], textarea, [contenteditable="true"]',
                text: compiled,
                mode: 'replace'
              });
            }
          }, '📤 Drop Outbox → Prompt'),
          m('button', {
            style: btnStyle('#fbbf24', '#221a06'),
            onclick: async () => {
              const res = await runAction('Inspect Code Blocks & Broken Fences', 'inspectCodeBlocks', { includeCode: false });
              if (res?.ok) renderCodeBlocksList(res.result);
            }
          }, '🧩 List All Code Blocks')
        ),

        blocksListBox,

        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.2rem' } },
          m('span', { style: { fontSize: '0.7rem', color: '#94a3b8', fontWeight: 'bold' } }, 'Live RPC Output:'),
          m('button', {
            style: btnStyle('#d2a8ff', '#271052'),
            onclick: () => {
              if (!LunoWebScraperLabWidget._lastResult) return;
              if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                const payload = JSON.stringify(LunoWebScraperLabWidget._lastResult.res, null, 2);
                OutboxQueue.addBundle(`🔬 ${LunoWebScraperLabWidget._lastResult.label}`, payload, { priority: 'high' });
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Sent RPC output to Outbox!', 'success', '📤');
              }
            }
          }, '📤 Send Output to Outbox')
        ),
        outputPre
      );

      el.appendChild(card);
      setTimeout(refreshTabs, 60);
    }
}

globalThis.LunoWebScraperLabWidget = LunoWebScraperLabWidget;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoWebScraperLabWidget;