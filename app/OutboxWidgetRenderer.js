class OutboxWidgetRenderer {
  constructor() {}

  static renderQueueItemRow(item) {
      if (!item || typeof item !== 'object') return null;
      var isFromLlm = Boolean(item.type === 'llm-request' || (item.meta && item.meta.fromLlm));
      var isUnreadLlm = isFromLlm && (!item.meta || item.meta.unread !== false);
      var isHigh = item.priority === 'high';
      var targetQueue = typeof OutboxQueue !== 'undefined' ? OutboxQueue : null;
      var isExpanded = targetQueue && targetQueue.activeExpandedId === item.id;
      var rawPayload = String(item.payload || '');

      var itemWrapper = document.createElement('div');
      itemWrapper.className = 'outbox-item-row' + (isUnreadLlm ? ' luno-llm-flash-item' : '');
      var bgCol = isFromLlm ? '#0d1520' : (isHigh ? '#2a0826' : '#0d1117');
      var borderCol = isFromLlm ? '#38bdf8' : (isExpanded ? '#00f2fe' : (isHigh ? '#ff007f' : '#21262d'));
      itemWrapper.style.cssText = 'display:flex; flex-direction:column; border-radius:6px; background:' + bgCol + '; border:1px solid ' + borderCol + '; overflow:hidden; transition:border-color 0.15s ease;';

      var row = document.createElement('div');
      row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:0.45rem 0.65rem; font-size:0.75rem; font-family:monospace; cursor:pointer;';
      row.onclick = function() {
        if (targetQueue) {
          if (isUnreadLlm && targetQueue.markLlmItemsRead) {
            targetQueue.markLlmItemsRead(item.id);
          }
          targetQueue.activeExpandedId = isExpanded ? null : item.id;
          if (typeof targetQueue.renderWidget === 'function') {
            targetQueue.renderWidget();
          }
        }
      };

      var containerMatches = (rawPayload.match(/<(script|style|template|svg)\b/gi) || []).length;
      var fileCountLabel = (item.files && item.files.length) ? item.files.length : (containerMatches || 1);
      var titleColor = isFromLlm ? '#7dd3fc' : (isHigh ? '#ff66cc' : '#a371f7');
      var llmBadge = isFromLlm
        ? ' <span style="font-size:0.64rem; color:#7dd3fc; background:#111c2d; border:1px solid #38bdf855; padding:0.05rem 0.35rem; border-radius:4px; margin-left:0.25rem; font-weight:normal;">' + (isUnreadLlm ? 'LLM added' : 'LLM') + '</span>'
        : '';

      var info = document.createElement('div');
      info.style.cssText = 'flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-right:0.5rem;';
      info.innerHTML = '<div style="font-weight:bold; color:' + titleColor + ';">' + (isExpanded ? '▼ ' : '▶ ') + (item.title || 'Outbox Item') + llmBadge + ' <span style="color:#8b949e; font-weight:normal; font-size:0.7rem;">(' + (item.timestamp || '') + ')</span></div>' +
        '<div style="color:#7ee787; font-size:0.7rem;">' + fileCountLabel + ' item(s) • ~' + (item.lines || 1) + ' lines (~' + (item.estTokens || 500) + ' tokens)</div>';

      var actions = document.createElement('div');
      actions.style.cssText = 'display:flex; gap:0.3rem; align-items:center;';

      var btnEdit = document.createElement('button');
      btnEdit.style.cssText = 'background:none; border:none; cursor:pointer; font-size:0.85rem; color:#d2a8ff; padding:0 0.2rem;';
      btnEdit.textContent = '✏️';
      btnEdit.title = 'Edit Outbox Item';
      btnEdit.onclick = function(e) {
        e.stopPropagation();
        if (typeof OutboxPromptBox !== 'undefined') {
          OutboxPromptBox.promptWriteNoteModal(rawPayload, item.id);
        } else if (targetQueue && targetQueue.promptWriteNoteModal) {
          targetQueue.promptWriteNoteModal(rawPayload, item.id);
        }
      };

      var btnPin = document.createElement('button');
      btnPin.style.cssText = 'background:none; border:none; cursor:pointer; font-size:0.85rem; color:' + (isHigh ? '#ff66cc' : '#8b949e') + '; padding:0 0.2rem;';
      btnPin.textContent = isHigh ? '★' : '☆';
      btnPin.title = 'Toggle High Priority Pin';
      btnPin.onclick = function(e) {
        e.stopPropagation();
        if (targetQueue && targetQueue.togglePriority) targetQueue.togglePriority(item.id);
      };

      var btnDel = document.createElement('button');
      btnDel.style.cssText = 'background:none; border:none; cursor:pointer; font-size:0.85rem; color:#f85149; padding:0 0.2rem;';
      btnDel.textContent = '✖';
      btnDel.title = 'Remove entire package item';
      btnDel.onclick = function(e) {
        e.stopPropagation();
        if (targetQueue && targetQueue.removeItem) targetQueue.removeItem(item.id);
      };

      actions.appendChild(btnEdit);
      actions.appendChild(btnPin);
      actions.appendChild(btnDel);
      row.appendChild(info);
      row.appendChild(actions);
      itemWrapper.appendChild(row);

      if (isExpanded) {
        var detailsPanel = document.createElement('div');
        detailsPanel.style.cssText = 'padding:0.6rem; background:#070a13; border-top:1px solid #30363d; display:flex; flex-direction:column; gap:0.45rem;';

        var filesList = item.files;
        if (!filesList || filesList.length === 0) {
          if (typeof LunoPayloadParser !== 'undefined' && LunoPayloadParser.parse) {
            var parsed = LunoPayloadParser.parse(rawPayload);
            filesList = (parsed.files || []).map(function(f) {
              return {
                filePath: f.filePath,
                size: f.content ? f.content.length : 0,
                lines: f.content ? f.content.split('\n').length : 0,
                tagName: f.tagName || 'script'
              };
            });
          }
        }

        var formatBytes = function(bytes) {
          if (!bytes) return '0 B';
          if (bytes < 1024) return bytes + ' B';
          return (bytes / 1024).toFixed(1) + ' KB';
        };

        if (filesList && filesList.length > 0) {
          var filesSection = document.createElement('div');
          filesSection.style.cssText = 'display:flex; flex-direction:column; gap:0.25rem; margin-bottom:0.25rem;';

          var filesHeader = document.createElement('div');
          filesHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center; font-size:0.7rem; color:#8b949e; font-weight:bold; border-bottom:1px solid #21262d; padding-bottom:0.2rem; margin-bottom:0.2rem;';
          filesHeader.innerHTML = '<span>CONSTITUENT ITEMS (' + filesList.length + '):</span><span>SIZE / REMOVE</span>';
          filesSection.appendChild(filesHeader);

          var filesContainer = document.createElement('div');
          filesContainer.style.cssText = 'display:flex; flex-direction:column; gap:0.25rem; max-height:220px; overflow-y:auto; padding-right:2px;';

          filesList.forEach(function(f) {
            var fPath = typeof f === 'string' ? f : ((f && (f.filePath || f.path || f.name)) || 'file');
            var fSize = typeof f === 'object' && f && f.size ? f.size : 0;
            var fLines = typeof f === 'object' && f && f.lines ? f.lines : 1;

            var fRow = document.createElement('div');
            fRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:#11151c; border:1px solid #1e293b; border-radius:4px; padding:0.25rem 0.5rem; font-size:0.72rem; gap:0.4rem;';

            var fLeft = document.createElement('div');
            fLeft.style.cssText = 'display:flex; align-items:center; gap:0.35rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1;';

            var ext = (fPath.split('.').pop() || '').toLowerCase();
            var badgeColor = '#58a6ff';
            if (ext === 'js' || ext === 'mjs') badgeColor = '#f7df1e';
            else if (ext === 'html') badgeColor = '#ff7b72';
            else if (ext === 'css') badgeColor = '#00f2fe';
            else if (ext === 'json') badgeColor = '#3fb950';

            var extBadge = document.createElement('span');
            extBadge.style.cssText = 'font-size:0.6rem; color:' + badgeColor + '; background:rgba(255,255,255,0.06); padding:0.05rem 0.3rem; border-radius:3px; font-weight:bold; flex-shrink:0;';
            extBadge.textContent = ext.toUpperCase();

            var nameSpan = document.createElement('span');
            nameSpan.style.cssText = 'color:#f0f6fc; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
            nameSpan.textContent = fPath;
            nameSpan.title = fPath;

            fLeft.appendChild(extBadge);
            fLeft.appendChild(nameSpan);

            var fRight = document.createElement('div');
            fRight.style.cssText = 'display:flex; align-items:center; gap:0.4rem; flex-shrink:0;';

            var sizeSpan = document.createElement('span');
            sizeSpan.style.cssText = 'color:#8b949e; font-size:0.68rem;';
            sizeSpan.textContent = fLines + ' L' + (fSize > 0 ? (' (' + formatBytes(fSize) + ')') : '');

            var btnRemoveFile = document.createElement('button');
            btnRemoveFile.style.cssText = 'background:none; border:none; color:#ff7b72; cursor:pointer; font-size:0.8rem; font-weight:bold; padding:0 0.2rem; line-height:1;';
            btnRemoveFile.textContent = '✖';
            btnRemoveFile.title = 'Remove ' + fPath + ' from this bundle';
            btnRemoveFile.onclick = function(e) {
              e.stopPropagation();
              if (targetQueue && targetQueue.removeFileFromItem) {
                targetQueue.removeFileFromItem(item.id, fPath);
              }
            };

            fRight.appendChild(sizeSpan);
            fRight.appendChild(btnRemoveFile);

            fRow.appendChild(fLeft);
            fRow.appendChild(fRight);
            filesContainer.appendChild(fRow);
          });

          filesSection.appendChild(filesContainer);
          detailsPanel.appendChild(filesSection);
        }

        var previewText = document.createElement('pre');
        previewText.style.cssText = 'background:#0d1117; border:1px solid #21262d; border-radius:4px; padding:0.5rem; color:#7ee787; font-size:0.72rem; font-family:monospace; max-height:120px; overflow-y:auto; white-space:pre-wrap; word-break:break-all; margin:0;';
        previewText.textContent = rawPayload.trim();
        detailsPanel.appendChild(previewText);

        var btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex; justify-content:flex-end; gap:0.35rem;';

        var btnEditSingle = document.createElement('button');
        btnEditSingle.style.cssText = 'padding:0.25rem 0.6rem; background:#21262d; color:#00f2fe; border:1px solid #00f2fe; border-radius:4px; font-size:0.7rem; font-weight:bold; cursor:pointer; font-family:monospace;';
        btnEditSingle.textContent = 'Edit Item';
        btnEditSingle.onclick = function(e) {
          e.stopPropagation();
          if (typeof OutboxPromptBox !== 'undefined') {
            OutboxPromptBox.promptWriteNoteModal(rawPayload, item.id);
          } else if (targetQueue && targetQueue.promptWriteNoteModal) {
            targetQueue.promptWriteNoteModal(rawPayload, item.id);
          }
        };

        var btnCopySingle = document.createElement('button');
        btnCopySingle.style.cssText = 'padding:0.25rem 0.6rem; background:#271052; color:#d2a8ff; border:1px solid #8257e5; border-radius:4px; font-size:0.7rem; font-weight:bold; cursor:pointer; font-family:monospace;';
        btnCopySingle.textContent = 'Copy Item';
        btnCopySingle.onclick = function(e) {
          e.stopPropagation();
          if (targetQueue && targetQueue.copyPackageToClipboard) {
            targetQueue.copyPackageToClipboard(item.id);
          }
        };

        btnRow.appendChild(btnEditSingle);
        btnRow.appendChild(btnCopySingle);
        detailsPanel.appendChild(btnRow);
        itemWrapper.appendChild(detailsPanel);
      }

      return itemWrapper;
    }

  static renderWidget(containerId, retryCount) {
      var retries = retryCount || 0;
      var targetId = containerId || 'outbox-queue-container';
      var container = document.getElementById(targetId);

      if (!container) {
        if (retries < 10) {
          setTimeout(function() { OutboxWidgetRenderer.renderWidget(containerId, retries + 1); }, 100);
        }
        return;
      }

      try {
        OutboxWidgetRenderer.ensureFlashStyles();
        container.innerHTML = '';
        var targetQueue = typeof OutboxQueue !== 'undefined' ? OutboxQueue : null;
        var queue = (targetQueue && targetQueue.queue) || [];
        var itemCount = queue.length;

        if (targetQueue && targetQueue._lastBundleNotice && targetQueue._lastBundleNotice.ts && (Date.now() - targetQueue._lastBundleNotice.ts > 12000)) {
          targetQueue._lastBundleNotice = null;
        }

        var unreadLlmItems = queue.filter(function(it) {
          return it && (it.type === 'llm-request' || (it.meta && it.meta.fromLlm)) && (!it.meta || it.meta.unread !== false);
        });
        var hasUnreadLlm = unreadLlmItems.length > 0;

        var actionRow = document.createElement('div');
        actionRow.style.cssText = 'display:flex; gap:0.4rem; margin-bottom:0.6rem; flex-wrap:wrap; width:100%;';

        var bundleBtn = document.createElement('button');
        bundleBtn.id = 'btn-bundle-code';
        bundleBtn.style.cssText = 'flex:1; min-width:110px; padding:0.65rem; background:var(--accent-secondary, #8257e5); color:#fff; border:none; border-radius:8px; font-weight:bold; font-size:0.85rem; cursor:pointer; font-family:monospace; box-shadow:0 4px 12px rgba(130, 87, 229, 0.3);';
        bundleBtn.textContent = 'Bundle Code';
        bundleBtn.onclick = function(e) {
          if (typeof OutboxOptionsModal !== 'undefined') {
            OutboxOptionsModal.promptBundleOptionsModal(e.currentTarget || bundleBtn);
          } else if (targetQueue && targetQueue.promptBundleOptionsModal) {
            targetQueue.promptBundleOptionsModal(e.currentTarget || bundleBtn);
          } else if (typeof ClientApp !== 'undefined' && ClientApp.bundleAllCode) {
            ClientApp.bundleAllCode();
          }
        };

        var writePromptBtn = document.createElement('button');
        writePromptBtn.id = 'btn-write-prompt';
        writePromptBtn.style.cssText = 'flex:1; min-width:110px; padding:0.65rem; background:var(--bg-secondary, #271052); color:var(--accent-secondary, #d2a8ff); border:1px solid var(--accent-secondary, #8257e5); border-radius:8px; font-size:0.85rem; font-weight:bold; cursor:pointer; font-family:monospace; box-shadow:0 4px 12px rgba(130,87,229,0.25);';
        writePromptBtn.textContent = 'Write Prompt';
        writePromptBtn.onclick = function(e) {
          if (typeof OutboxPromptBox !== 'undefined') {
            OutboxPromptBox.promptWriteNoteModal('', '', e.currentTarget || writePromptBtn);
          } else if (targetQueue && targetQueue.promptWriteNoteModal) {
            targetQueue.promptWriteNoteModal('', '', e.currentTarget || writePromptBtn);
          }
        };

        actionRow.appendChild(bundleBtn);
        actionRow.appendChild(writePromptBtn);
        container.appendChild(actionRow);

        var mainCopyBtn = document.createElement('button');
        mainCopyBtn.id = 'btn-main-copy-outbox';
        if (hasUnreadLlm) mainCopyBtn.className = 'luno-copy-reminder-pulse';
        mainCopyBtn.style.cssText = 'width:100%; padding:0.75rem; font-weight:bold; border-radius:8px; font-size:0.9rem; cursor:pointer; font-family:monospace; margin-bottom:0.45rem; background:' + (itemCount > 0 ? 'var(--accent-secondary, #8257e5)' : 'var(--bg-secondary, #21262d)') + '; color:' + (itemCount > 0 ? '#fff' : 'var(--text-secondary, #8b949e)') + '; border:1px solid ' + (hasUnreadLlm ? '#38bdf8' : (itemCount > 0 ? 'var(--accent-secondary, #8257e5)' : 'var(--border-color, #30363d)')) + '; box-shadow:' + (itemCount > 0 ? '0 4px 12px rgba(130,87,229,0.35)' : 'none') + ';';
        mainCopyBtn.textContent = itemCount > 0
          ? ('Copy to Clipboard (' + itemCount + ' item' + (itemCount === 1 ? '' : 's') + ')')
          : 'Copy to Clipboard (Empty)';
        mainCopyBtn.onclick = function(e) {
          if (typeof LunoAnimationEngine !== 'undefined') {
            var outboxCard = document.querySelector('.outbox-card');
            var btnRect = (e.currentTarget || mainCopyBtn).getBoundingClientRect();
            LunoAnimationEngine.burstSparks(btnRect.left + (btnRect.width / 2), btnRect.top + (btnRect.height / 2), '#3fb950', 16);
            if (outboxCard) {
              LunoAnimationEngine.pulseTarget(outboxCard, { color: '#3fb950', glowColor: 'rgba(63, 185, 80, 0.7)' });
              if (typeof LunoAnimationEngine.wavePulse === 'function') {
                LunoAnimationEngine.wavePulse(outboxCard, '#3fb950');
              }
            }
          }
          if (targetQueue && targetQueue.copyPackageToClipboard) {
            targetQueue.copyPackageToClipboard('all');
          }
        };

        container.appendChild(mainCopyBtn);

        if (hasUnreadLlm) {
          var reqTotal = unreadLlmItems.reduce(function(sum, it) {
            return sum + ((it.meta && it.meta.requestCount) || (it.files && it.files.length) || 1);
          }, 0);
          var quietNote = document.createElement('div');
          quietNote.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:0.4rem; font-size:0.7rem; color:#7dd3fc; background:#0d1520; border:1px solid #38bdf844; border-radius:6px; padding:0.28rem 0.55rem; margin-bottom:0.45rem; font-family:monospace;';
          var qTxt = document.createElement('span');
          qTxt.textContent = 'LLM added ' + reqTotal + ' requested item(s) below — copy to clipboard when ready.';
          var qAck = document.createElement('button');
          qAck.style.cssText = 'background:none; border:none; color:#8b949e; cursor:pointer; font-size:0.72rem; padding:0 0.2rem;';
          qAck.textContent = '×';
          qAck.title = 'Stop subtle highlight';
          qAck.onclick = function(e) {
            e.stopPropagation();
            if (targetQueue && targetQueue.markLlmItemsRead) targetQueue.markLlmItemsRead(null);
          };
          quietNote.appendChild(qTxt);
          quietNote.appendChild(qAck);
          container.appendChild(quietNote);
        }

        if (targetQueue && targetQueue._lastBundleNotice && targetQueue._lastBundleNotice.text) {
          var subtleNote = document.createElement('div');
          subtleNote.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:0.4rem; font-size:0.68rem; color:#8b949e; background:rgba(255,255,255,0.03); border:1px solid #21262d; border-radius:6px; padding:0.28rem 0.55rem; margin-bottom:0.45rem; font-family:monospace;';
          var noteTxt = document.createElement('span');
          noteTxt.textContent = targetQueue._lastBundleNotice.text;
          var noteClose = document.createElement('button');
          noteClose.style.cssText = 'background:none; border:none; color:#6e7681; cursor:pointer; font-size:0.7rem; padding:0 0.15rem;';
          noteClose.textContent = '×';
          noteClose.title = 'Dismiss notice';
          noteClose.onclick = function(e) {
            e.stopPropagation();
            targetQueue._lastBundleNotice = null;
            if (targetQueue._noticeTimer) {
              clearTimeout(targetQueue._noticeTimer);
              targetQueue._noticeTimer = null;
            }
            OutboxWidgetRenderer.renderWidget(targetId);
          };
          subtleNote.appendChild(noteTxt);
          subtleNote.appendChild(noteClose);
          container.appendChild(subtleNote);
        }

        if (itemCount > 0) {
          var listContainer = document.createElement('div');
          listContainer.style.cssText = 'display:flex; flex-direction:column; gap:0.35rem; margin-top:0.4rem; width:100%;';
          queue.forEach(function(item) {
            if (item) {
              var row = OutboxWidgetRenderer.renderQueueItemRow(item);
              if (row) listContainer.appendChild(row);
            }
          });
          container.appendChild(listContainer);
        }
      } catch (err) {
        container.innerHTML = '<div style="color:#ff7b72; background:#220000; border:1px solid #ff3333; padding:10px; font-family:monospace; font-size:12px;">' +
          '<strong>Outbox Widget Exception:</strong><br>' + (err.stack || err.message || String(err)) +
          '</div>';
      }
    }
  static ensureFlashStyles() {
    if (typeof document === 'undefined') return;
    var st = document.getElementById('luno-outbox-llm-flash-style');
    if (!st) {
      st = document.createElement('style');
      st.id = 'luno-outbox-llm-flash-style';
      document.head.appendChild(st);
    }
    st.textContent = [
      '@keyframes lunoLlmItemFlash {',
      '  0%, 100% { border-color: #30363d; box-shadow: none; }',
      '  50% { border-color: #38bdf8; box-shadow: 0 0 8px rgba(56, 189, 248, 0.35); }',
      '}',
      '@keyframes lunoCopyReminderPulse {',
      '  0%, 100% { border-color: #8257e5; box-shadow: 0 2px 8px rgba(130, 87, 229, 0.25); }',
      '  50% { border-color: #38bdf8; box-shadow: 0 0 10px rgba(56, 189, 248, 0.4); }',
      '}',
      '.luno-llm-flash-item { animation: lunoLlmItemFlash 2s ease-in-out infinite !important; }',
      '.luno-copy-reminder-pulse { animation: lunoCopyReminderPulse 2s ease-in-out infinite !important; }'
    ].join('\n');
  }
}

if (typeof OutboxQueue !== 'undefined') {
  OutboxQueue.renderWidget = OutboxWidgetRenderer.renderWidget;
  OutboxQueue.renderQueueItemRow = OutboxWidgetRenderer.renderQueueItemRow;
}

globalThis.OutboxWidgetRenderer = OutboxWidgetRenderer;
if (typeof module !== "undefined" && module.exports) module.exports = OutboxWidgetRenderer;