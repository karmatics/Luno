class LunoDocs {
  constructor() {}

  static activeTab = 'instructions';

  static renderHeader(m) {
    return m('header', { style: { borderBottom: '1px solid #30363d', paddingBottom: '0.65rem', marginBottom: '0.75rem' } },
      m('h1', { style: { color: '#00f2fe', fontSize: '1.25rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' } }, '📖 Luno Protocol & Architecture Hub'),
      m('div', { style: { fontSize: '0.75rem', color: '#8b949e', marginTop: '0.2rem' } },
        'Comprehensive reference for HTML container directives, modular prompt guidelines, SVG vector studio, demand-paged context, and REST APIs'
      )
    );
  }

  static renderSubNav(m, container) {
        const tabs = [
          { key: 'instructions', label: '📋 Instructions Hub' },
          { key: 'overview', label: '📖 Architecture & Guides' },
          { key: 'teleport', label: '🌀 Teleport' },
          { key: 'context', label: '🧠 Demand-Paged Context' },
          { key: 'metrics', label: '📊 Codebase Metrics' },
          { key: 'stringifier', label: '🔬 Runtime Stringifier' },
          { key: 'satellite_tools', label: '🚀 Satellite Sibling Projects' },
          { key: 'cleanup_handoff', label: '🧹 Ecosystem & Lego Map' }
        ];

        const tabBtns = tabs.map(t => {
          const isActive = globalThis.LunoDocs.activeTab === t.key;
          return m('button', {
            style: {
              padding: '0.4rem 0.75rem',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              borderRadius: '6px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              fontFamily: 'monospace',
              background: isActive ? '#238636' : '#21262d',
              color: isActive ? '#ffffff' : '#c9d1d9',
              border: '1px solid ' + (isActive ? '#3fb950' : '#30363d')
            },
            onclick: () => {
              globalThis.LunoDocs.activeTab = t.key;
              globalThis.LunoDocs.mountUI(container);
            }
          }, t.label);
        });

        return m('div', {
          style: { display: 'flex', gap: '0.35rem', marginBottom: '1rem', borderBottom: '1px solid #21262d', paddingBottom: '0.5rem', overflowX: 'auto' }
        }, ...tabBtns);
      }

  static async mountUI(container) {
              if (!container) return;
              LunoDocs.destroy();
              container.innerHTML = '';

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

              var loading = m('div', { style: { padding: '1.25rem', color: '#00f2fe', fontFamily: 'monospace', textAlign: 'center' } }, '⚡ Loading Luno Living Documentation Engine...');
              container.appendChild(loading);

              var loaded = await LunoDocs.ensureReaderDepsLoaded();
              if (!container.isConnected) return;
              container.innerHTML = '';

              if (!loaded || typeof DocumentReader === 'undefined' || typeof LunoTeleportDocContent === 'undefined') {
                var header = globalThis.LunoDocs.renderHeader(m);
                var subNav = globalThis.LunoDocs.renderSubNav(m, container);
                var fallbackBox = m('div', { id: 'docs-content-area' });
                container.appendChild(header);
                container.appendChild(subNav);
                container.appendChild(fallbackBox);
                if (typeof LunoTeleportDocsTab !== 'undefined') LunoTeleportDocsTab.mountUI(fallbackBox);
                return;
              }

              var pages = [
                { id: 'svg_lab_guide', short: '🎨 SVG Lab', title: '🎨 Luno SVG Lab — Live Tracer & Protocol', docClass: function() { return globalThis.LunoSvgLabDoc; } },
                { id: 'web_glb_scraping', short: '🕸️ Scrape & GLB', title: '🕸️ Web Scraping, AI Studio & GLB Lab', docClass: function() { return globalThis.LunoWebAndGlbScrapingDoc; } },
                { id: 'cleanup_plan', short: '🗺️ Cleanup Plan', title: '🗺️ Ecosystem Cleanup Plan', docClass: function() { return globalThis.LunoCleanupPlanDoc; } },
                { id: 'pillar_catalog', short: '🧩 Pillars & Specs', title: '🧩 Subsystem Pillars & Specs', docClass: function() { return globalThis.LunoPillarCatalogDoc; } },
                { id: 'modular_ui', short: '🧱 Lego UI & Slices', title: '🧱 Modular Lego UI, Subdivisions & Runbooks', docClass: function() { return globalThis.LunoModularUiAndSubdivisionDoc; } },
                { id: 'future_directions', short: '🔭 Future Directions', title: '🔭 Future Directions & Technical Backlog', docClass: function() { return globalThis.LunoFutureDirectionsDoc; } },
                { id: 'teleport_hub', short: '🌀 Teleport', title: '0. 🌀 Teleport Hub & Roadmap', docClass: function() { return globalThis.LunoTeleportDocContent; } },
                { id: 'teleport_spec', short: '📡 DSL & Outbox', title: '1. 📡 Teleport Protocol, DOM DSL & Outbox', docClass: function() { return globalThis.LunoTeleportSpecContent; } },
                { id: 'protocol_hub', short: '📋 Protocol', title: '2. 📋 LLM Protocol & Context Pulling', docClass: function() { return globalThis.LunoProtocolDocContent; } },
                { id: 'workspace_tools', short: '🛠️ Tools', title: '3. 🛠️ Metrics, Stringifier & Satellites', docClass: function() { return globalThis.LunoToolsDocContent; } },
                { id: 'architecture_map', short: '🏛️ Architecture', title: '4. 🏛️ Architecture & Lego Map', docClass: function() { return globalThis.LunoArchitectureDocContent; } },
                { id: 'next_handoff', short: '🚀 Handoff', title: '5. 🚀 Next-Thread Handoff & Living Docs Map', docClass: function() { return globalThis.LunoNextThreadHandoffContent; } },
                { id: 'unified_docs_plan', short: '📚 Docs Plan', title: '6. 📚 Unified Docs Plan & Verified File Map', docClass: function() { return globalThis.LunoUnifiedDocsPlan; } },
                { id: 'reference_docs', short: '📂 Ref Docs', title: '7. 📂 Reference Guides & Teleport Specs', docClass: function() { return globalThis.LunoReferenceDocsContent; } }
              ].filter(function(p) { return typeof p.docClass() !== 'undefined'; });

              var savedPage = (typeof localStorage !== 'undefined' && localStorage.getItem('luno_docs_active_page')) || 'svg_lab_guide';
              if (!pages.some(function(p) { return p.id === savedPage; })) savedPage = 'svg_lab_guide';

              var quickPillsBar = m('div', {
                id: 'luno-docs-chapter-pills',
                style: {
                  display: 'flex',
                  gap: '0.35rem',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  marginBottom: '0.5rem',
                  padding: '0.4rem 0.55rem',
                  background: '#161b22',
                  border: '1px solid #30363d',
                  borderRadius: '8px',
                  fontFamily: 'monospace'
                }
              });

              var readerHost = m('div', {
                id: 'luno-docreader-host',
                style: { width: '100%', position: 'relative', borderRadius: '10px', overflow: 'visible', border: '1px solid #21262d', background: '#070a13', transition: 'margin-left 0.25s cubic-bezier(0.2, 0.0, 0.2, 1), width 0.25s cubic-bezier(0.2, 0.0, 0.2, 1)' }
              });

              container.appendChild(quickPillsBar);
              container.appendChild(readerHost);

              var reader = new DocumentReader({
                container: readerHost,
                embedded: true,
                brandTitle: 'Luno Living Docs',
                brandIcon: '🌙',
                dossierId: 'Luno',
                pages: pages,
                itemNotes: globalThis.CadPlanItemNotes || null,
                itemNotesClass: globalThis.CadPlanItemNotes || null,
                editorClass: globalThis.CadPlanDocumentEditor || null
              });
              reader.currentPageId = savedPage;
              LunoDocs._reader = reader;

              function syncQuickPills(activeId) {
                quickPillsBar.innerHTML = '';
                pages.forEach(function(p) {
                  var isCur = p.id === activeId;
                  quickPillsBar.appendChild(m('button', {
                    style: {
                      padding: '0.32rem 0.65rem',
                      fontSize: '0.73rem',
                      fontWeight: 'bold',
                      fontFamily: 'monospace',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      background: isCur ? '#238636' : '#0d1117',
                      color: isCur ? '#ffffff' : '#c9d1d9',
                      border: '1px solid ' + (isCur ? '#3fb950' : '#30363d')
                    },
                    onclick: function() {
                      reader.switchPage(p.id, false);
                    }
                  }, p.short));
                });
              }

              var origSwitch = reader.switchPage.bind(reader);
              reader.switchPage = function(pageId, updateUrl) {
                origSwitch(pageId, false);
                try { localStorage.setItem('luno_docs_active_page', pageId); } catch (e) {}
                syncQuickPills(pageId);
              };

              await reader.init();

              if (typeof CadPlanAardvark !== 'undefined') {
                try {
                  LunoDocs._aardvark = new CadPlanAardvark({
                    container: readerHost,
                    dossierId: 'Luno',
                    itemNotes: globalThis.CadPlanItemNotes || null,
                    documentReader: reader
                  });
                  LunoDocs._aardvark.init();
                  reader.aardvark = LunoDocs._aardvark;
                } catch (e) {}
              }

              if (typeof SidePanel !== 'undefined') {
                try {
                  var sp = new SidePanel('left', 280, null);
                  LunoDocs._sidePanel = sp;
                  reader.options.sidePanel = sp;
                  sp.header.innerHTML = '<div style="font-family:monospace;font-size:11px;font-weight:800;color:#00f2fe;flex:1;">🌙 Luno Living Docs</div>';
                  var closeBtn = m('button', {
                    className: 'dr-nav-btn',
                    style: { padding: '2px 7px', fontSize: '10px' },
                    onclick: function() { sp.close(); }
                  }, '✕');
                  sp.header.appendChild(closeBtn);

                  sp.contentContainer.innerHTML = '';
                  sp.contentContainer.style.cssText = 'flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;font-family:monospace;';
                  pages.forEach(function(p) {
                    var doc = p.docClass();
                    var man = doc && doc.manifest ? doc.manifest() : [];
                    var pCard = m('div', {
                      style: { background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '8px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '4px' },
                      onclick: function() {
                        reader.switchPage(p.id, false);
                        if (window.innerWidth < 1100) sp.close();
                      }
                    },
                      m('strong', { style: { color: '#00f2fe', fontSize: '11.5px' } }, p.title),
                      ...man.map(function(sec) {
                        return m('div', {
                          style: { fontSize: '10.5px', color: '#94a3b8', paddingLeft: '8px' },
                          onclick: function(ev) {
                            ev.stopPropagation();
                            reader.switchPage(p.id, false);
                            if (sec.blocks && sec.blocks[0] && reader.highlightTarget) {
                              setTimeout(function() { reader.highlightTarget(sec.blocks[0].id); }, 180);
                            }
                            if (window.innerWidth < 1100) sp.close();
                          }
                        }, '• ' + sec.title);
                      })
                    );
                    sp.contentContainer.appendChild(pCard);
                  });
                } catch (e) {}
              }

              syncQuickPills(savedPage);
            }
  static destroy() {
      if (LunoDocs._aardvark && typeof LunoDocs._aardvark.destroy === 'function') {
        try { LunoDocs._aardvark.destroy(); } catch (e) {}
        LunoDocs._aardvark = null;
      }
      if (LunoDocs._sidePanel && typeof LunoDocs._sidePanel.destroy === 'function') {
        try { LunoDocs._sidePanel.destroy(); } catch (e) {}
        LunoDocs._sidePanel = null;
      }
      if (LunoDocs._reader && typeof LunoDocs._reader.destroy === 'function') {
        try { LunoDocs._reader.destroy(); } catch (e) {}
        LunoDocs._reader = null;
      }
      if (typeof UITools !== 'undefined' && typeof UITools.setSafeArea === 'function') {
        try { UITools.setSafeArea({ left: 0, right: 0, top: 0, bottom: 0 }); } catch (e) {}
      }
    }

  static async ensureReaderDepsLoaded() {
      if (typeof DocumentReader !== 'undefined' && typeof SidePanel !== 'undefined') {
        return true;
      }
      if (LunoDocs._depsLoadingPromise) return LunoDocs._depsLoadingPromise;

      var isStatic = (typeof LunoFileSystem !== 'undefined' && LunoFileSystem.isStaticHosting && LunoFileSystem.isStaticHosting());
      var account = (typeof LunoDeployEngine !== 'undefined' && LunoDeployEngine.getGithubAccount) ? LunoDeployEngine.getGithubAccount() : '';
      var hostUser = (typeof window !== 'undefined' && window.location && window.location.hostname.endsWith('.github.io'))
        ? window.location.hostname.split('.')[0]
        : (account || 'karmatics');

      var loadScript = function(fileName) {
        return new Promise(function(resolve) {
          var primary = isStatic ? ('https://' + hostUser.toLowerCase() + '.github.io/Library/' + fileName) : ('/Library/' + fileName);
          var fallback = 'https://karmatics.github.io/Library/' + fileName;
          var s = document.createElement('script');
          s.src = primary;
          s.onload = function() { resolve(true); };
          s.onerror = function() {
            if (primary === fallback) return resolve(false);
            var s2 = document.createElement('script');
            s2.src = fallback;
            s2.onload = function() { resolve(true); };
            s2.onerror = function() { resolve(false); };
            document.head.appendChild(s2);
          };
          document.head.appendChild(s);
        });
      };

      var deps = [
        { check: 'SidePanel', file: 'SidePanel.js' },
        { check: 'CadPlanDataRegistry', file: 'CadPlanDataRegistry.js' },
        { check: 'SupabaseCommentsAdapter', file: 'SupabaseCommentsAdapter.js' },
        { check: 'CadPlanItemNotes', file: 'CadPlanItemNotes.js' },
        { check: 'CadPlanDocumentEditor', file: 'CadPlanDocumentEditor.js' },
        { check: 'CadPlanAardvark', file: 'CadPlanAardvark.js' },
        { check: 'DocumentReader', file: 'DocumentReader.js' }
      ];

      LunoDocs._depsLoadingPromise = (async function() {
        if (typeof DomBasics !== 'undefined' && typeof DomBasics.run === 'function') {
          DomBasics.run();
        }
        for (var i = 0; i < deps.length; i++) {
          if (typeof globalThis[deps[i].check] === 'undefined') {
            await loadScript(deps[i].file);
          }
        }
        if (typeof LunoLoader !== 'undefined' && typeof LunoLoader.ensureCommentsLoaded === 'function') {
          try { await LunoLoader.ensureCommentsLoaded(); } catch (e) {}
        }
        if (typeof LunoLoader !== 'undefined' && typeof LunoLoader.ensurePartialEngineLoaded === 'function') {
          try { await LunoLoader.ensurePartialEngineLoaded(); } catch (e) {}
        }
        return typeof DocumentReader !== 'undefined';
      })();

      return LunoDocs._depsLoadingPromise;
    }
}

globalThis.LunoDocs = LunoDocs;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoDocs;