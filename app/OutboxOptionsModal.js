class OutboxOptionsModal {
  constructor() {}

  static async promptBundleOptionsModal(originElement) {
        var existing = document.getElementById('luno-bundle-options-modal');
        if (existing) existing.remove();

        var m = function(tag, attrs) {
          var children = Array.prototype.slice.call(arguments, 2);
          if (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement) {
            return LunoUIComponents.makeElement.apply(LunoUIComponents, [tag, attrs].concat(children));
          }
          var el = document.createElement(tag);
          if (attrs && typeof attrs === 'object') {
            Object.keys(attrs).forEach(function(k) {
              if (k === 'style' && typeof attrs[k] === 'object') Object.assign(el.style, attrs[k]);
              else if (k.startsWith('on') && typeof attrs[k] === 'function') el.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
              else el[k] = attrs[k];
            });
          }
          children.forEach(function(c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
          return el;
        };

        var currentTarget = (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject) ? ClientApp.getTargetProject() : 'Luno';
        var isNotLibrary = (currentTarget.toLowerCase() !== 'library');
        var includeInstructions = true;
        var libMode = isNotLibrary ? 'manifest' : 'none';
        var skipLegacyDuplicates = true;
        var selectedVisibilitySets = new Set();
        var trimMode = 'full';
        var loadedFilesMap = null;
        var loadedAllLibMap = null;
        var visibilityOnlySet = new Set();
        var trimLenCache = new Map();

        if (originElement && typeof LunoAnimationEngine !== 'undefined') {
          var rect = originElement.getBoundingClientRect();
          LunoAnimationEngine.burstSparks(rect.left + (rect.width / 2), rect.top + (rect.height / 2), '#8257e5', 10);
        }

        var isLibPath = function(fp) {
          var clean = String(fp || '').replace(/\\/g, '/').replace(/^\/+/, '');
          return clean.startsWith('Library/') || clean.toLowerCase().includes('/library/');
        };

        var availableSets = {};
        var setDescriptions = {};
        var setMetaMap = {};
        try {
          if (typeof LunoApiClient !== 'undefined' && LunoApiClient.fetchFsRead) {
            var metaRes = await LunoApiClient.fetchFsRead('luno.json', currentTarget);
            if (metaRes && metaRes.success && metaRes.content) {
              var metaObj = JSON.parse(metaRes.content);
              if (metaObj.visibilitySetDescriptions && typeof metaObj.visibilitySetDescriptions === 'object') {
                Object.assign(setDescriptions, metaObj.visibilitySetDescriptions);
              }
              if (metaObj.visibilitySets && typeof metaObj.visibilitySets === 'object') {
                Object.keys(metaObj.visibilitySets).forEach(function(k) {
                  var raw = metaObj.visibilitySets[k];
                  var defMode = 'full';
                  var rawFiles = [];
                  var rawLibFiles = null;
                  var setLibMode = null;
                  var defLibMode = null;
                  if (Array.isArray(raw)) {
                    rawFiles = raw;
                  } else if (raw && Array.isArray(raw.files)) {
                    rawFiles = raw.files;
                    if (raw.description) setDescriptions[k] = raw.description;
                    if (raw.trimMode) defMode = String(raw.trimMode).toLowerCase();
                    if (Array.isArray(raw.library)) rawLibFiles = raw.library;
                    if (raw.libraryMode) setLibMode = String(raw.libraryMode).toLowerCase();
                    if (raw.defaultLibTrimMode) defLibMode = String(raw.defaultLibTrimMode).toLowerCase();
                  }

                  var parseEntry = function(e, dMode) {
                    return (typeof OutboxQueue !== 'undefined' && OutboxQueue.parseVisibilityEntry)
                      ? OutboxQueue.parseVisibilityEntry(e, dMode)
                      : { path: String(e), mode: dMode, methods: null };
                  };

                  var parsedAll = rawFiles.map(function(e) { return parseEntry(e, defMode); }).filter(function(e) { return e.path; });
                  var projEntries = isNotLibrary ? parsedAll.filter(function(e) { return !isLibPath(e.path); }) : parsedAll;
                  var inlineLibRaw = isNotLibrary ? rawFiles.filter(function(e) { return isLibPath(parseEntry(e, defMode).path); }) : [];

                  var finalRawLib = null;
                  if (isNotLibrary) {
                    if (Array.isArray(rawLibFiles)) finalRawLib = rawLibFiles;
                    else if (setLibMode === 'none') finalRawLib = [];
                    else if (inlineLibRaw.length > 0) finalRawLib = inlineLibRaw;
                  }

                  var libEntries = Array.isArray(finalRawLib)
                    ? finalRawLib.map(function(e) {
                        var parsed = parseEntry(e, defLibMode || defMode);
                        if (parsed.path && !isLibPath(parsed.path)) parsed.path = 'Library/' + parsed.path;
                        return parsed;
                      }).filter(function(e) { return e.path; })
                    : null;

                  var hasLibraryScope = Boolean(isNotLibrary && (Array.isArray(finalRawLib) || setLibMode === 'none'));
                  if (hasLibraryScope && !setLibMode) {
                    setLibMode = (libEntries && libEntries.length === 0) ? 'none' : 'set';
                  }

                  var hasCustomTrim = defMode !== 'full' ||
                    projEntries.some(function(e) { return e.mode !== 'full' || (e.methods && e.methods.length > 0); }) ||
                    Boolean(libEntries && libEntries.some(function(e) { return e.mode !== 'full' || (e.methods && e.methods.length > 0); }));

                  var cleanProjRaw = isNotLibrary
                    ? rawFiles.filter(function(e) { return !isLibPath(parseEntry(e, defMode).path); })
                    : rawFiles;

                  availableSets[k] = cleanProjRaw;
                  setMetaMap[k] = {
                    entries: projEntries,
                    libEntries: libEntries,
                    rawLibFiles: finalRawLib,
                    libraryMode: setLibMode,
                    defaultLibTrimMode: defLibMode,
                    hasLibraryScope: hasLibraryScope,
                    defaultMode: defMode,
                    hasCustomTrim: hasCustomTrim
                  };
                });
              }
            }
          }
        } catch (e) {
          console.warn('[OutboxOptionsModal] Could not read luno.json visibilitySets:', e);
        }

        var setKeys = Object.keys(availableSets);
        var fmtTokens = function(t) {
          return t >= 1000 ? ('~' + (Math.round(t / 100) / 10) + 'k tkn') : ('~' + t + ' tkn');
        };

        var isLegacyDup = function(cleanPath) {
          var low = cleanPath.toLowerCase();
          return low.includes('/recovered_content/') || (low.includes('/state/') && low.includes('recon'));
        };

        var findEntryMatch = function(cleanPath, entries) {
          return entries.find(function(e) {
            return cleanPath === e.path || cleanPath.endsWith('/' + e.path) || e.path.endsWith('/' + cleanPath);
          }) || null;
        };

        var modeRank = function(mName) {
          if (mName === 'full') return 4;
          if (mName === 'public') return 3;
          if (mName === 'methods') return 2;
          if (mName === 'skeleton') return 1;
          return 0;
        };

        var mergeEntryRules = function(entriesList) {
          var byPath = new Map();
          entriesList.forEach(function(e) {
            if (!e || !e.path) return;
            var prev = byPath.get(e.path);
            if (!prev) {
              byPath.set(e.path, { path: e.path, mode: e.mode || 'full', methods: e.methods ? e.methods.slice() : null });
              return;
            }
            if (e.mode === 'full' || prev.mode === 'full') {
              byPath.set(e.path, { path: e.path, mode: 'full', methods: null });
            } else if (prev.methods && e.methods) {
              var mSet = new Set(prev.methods.concat(e.methods));
              byPath.set(e.path, { path: e.path, mode: 'methods', methods: Array.from(mSet) });
            } else if (modeRank(e.mode) > modeRank(prev.mode)) {
              byPath.set(e.path, { path: e.path, mode: e.mode, methods: e.methods ? e.methods.slice() : null });
            }
          });
          return Array.from(byPath.values());
        };

        var getCombinedSelection = function(keysList) {
          var keys = keysList || Array.from(selectedVisibilitySets);
          if (keys.length === 0) return null;
          var allProj = [];
          var allLib = [];
          var hasCustomTrim = false;
          var hasLibScope = false;
          var anyNonEmptyLib = false;
          var defLibModes = [];
          keys.forEach(function(k) {
            var meta = setMetaMap[k];
            if (!meta) return;
            if (meta.hasCustomTrim) hasCustomTrim = true;
            if (meta.hasLibraryScope) hasLibScope = true;
            allProj = allProj.concat(meta.entries || []);
            if (Array.isArray(meta.libEntries)) {
              if (meta.libEntries.length > 0) anyNonEmptyLib = true;
              allLib = allLib.concat(meta.libEntries);
            }
            if (meta.defaultLibTrimMode) defLibModes.push(meta.defaultLibTrimMode);
          });
          return {
            keys: keys,
            entries: mergeEntryRules(allProj),
            libEntries: hasLibScope ? mergeEntryRules(allLib) : null,
            hasLibraryScope: hasLibScope,
            anyNonEmptyLib: anyNonEmptyLib,
            defaultLibTrimMode: defLibModes.includes('full') ? 'full' : (defLibModes[0] || null),
            hasCustomTrim: hasCustomTrim
          };
        };

        var getTrimmedLength = function(fp, content, rule) {
          var rMode = (rule && rule.mode) || 'full';
          var rMethods = (rule && rule.methods) ? rule.methods.join(',') : '';
          if (rMode === 'full' && !rMethods) return String(content || '').length;
          var cacheKey = fp + '::' + rMode + '::' + rMethods;
          if (trimLenCache.has(cacheKey)) return trimLenCache.get(cacheKey);
          var res = (typeof OutboxQueue !== 'undefined' && OutboxQueue.trimFileContent)
            ? OutboxQueue.trimFileContent(fp, content, rule)
            : { content: content };
          var len = String(res.content || '').length;
          trimLenCache.set(cacheKey, len);
          return len;
        };

        var estimateStatsForEntries = function(entriesOrNull, effectiveTrimMode, mapObj) {
          var fm = mapObj || loadedFilesMap;
          if (!fm) return null;
          var files = 0;
          var chars = 0;
          Object.keys(fm).forEach(function(fp) {
            var clean = fp.replace(/\\/g, '/').replace(/^\/+/, '');
            if (isNotLibrary && isLibPath(clean)) return;
            var rule = { mode: effectiveTrimMode === 'set' ? 'full' : effectiveTrimMode, methods: null };
            if (entriesOrNull) {
              var entry = findEntryMatch(clean, entriesOrNull);
              if (!entry) return;
              if (effectiveTrimMode === 'set') rule = { mode: entry.mode, methods: entry.methods };
            } else {
              if (visibilityOnlySet.has(clean)) return;
              if (skipLegacyDuplicates && isLegacyDup(clean)) return;
            }
            files++;
            chars += getTrimmedLength(clean, fm[fp], rule);
          });
          return { files: files, tokens: Math.round(chars / 4) };
        };

        var estimateLibStats = function(effectiveTrimMode, combined) {
          if (!isNotLibrary || libMode === 'none') return { files: 0, tokens: 0 };
          var fm = (libMode === 'all' && loadedAllLibMap) ? loadedAllLibMap : loadedFilesMap;
          if (!fm) return { files: 0, tokens: 0 };
          var useSetLib = Boolean(libMode === 'set' && combined && Array.isArray(combined.libEntries));
          var files = 0;
          var chars = 0;
          var defaultRule = {
            mode: effectiveTrimMode === 'set' ? ((combined && combined.defaultLibTrimMode) || 'full') : effectiveTrimMode,
            methods: null
          };
          Object.keys(fm).forEach(function(fp) {
            var clean = fp.replace(/\\/g, '/').replace(/^\/+/, '');
            if (!isLibPath(clean)) return;
            var rule = defaultRule;
            if (useSetLib) {
              var entry = findEntryMatch(clean, combined.libEntries);
              if (!entry) return;
              if (effectiveTrimMode === 'set') rule = { mode: entry.mode, methods: entry.methods };
            } else if (libMode === 'manifest' && visibilityOnlySet.has(clean)) {
              return;
            }
            files++;
            chars += getTrimmedLength(clean, fm[fp], rule);
          });
          return { files: files, tokens: Math.round(chars / 4) };
        };

        var totalBanner = m('div', {
          style: {
            background: '#070a13', border: '1px solid #232d3f', borderRadius: '8px',
            padding: '0.5rem 0.75rem', display: 'flex', justifyContent: 'space-between',
            alignItems: 'center', fontSize: '0.75rem', gap: '8px', flexWrap: 'wrap'
          }
        });

        var setsContainer = m('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '240px', overflowY: 'auto', paddingRight: '2px' }
        });

        var execBtn = m('button', {
          id: 'btn-exec-bundle-modal',
          style: {
            padding: '0.8rem', background: '#8257e5', color: '#ffffff',
            border: 'none', borderRadius: '8px', fontWeight: 'bold',
            fontSize: '0.88rem', cursor: 'pointer', fontFamily: 'monospace',
            boxShadow: '0 4px 12px rgba(130,87,229,0.35)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
          }
        }, '📦 Bundle Project [' + currentTarget + '] ➔');

        var trimPillsWrap = m('div', { style: { display: 'flex', gap: '0.4rem', flexWrap: 'wrap' } });
        var trimPillBtns = {};
        [
          { id: 'full', label: '📄 Full Code' },
          { id: 'public', label: '✂️ Public Only (no _internals)' },
          { id: 'skeleton', label: '🦴 Skeletons Only' }
        ].forEach(function(opt) {
          var b = m('button', {
            style: {
              flex: '1', padding: '0.42rem 0.5rem', borderRadius: '6px', border: '1px solid #30363d',
              background: '#0d1117', color: '#94a3b8', fontSize: '0.7rem', fontWeight: 'bold',
              fontFamily: 'monospace', cursor: 'pointer'
            },
            onclick: function() {
              trimMode = opt.id;
              renderSetsAndTotals();
            }
          }, opt.label);
          trimPillBtns[opt.id] = b;
          trimPillsWrap.appendChild(b);
        });

        var libPillsWrap = m('div', { style: { display: 'flex', gap: '0.4rem', flexWrap: 'wrap' } });
        var libPillBtns = {};
        if (isNotLibrary) {
          [
            { id: 'set', label: '🎯 Set Library' },
            { id: 'manifest', label: '📚 Project Library' },
            { id: 'none', label: '🚫 Skip Library (0 tkn)' },
            { id: 'all', label: '🌐 All Library' }
          ].forEach(function(opt) {
            var b = m('button', {
              style: {
                flex: '1', padding: '0.42rem 0.5rem', borderRadius: '6px', border: '1px solid #30363d',
                background: '#0d1117', color: '#94a3b8', fontSize: '0.7rem', fontWeight: 'bold',
                fontFamily: 'monospace', cursor: 'pointer', display: opt.id === 'set' ? 'none' : 'block'
              },
              onclick: async function() {
                libMode = opt.id;
                if (opt.id === 'all' && !loadedAllLibMap && typeof LunoApiClient !== 'undefined') {
                  loadedAllLibMap = (await LunoApiClient.fetchAllCode(currentTarget, { includeProjectLibrary: true, includeAllLibrary: true, includeVisibilityExtras: setKeys.length > 0 }))?.filesMap || null;
                }
                renderSetsAndTotals();
              }
            }, opt.label);
            libPillBtns[opt.id] = b;
            libPillsWrap.appendChild(b);
          });
        }

        var syncModeDefaultsAfterSetChange = function() {
          var combined = getCombinedSelection();
          if (combined && combined.hasCustomTrim) {
            trimMode = 'set';
          } else if (trimMode === 'set') {
            trimMode = 'full';
          }
          if (isNotLibrary) {
            if (combined && combined.hasLibraryScope) {
              libMode = combined.anyNonEmptyLib ? 'set' : 'none';
            } else if (libMode === 'set') {
              libMode = 'manifest';
            }
          }
        };

        var renderSetsAndTotals = function() {
          setsContainer.innerHTML = '';

          var fullStats = estimateStatsForEntries(null, trimMode === 'set' ? 'full' : trimMode);
          var combined = getCombinedSelection();
          var isFullSelected = selectedVisibilitySets.size === 0;

          var makeChoiceCard = function(setKey, title, desc, entries, libEntries, stats, hasCustomTrim) {
            var isSel = setKey === null ? isFullSelected : selectedVisibilitySets.has(setKey);
            var isHuge = stats && stats.tokens > 120000;
            var allEntries = (entries || []).concat(libEntries || []);
            var badgeText = stats ? (stats.files + ' files • ' + fmtTokens(stats.tokens)) : ((allEntries.length ? allEntries.length + ' files' : 'All files') + ' • calculating...');
            var badgeColor = isHuge ? '#fbbf24' : '#3fb950';
            var indicator = setKey === null ? (isSel ? '◉' : '○') : (isSel ? '☑' : '☐');

            var cardRow = m('div', {
              style: {
                background: isSel ? 'rgba(0, 242, 254, 0.1)' : '#0d1117',
                border: '1.5px solid ' + (isSel ? '#00f2fe' : '#263042'),
                borderRadius: '8px', padding: '0.55rem 0.7rem', cursor: 'pointer',
                display: 'flex', flexDirection: 'column', gap: '0.28rem', transition: 'all 0.14s ease'
              },
              onclick: function() {
                if (setKey === null) {
                  selectedVisibilitySets.clear();
                } else {
                  if (selectedVisibilitySets.has(setKey)) selectedVisibilitySets.delete(setKey);
                  else selectedVisibilitySets.add(setKey);
                }
                syncModeDefaultsAfterSetChange();
                renderSetsAndTotals();
              }
            },
              m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } },
                m('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
                  m('span', { style: { color: isSel ? '#00f2fe' : '#64748b', fontWeight: 'bold', fontSize: '0.9rem' } }, indicator),
                  m('strong', { style: { color: isSel ? '#00f2fe' : '#f0f6fc', fontSize: '0.8rem' } }, title),
                  hasCustomTrim ? m('span', { style: { fontSize: '0.62rem', color: '#fbbf24', background: '#221a06', border: '1px solid #fbbf2466', padding: '0 5px', borderRadius: '8px', fontWeight: 'bold' } }, 'PARTIAL') : null
                ),
                m('span', {
                  style: {
                    fontSize: '0.68rem', color: badgeColor, background: '#070a13',
                    border: '1px solid ' + badgeColor + '55', padding: '1px 7px', borderRadius: '10px', fontWeight: 'bold'
                  }
                }, (isHuge ? '⚠️ ' : '') + badgeText)
              ),
              desc ? m('div', { style: { fontSize: '0.7rem', color: '#94a3b8', paddingLeft: '20px', lineHeight: '1.35' } }, desc) : null
            );

            if (allEntries.length > 0) {
              var labels = allEntries.map(function(e) {
                return e.path + (e.methods ? ('[' + e.methods.length + 'm]') : (e.mode !== 'full' ? (':' + e.mode) : ''));
              });
              var previewDet = m('details', {
                style: { paddingLeft: '20px', marginTop: '2px' },
                onclick: function(e) { e.stopPropagation(); }
              },
                m('summary', { style: { fontSize: '0.67rem', color: '#38bdf8', cursor: 'pointer', userSelect: 'none' } }, 'Preview included files (' + allEntries.length + ')'),
                m('div', { style: { fontSize: '0.65rem', color: '#8b949e', marginTop: '3px', lineHeight: '1.4' } }, labels.join(', '))
              );
              cardRow.appendChild(previewDet);
            }

            return cardRow;
          };

          setsContainer.appendChild(
            makeChoiceCard(null, '🌐 Full Project (All Source Files)', 'All clean text/code files in [' + currentTarget + '] (check sets below to slice/combine instead).', null, null, fullStats, false)
          );

          setKeys.forEach(function(k) {
            var sMeta = setMetaMap[k];
            var previewMode = selectedVisibilitySets.has(k) ? trimMode : (sMeta.hasCustomTrim ? 'set' : trimMode);
            var stats = estimateStatsForEntries(sMeta.entries, previewMode);
            var desc = setDescriptions[k] || ('Curated slice focusing on [' + k + ']');
            setsContainer.appendChild(makeChoiceCard(k, '🎯 ' + k, desc, sMeta.entries, sMeta.libEntries, stats, sMeta.hasCustomTrim));
          });

          var activeTrim = (combined && trimMode === 'set') ? 'set' : (trimMode === 'set' ? 'full' : trimMode);
          var projStats = estimateStatsForEntries(combined ? combined.entries : null, activeTrim);
          var libStats = estimateLibStats(activeTrim, combined);
          var instTokens = includeInstructions ? 750 : 0;
          var totalTokens = (projStats ? projStats.tokens : 0) + libStats.tokens + instTokens;
          var totalFiles = (projStats ? projStats.files : 0) + libStats.files;

          totalBanner.innerHTML = '';
          var isVeryLarge = totalTokens > 150000;
          var selectedNames = combined ? combined.keys.join(' + ') : '';
          var modeHint = activeTrim === 'set' ? ' · Smart Partial Set' : (activeTrim !== 'full' ? (' · ' + activeTrim.toUpperCase()) : '');
          totalBanner.appendChild(
            m('span', { style: { color: isVeryLarge ? '#fbbf24' : '#3fb950', fontWeight: 'bold' } },
              projStats
                ? (totalFiles + ' files • ' + fmtTokens(totalTokens) + (selectedNames ? (' · Sets: ' + selectedNames) : '') + modeHint + (isVeryLarge ? ' — Tip: try Public Only or fewer sets!' : ''))
                : '⏳ Scanning file sizes...'
            )
          );

          execBtn.textContent = projStats
            ? ('📦 Bundle [' + currentTarget + (selectedNames ? ' : ' + selectedNames : '') + modeHint + '] (' + fmtTokens(totalTokens) + ') ➔')
            : ('📦 Bundle Project [' + currentTarget + '] ➔');

          Object.keys(trimPillBtns).forEach(function(k) {
            var b = trimPillBtns[k];
            var active = (activeTrim === k);
            b.style.background = active ? '#271052' : '#0d1117';
            b.style.borderColor = active ? '#d2a8ff' : '#30363d';
            b.style.color = active ? '#d2a8ff' : '#94a3b8';
          });

          var showSetLibBtn = Boolean(combined && combined.hasLibraryScope && combined.libEntries && combined.libEntries.length > 0);
          if (libPillBtns.set) {
            libPillBtns.set.style.display = showSetLibBtn ? 'block' : 'none';
            if (showSetLibBtn) {
              libPillBtns.set.textContent = '🎯 Set Lib (' + combined.libEntries.length + ')';
            }
          }

          Object.keys(libPillBtns).forEach(function(k) {
            var b = libPillBtns[k];
            var active = libMode === k;
            b.style.background = active ? '#082f49' : '#0d1117';
            b.style.borderColor = active ? '#00f2fe' : '#30363d';
            b.style.color = active ? '#00f2fe' : '#94a3b8';
          });
        };

        var chkInstructions = m('input', {
          type: 'checkbox', checked: true,
          style: { width: '15px', height: '15px', cursor: 'pointer', accentColor: '#00f2fe' },
          onchange: function(e) { includeInstructions = e.target.checked; renderSetsAndTotals(); }
        });

        var chkSkipDup = m('input', {
          type: 'checkbox', checked: true,
          style: { width: '15px', height: '15px', cursor: 'pointer', accentColor: '#3fb950' },
          onchange: function(e) { skipLegacyDuplicates = e.target.checked; renderSetsAndTotals(); }
        });

        var modal = m('div', {
          id: 'luno-bundle-options-modal',
          style: {
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 9980, fontFamily: 'monospace', padding: '1rem'
          }
        });

        var card = m('div', {
          style: {
            background: '#161b22', border: '2px solid #8257e5', borderRadius: '12px',
            padding: '1.15rem', maxWidth: '640px', width: '100%', maxHeight: '90vh', overflowY: 'auto',
            display: 'flex', flexDirection: 'column', gap: '0.65rem', boxShadow: '0 12px 32px rgba(130,87,229,0.3)',
            transform: 'scale(0.92)', opacity: '0', transition: 'transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease-out'
          }
        },
          m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #30363d', paddingBottom: '0.5rem' } },
            m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.45rem' } },
              m('strong', { style: { color: '#d2a8ff', fontSize: '1.05rem' } }, '📦 Smart Outbox Bundler'),
              m('span', { style: { fontSize: '0.72rem', color: '#3fb950', background: '#0d2818', border: '1px solid #238636', padding: '0.15rem 0.5rem', borderRadius: '10px', fontWeight: 'bold' } }, 'Target: ' + currentTarget)
            ),
            m('button', { style: { background: '#21262d', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '4px', padding: '0.25rem 0.5rem', cursor: 'pointer' }, onclick: function() { modal.remove(); } }, '✖')
          ),

          totalBanner,
          m('div', { style: { fontSize: '0.69rem', color: '#94a3b8' } }, 'Tip: Check one or multiple visibility sets below to combine them into a single lean bundle.'),
          setsContainer,

          m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.25rem' } },
            m('span', { style: { fontSize: '0.7rem', color: '#d2a8ff', fontWeight: 'bold' } }, 'Code Detail (Partial files let the LLM pull omitted methods on demand):'),
            trimPillsWrap
          ),

          isNotLibrary ? m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.25rem' } },
            m('span', { style: { fontSize: '0.7rem', color: '#8b949e', fontWeight: 'bold' } }, 'Shared Library Dependencies:'),
            libPillsWrap
          ) : null,

          m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.35rem' } },
            m('label', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.73rem', color: '#cbd5e1', cursor: 'pointer' } },
              chkInstructions,
              'Prepend Compact Protocol Instructions (~0.8k tkn)'
            ),
            m('label', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.73rem', color: '#cbd5e1', cursor: 'pointer' } },
              chkSkipDup,
              'Skip salvage & recon dumps in Full mode (recovered_content/, state/*recon*.json)'
            )
          ),

          execBtn,

          m('button', {
            style: { padding: '0.5rem', background: '#21262d', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '6px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.75rem' },
            onclick: function() { modal.remove(); }
          }, 'Cancel')
        );

        execBtn.onclick = async function() {
          modal.remove();
          if (typeof ClientAppUI !== 'undefined') {
            ClientAppUI.outboxExpanded = true;
            var outboxContent = document.getElementById('outbox-card-content');
            if (outboxContent) {
              outboxContent.classList.remove('collapsed');
              var arrow = document.querySelector('.outbox-card .luno-accordion-arrow');
              if (arrow) arrow.classList.remove('luno-arrow-collapsed');
            }
          }

          var combined = getCombinedSelection();
          var allowedFilePaths = combined ? combined.entries.map(function(e) { return e.path; }) : null;
          var allowedLibraryPaths = (isNotLibrary && libMode === 'set' && combined && Array.isArray(combined.libEntries))
            ? combined.libEntries.map(function(e) { return e.path; })
            : null;

          var fileTrimRules = null;
          if (combined) {
            fileTrimRules = {};
            combined.entries.forEach(function(e) {
              fileTrimRules[e.path] = { mode: e.mode, methods: e.methods };
            });
            if (Array.isArray(combined.libEntries)) {
              combined.libEntries.forEach(function(e) {
                fileTrimRules[e.path] = { mode: e.mode, methods: e.methods };
              });
            }
          }

          if (typeof OutboxQueue !== 'undefined' && OutboxQueue.executeSmartBundle) {
            await OutboxQueue.executeSmartBundle({
              includeInstructions: includeInstructions,
              skipLibrary: libMode === 'none',
              includeProjectLibrary: libMode !== 'none',
              includeAllLibrary: libMode === 'all',
              skipLegacyDuplicates: skipLegacyDuplicates,
              visibilitySetNames: combined ? combined.keys : [],
              visibilitySetName: combined ? combined.keys.join(' + ') : null,
              allowedFilePaths: allowedFilePaths,
              allowedLibraryPaths: allowedLibraryPaths,
              defaultLibTrimMode: combined ? combined.defaultLibTrimMode : null,
              trimMode: trimMode,
              overrideSetTrim: trimMode !== 'set',
              fileTrimRules: fileTrimRules,
              visibilityOnlyPaths: Array.from(visibilityOnlySet),
              preloadedCodeData: (libMode === 'all' && loadedAllLibMap)
                ? { filesMap: loadedAllLibMap, visibilityOnlyPaths: Array.from(visibilityOnlySet) }
                : (libMode !== 'all' && loadedFilesMap ? { filesMap: loadedFilesMap, visibilityOnlyPaths: Array.from(visibilityOnlySet) } : null)
            });
          }
        };

        modal.appendChild(card);
        document.body.appendChild(modal);
        renderSetsAndTotals();

        requestAnimationFrame(function() {
          card.style.transform = 'scale(1)';
          card.style.opacity = '1';
        });

        if (typeof LunoApiClient !== 'undefined' && LunoApiClient.fetchAllCode) {
          try {
            var res = await LunoApiClient.fetchAllCode(currentTarget, {
              includeProjectLibrary: isNotLibrary,
              includeAllLibrary: false,
              includeVisibilityExtras: setKeys.length > 0
            });
            if (res && res.filesMap && modal.isConnected) {
              loadedFilesMap = res.filesMap;
              visibilityOnlySet = new Set(
                (res.visibilityOnlyPaths || []).map(function(p) { return String(p || '').replace(/\\/g, '/').replace(/^\/+/, ''); })
              );
              renderSetsAndTotals();
            }
          } catch (e) {}
        }
      }
}

if (typeof OutboxQueue !== 'undefined') {
  OutboxQueue.promptBundleOptionsModal = OutboxOptionsModal.promptBundleOptionsModal;
}

globalThis.OutboxOptionsModal = OutboxOptionsModal;
if (typeof module !== "undefined" && module.exports) module.exports = OutboxOptionsModal;