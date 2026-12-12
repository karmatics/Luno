class ClientAppPaster {
  constructor() {}

  static async pasteClipboard() {
      var pastedText = '';
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          pastedText = await navigator.clipboard.readText();
        }
      } catch (err) {}

      if (pastedText && pastedText.trim()) {
        ClientAppPaster.processPastedText(pastedText);
        return;
      }

      // If clipboard holds an image instead of HTML/code text, route via LunoImagePasteRouter
      try {
        if (navigator.clipboard && navigator.clipboard.read) {
          var items = await navigator.clipboard.read();
          for (var i = 0; i < items.length; i++) {
            var imgType = items[i].types.find(function(t) { return t.indexOf('image/') === 0; });
            if (imgType) {
              var blob = await items[i].getType(imgType);
              if (blob) {
                await ClientAppPaster.handlePastedImage(blob, 'Clipboard Button');
                return;
              }
            }
          }
        }
      } catch (imgErr) {}

      var text = prompt('Paste HTML Container payload text here:');
      if (text) ClientAppPaster.processPastedText(text);
    }
  static async processPastedText(text) {
      if (!text || !text.trim()) return;

      if (typeof LunoSpaDock !== 'undefined' && LunoSpaDock.mountView) {
        LunoSpaDock.mountView('workspace');
      }

      if (typeof ClientAppUI !== 'undefined') {
        ClientAppUI.inboxExpanded = true;
        var inboxContent = document.getElementById('inbox-card-content');
        if (inboxContent) inboxContent.style.display = 'block';
      }

      var inboxCard = document.querySelector('.inbox-card');
      if (inboxCard && typeof LunoAnimationEngine !== 'undefined') {
        var rect = inboxCard.getBoundingClientRect();
        LunoAnimationEngine.burstSparks(rect.left + (rect.width / 2), rect.top + (rect.height / 2), '#3fb950', 16);
        LunoAnimationEngine.pulseTarget(inboxCard, { color: '#3fb950', glowColor: 'rgba(63, 185, 80, 0.8)' });
        if (typeof LunoAnimationEngine.wavePulse === 'function') {
          LunoAnimationEngine.wavePulse(inboxCard, '#3fb950');
        }
      }

      var input = document.getElementById('code-input') || document.getElementById('payload-input');
      if (input) input.value = text;

      // Render live micro-approval metric badge immediately upon paste
      if (typeof MicroApprovalBadge !== 'undefined' && MicroApprovalBadge.renderInlineBadge) {
        MicroApprovalBadge.renderInlineBadge(text, 'inbox-metrics-badge');
      }

      var autoApprove = (typeof ClientApp !== 'undefined' && ClientApp.autoApprove);
      var pace = (typeof ClientApp !== 'undefined' && ClientApp.executionPace);

      if (!autoApprove && pace !== 'fast' && typeof InboxActionTimer !== 'undefined' && InboxActionTimer.startTimer) {
        InboxActionTimer.startTimer(text, function() {
          ClientAppPaster.executeSave(text);
        });
      } else {
        ClientAppPaster.executeSave(text);
      }
  }
  static async saveCode() {
    var input = document.getElementById('code-input') || document.getElementById('payload-input');
    var text = input ? input.value : '';
    if (!text || !text.trim()) {
      var targetApp = globalThis.ClientAppCore || globalThis.ClientApp;
      if (targetApp && targetApp.showToast) {
        targetApp.showToast('Payload box is empty.', 'error', '⚠️');
      }
      return;
    }
    ClientAppPaster.executeSave(text);
  }

  static async executeSave(overrideText) {
          var targetApp = globalThis.ClientAppCore || globalThis.ClientApp;
          var input = document.getElementById('code-input') || document.getElementById('payload-input');
          var rawText = overrideText || (input ? input.value : '');
          if (!rawText || !rawText.trim()) return;

          try {
            var targetProj = (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject) ? ClientApp.getTargetProject() : 'Luno';
            var payloadHash = (typeof CodeDiffer !== 'undefined' && CodeDiffer.fastHash)
              ? CodeDiffer.fastHash(rawText.trim())
              : String(rawText.trim().length);

            if (ClientAppPaster._lastPastedPayloadHash === payloadHash && ClientAppPaster._lastCalculatedDiffs?.length > 0) {
              var duplicateNotice = 'ℹ️ IDEMPOTENCY GUARD: You pasted an identical payload block (CRC: ' + payloadHash + '). ' +
                'All files on disk already match this payload.\n\n' +
                (ClientAppPaster._lastPastedSummary || '') + '\n\n' +
                'Your active diff view has been preserved without wiping out.';
              if (targetApp && targetApp.showFeedback) targetApp.showFeedback(duplicateNotice, 'info', { fileDiffs: ClientAppPaster._lastCalculatedDiffs });
              if (targetApp && targetApp.showToast) targetApp.showToast('Already applied — previous diffs preserved!', 'info', '🛡️');
              return;
            }

            var rawPayload = { files: [], serverScript: '', clientScript: '', serverOutbox: '', clientOutbox: '', peerServerScripts: [], svgPatches: [], requests: [], debugLogs: [] };
            if (typeof LunoPayloadParser !== 'undefined' && LunoPayloadParser.parse) {
              rawPayload = LunoPayloadParser.parse(rawText);
            }

            var hasSvgPatches = Array.isArray(rawPayload.svgPatches) && rawPayload.svgPatches.length > 0;
            var hasCommentDirectives = /<!--\s*(?:DELETE_COMMENTS?|RESOLVE_THREADS?):/i.test(rawText);
            var hasRawContainers = (rawPayload.files && rawPayload.files.length > 0) ||
                                   Boolean(rawPayload.serverScript) ||
                                   Boolean(rawPayload.clientScript) ||
                                   (rawPayload.peerServerScripts && rawPayload.peerServerScripts.length > 0) ||
                                   hasSvgPatches ||
                                   (rawPayload.requests && rawPayload.requests.length > 0) ||
                                   hasCommentDirectives;

            if (!hasRawContainers && rawText.trim().length > 20) {
              var zeroWarn = '⚠️ PARSER WARNING: Input payload contained ' + rawText.trim().length + ' characters, but 0 valid HTML containers were detected.';
              if (targetApp && targetApp.showFeedback) targetApp.showFeedback(zeroWarn, 'error');
              if (targetApp && targetApp.showToast) targetApp.showToast('0 HTML Containers Found!', 'error', '⚠️');
              return;
            }

            var normKey = function(p) {
              if (!p) return '';
              var clean = p.replace(/\\/g, '/').replace(/^\/+/, '');
              if (clean.startsWith('Luno/')) clean = clean.slice(5);
              if (targetProj && clean.startsWith(targetProj + '/')) clean = clean.slice(targetProj.length + 1);
              return clean;
            };

            var originalFileContents = new Map();
            if (Array.isArray(rawPayload.files)) {
              for (var pIdx = 0; pIdx < rawPayload.files.length; pIdx++) {
                var rawFileObj = rawPayload.files[pIdx];
                if (rawFileObj && rawFileObj.filePath) {
                  var nKey = normKey(rawFileObj.filePath);
                  if (!originalFileContents.has(nKey)) {
                    try {
                      var preRead = await LunoApiClient.fetchFsRead(rawFileObj.filePath, targetProj);
                      var content = (preRead && preRead.success && preRead.content !== undefined) ? preRead.content : '';
                      originalFileContents.set(nKey, content);
                      originalFileContents.set(rawFileObj.filePath, content);
                    } catch (e) {
                      originalFileContents.set(nKey, '');
                      originalFileContents.set(rawFileObj.filePath, '');
                    }
                  }
                }
              }
            }

            var lunoMeta = {};
            try {
              if (typeof LunoApiClient !== 'undefined' && LunoApiClient.fetchFsRead) {
                var metaRes = await LunoApiClient.fetchFsRead('luno.json', targetProj);
                if (metaRes && metaRes.content) lunoMeta = JSON.parse(metaRes.content);
              }
            } catch (e) {}

            var finalPayload = rawPayload;
            if (typeof LunoManifestDecisionEngine !== 'undefined' && LunoManifestDecisionEngine.processPayload) {
              finalPayload = await LunoManifestDecisionEngine.processPayload(rawPayload, lunoMeta, targetProj);
            }
            if (finalPayload && typeof finalPayload === 'object' && targetProj) {
              finalPayload.project = targetProj;
            }
            if (!finalPayload.clientScript && rawPayload.clientScript) {
              finalPayload.clientScript = rawPayload.clientScript;
            }

            var calculatedFileDiffs = [];
            if (typeof CodeDiffer !== 'undefined' && Array.isArray(finalPayload.files)) {
              finalPayload.files.forEach(function(savedFile) {
                var nKey = normKey(savedFile.filePath);
                var oldStr = originalFileContents.get(nKey) || originalFileContents.get(savedFile.filePath) || '';
                var newStr = savedFile.content || '';
                var diffAnalysis = CodeDiffer.analyzeDiff(oldStr, newStr, savedFile.filePath);
                var summaryMatch = (finalPayload.patchActionsSummary || []).find(function(s) {
                  return normKey(s.path) === nKey || s.path === savedFile.filePath;
                });
                calculatedFileDiffs.push({
                  filePath: savedFile.filePath,
                  target: summaryMatch ? (summaryMatch.target || savedFile.filePath) : savedFile.filePath,
                  mode: summaryMatch ? (summaryMatch.mode || 'direct-ast-apply') : 'full-file',
                  oldContent: oldStr,
                  newContent: newStr,
                  linesAdded: diffAnalysis.linesAdded,
                  linesRemoved: diffAnalysis.linesRemoved,
                  bytesBefore: diffAnalysis.bytesBefore,
                  bytesAfter: diffAnalysis.bytesAfter,
                  byteDelta: diffAnalysis.byteDelta
                });
              });
            }

            var hasRequests = Array.isArray(rawPayload.requests) && rawPayload.requests.length > 0;
            var netLineChanges = calculatedFileDiffs.reduce(function(acc, d) { return acc + d.linesAdded + d.linesRemoved; }, 0);
            if (netLineChanges === 0 && calculatedFileDiffs.length > 0 && !finalPayload.serverScript && !finalPayload.clientScript && !hasSvgPatches && !hasRequests && !hasCommentDirectives && !(rawPayload.peerServerScripts && rawPayload.peerServerScripts.length)) {
              var noChangeNotice = '✓ IDEMPOTENT PASTE: All files already match disk storage.\n' +
                (ClientAppPaster._lastPastedSummary ? ('\nPrevious Modifications (Preserved):\n' + ClientAppPaster._lastPastedSummary) : '');
              if (targetApp && targetApp.showFeedback) targetApp.showFeedback(noChangeNotice, 'info', { fileDiffs: ClientAppPaster._lastCalculatedDiffs || calculatedFileDiffs });
              if (targetApp && targetApp.showToast) targetApp.showToast('All files match storage (already applied)', 'info', '✓');
              return;
            }

            var data = null;
            if ((finalPayload.files && finalPayload.files.length > 0) || Boolean(finalPayload.serverScript)) {
              data = await LunoApiClient.savePayload(finalPayload, targetProj);
            } else {
              data = {
                success: true,
                count: 0,
                modifiedCount: 0,
                llmFeedback: hasSvgPatches
                  ? '🎨 Applying live SVG Lab patch(es)...'
                  : (hasRequests ? '🤖 Fulfilled LLM context request(s) into Outbox.' : '✓ Complete.')
              };
            }

            var ensureSvgLabLoaded = async function(opts) {
              if (typeof globalThis.LunoSvgLab === 'undefined') {
                await new Promise(function(resolve, reject) {
                  var s = document.createElement('script');
                  var host = (window.location && window.location.hostname) || '';
                  s.src = host.endsWith('.github.io')
                    ? ('https://' + host.split('.')[0] + '.github.io/Library/LunoSvgLab.js')
                    : '/Library/LunoSvgLab.js';
                  s.onload = resolve;
                  s.onerror = reject;
                  document.head.appendChild(s);
                });
              }
              return await globalThis.LunoSvgLab.open(opts || {});
            };

            var svgPatchOutbox = '';
            var svgPatchError = false;
            var svgPatchReport = '';
            var svgTotals = { added: 0, updated: 0, deleted: 0 };

            if (hasSvgPatches) {
              try {
                var svgLab = await ensureSvgLabLoaded();
                var svgLines = [];
                for (var spIdx = 0; spIdx < rawPayload.svgPatches.length; spIdx++) {
                  var sp = rawPayload.svgPatches[spIdx];
                  if (sp.outbox) svgPatchOutbox = sp.outbox;
                  var spRes = null;
                  if (sp.fullOuter) {
                    spRes = svgLab.importSvg(sp.fullOuter);
                    svgLines.push('• Imported <svg> live (' + (spRes.summary?.totalElements || 0) + ' shapes across ' + (spRes.summary?.layerCount || 0) + ' layers)');
                  } else if (sp.content && sp.content.trim().startsWith('<svg')) {
                    spRes = svgLab.importSvg(sp.content);
                    svgLines.push('• Imported SVG markup live (' + (spRes.summary?.totalElements || 0) + ' shapes)');
                  } else if (sp.content) {
                    var parsedPatch = JSON.parse(sp.content);
                    spRes = svgLab.patch(parsedPatch);
                    svgTotals.added += (spRes.added || 0);
                    svgTotals.updated += (spRes.updated || 0);
                    svgTotals.deleted += (spRes.deleted || 0);
                    if (parsedPatch.display && typeof parsedPatch.display === 'object') {
                      svgLab.setDisplay(parsedPatch.display);
                    }
                    if (parsedPatch.viewId) {
                      svgLab.setView(parsedPatch.viewId);
                    }
                    svgLines.push('• Patched live: +' + (spRes.added || 0) + ' / ~' + (spRes.updated || 0) + ' / -' + (spRes.deleted || 0) + ' (' + (spRes.summary?.totalElements || 0) + ' total shapes)');
                  }
                  if (sp.viewId) {
                    svgLab.setView(sp.viewId);
                  }
                }
                svgPatchReport = '🎨 SVG LAB LIVE UPDATE:\n' + svgLines.join('\n') + '\n• Summary: ' + JSON.stringify(svgLab.getSummary());
              } catch (svgErr) {
                svgPatchError = true;
                svgPatchReport = '❌ SVG LAB PATCH ERROR:\n' + (svgErr.stack || svgErr.message);
              }
            }

            var requestResult = null;
            var requestFeedback = '';
            if (hasRequests) {
              requestResult = await ClientAppPaster.fulfillContextRequests(rawPayload.requests, targetProj);
              if (requestResult) {
                var okList = requestResult.fulfilled || [];
                var failList = requestResult.failed || [];
                var lines = [];
                if (okList.length > 0) {
                  lines.push('🤖 LLM REQUESTS AUTO-STAGED TO OUTBOX (' + okList.length + '):');
                  okList.forEach(function(item) {
                    lines.push('  ✓ [' + (item.kind || 'FILE') + '] ' + item.filePath + (item.targetSpec ? (' :: ' + item.targetSpec) : ''));
                  });
                  lines.push('  → Copy Outbox and paste back to the LLM!');
                }
                if (failList.length > 0) {
                  lines.push('⚠️ FAILED CONTEXT REQUESTS (' + failList.length + '):');
                  failList.forEach(function(f) {
                    lines.push('  ✗ ' + (f.filePath || '(unknown)') + ': ' + (f.error || 'Not found'));
                  });
                }
                requestFeedback = lines.join('\n');
              }
            }

            var peerFeedbacks = [];
            if (Array.isArray(rawPayload.peerServerScripts) && rawPayload.peerServerScripts.length > 0) {
              var knownPeers = [];
              try {
                var pListRes = await fetch('/api/peer/list');
                var pListJson = await pListRes.json();
                if (pListJson && Array.isArray(pListJson.peers)) knownPeers = pListJson.peers;
              } catch (e) {}

              for (var psIdx = 0; psIdx < rawPayload.peerServerScripts.length; psIdx++) {
                var psItem = rawPayload.peerServerScripts[psIdx];
                var rawHost = String(psItem.host || '').trim();
                var resolvedHost = rawHost;
                if (rawHost.toLowerCase() === 'linux') {
                  var lp = knownPeers.find(function(p) { return p.isLinux || p.platform === 'linux'; });
                  resolvedHost = (lp && lp.ip) || '';
                } else if (rawHost.toLowerCase() === 'mac') {
                  var mp = knownPeers.find(function(p) { return p.isMac || p.platform === 'darwin'; });
                  resolvedHost = (mp && mp.ip) || '';
                } else if (rawHost.toLowerCase() === 'peer') {
                  resolvedHost = (typeof LunoDeployEngine !== 'undefined' && LunoDeployEngine.getPeerHost) ? LunoDeployEngine.getPeerHost() : ((knownPeers[0] && knownPeers[0].ip) || '');
                }

                if (!resolvedHost) {
                  peerFeedbacks.push('⚠️ PEER NOTICE [' + rawHost + ']: No matching peer discovered on LAN yet. Open Git Sync → Scan LAN Peers or pass an explicit data-host="<ip>".');
                  continue;
                }

                try {
                  var relayResp = await fetch('/api/peer/relay', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
                    body: JSON.stringify({
                      targetHost: resolvedHost.includes(':') ? resolvedHost : (resolvedHost + ':8080'),
                      path: '/api/save?project=' + encodeURIComponent(targetProj),
                      method: 'POST',
                      timeoutMs: 45000,
                      body: JSON.stringify({ files: [], serverScript: psItem.code, project: targetProj })
                    })
                  });
                  var relayJson = await relayResp.json();
                  var pFeedback = (relayJson && relayJson.data && relayJson.data.llmFeedback)
                    ? relayJson.data.llmFeedback
                    : JSON.stringify(relayJson, null, 2);
                  peerFeedbacks.push('🌐 PEER OUTPUT [' + rawHost + ' -> ' + resolvedHost + ']:\n' + pFeedback);
                } catch (peerErr) {
                  peerFeedbacks.push('❌ PEER ERROR [' + rawHost + ' -> ' + resolvedHost + ']: ' + peerErr.message);
                }
              }
            }

            var totalAdd = calculatedFileDiffs.reduce(function(s, d) { return s + (d.linesAdded || 0); }, 0);
            var totalRem = calculatedFileDiffs.reduce(function(s, d) { return s + (d.linesRemoved || 0); }, 0);
            var totalContainers = (rawPayload.files ? rawPayload.files.length : 0) +
                                  (rawPayload.serverScript ? 1 : 0) +
                                  (rawPayload.clientScript ? 1 : 0) +
                                  (rawPayload.peerServerScripts ? rawPayload.peerServerScripts.length : 0) +
                                  (rawPayload.svgPatches ? rawPayload.svgPatches.length : 0) +
                                  (rawPayload.requests ? rawPayload.requests.length : 0);

            var clientSummary = "🔍 CLIENT PARSER SUMMARY:\n• Target: " + (targetProj || "Luno") + "\n";
            clientSummary += "• Containers: " + totalContainers + "\n";
            clientSummary += "• Net Diff: +" + totalAdd + " / -" + totalRem + " lines (CRC: " + payloadHash + ")\n";

            if (calculatedFileDiffs.length > 0) {
              clientSummary += "• File Modifications (" + calculatedFileDiffs.length + "):\n";
              calculatedFileDiffs.forEach(function(d) {
                var cleanName = d.filePath.replace(/^Luno\//, '').replace(new RegExp('^' + targetProj + '/'), '');
                var sign = d.byteDelta >= 0 ? '+' : '';
                var modeLabel = d.mode === 'direct-ast-apply' ? '[AST Patch]' : (d.mode === 'direct-html-apply' ? '[HTML Block]' : (d.mode === 'server-script' ? '[Server Script]' : '[Full File]'));
                clientSummary += "  - " + cleanName + ": +" + d.linesAdded + " / -" + d.linesRemoved + " LOC (" + sign + d.byteDelta + " B) " + modeLabel + "\n";
              });
            }

            var finalFeedback = clientSummary + "\n📊 EXECUTION RESPONSE:\n" + ((data && data.llmFeedback) || JSON.stringify(data, null, 2));
            if (svgPatchReport) {
              finalFeedback += "\n\n" + svgPatchReport;
            }
            if (requestFeedback) {
              finalFeedback += "\n\n" + requestFeedback;
            }
            if (peerFeedbacks.length > 0) {
              finalFeedback += "\n\n" + peerFeedbacks.join("\n\n");
            }

            var explicitOutboxCount = 0;
            var clientLogs = [];
            var clientResult = undefined;
            var clientError = false;
            var chainedServerError = false;

            if (finalPayload.clientScript && finalPayload.clientScript.trim()) {
              var lunoCtx = {
                project: targetProj,
                tp: globalThis.LunoTeleportHost || null,
                ext: function(op, args, opts) {
                  var o = opts || {};
                  var reqId = 'ext_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
                  var timeoutMs = typeof o.timeoutMs === 'number' ? o.timeoutMs : 6000;
                  return new Promise(function(resolve) {
                    var settled = false;
                    var timer = setTimeout(function() {
                      if (settled) return;
                      settled = true;
                      window.removeEventListener('message', onRes);
                      resolve({ ok: false, error: 'LunoExtension SiteBridge timeout (' + timeoutMs + 'ms). Ensure LunoExtension is loaded & refreshed.' });
                    }, timeoutMs);
                    function onRes(ev) {
                      var d = ev && ev.data;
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
                      tabId: o.tabId || null,
                      urlMatch: o.urlMatch || null,
                      op: op,
                      args: args || {}
                    }, '*');
                  });
                },
                glb: async function(url) {
                  if (typeof globalThis.LunoGlbLab === 'undefined') {
                    await new Promise(function(resolve, reject) {
                      var s = document.createElement('script');
                      var host = (window.location && window.location.hostname) || '';
                      s.src = host.endsWith('.github.io')
                        ? ('https://' + host.split('.')[0] + '.github.io/Library/LunoGlbLab.js')
                        : '/Library/LunoGlbLab.js';
                      s.onload = resolve;
                      s.onerror = reject;
                      document.head.appendChild(s);
                    });
                  }
                  var inst = await globalThis.LunoGlbLab.open(url ? { url: url } : {});
                  return {
                    ok: true,
                    lab: inst && inst.lab,
                    threeApp: inst && inst.threeApp,
                    queryTools: globalThis.GlbQueryTools || null,
                    summary: function(opts) {
                      return inst && inst.lab && typeof inst.lab.buildCompactJson === 'function'
                        ? inst.lab.buildCompactJson(opts || {})
                        : null;
                    }
                  };
                },
                svg: async function(opts) {
                  var lab = await ensureSvgLabLoaded(opts || {});
                  return ClientAppPaster._buildSvgContext(lab);
                },
                log: function() {
                  var line = Array.prototype.slice.call(arguments).map(function(a) {
                    return typeof a === 'object' ? JSON.stringify(a) : String(a);
                  }).join(' ');
                  clientLogs.push(line);
                },
                outbox: function(title, payloadVal, opts) {
                  var formatted = typeof payloadVal === 'string' ? payloadVal : JSON.stringify(payloadVal, null, 2);
                  if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                    OutboxQueue.addBundle(title || '🖥️ Client Script Output', formatted, Object.assign({
                      priority: 'high',
                      type: 'llm-request',
                      meta: { fromLlm: true, unread: true, category: 'exec-output', project: targetProj }
                    }, opts || {}));
                    explicitOutboxCount += 1;
                    var outboxCard = typeof document !== 'undefined' ? document.querySelector('.outbox-card') : null;
                    if (outboxCard && typeof LunoAnimationEngine !== 'undefined') {
                      LunoAnimationEngine.pulseTarget(outboxCard, { color: '#00f2fe', glowColor: 'rgba(0, 242, 254, 0.85)' });
                    }
                    return true;
                  }
                  return false;
                },
                server: async function(code, inputData) {
                  if (typeof LunoApiClient !== 'undefined' && LunoApiClient.isStaticMode && LunoApiClient.isStaticMode()) {
                    return { ok: false, staticMode: true, error: 'RUN: SERVER unavailable in static/browser-only mode.' };
                  }
                  try {
                    var sRes = await LunoApiClient.savePayload({
                      files: [],
                      serverScript: String(code || ''),
                      serverInput: inputData,
                      project: targetProj
                    }, targetProj);
                    if (sRes && sRes.serverError) chainedServerError = true;
                    return {
                      ok: Boolean(sRes && sRes.success && !sRes.serverError),
                      result: sRes ? sRes.serverResult : null,
                      feedback: sRes ? sRes.llmFeedback : '',
                      error: sRes && sRes.serverError ? (sRes.llmFeedback || 'Server script error') : null
                    };
                  } catch (sErr) {
                    chainedServerError = true;
                    return { ok: false, error: sErr.message };
                  }
                },
                fs: {
                  read: function(p, proj) { return LunoApiClient.fetchFsRead(p, proj || targetProj); },
                  list: function(p, proj) { return LunoApiClient.fetchFsListRecursive(p || '', proj || targetProj); },
                  write: function(p, body, proj) {
                    return LunoApiClient.savePayload({
                      files: [{ filePath: p, content: String(body !== undefined ? body : ''), action: 'direct' }],
                      project: proj || targetProj
                    }, proj || targetProj);
                  }
                }
              };

              try {
                var AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
                var clientFn = new AsyncFn('UITools', 'ClientApp', 'luno', finalPayload.clientScript);
                clientResult = await clientFn(globalThis.UITools, globalThis.ClientApp, lunoCtx);
                var cParts = [];
                if (clientLogs.length > 0) cParts.push('--- Client Logs ---\n' + clientLogs.join('\n'));
                if (clientResult !== undefined) {
                  console.log('[Luno Client Script Result]', clientResult);
                  cParts.push(typeof clientResult === 'object' ? JSON.stringify(clientResult, null, 2) : String(clientResult));
                }
                if (cParts.length > 0) {
                  finalFeedback += "\n\n🖥️ CLIENT SCRIPT OUTPUT:\n" + cParts.join('\n\n');
                }
              } catch (cErr) {
                clientError = true;
                console.error('[Luno Client Script Error]', cErr);
                finalFeedback += "\n\n❌ CLIENT SCRIPT ERROR:\n" + (cErr.stack || cErr.message);
                if (targetApp && targetApp.showToast) targetApp.showToast('Client Script Error: ' + cErr.message, 'error', '❌');
              }
            }

            var failedPatches = Array.isArray(finalPayload.failedPatches) ? finalPayload.failedPatches : [];
            var hadError = Boolean((data && !data.success) || (data && data.serverError) || clientError || chainedServerError || svgPatchError || failedPatches.length > 0);
            var prefMode = (typeof LunoSettings !== 'undefined' && LunoSettings.getAutoOutboxMode) ? LunoSettings.getAutoOutboxMode() : 'smart';
            var containerOutbox = rawPayload.clientOutbox || rawPayload.serverOutbox || svgPatchOutbox || '';
            var effectiveOutbox = containerOutbox || prefMode;

            var hasSubstantiveServer = Boolean(finalPayload.serverScript) && !ClientAppPaster.isTrivialResult(data && data.serverResult);
            var hasSubstantiveClient = Boolean(finalPayload.clientScript) && (clientLogs.length > 0 || !ClientAppPaster.isTrivialResult(clientResult));
            var autoStagedToOutbox = false;

            if (explicitOutboxCount === 0 && effectiveOutbox !== 'never' && effectiveOutbox !== 'manual') {
              var shouldStage = false;
              if (effectiveOutbox === 'always') {
                shouldStage = true;
              } else if (effectiveOutbox === 'on-error' || effectiveOutbox === 'errors-only') {
                shouldStage = hadError;
              } else if (effectiveOutbox === 'on-data' || effectiveOutbox === 'smart') {
                shouldStage = hadError || hasSubstantiveServer || hasSubstantiveClient;
              }

              if (shouldStage && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                var obTitle = hadError
                  ? ('❌ Execution Error [' + targetProj + ']')
                  : (hasSvgPatches && !finalPayload.clientScript && !finalPayload.serverScript
                      ? ('🎨 SVG Lab Status [' + targetProj + ']')
                      : (finalPayload.clientScript ? ('🖥️ Client Output [' + targetProj + ']') : ('⚡ Server Output [' + targetProj + ']')));
                OutboxQueue.addBundle(obTitle, finalFeedback, {
                  priority: 'high',
                  type: 'llm-request',
                  meta: { fromLlm: true, unread: true, category: hadError ? 'error' : 'exec-output', project: targetProj }
                });
                autoStagedToOutbox = true;
                var obCard = typeof document !== 'undefined' ? document.querySelector('.outbox-card') : null;
                if (obCard && typeof LunoAnimationEngine !== 'undefined') {
                  LunoAnimationEngine.pulseTarget(obCard, { color: hadError ? '#ff7b72' : '#00f2fe', glowColor: hadError ? 'rgba(248,81,73,0.85)' : 'rgba(0,242,254,0.85)' });
                }
              }
            }

            ClientAppPaster._lastPastedPayloadHash = payloadHash;
            ClientAppPaster._lastCalculatedDiffs = calculatedFileDiffs;
            ClientAppPaster._lastPastedSummary = clientSummary;

            if (globalThis.CadPlanItemNotes && typeof globalThis.CadPlanItemNotes.resolveNotesFromLlmPayload === 'function') {
              const resolvedList = await globalThis.CadPlanItemNotes.resolveNotesFromLlmPayload(rawText);
              if (resolvedList.length > 0 && targetApp && targetApp.showToast) {
                targetApp.showToast(`🧹 Archived ${resolvedList.length} resolved living spec directive(s)!`, 'success', '✨');
              }
            }

            var cmtResult = await ClientAppPaster.processCommentDirectives(rawText);
            if (cmtResult && (cmtResult.deleted > 0 || cmtResult.resolved > 0)) {
              finalFeedback += '\n\n💬 COMMENTS PROCESSED: Deleted ' + cmtResult.deleted + ' comment(s), Resolved ' + cmtResult.resolved + ' thread(s).';
              if (targetApp && targetApp.showToast) {
                targetApp.showToast('🧹 Deleted ' + cmtResult.deleted + ' addressed comment(s)!', 'success', '💬');
              }
            }

            if (targetApp && targetApp.showFeedback) {
              targetApp.showFeedback(finalFeedback, (data && data.success && !hadError) ? "success" : "error", { fileDiffs: calculatedFileDiffs });
            }

            var inboxBadge = document.getElementById('inbox-metrics-badge');
            if (inboxBadge && calculatedFileDiffs.length > 0) {
              inboxBadge.innerHTML = '<span style="color:#3fb950; font-weight:bold;">✅ Saved ' + calculatedFileDiffs.length + ' file(s): +' + totalAdd + ' / -' + totalRem + ' LOC</span>';
            } else if (inboxBadge && hasSvgPatches && !svgPatchError) {
              inboxBadge.innerHTML = '<span style="color:#38bdf8; font-weight:bold;">🎨 SVG Lab updated live (+' + svgTotals.added + ' / ~' + svgTotals.updated + ' / -' + svgTotals.deleted + ')</span>';
            }

            if (data && data.success) {
              if (input) input.value = "";
              if (typeof LunoHistoryManager !== 'undefined' && calculatedFileDiffs.length > 0) {
                LunoHistoryManager.recordChanges(calculatedFileDiffs, targetProj).catch(function() {});
              }
              if (typeof LunoLoader !== 'undefined' && LunoLoader.applyPatchLog) {
                await LunoLoader.applyPatchLog(targetProj);
              }
              if (typeof ClientApp !== 'undefined' && ClientApp.fetchCodebaseMetrics) {
                await ClientApp.fetchCodebaseMetrics(targetProj);
              }
              if (targetProj && typeof fetch !== 'undefined') {
                fetch('/api/git/conflicts?project=' + encodeURIComponent(targetProj))
                  .then(r => r.json())
                  .then(cData => {
                    if (cData && cData.hasConflicts) {
                      fetch('/api/git/resolve-conflict', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ project: targetProj })
                      }).then(r => r.json()).then(res => {
                        if (res && res.success && targetApp && targetApp.showToast) {
                          targetApp.showToast(`🎉 Closed and committed Git conflict for [${targetProj}]!`, 'success', '✓');
                        }
                      }).catch(() => {});
                    }
                  }).catch(() => {});
              }
              if (targetApp && targetApp.showToast) {
                if (requestResult && requestResult.fulfilled && requestResult.fulfilled.length > 0) {
                  targetApp.showToast('🤖 LLM requested ' + requestResult.fulfilled.length + ' item(s) — staged in Outbox! Copy & send back.', 'info', '📤');
                } else if (explicitOutboxCount > 0 || autoStagedToOutbox) {
                  targetApp.showToast('📤 Staged ' + (hadError ? 'error report' : 'execution output') + ' directly into Outbox!', hadError ? 'error' : 'info', '📤');
                } else if (hasSvgPatches && !svgPatchError && !calculatedFileDiffs.length && !finalPayload.clientScript && !finalPayload.serverScript) {
                  targetApp.showToast('🎨 SVG Lab updated live (+' + svgTotals.added + ' / ~' + svgTotals.updated + ' / -' + svgTotals.deleted + ')!', 'success', '🎨');
                } else {
                  var toastDiff = calculatedFileDiffs.length > 0 ? (' (+' + totalAdd + '/-' + totalRem + ' LOC)') : '';
                  var actionLabel = finalPayload.clientScript ? 'Executed client script' : (finalPayload.serverScript ? 'Executed server script' : 'Saved ' + (data.modifiedCount || data.count || 0) + ' file(s)');
                  targetApp.showToast(actionLabel + toastDiff + '!', 'success', '💾');
                }
              }
            } else {
              throw new Error((data && data.error) || 'Save failed');
            }
          } catch (err) {
            if (targetApp && targetApp.showFeedback) targetApp.showFeedback("❌ Error: " + err.message, "error");
            if (targetApp && targetApp.showToast) targetApp.showToast("Save Error: " + err.message, "error", "❌");
          }
        }
  static async fulfillContextRequests(requests, targetProj) {
    if (!Array.isArray(requests) || requests.length === 0) return null;

    var proj = targetProj || ((typeof ClientApp !== 'undefined' && ClientApp.getTargetProject) ? ClientApp.getTargetProject() : 'Luno');
    var result = null;

    if (typeof LunoApiClient !== 'undefined' && !LunoApiClient.isStaticMode()) {
      try {
        result = await LunoApiClient.safeJsonFetch('/api/context/request?project=' + encodeURIComponent(proj), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: JSON.stringify({ requests: requests, project: proj })
        });
      } catch (err) {
        return { success: false, error: err.message, fulfilled: [], failed: [{ error: err.message }] };
      }
    } else {
      // Static / browser-storage fallback
      var parts = [];
      var filesMeta = [];
      var fulfilled = [];
      var failed = [];
      var scr = 'scr' + 'ipt';

      for (var i = 0; i < requests.length; i++) {
        var r = requests[i];
        if (!r || !r.filePath) continue;
        try {
          var readRes = await LunoApiClient.fetchFsRead(r.filePath, proj);
          if (readRes && readRes.success && readRes.content !== undefined) {
            var block = '<' + scr + ' data-file="' + r.filePath + '" data-kind="' + (r.kind || 'FILE') + '">\n' + readRes.content + '\n</' + scr + '>';
            parts.push(block);
            filesMeta.push({ filePath: r.filePath, kind: r.kind || 'FILE', lines: readRes.content.split('\n').length, size: readRes.content.length });
            fulfilled.push({ success: true, filePath: r.filePath, kind: r.kind || 'FILE' });
          } else {
            failed.push({ filePath: r.filePath, error: (readRes && readRes.error) || 'Not found' });
          }
        } catch (e) {
          failed.push({ filePath: r.filePath, error: e.message });
        }
      }

      result = {
        success: fulfilled.length > 0,
        fulfilled: fulfilled,
        failed: failed,
        files: filesMeta,
        bundledText: parts.length ? ('```html\n' + parts.join('\n\n') + '\n```') : ''
      };
    }

    if (result && result.bundledText && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
      var okFiles = (result.files || []).map(function(f) { return f.filePath; });
      var shortNames = okFiles.slice(0, 3).map(function(p) { return p.split('/').pop(); }).join(', ');
      if (okFiles.length > 3) shortNames += ' +' + (okFiles.length - 3);
      var bundleTitle = '🤖 LLM Requested (' + okFiles.length + '): ' + (shortNames || 'Context');

      OutboxQueue.addBundle(bundleTitle, result.bundledText, {
        priority: 'high',
        type: 'llm-request',
        files: result.files || okFiles,
        meta: {
          category: 'llm-request',
          fromLlm: true,
          unread: true,
          project: proj,
          requestCount: okFiles.length,
          requestedAt: Date.now()
        }
      });

      var outboxCard = typeof document !== 'undefined' ? document.querySelector('.outbox-card') : null;
      if (outboxCard && typeof LunoAnimationEngine !== 'undefined') {
        LunoAnimationEngine.pulseTarget(outboxCard, { color: '#00f2fe', glowColor: 'rgba(0, 242, 254, 0.9)' });
        if (typeof LunoAnimationEngine.wavePulse === 'function') {
          LunoAnimationEngine.wavePulse(outboxCard, '#00f2fe');
        }
      }
    }

    return result;
  }

  static isTrivialResult(val) {
      if (val === undefined || val === null || val === true || val === '') return true;
      if (typeof val === 'string') {
        var low = val.trim().toLowerCase();
        return low.length < 40 && /^(ok|done|success|saved|worked|ready|complete)[\s.!]*$/.test(low);
      }
      if (typeof val === 'object' && !Array.isArray(val)) {
        var keys = Object.keys(val);
        if (keys.length === 0) return true;
        var onlyAckKeys = keys.every(function(k) { return k === 'ok' || k === 'success' || k === 'status' || k === 'message'; });
        if (onlyAckKeys && JSON.stringify(val).length < 80) return true;
      }
      return false;
    }

  static async processCommentDirectives(rawText) {
      if (!rawText || typeof rawText !== 'string') return { deleted: 0, resolved: 0 };

      // Strip HTML code/doc containers so example strings inside JS/HTML patches never trigger comment actions
      var proseOnly = rawText.replace(/<(script|style|template|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

      var deleteIds = new Set();
      var resolveThreadIds = new Set();

      var delRe = /<!--\s*DELETE_COMMENTS?:\s*([^->]+)-->/gi;
      var m;
      while ((m = delRe.exec(proseOnly)) !== null) {
        m[1].split(/[\s,]+/).forEach(function(id) { if (id.trim()) deleteIds.add(id.trim()); });
      }

      var resRe = /<!--\s*RESOLVE_THREADS?:\s*([^->]+)-->/gi;
      while ((m = resRe.exec(proseOnly)) !== null) {
        m[1].split(/[\s,]+/).forEach(function(id) { if (id.trim()) resolveThreadIds.add(id.trim()); });
      }

      if (deleteIds.size === 0 && resolveThreadIds.size === 0) {
        return { deleted: 0, resolved: 0 };
      }

      if (typeof MockServerAPI === 'undefined' && typeof LunoLoader !== 'undefined' && typeof LunoLoader.ensureCommentsLoaded === 'function') {
        try { await LunoLoader.ensureCommentsLoaded(); } catch (e) {}
      }

      var deleted = 0;
      var resolved = 0;

      if (typeof MockServerAPI !== 'undefined' && typeof MockServerAPI.getSharedInstance === 'function') {
        var api = MockServerAPI.getSharedInstance();
        await api.initialized;

        for (var cId of deleteIds) {
          var foundThread = null;
          Object.keys(api.db.threads || {}).forEach(function(tId) {
            if (foundThread) return;
            var hasNode = function(nodes) {
              return (nodes || []).some(function(n) {
                return n.id === cId || hasNode(n.children);
              });
            };
            if (hasNode(api.db.threads[tId])) foundThread = tId;
          });
          if (foundThread) {
            var delRes = await api.deleteComment(cId, null, foundThread);
            if (delRes && delRes.success) deleted++;
          }
        }

        for (var tId of resolveThreadIds) {
          if (api.db.threads && api.db.threads[tId]) {
            await api.setThreadStatus(tId, 'resolved');
            resolved++;
          }
        }

        if ((deleted > 0 || resolved > 0) && globalThis._activeDocumentReader && typeof globalThis._activeDocumentReader._syncInlineCommentsForPage === 'function') {
          try { await globalThis._activeDocumentReader._syncInlineCommentsForPage(); } catch (e) {}
        }
        return { deleted: deleted, resolved: resolved };
      }

      // Fallback: direct localStorage update if MockServerAPI is not mounted
      try {
        var rawDb = localStorage.getItem('comments_local_db_v1');
        if (rawDb) {
          var db = JSON.parse(rawDb);
          deleteIds.forEach(function(cId) {
            Object.keys(db.threads || {}).forEach(function(tId) {
              var removeFrom = function(nodes) {
                for (var i = 0; i < (nodes || []).length; i++) {
                  var n = nodes[i];
                  if (n.id === cId) {
                    if (n.children && n.children.length > 0) { n.isDeleted = true; n.text = '[message deleted]'; }
                    else nodes.splice(i, 1);
                    deleted++;
                    return true;
                  }
                  if (removeFrom(n.children)) return true;
                }
                return false;
              };
              removeFrom(db.threads[tId]);
            });
          });
          resolveThreadIds.forEach(function(tId) {
            if (db.threads && db.threads[tId]) {
              db.threadMeta = db.threadMeta || {};
              db.threadMeta[tId] = Object.assign({}, db.threadMeta[tId] || { threadId: tId }, { status: 'resolved', updatedAt: Date.now() });
              resolved++;
            }
          });
          localStorage.setItem('comments_local_db_v1', JSON.stringify(db));
        }
      } catch (e) {}

      return { deleted: deleted, resolved: resolved };
    }

  static _buildSvgContext(lab) {
      return {
        ok: true,
        lab: lab,
        model: lab.model,
        patch: function(p, o) { return lab.patch(p, o); },
        importSvg: function(s, o) { return lab.importSvg(s, o); },
        autoTrace: function(o) { return lab.autoTrace(o); },
        setView: function(v) { return lab.setView(v); },
        setDisplay: function(d) { return lab.setDisplay(d); },
        samplePixel: function(x, y) { return lab.samplePixel(x, y); },
        samplePoints: function(pts, o) { return lab.samplePoints(pts, o); },
        sampleRegion: function(x, y, w, h, o) { return lab.sampleRegion(x, y, w, h, o); },
        analyzeReference: function(o) { return lab.analyzeReference(o); },
        computeMismatch: function(v, o) { return lab.computeMismatch(v, o); },
        renderPixelDiffCanvas: function(v, o) { return lab.renderPixelDiffCanvas(v, o); },
        renderQuadToCanvas: function(v, o) { return lab.renderQuadToCanvas(v, o); },
        copyQuad: function(v) { return lab.copyQuad(v); },
        captureFocus: function(v, o) { return lab.captureFocus(v, o); },
        getElementsInBounds: function(b, o) { return lab.model.getElementsInBounds(b, o); },
        saveToProject: function(p, o) { return lab.saveToProject(p, o); },
        loadFromProject: function(p, o) { return lab.loadFromProject(p, o); },
        stageDigestToOutbox: function(t, o) { return lab.stageDigestToOutbox(t, o); },
        getSvg: function(o) { return lab.getSvg(o); },
        undo: function() { return lab.undo(); },
        redo: function() { return lab.redo(); },
        summary: function() { return lab.getSummary(); }
      };
    }

  static async handlePastedImage(blob, sourceLabel) {
      if (!blob) return;
      try {
        if (typeof globalThis.LunoImagePasteRouter === 'undefined') {
          await new Promise(function(resolve, reject) {
            var s = document.createElement('script');
            var host = (window.location && window.location.hostname) || '';
            s.src = host.endsWith('.github.io')
              ? ('https://' + host.split('.')[0] + '.github.io/Library/LunoImagePasteRouter.js')
              : '/Library/LunoImagePasteRouter.js';
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
          });
        }
        await globalThis.LunoImagePasteRouter.open(blob, { source: sourceLabel || 'Clipboard' });
      } catch (err) {
        var targetApp = globalThis.ClientAppCore || globalThis.ClientApp;
        if (targetApp && targetApp.showToast) {
          targetApp.showToast('Image Paste Router failed: ' + err.message, 'error', '❌');
        }
      }
    }

  static installGlobalImagePasteHook() {
      if (typeof window === 'undefined' || ClientAppPaster._imagePasteHookInstalled) return;
      ClientAppPaster._imagePasteHookInstalled = true;

      window.addEventListener('paste', function(e) {
        if (!e || e.defaultPrevented) return;
        var items = e.clipboardData && e.clipboardData.items;
        if (!items || !items.length) return;

        var imageItem = null;
        for (var i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.indexOf('image/') === 0) {
            imageItem = items[i];
            break;
          }
        }
        if (!imageItem) return;

        var blob = imageItem.getAsFile();
        if (!blob) return;
        e.preventDefault();
        ClientAppPaster.handlePastedImage(blob, 'Ctrl+V');
      }, false);
    }
}

globalThis.ClientAppPaster = ClientAppPaster;
if (typeof module !== "undefined" && module.exports) module.exports = ClientAppPaster;
if (typeof window !== 'undefined' && typeof ClientAppPaster !== 'undefined' && ClientAppPaster.installGlobalImagePasteHook) ClientAppPaster.installGlobalImagePasteHook();
