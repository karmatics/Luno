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

        var rawPayload = { files: [], runSteps: [], serverScript: '', serverOutbox: '', peerServerScripts: [], svgPatches: [], requests: [], debugLogs: [] };
        if (typeof LunoPayloadParser !== 'undefined' && LunoPayloadParser.parse) {
          rawPayload = LunoPayloadParser.parse(rawText);
        }

        var runSteps = Array.isArray(rawPayload.runSteps) ? rawPayload.runSteps : [];
        var hasRunSteps = runSteps.length > 0;
        var hasSvgPatches = Array.isArray(rawPayload.svgPatches) && rawPayload.svgPatches.length > 0;
        var hasCommentDirectives = /<!--\s*(?:DELETE_COMMENTS?|RESOLVE_THREADS?):/i.test(rawText);
        var hasRawContainers = (rawPayload.files && rawPayload.files.length > 0) ||
                               hasRunSteps ||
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
        if (netLineChanges === 0 && calculatedFileDiffs.length > 0 && !hasRunSteps && !hasSvgPatches && !hasRequests && !hasCommentDirectives) {
          var noChangeNotice = '✓ IDEMPOTENT PASTE: All files already match disk storage.\n' +
            (ClientAppPaster._lastPastedSummary ? ('\nPrevious Modifications (Preserved):\n' + ClientAppPaster._lastPastedSummary) : '');
          if (targetApp && targetApp.showFeedback) targetApp.showFeedback(noChangeNotice, 'info', { fileDiffs: ClientAppPaster._lastCalculatedDiffs || calculatedFileDiffs });
          if (targetApp && targetApp.showToast) targetApp.showToast('All files match storage (already applied)', 'info', '✓');
          return;
        }

        // 1. Write files first (server scripts run in document order via _executeRunPipeline)
        var data = null;
        if (finalPayload.files && finalPayload.files.length > 0) {
          data = await LunoApiClient.savePayload(Object.assign({}, finalPayload, { serverScript: '' }), targetProj);
        } else {
          data = {
            success: true,
            count: 0,
            modifiedCount: 0,
            llmFeedback: hasSvgPatches
              ? '🎨 Applying live SVG Lab patch(es)...'
              : (hasRequests ? '🤖 Fulfilled LLM context request(s) into Outbox.' : (hasRunSteps ? ('⚡ Running ' + runSteps.length + ' pipeline step(s)...') : '✓ Complete.'))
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

        // 2. Live SVG Lab patches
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
                if (parsedPatch.display && typeof parsedPatch.display === 'object') svgLab.setDisplay(parsedPatch.display);
                if (parsedPatch.viewId) svgLab.setView(parsedPatch.viewId);
                svgLines.push('• Patched live: +' + (spRes.added || 0) + ' / ~' + (spRes.updated || 0) + ' / -' + (spRes.deleted || 0) + ' (' + (spRes.summary?.totalElements || 0) + ' total shapes)');
              }
              if (sp.viewId) svgLab.setView(sp.viewId);
            }
            svgPatchReport = '🎨 SVG LAB LIVE UPDATE:\n' + svgLines.join('\n') + '\n• Summary: ' + JSON.stringify(svgLab.getSummary());
          } catch (svgErr) {
            svgPatchError = true;
            svgPatchReport = '❌ SVG LAB PATCH ERROR:\n' + (svgErr.stack || svgErr.message);
          }
        }

        // 3. Context requests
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

        // 4. Execute ordered RUN: SERVER / RUN: LUNO / RUN: APP pipeline
        var pipeRes = { reports: [], hadError: false, hasSubstantive: false, explicitOutboxCount: 0, outboxOverride: '', kindsRan: [] };
        if (hasRunSteps) {
          pipeRes = await ClientAppPaster._executeRunPipeline(runSteps, targetProj, {
            ensureSvgLabLoaded: ensureSvgLabLoaded
          });
        }

        // 5. Assemble summary & feedback
        var totalAdd = calculatedFileDiffs.reduce(function(s, d) { return s + (d.linesAdded || 0); }, 0);
        var totalRem = calculatedFileDiffs.reduce(function(s, d) { return s + (d.linesRemoved || 0); }, 0);
        var totalContainers = (rawPayload.files ? rawPayload.files.length : 0) +
                              runSteps.length +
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

        var feedbackBlocks = [clientSummary];
        if (finalPayload.files && finalPayload.files.length > 0 && data && data.llmFeedback) {
          feedbackBlocks.push("📊 FILE SAVE RESPONSE:\n" + data.llmFeedback);
        }
        if (pipeRes.reports.length > 0) {
          feedbackBlocks.push(pipeRes.reports.join('\n\n'));
        } else if (!(finalPayload.files && finalPayload.files.length > 0) && data && data.llmFeedback) {
          feedbackBlocks.push("📊 EXECUTION RESPONSE:\n" + data.llmFeedback);
        }
        if (svgPatchReport) feedbackBlocks.push(svgPatchReport);
        if (requestFeedback) feedbackBlocks.push(requestFeedback);

        var finalFeedback = feedbackBlocks.join('\n\n');

        var failedPatches = Array.isArray(finalPayload.failedPatches) ? finalPayload.failedPatches : [];
        var hadError = Boolean((data && !data.success) || pipeRes.hadError || svgPatchError || failedPatches.length > 0);
        var prefMode = (typeof LunoSettings !== 'undefined' && LunoSettings.getAutoOutboxMode) ? LunoSettings.getAutoOutboxMode() : 'smart';
        var containerOutbox = pipeRes.outboxOverride || svgPatchOutbox || '';
        var effectiveOutbox = containerOutbox || prefMode;
        var autoStagedToOutbox = false;

        if (pipeRes.explicitOutboxCount === 0 && effectiveOutbox !== 'never' && effectiveOutbox !== 'manual') {
          var shouldStage = false;
          if (effectiveOutbox === 'always') shouldStage = true;
          else if (effectiveOutbox === 'on-error' || effectiveOutbox === 'errors-only') shouldStage = hadError;
          else if (effectiveOutbox === 'on-data' || effectiveOutbox === 'smart') shouldStage = hadError || pipeRes.hasSubstantive;

          if (shouldStage && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
            var obTitle = hadError
              ? ('❌ Execution Error [' + targetProj + ']')
              : (hasSvgPatches && !hasRunSteps
                  ? ('🎨 SVG Lab Status [' + targetProj + ']')
                  : (pipeRes.kindsRan.length > 1
                      ? ('🔀 Pipeline Output (' + pipeRes.kindsRan.join('→') + ') [' + targetProj + ']')
                      : (pipeRes.kindsRan[0] === 'app'
                          ? ('📱 App Output [' + targetProj + ']')
                          : (pipeRes.kindsRan[0] === 'luno'
                              ? ('🌙 Luno Output [' + targetProj + ']')
                              : ('⚡ Server Output [' + targetProj + ']')))));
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
            } else if (pipeRes.explicitOutboxCount > 0 || autoStagedToOutbox) {
              targetApp.showToast('📤 Staged ' + (hadError ? 'error report' : 'execution output') + ' directly into Outbox!', hadError ? 'error' : 'info', '📤');
            } else if (hasSvgPatches && !svgPatchError && !calculatedFileDiffs.length && !hasRunSteps) {
              targetApp.showToast('🎨 SVG Lab updated live (+' + svgTotals.added + ' / ~' + svgTotals.updated + ' / -' + svgTotals.deleted + ')!', 'success', '🎨');
            } else {
              var toastDiff = calculatedFileDiffs.length > 0 ? (' (+' + totalAdd + '/-' + totalRem + ' LOC)') : '';
              var actionLabel = hasRunSteps
                ? ('Ran ' + runSteps.length + ' step(s): ' + pipeRes.kindsRan.join(' → '))
                : ('Saved ' + (data.modifiedCount || data.count || 0) + ' file(s)');
              targetApp.showToast(actionLabel + toastDiff + '!', hadError ? 'error' : 'success', hadError ? '❌' : '💾');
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

  static _jsonSafe(val, depth, seen) {
      var d = depth || 0;
      var s = seen || new WeakSet();
      if (val === undefined) return undefined;
      if (val === null || typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') return val;
      if (typeof val === 'bigint') return val.toString();
      if (typeof val === 'function') return '[Function ' + (val.name || 'anonymous') + ']';
      if (val instanceof Error) return { name: val.name, message: val.message, stack: val.stack };
      if (d > 6) return '[MaxDepth]';
      if (typeof Node !== 'undefined' && val instanceof Node) return '[Node ' + val.nodeName + ']';
      if (typeof val === 'object') {
        if (s.has(val)) return '[Circular]';
        s.add(val);
        if (Array.isArray(val)) return val.slice(0, 200).map(function(it) { return ClientAppPaster._jsonSafe(it, d + 1, s); });
        var out = {};
        var keys = Object.keys(val);
        for (var i = 0; i < Math.min(keys.length, 100); i++) {
          var k = keys[i];
          try {
            if (typeof val[k] === 'function') continue;
            out[k] = ClientAppPaster._jsonSafe(val[k], d + 1, s);
          } catch (_) { out[k] = '[Unreadable]'; }
        }
        return out;
      }
      return String(val);
    }

  static _buildLunoRunContext(targetProj, stepState, hooks) {
      var h = hooks || {};
      var st = stepState || {};
      return {
        project: targetProj,
        prev: st.prev,
        input: st.prev,
        steps: st.steps || {},
        stepId: st.stepId || null,
        stepIndex: st.stepIndex !== undefined ? st.stepIndex : 0,
        tp: globalThis.LunoTeleportHost || null,
        appHost: globalThis.LunoAppHost || null,
        apps: async function(proj) {
          if (typeof LunoAppHost === 'undefined') return [];
          return await LunoAppHost.listConnectedApps(proj !== undefined ? proj : '');
        },
        app: async function(code, inputData, opts) {
          if (typeof LunoAppHost === 'undefined') {
            return { ok: false, error: 'LunoAppHost not loaded — refresh Luno once.' };
          }
          var o = Object.assign({
            project: targetProj,
            input: inputData,
            prev: inputData,
            steps: ClientAppPaster._jsonSafe(st.steps || {})
          }, opts || {});
          var res = await LunoAppHost.execInApp(String(code || ''), o);
          if (res && !res.ok && h.onChainedError) h.onChainedError();
          return res;
        },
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
          var lab = await h.ensureSvgLabLoaded(opts || {});
          return ClientAppPaster._buildSvgContext(lab);
        },
        log: function() {
          var line = Array.prototype.slice.call(arguments).map(function(a) {
            return typeof a === 'object' ? JSON.stringify(ClientAppPaster._jsonSafe(a)) : String(a);
          }).join(' ');
          if (h.onLog) h.onLog(line);
        },
        outbox: function(title, payloadVal, opts) {
          var formatted = typeof payloadVal === 'string' ? payloadVal : JSON.stringify(ClientAppPaster._jsonSafe(payloadVal), null, 2);
          if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
            OutboxQueue.addBundle(title || '🌙 Luno Script Output', formatted, Object.assign({
              priority: 'high',
              type: 'llm-request',
              meta: { fromLlm: true, unread: true, category: 'exec-output', project: targetProj }
            }, opts || {}));
            if (h.onExplicitOutbox) h.onExplicitOutbox();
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
            var safeIn = ClientAppPaster._jsonSafe(inputData);
            var sRes = await LunoApiClient.savePayload({
              files: [],
              serverScript: String(code || ''),
              serverInput: safeIn,
              serverPipeline: { prev: safeIn, steps: ClientAppPaster._jsonSafe(st.steps || {}) },
              project: targetProj
            }, targetProj);
            if (sRes && sRes.serverError && h.onChainedError) h.onChainedError();
            return {
              ok: Boolean(sRes && sRes.success && !sRes.serverError),
              result: sRes ? sRes.serverResult : null,
              feedback: sRes ? sRes.llmFeedback : '',
              error: sRes && sRes.serverError ? (sRes.llmFeedback || 'Server script error') : null
            };
          } catch (sErr) {
            if (h.onChainedError) h.onChainedError();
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
    }

  static async _executeRunPipeline(runSteps, targetProj, hooks) {
      var steps = Array.isArray(runSteps) ? runSteps : [];
      var h = hooks || {};
      var prevResult = undefined;
      var stepResults = {};
      var reports = [];
      var hadError = false;
      var hasSubstantive = false;
      var explicitOutboxCount = 0;
      var outboxOverride = '';
      var knownPeers = null;
      var isMulti = steps.length > 1;
      var kindsRan = new Set();

      var recordResult = function(idx, stepId, val) {
        prevResult = val;
        stepResults[String(idx)] = val;
        if (stepId) stepResults[stepId] = val;
      };

      var formatVal = function(val) {
        if (val === undefined) return '';
        return typeof val === 'object' ? JSON.stringify(ClientAppPaster._jsonSafe(val), null, 2) : String(val);
      };

      for (var i = 0; i < steps.length; i++) {
        var step = steps[i];
        if (!step) continue;
        if (step.outbox) outboxOverride = step.outbox;
        var stepProj = step.project || targetProj;
        var idTag = step.id ? (' #' + step.id) : '';
        var stepPrefix = isMulti ? ('━━━ Step ' + (i + 1) + '/' + steps.length + ' [RUN: ' + step.kind.toUpperCase() + (step.kind === 'app' ? (' ' + stepProj) : '') + idTag + '] ━━━\n') : '';
        var stepFailed = false;

        if (step.kind === 'deprecated-client') {
          hadError = true;
          stepFailed = true;
          reports.push(stepPrefix + '❌ DEPRECATED CONTAINER: RUN: CLIENT (data-action="run-client") has been removed because it is ambiguous.\nUse RUN: LUNO (data-action="run-luno") to run inside the Luno cockpit, or RUN: APP (data-action="run-app") to run inside the active target app.');
          if (!step.continueOnError) break;
          continue;
        }

        if (step.kind === 'server') {
          kindsRan.add('server');
          if (typeof LunoApiClient !== 'undefined' && LunoApiClient.isStaticMode && LunoApiClient.isStaticMode()) {
            hadError = true;
            stepFailed = true;
            reports.push(stepPrefix + '❌ RUN: SERVER unavailable in static/browser-only mode.');
          } else {
            try {
              var safePrev = ClientAppPaster._jsonSafe(prevResult);
              var safeSteps = ClientAppPaster._jsonSafe(stepResults);
              var sRes = await LunoApiClient.savePayload({
                files: [],
                serverScript: step.code,
                serverInput: safePrev,
                serverPipeline: { prev: safePrev, steps: safeSteps, stepIndex: i, stepId: step.id || null },
                project: stepProj
              }, stepProj);

              if (sRes && sRes.serverError) {
                hadError = true;
                stepFailed = true;
                reports.push(stepPrefix + (sRes.llmFeedback || '❌ Server script error'));
              } else {
                var sVal = sRes ? sRes.serverResult : undefined;
                recordResult(i, step.id, sVal);
                if (!ClientAppPaster.isTrivialResult(sVal)) hasSubstantive = true;
                reports.push(stepPrefix + ((sRes && sRes.llmFeedback) || '⚡ Server script executed.'));
              }
            } catch (sErr) {
              hadError = true;
              stepFailed = true;
              reports.push(stepPrefix + '❌ RUN: SERVER ERROR:\n' + (sErr.stack || sErr.message));
            }
          }
        } else if (step.kind === 'peer-server') {
          kindsRan.add('server');
          if (knownPeers === null) {
            knownPeers = [];
            try {
              var pListRes = await fetch('/api/peer/list');
              var pListJson = await pListRes.json();
              if (pListJson && Array.isArray(pListJson.peers)) knownPeers = pListJson.peers;
            } catch (_) {}
          }
          var rawHost = String(step.host || '').trim();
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
            hadError = true;
            stepFailed = true;
            reports.push(stepPrefix + '⚠️ PEER NOTICE [' + rawHost + ']: No matching peer discovered on LAN yet.');
          } else {
            try {
              var safePrevP = ClientAppPaster._jsonSafe(prevResult);
              var safeStepsP = ClientAppPaster._jsonSafe(stepResults);
              var relayResp = await fetch('/api/peer/relay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
                body: JSON.stringify({
                  targetHost: resolvedHost.includes(':') ? resolvedHost : (resolvedHost + ':8080'),
                  path: '/api/save?project=' + encodeURIComponent(stepProj),
                  method: 'POST',
                  timeoutMs: 45000,
                  body: JSON.stringify({
                    files: [],
                    serverScript: step.code,
                    serverInput: safePrevP,
                    serverPipeline: { prev: safePrevP, steps: safeStepsP, stepIndex: i, stepId: step.id || null },
                    project: stepProj
                  })
                })
              });
              var relayJson = await relayResp.json();
              var pData = relayJson && relayJson.data;
              if (pData && pData.serverError) { hadError = true; stepFailed = true; }
              else if (pData && pData.serverResult !== undefined) {
                recordResult(i, step.id, pData.serverResult);
                if (!ClientAppPaster.isTrivialResult(pData.serverResult)) hasSubstantive = true;
              }
              var pFeedback = (pData && pData.llmFeedback) ? pData.llmFeedback : JSON.stringify(relayJson, null, 2);
              reports.push(stepPrefix + '🌐 PEER OUTPUT [' + rawHost + ' -> ' + resolvedHost + ']:\n' + pFeedback);
            } catch (peerErr) {
              hadError = true;
              stepFailed = true;
              reports.push(stepPrefix + '❌ PEER ERROR [' + rawHost + ' -> ' + resolvedHost + ']: ' + peerErr.message);
            }
          }
        } else if (step.kind === 'luno') {
          kindsRan.add('luno');
          var lunoLogs = [];
          var lunoCtx = ClientAppPaster._buildLunoRunContext(stepProj, {
            prev: prevResult,
            steps: stepResults,
            stepId: step.id || null,
            stepIndex: i
          }, {
            ensureSvgLabLoaded: h.ensureSvgLabLoaded,
            onLog: function(line) { lunoLogs.push(line); },
            onExplicitOutbox: function() { explicitOutboxCount += 1; },
            onChainedError: function() { hadError = true; }
          });

          try {
            var AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
            var lunoFn = new AsyncFn('UITools', 'ClientApp', 'luno', step.code);
            var lunoResult = await lunoFn(globalThis.UITools, globalThis.ClientApp, lunoCtx);
            recordResult(i, step.id, lunoResult);
            if (lunoLogs.length > 0 || !ClientAppPaster.isTrivialResult(lunoResult)) hasSubstantive = true;

            var lParts = [];
            if (lunoLogs.length > 0) lParts.push('--- Luno Logs ---\n' + lunoLogs.join('\n'));
            if (lunoResult !== undefined) {
              console.log('[Luno Script Result]', lunoResult);
              lParts.push(formatVal(lunoResult));
            }
            reports.push(stepPrefix + '🌙 LUNO SCRIPT OUTPUT:\n' + (lParts.length ? lParts.join('\n\n') : 'Executed cleanly (no return value).'));
          } catch (lErr) {
            hadError = true;
            stepFailed = true;
            console.error('[Luno Script Error]', lErr);
            reports.push(stepPrefix + '❌ LUNO SCRIPT ERROR:\n' + (lErr.stack || lErr.message));
          }
        } else if (step.kind === 'app') {
          kindsRan.add('app');
          if (typeof LunoAppHost === 'undefined') {
            hadError = true;
            stepFailed = true;
            reports.push(stepPrefix + '❌ LunoAppHost is not loaded yet — refresh Luno once to enable RUN: APP.');
          } else {
            try {
              var safePrevA = ClientAppPaster._jsonSafe(prevResult);
              var safeStepsA = ClientAppPaster._jsonSafe(stepResults);
              var appRes = await LunoAppHost.execInApp(step.code, {
                project: stepProj,
                input: safePrevA,
                prev: safePrevA,
                steps: safeStepsA,
                stepId: step.id || null,
                stepIndex: i,
                reload: Boolean(step.reload)
              });

              if (!appRes || !appRes.ok) {
                hadError = true;
                stepFailed = true;
                var aErrParts = [];
                if (appRes && Array.isArray(appRes.logs) && appRes.logs.length) {
                  aErrParts.push('--- App Logs ---\n' + appRes.logs.join('\n'));
                }
                aErrParts.push((appRes && appRes.error) || 'Unknown RUN: APP error');
                reports.push(stepPrefix + '❌ APP ERROR [' + stepProj + ']:\n' + aErrParts.join('\n\n'));
              } else {
                recordResult(i, step.id, appRes.result);
                var aLogs = Array.isArray(appRes.logs) ? appRes.logs : [];
                if (aLogs.length > 0 || !ClientAppPaster.isTrivialResult(appRes.result)) hasSubstantive = true;
                var aParts = [];
                if (aLogs.length > 0) aParts.push('--- App Logs ---\n' + aLogs.join('\n'));
                if (appRes.result !== undefined) aParts.push(formatVal(appRes.result));
                var viaTag = appRes.via ? (' via ' + appRes.via) : '';
                var msTag = typeof appRes.ms === 'number' ? (' · ' + appRes.ms + 'ms') : '';
                reports.push(stepPrefix + '📱 APP OUTPUT [' + stepProj + viaTag + msTag + ']:\n' + (aParts.length ? aParts.join('\n\n') : 'Executed cleanly (no return value).'));
              }
            } catch (aErr) {
              hadError = true;
              stepFailed = true;
              reports.push(stepPrefix + '❌ APP EXECUTION EXCEPTION [' + stepProj + ']:\n' + (aErr.stack || aErr.message));
            }
          }
        }

        if (stepFailed && !step.continueOnError) {
          if (i < steps.length - 1) {
            reports.push('⏹️ Pipeline halted at step ' + (i + 1) + ' of ' + steps.length + ' (' + (steps.length - i - 1) + ' remaining step(s) skipped).');
          }
          break;
        }
      }

      return {
        reports: reports,
        hadError: hadError,
        hasSubstantive: hasSubstantive,
        explicitOutboxCount: explicitOutboxCount,
        outboxOverride: outboxOverride,
        kindsRan: Array.from(kindsRan),
        lastResult: prevResult,
        stepResults: stepResults
      };
    }
}

globalThis.ClientAppPaster = ClientAppPaster;
if (typeof module !== "undefined" && module.exports) module.exports = ClientAppPaster;
if (typeof window !== 'undefined' && typeof ClientAppPaster !== 'undefined' && ClientAppPaster.installGlobalImagePasteHook) ClientAppPaster.installGlobalImagePasteHook();
