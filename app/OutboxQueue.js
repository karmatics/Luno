class OutboxQueue {
  static STORAGE_KEY = 'luno_outbox_queue_v2';
  static activeExpandedId = null;
  static _listeners = new Set();

  static get queue() {
    try {
      const raw = localStorage.getItem(OutboxQueue.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('[OutboxQueue] Error reading queue from localStorage:', e);
    }
    return [];
  }

  static set queue(val) {
    OutboxQueue.saveQueue(val);
  }

  static saveQueue(q) {
      try {
        const safeQueue = Array.isArray(q) ? q : [];
        if (safeQueue.length === 0) {
          OutboxQueue._lastBundleNotice = null;
          if (OutboxQueue._noticeTimer) {
            clearTimeout(OutboxQueue._noticeTimer);
            OutboxQueue._noticeTimer = null;
          }
        }
        localStorage.setItem(OutboxQueue.STORAGE_KEY, JSON.stringify(safeQueue));
        OutboxQueue._notify();
        if (typeof OutboxWidgetRenderer !== 'undefined' && typeof OutboxWidgetRenderer.renderWidget === 'function') {
          OutboxWidgetRenderer.renderWidget('outbox-queue-container');
        }
      } catch (e) {
        console.error('[OutboxQueue] Error saving queue to localStorage:', e);
      }
    }
  static addBundle(title, payload, options = {}) {
    if (!payload && !title) return null;

    const nowMs = Date.now();
    const id = (options && options.id) || ('bundle_' + nowMs + '_' + Math.random().toString(36).substr(2, 6));
    const now = new Date(nowMs);
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const rawPayload = String(payload || '');
    const lines = rawPayload.split('\n').length;
    const estTokens = Math.round(rawPayload.length / 4);

    const item = {
      id: id,
      title: title || 'Outbox Item',
      payload: rawPayload,
      priority: (options && options.priority) || 'normal',
      type: (options && options.type) || 'general',
      timestamp: timeStr,
      createdAt: (options && options.createdAt) || nowMs,
      files: (options && options.files) || [],
      lines: lines,
      estTokens: estTokens,
      meta: (options && options.meta) || {}
    };

    const q = OutboxQueue.queue;
    q.unshift(item);
    OutboxQueue.saveQueue(q);

    return item;
  }

  static updateItem(id, title, payload, options = {}) {
    const q = OutboxQueue.queue;
    const item = q.find(it => it.id === id);
    if (item) {
      if (title) item.title = title;
      if (payload != null) {
        item.payload = String(payload);
        item.lines = item.payload.split('\n').length;
        item.estTokens = Math.round(item.payload.length / 4);
      }
      if (options && options.type) item.type = options.type;
      if (options && options.meta) item.meta = Object.assign({}, item.meta || {}, options.meta);
      const now = new Date();
      item.timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      OutboxQueue.saveQueue(q);
      return item;
    }
    return null;
  }
  static removeItem(id) {
    let q = OutboxQueue.queue;
    q = q.filter(it => it.id !== id);
    OutboxQueue.saveQueue(q);
  }

  static removeFileFromItem(id, filePath) {
    const q = OutboxQueue.queue;
    const item = q.find(it => it.id === id);
    if (!item) return;

    const normTarget = (filePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (Array.isArray(item.files)) {
      item.files = item.files.filter(f => {
        const p = typeof f === 'string' ? f : ((f && (f.filePath || f.name)) || '');
        return p.replace(/\\/g, '/').replace(/^\/+/, '') !== normTarget;
      });
    }

    if (item.payload && typeof item.payload === 'string') {
      const containerRegex = /<(script|style|template|svg)\b[^>]*\bdata-file=["']([^"']+)["'][^>]*>[\s\S]*?<\/\1>/gi;
      let newPayload = item.payload.replace(containerRegex, (match, tag, fPath) => {
        const cleanPath = fPath.replace(/\\/g, '/').replace(/^\/+/, '');
        if (cleanPath === normTarget || cleanPath.endsWith('/' + normTarget) || normTarget.endsWith('/' + cleanPath)) {
          return '';
        }
        return match;
      }).trim();

      newPayload = newPayload.replace(/```html\s*```/g, '').trim();

      if (!newPayload || (Array.isArray(item.files) && item.files.length === 0)) {
        OutboxQueue.removeItem(id);
        return;
      }

      item.payload = newPayload;
      item.lines = newPayload.split('\n').length;
      item.estTokens = Math.round(newPayload.length / 4);
    }

    OutboxQueue.saveQueue(q);
  }

  static togglePriority(id) {
    const q = OutboxQueue.queue;
    const item = q.find(it => it.id === id);
    if (item) {
      item.priority = item.priority === 'high' ? 'normal' : 'high';
      OutboxQueue.saveQueue(q);
      return item;
    }
    return null;
  }

  static clearQueue() {
    OutboxQueue._lastBundleNotice = null;
    OutboxQueue.saveQueue([]);
  }
  static clear() {
    OutboxQueue.clearQueue();
  }

  static async executeSmartBundle(options = {}) {
          const currentTarget = (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject) ? ClientApp.getTargetProject() : 'Luno';
          const isLibraryTarget = currentTarget.toLowerCase() === 'library';
          const includeInstructions = options.includeInstructions !== false;
          const skipLibrary = !isLibraryTarget && Boolean(options.skipLibrary);
          const includeProjectLibrary = !isLibraryTarget && !skipLibrary && (options.includeProjectLibrary !== false);
          const includeAllLibrary = !isLibraryTarget && !skipLibrary && Boolean(options.includeAllLibrary);
          const skipLegacyDuplicates = Boolean(options.skipLegacyDuplicates);
          const allowedFilePaths = Array.isArray(options.allowedFilePaths) ? options.allowedFilePaths : (options.allowedFilePaths?.files || null);
          const allowedLibraryPaths = Array.isArray(options.allowedLibraryPaths) ? options.allowedLibraryPaths : (options.allowedLibraryPaths?.files || null);
          const defaultLibTrimMode = options.defaultLibTrimMode ? String(options.defaultLibTrimMode).toLowerCase() : null;
          const visibilitySetNames = Array.isArray(options.visibilitySetNames) && options.visibilitySetNames.length > 0
            ? options.visibilitySetNames
            : (options.visibilitySetName ? [options.visibilitySetName] : []);
          const visibilitySetLabel = visibilitySetNames.length > 0 ? visibilitySetNames.join(' + ') : null;
          const globalTrimMode = (options.trimMode || 'full').toLowerCase();
          const fileTrimRules = options.fileTrimRules || null;

          const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.hdr', '.exr', '.glb', '.gltf', '.bin', '.obj', '.fbx', '.mp4', '.mov', '.webm', '.avi', '.mp3', '.wav', '.ogg', '.m4a', '.woff', '.woff2', '.ttf', '.otf', '.eot', '.zip', '.tar', '.gz', '.pdf', '.exe', '.dmg', '.wasm'];
          const isBinaryOrMedia = (p) => {
            const low = String(p || '').toLowerCase().split('?')[0];
            return binaryExts.some(ext => low.endsWith(ext));
          };

          const normDedupKey = (p) => {
            const clean = String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
            if (!clean) return '';
            if (/^library\//i.test(clean)) return 'library/' + clean.slice(8).toLowerCase();
            return clean.toLowerCase();
          };

          const matchesEntryList = (cleanPath, list) => {
            return list.some(p => {
              const parsed = OutboxQueue.parseVisibilityEntry(p);
              const cp = parsed.path;
              return cp && (cleanPath === cp || cleanPath.endsWith('/' + cp) || cp.endsWith('/' + cleanPath));
            });
          };

          const resolveTrimRule = (cleanPath, isLibFile = false) => {
            if (globalTrimMode === 'full' || globalTrimMode === 'public' || globalTrimMode === 'skeleton') {
              if (options.overrideSetTrim) return { mode: globalTrimMode, methods: null };
            }
            if (fileTrimRules && typeof fileTrimRules === 'object') {
              for (const [pattern, rule] of Object.entries(fileTrimRules)) {
                const cp = pattern.replace(/\\/g, '/').replace(/^\/+/, '');
                if (cleanPath === cp || cleanPath.endsWith('/' + cp) || cp.endsWith('/' + cleanPath)) {
                  return rule;
                }
              }
            }
            if (isLibFile && globalTrimMode === 'set' && defaultLibTrimMode) {
              return { mode: defaultLibTrimMode, methods: null };
            }
            return { mode: globalTrimMode === 'set' ? 'full' : globalTrimMode, methods: null };
          };

          if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
            ClientApp.showToast(`Analyzing codebase for [${currentTarget}]...`, 'info', '');
          }

          let codeData = options.preloadedCodeData || null;
          if (!codeData && typeof LunoApiClient !== 'undefined' && LunoApiClient.fetchAllCode) {
            codeData = await LunoApiClient.fetchAllCode(currentTarget, {
              includeProjectLibrary: includeProjectLibrary,
              includeAllLibrary: includeAllLibrary,
              includeVisibilityExtras: visibilitySetNames.length > 0
            });
          }

          if (!codeData || !codeData.filesMap || Object.keys(codeData.filesMap).length === 0) {
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
              ClientApp.showToast(`Bundling failed: No files returned for [${currentTarget}].`, 'error', '');
            }
            return null;
          }

          if (Array.isArray(codeData.skippedLargeFiles) && codeData.skippedLargeFiles.length > 0) {
            const names = codeData.skippedLargeFiles.map(f => `${f.path} (${Math.round(f.size / 1024)} KB)`).join(', ');
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
              ClientApp.showToast(`Skipped oversized file(s): ${names}`, 'error', '');
            }
          }

          const filesMap = codeData.filesMap;
          const visOnlySet = new Set(
            (Array.isArray(options.visibilityOnlyPaths) ? options.visibilityOnlyPaths : (codeData.visibilityOnlyPaths || []))
              .map(p => String(p || '').replace(/\\/g, '/').replace(/^\/+/, ''))
          );

          const q = OutboxQueue.queue;
          let addedCount = 0;
          let dedupLibCount = 0;
          let dedupProjCount = 0;
          let trimmedFileCount = 0;
          const dedupLibNames = [];

          const getInst = (typeof LunoPromptInstructions !== 'undefined') &&
            (LunoPromptInstructions.getSystemInstructions || LunoPromptInstructions.assembleFullInstructions);

          if (includeInstructions && getInst) {
            const alreadyHasInstructions = q.some(it => it.type === 'instructions' || String(it.title || '').includes('Protocol Instructions'));
            if (!alreadyHasInstructions) {
              const instText = getInst.call(LunoPromptInstructions).trim() + '\n';
              OutboxQueue.addBundle('Modular Protocol Instructions', instText, {
                priority: 'high',
                type: 'instructions',
                meta: { category: 'instructions' }
              });
              addedCount++;
            }
          }

          const existingQueuedFiles = OutboxQueue.collectQueuedFileSet(OutboxQueue.queue);

          const libraryFiles = {};
          const projectFiles = {};

          Object.keys(filesMap).forEach(fPath => {
            const cleanPath = fPath.replace(/\\/g, '/').replace(/^\/+/, '');
            if (isBinaryOrMedia(cleanPath)) return;

            const isLib = !isLibraryTarget && (cleanPath.startsWith('Library/') || cleanPath.toLowerCase().includes('/library/'));
            if (isLib && skipLibrary) return;

            if (isLib && Array.isArray(allowedLibraryPaths) && !includeAllLibrary) {
              if (!matchesEntryList(cleanPath, allowedLibraryPaths)) return;
            } else if (isLib && !Array.isArray(allowedLibraryPaths) && !includeAllLibrary && visOnlySet.has(cleanPath)) {
              return;
            }

            if (!isLib && !Array.isArray(allowedFilePaths) && visOnlySet.has(cleanPath)) {
              return;
            }

            if (!isLib && skipLegacyDuplicates && !Array.isArray(allowedFilePaths)) {
              const low = cleanPath.toLowerCase();
              if (low.includes('/recovered_content/') || (low.includes('/state/') && low.includes('recon'))) {
                return;
              }
            }

            if (!isLib && Array.isArray(allowedFilePaths) && allowedFilePaths.length > 0) {
              if (!matchesEntryList(cleanPath, allowedFilePaths)) return;
            }

            const rule = resolveTrimRule(cleanPath, isLib);
            const trimmedRes = OutboxQueue.trimFileContent(cleanPath, filesMap[fPath], rule);
            if (trimmedRes.trimmed) trimmedFileCount++;

            if (isLib) {
              libraryFiles[cleanPath] = trimmedRes.content;
            } else {
              projectFiles[cleanPath] = trimmedRes.content;
            }
          });

          const formatFilesContainer = (fMap) => {
            const keys = Object.keys(fMap);
            if (keys.length === 0) return '';
            const scr = 'scr' + 'ipt';
            let out = '```html\n';
            keys.forEach(fp => {
              const content = fMap[fp];
              const isStyle = fp.endsWith('.css');
              const isHtml = fp.endsWith('.html');
              const isJson = fp.endsWith('.json');
              const tag = isStyle ? 'style' : (isHtml ? 'template' : (isJson ? (scr + ' type="application/json"') : scr));
              const closingTag = isStyle ? 'style' : (isHtml ? 'template' : scr);
              out += `<${tag} data-file="${fp}">\n${content}\n</${closingTag}>\n\n`;
            });
            out += '```\n';
            return out;
          };

          const libKeys = Object.keys(libraryFiles);
          if (libKeys.length > 0 && !skipLibrary) {
            const newLibKeys = [];
            libKeys.forEach(k => {
              const dk = normDedupKey(k);
              if (existingQueuedFiles.has(dk)) {
                dedupLibCount++;
                dedupLibNames.push(k.split('/').pop());
              } else {
                newLibKeys.push(k);
                existingQueuedFiles.add(dk);
              }
            });

            if (newLibKeys.length > 0) {
              const filteredLibFiles = {};
              newLibKeys.forEach(k => { filteredLibFiles[k] = libraryFiles[k]; });
              const libPayload = formatFilesContainer(filteredLibFiles);
              const trimSuffix = (globalTrimMode === 'public' || globalTrimMode === 'skeleton') ? ` · ${globalTrimMode}` : (Array.isArray(allowedLibraryPaths) ? ' · set' : '');
              OutboxQueue.addBundle(`Shared Library [${currentTarget}${trimSuffix}] (${newLibKeys.length} files)`, libPayload, {
                priority: 'normal',
                type: 'library',
                files: newLibKeys,
                meta: { category: 'library', project: currentTarget, partial: trimmedFileCount > 0 }
              });
              addedCount++;
            }
          }

          const projKeys = Object.keys(projectFiles);
          if (projKeys.length > 0) {
            const newProjKeys = [];
            projKeys.forEach(k => {
              const dk = normDedupKey(k);
              if (existingQueuedFiles.has(dk)) {
                dedupProjCount++;
              } else {
                newProjKeys.push(k);
                existingQueuedFiles.add(dk);
              }
            });

            if (newProjKeys.length > 0) {
              const filteredProjFiles = {};
              newProjKeys.forEach(k => { filteredProjFiles[k] = projectFiles[k]; });
              const modeTag = trimmedFileCount > 0 ? ` · Partial (${trimmedFileCount} trimmed)` : '';
              const setNotice = visibilitySetLabel ? ` [Set: ${visibilitySetLabel}${modeTag}]` : ` [Full${modeTag}]`;
              const projPayload = formatFilesContainer(filteredProjFiles);
              OutboxQueue.addBundle(`📁 Project Source: ${currentTarget}${setNotice} (${newProjKeys.length} files)`, projPayload, {
                priority: 'high',
                type: 'project',
                files: newProjKeys,
                meta: { category: 'project', project: currentTarget, visibilitySets: visibilitySetNames, partial: trimmedFileCount > 0 }
              });
              addedCount++;
            }
          }

          const noticeBits = [];
          if (dedupLibCount > 0) {
            const sample = dedupLibNames.slice(0, 3).join(', ') + (dedupLibNames.length > 3 ? ` +${dedupLibNames.length - 3}` : '');
            noticeBits.push(`Skipped ${dedupLibCount} duplicate Library file(s) (${sample})`);
          }
          if (dedupProjCount > 0) {
            noticeBits.push(`Skipped ${dedupProjCount} duplicate project file(s)`);
          }
          if (trimmedFileCount > 0) {
            noticeBits.push(`Trimmed ${trimmedFileCount} file(s) to partial view (LLM can pull omitted methods on demand)`);
          }

          if (OutboxQueue._noticeTimer) {
            clearTimeout(OutboxQueue._noticeTimer);
            OutboxQueue._noticeTimer = null;
          }

          if (noticeBits.length > 0) {
            OutboxQueue._lastBundleNotice = { text: noticeBits.join(' • '), ts: Date.now() };
            OutboxQueue._noticeTimer = setTimeout(() => {
              OutboxQueue._lastBundleNotice = null;
              OutboxQueue._noticeTimer = null;
              if (typeof OutboxWidgetRenderer !== 'undefined' && OutboxWidgetRenderer.renderWidget) {
                OutboxWidgetRenderer.renderWidget('outbox-queue-container');
              }
            }, 10000);
            if (typeof OutboxWidgetRenderer !== 'undefined' && OutboxWidgetRenderer.renderWidget) {
              OutboxWidgetRenderer.renderWidget('outbox-queue-container');
            }
          } else {
            OutboxQueue._lastBundleNotice = null;
          }

          if (addedCount > 0 && typeof ClientApp !== 'undefined' && ClientApp.showToast) {
            ClientApp.showToast(`Added ${addedCount} bundle item(s) to Outbox`, 'success', '');
          } else if (addedCount === 0 && (dedupLibCount > 0 || dedupProjCount > 0) && typeof ClientApp !== 'undefined' && ClientApp.showToast) {
            ClientApp.showToast(`All files from [${currentTarget}] are already queued in Outbox.`, 'info', '');
          }

          return addedCount;
        }
  static copyPackageToClipboard(targetIdOrCategory = 'all') {
      const q = OutboxQueue.queue;
      if (!q || q.length === 0) {
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Outbox is empty. Type a prompt, dictate notes, or bundle code first.', 'info', '');
        } else {
          alert('Outbox is empty. Type a prompt, dictate notes, or bundle code first.');
        }
        return false;
      }

      const isPromptItem = (it) => Boolean(
        it && (
          it.type === 'prompt' ||
          (it.meta && it.meta.category === 'prompt') ||
          /^Prompt Note:/i.test(String(it.title || '')) ||
          /^🎙️ Prompt:/i.test(String(it.title || ''))
        )
      );

      const singleTarget = q.find(it => it.id === targetIdOrCategory);
      const isSingleItem = Boolean(singleTarget);
      let compiled = '';

      if (isSingleItem) {
        const body = String(singleTarget.payload || '').trim();
        if (isPromptItem(singleTarget) && singleTarget.meta?.dictated === true) {
          compiled = '[Note: Voice-dictated prompt — watch for minor speech-to-text typos, e.g. "Luna" -> "Luno", "clubs" -> "Claude".]\n\n' + body;
        } else {
          compiled = body;
        }
      } else {
        const indexed = q.map((item, idx) => ({ item, revOrder: q.length - idx }));
        const promptEntries = indexed.filter(e => isPromptItem(e.item));
        const otherEntries = indexed.filter(e => !isPromptItem(e.item));

        promptEntries.sort((a, b) => {
          const ta = a.item.createdAt || a.revOrder;
          const tb = b.item.createdAt || b.revOrder;
          return ta - tb;
        });

        const typeRank = (it) => {
          if (it.type === 'instructions') return 0;
          if (it.type === 'llm-request' || it.meta?.fromLlm) return 1;
          if (it.type === 'project') return 2;
          if (it.priority === 'high') return 3;
          if (it.type === 'library') return 5;
          return 4;
        };
        otherEntries.sort((a, b) => {
          const rDiff = typeRank(a.item) - typeRank(b.item);
          if (rDiff !== 0) return rDiff;
          return (a.item.createdAt || a.revOrder) - (b.item.createdAt || b.revOrder);
        });

        const sections = [];

        if (promptEntries.length > 0) {
          const anyDictated = promptEntries.some(e => e.item.meta?.dictated !== false);
          const cleanPrompts = promptEntries
            .map(e => String(e.item.payload || '').trim())
            .filter(Boolean);
          if (cleanPrompts.length > 0) {
            const joinedPrompts = cleanPrompts.join('\n\n---\n\n');
            const warn = anyDictated
              ? '[Note: Voice-dictated prompt — watch for minor speech-to-text typos, e.g. "Luna" -> "Luno", "clubs" -> "Claude".]\n\n'
              : '';
            sections.push(warn + joinedPrompts);
          }
        }

        otherEntries.forEach((e) => {
          const item = e.item;
          const body = String(item.payload || '').trim();
          if (!body) return;
          if (item.type === 'instructions') {
            sections.push(body);
          } else {
            sections.push(`<!-- ${item.title} -->\n${body}`);
          }
        });

        compiled = sections.join('\n\n').trim();
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(compiled);
        OutboxQueue._lastBundleNotice = null;
        if (OutboxQueue._noticeTimer) {
          clearTimeout(OutboxQueue._noticeTimer);
          OutboxQueue._noticeTimer = null;
        }
        OutboxQueue.markLlmItemsRead(isSingleItem ? singleTarget.id : null);

        const label = isSingleItem ? `"${singleTarget.title}"` : `Outbox package (${q.length} item${q.length === 1 ? '' : 's'})`;
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast(`✓ Copied ${label} to clipboard`, 'success', '');
        } else {
          alert(`✓ Copied ${label} to clipboard`);
        }

        if (typeof OutboxClearBanner !== 'undefined' && typeof OutboxClearBanner.showClearCountdownBanner === 'function') {
          OutboxClearBanner.showClearCountdownBanner(10000, isSingleItem ? singleTarget.id : null);
        }
        return true;
      }
      return false;
    }
  static subscribe(fn) {
    OutboxQueue._listeners.add(fn);
    return () => OutboxQueue._listeners.delete(fn);
  }

  static _notify() {
    const q = OutboxQueue.queue;
    OutboxQueue._listeners.forEach(fn => {
      try { fn(q); } catch (e) {}
    });
  }

  static markLlmItemsRead(targetId = null) {
    const q = OutboxQueue.queue;
    let changed = false;
    q.forEach(it => {
      if (!it) return;
      if (targetId && it.id !== targetId) return;
      if ((it.type === 'llm-request' || (it.meta && it.meta.fromLlm)) && (!it.meta || it.meta.unread !== false)) {
        it.meta = Object.assign({}, it.meta || {}, { unread: false });
        changed = true;
      }
    });
    if (changed) {
      OutboxQueue.saveQueue(q);
    }
  }

  static collectQueuedFileSet(q) {
    const set = new Set();
    const norm = (p) => {
      let clean = String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
      if (!clean) return '';
      if (/^library\//i.test(clean)) return 'library/' + clean.slice(8).toLowerCase();
      return clean.toLowerCase();
    };

    (q || []).forEach(it => {
      if (!it || it.type === 'llm-request' || (it.meta && it.meta.fromLlm)) return;
      if (Array.isArray(it.files)) {
        it.files.forEach(fp => {
          const raw = typeof fp === 'string' ? fp : ((fp && (fp.filePath || fp.path || fp.name)) || '');
          const key = norm(raw);
          if (key) set.add(key);
        });
      }
      if (typeof it.payload === 'string' && it.payload.includes('data-file=')) {
        const re = /<(?:script|style|template|svg)\b([^>]*)\bdata-file\s*=\s*["']([^"']+)["']([^>]*)>/gi;
        let m;
        while ((m = re.exec(it.payload)) !== null) {
          const attrs = (m[1] || '') + ' ' + (m[3] || '');
          if (/\bdata-kind\s*=\s*["'](?:METHOD|PUBLIC|INTERNAL|SKELETON|LINES)["']/i.test(attrs)) continue;
          const key = norm(m[2]);
          if (key) set.add(key);
        }
      }
    });

    return set;
  }

  static parseVisibilityEntry(entry, defaultMode = 'full') {
    if (typeof entry === 'string') {
      const clean = entry.trim();
      const m = clean.match(/^(.+?):(full|public|skeleton)$/i);
      if (m) {
        return { path: m[1].replace(/\\/g, '/').replace(/^\/+/, '').trim(), mode: m[2].toLowerCase(), methods: null };
      }
      return { path: clean.replace(/\\/g, '/').replace(/^\/+/, '').trim(), mode: defaultMode || 'full', methods: null };
    }
    if (entry && typeof entry === 'object') {
      const rawPath = entry.path || entry.file || '';
      const methods = Array.isArray(entry.methods) && entry.methods.length > 0 ? entry.methods.map(String) : null;
      const mode = String(entry.mode || (methods ? 'methods' : (defaultMode || 'full'))).toLowerCase();
      return { path: String(rawPath).replace(/\\/g, '/').replace(/^\/+/, '').trim(), mode, methods };
    }
    return { path: '', mode: 'full', methods: null };
  }

  static trimFileContent(filePath, content, rule = null) {
    if (!content || typeof content !== 'string') return { content: content || '', trimmed: false, kept: 0, omitted: 0 };
    const mode = (rule && rule.mode ? String(rule.mode).toLowerCase() : 'full');
    const allowMethods = (rule && Array.isArray(rule.methods) && rule.methods.length > 0) ? new Set(rule.methods.map(m => String(m).trim())) : null;

    if (mode === 'full' && !allowMethods) {
      return { content, trimmed: false, kept: 0, omitted: 0 };
    }
    if (!/\.(?:js|mjs)$/i.test(filePath || '')) {
      return { content, trimmed: false, kept: 0, omitted: 0 };
    }
    if (typeof LunoClassPatcher === 'undefined' || !LunoClassPatcher.parseAST || !LunoClassPatcher.findClassNodes) {
      return { content, trimmed: false, kept: 0, omitted: 0 };
    }

    let ast = null;
    try {
      ast = LunoClassPatcher.parseAST(content);
    } catch (e) {
      return { content, trimmed: false, kept: 0, omitted: 0 };
    }

    const allClasses = LunoClassPatcher.findClassNodes(ast);
    if (!allClasses || allClasses.length === 0) {
      return { content, trimmed: false, kept: 0, omitted: 0 };
    }

    // Filter out nested class expressions inside other classes
    const topClasses = allClasses.filter(c => {
      if (!c.range) return false;
      return !allClasses.some(other => other !== c && other.range && other.range[0] < c.range[0] && other.range[1] > c.range[1]);
    });

    topClasses.sort((a, b) => b.range[0] - a.range[0]);

    let result = content;
    let totalKept = 0;
    let totalOmitted = 0;
    const allOmittedNames = [];

    for (const cls of topClasses) {
      if (!cls.bodyNode || !cls.bodyNode.range || !Array.isArray(cls.bodyNode.body)) continue;
      const members = cls.bodyNode.body;
      const keptChunks = [];
      const omittedInClass = [];

      for (const member of members) {
        if (!member || !member.key) continue;
        let keyName = null;
        if (member.key.type === 'Identifier') keyName = member.key.name;
        else if (member.key.type === 'PrivateIdentifier') keyName = '#' + member.key.name;
        else if (member.key.type === 'Literal') keyName = String(member.key.value);
        if (!keyName) continue;

        const isInternal = keyName.startsWith('_') || keyName.startsWith('#');
        const isProp = member.type === 'PropertyDefinition' || member.type === 'ClassProperty';

        if (mode === 'skeleton') {
          const prefix = (member.static ? 'static ' : '') +
            (member.value && member.value.async ? 'async ' : '') +
            (member.kind === 'get' ? 'get ' : (member.kind === 'set' ? 'set ' : ''));
          if (isProp) {
            keptChunks.push(`  ${prefix}${keyName};`);
          } else {
            let params = '';
            if (member.value && Array.isArray(member.value.params)) {
              params = member.value.params.map(p => {
                if (p.type === 'Identifier') return p.name;
                if (p.type === 'AssignmentPattern' && p.left && p.left.name) return p.left.name + ' = ...';
                if (p.type === 'RestElement' && p.argument && p.argument.name) return '...' + p.argument.name;
                return 'arg';
              }).join(', ');
            }
            keptChunks.push(`  ${prefix}${keyName}(${params}) { /* omitted */ }`);
            omittedInClass.push(keyName);
            allOmittedNames.push(keyName);
            totalOmitted++;
          }
          totalKept++;
        } else {
          const keepIt = allowMethods
            ? allowMethods.has(keyName)
            : (mode === 'public' ? !isInternal : true);

          if (keepIt && member.range) {
            keptChunks.push('  ' + content.slice(member.range[0], member.range[1]).trim());
            totalKept++;
          } else {
            omittedInClass.push(keyName);
            allOmittedNames.push(keyName);
            totalOmitted++;
          }
        }
      }

      if (omittedInClass.length > 0) {
        const sampleList = omittedInClass.slice(0, 18).join(', ') + (omittedInClass.length > 18 ? `, +${omittedInClass.length - 18} more` : '');
        const elisionLine = mode === 'skeleton'
          ? `  // [skeleton: ${omittedInClass.length} method body(s) omitted — pull via luno-request]`
          : `  // ... [omitted (${omittedInClass.length}): ${sampleList} — do NOT guess; pull via luno-request]`;
        const bodyInner = mode === 'skeleton'
          ? [elisionLine, ...keptChunks].join('\n')
          : [...keptChunks, elisionLine].join('\n\n');
        const replacementBody = `{\n${bodyInner}\n}`;
        result = result.slice(0, cls.bodyNode.range[0]) + replacementBody + result.slice(cls.bodyNode.range[1]);
      }
    }

    if (totalOmitted === 0) {
      return { content, trimmed: false, kept: totalKept, omitted: 0 };
    }

    const modeLabel = allowMethods ? 'methods-subset' : (mode === 'skeleton' ? 'skeleton' : 'public-only');
    const pullHint = mode === 'public' ? 'kind="INTERNAL" or kind="METHOD"' : 'kind="METHOD" or kind="FILE"';
    const topHeader = `// [LUNO-PARTIAL: ${modeLabel}; ${totalOmitted} member(s) omitted — do NOT guess omitted code; pull via application/luno-request (${pullHint})]\n`;

    return {
      content: topHeader + result,
      trimmed: true,
      mode: modeLabel,
      kept: totalKept,
      omitted: totalOmitted,
      omittedNames: allOmittedNames
    };
  }
}

globalThis.OutboxQueue = OutboxQueue;
if (typeof module !== 'undefined' && module.exports) module.exports = OutboxQueue;