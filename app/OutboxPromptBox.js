class OutboxPromptBox {
  constructor() {}

  static setupFloatingPromptDrag(card, titleBar, isCompact, savedGeo) {
    var isDragging = false;
    var startX = 0, startY = 0, origLeft = 0, origTop = 0;

    var startDrag = function(e) {
      if (e.target.tagName === 'BUTTON' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.classList.contains('luno-resize-handle')) return;
      isDragging = true;
      titleBar.style.cursor = 'grabbing';
      var evt = (e.touches && e.touches.length > 0) ? e.touches[0] : e;
      startX = evt.clientX;
      startY = evt.clientY;
      origLeft = card.offsetLeft;
      origTop = card.offsetTop;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };

    var doDrag = function(e) {
      if (!isDragging) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      var evt = (e.touches && e.touches.length > 0) ? e.touches[0] : e;
      var dx = evt.clientX - startX;
      var dy = evt.clientY - startY;

      var minLeft = 30 - card.offsetWidth;
      var maxLeft = window.innerWidth - 30;
      var minTop = 0;
      var maxTop = window.innerHeight - 30;

      var newLeft = Math.max(minLeft, Math.min(maxLeft, origLeft + dx));
      var newTop = Math.max(minTop, Math.min(maxTop, origTop + dy));
      card.style.left = newLeft + 'px';
      card.style.top = newTop + 'px';
    };

    var stopDrag = function() {
      if (!isDragging) return;
      isDragging = false;
      titleBar.style.cursor = 'grab';
      var geo = {};
      try { geo = JSON.parse(localStorage.getItem('luno_prompt_box_geo') || '{}'); } catch(e){}
      geo.top = card.offsetTop;
      geo.left = card.offsetLeft;
      try { localStorage.setItem('luno_prompt_box_geo', JSON.stringify(geo)); } catch(e){}
    };

    titleBar.addEventListener('mousedown', startDrag);
    window.addEventListener('mousemove', doDrag);
    window.addEventListener('mouseup', stopDrag);

    titleBar.addEventListener('touchstart', startDrag, { passive: false });
    window.addEventListener('touchmove', doDrag);
    window.addEventListener('touchend', stopDrag);
  }

  static promptWriteNoteModal(initialText, editingItemId, originElement) {
      if (typeof document === 'undefined') return;

      if (typeof DomBasics !== 'undefined' && DomBasics.run) {
        DomBasics.run();
      }

      var DRAFT_KEY = 'luno_prompt_draft_win_v1';
      var existing = document.getElementById('luno-floating-prompt-box');
      var savedDraft = '';
      try { savedDraft = sessionStorage.getItem(DRAFT_KEY) || ''; } catch (e) {}
      var textToLoad = initialText || savedDraft;

      var originBtn = originElement || document.getElementById('btn-write-prompt') || document.querySelector('.outbox-card');
      var originRect = originBtn ? originBtn.getBoundingClientRect() : null;

      if (existing) {
        if (existing._dictateWidget && typeof existing._dictateWidget.destroy === 'function') {
          try { existing._dictateWidget.destroy(); } catch (e) {}
        }
        existing.remove();
        existing = null;
      }

      var savedGeo = { top: 80, left: Math.max(10, (window.innerWidth - 500) / 2), width: 500, height: 380 };
      try {
        var raw = localStorage.getItem('luno_prompt_box_geo');
        if (raw) savedGeo = Object.assign(savedGeo, JSON.parse(raw));
      } catch(e){}

      var boxH = Math.max(260, savedGeo.height || 380);
      var boxW = Math.max(340, savedGeo.width || 500);
      var boxT = savedGeo.top !== undefined ? savedGeo.top : 80;
      var boxL = savedGeo.left !== undefined ? savedGeo.left : Math.max(10, (window.innerWidth - boxW) / 2);

      var card = document.createElement('div');
      card.id = 'luno-floating-prompt-box';
      card.dataset.editingItemId = editingItemId || '';
      card.style.cssText = [
        'position: fixed;',
        'top: ' + boxT + 'px;',
        'left: ' + boxL + 'px;',
        'width: ' + boxW + 'px;',
        'height: ' + boxH + 'px;',
        'min-width: 320px;',
        'min-height: 240px;',
        'background: rgba(22, 27, 34, 0.98);',
        'color: #c9d1d9;',
        'border: 2px solid #8257e5;',
        'border-radius: 12px;',
        'z-index: 9900;',
        'box-shadow: 0 12px 36px rgba(130, 87, 229, 0.4);',
        'display: flex;',
        'flex-direction: column;',
        'font-family: monospace;',
        'box-sizing: border-box;',
        'overflow: hidden;',
        'backdrop-filter: blur(10px);',
        'transform-origin: center center;'
      ].join('\n');

      var titleBar = document.createElement('div');
      titleBar.id = 'floating-prompt-header';
      titleBar.style.cssText = 'background:linear-gradient(135deg, #271052 0%, #161b22 100%); color:#d2a8ff; padding:0.5rem 0.75rem; user-select:none; font-weight:bold; font-size:0.8rem; display:flex; justify-content:space-between; align-items:center; cursor:grab; border-radius:10px 10px 0 0; flex-shrink:0; gap:0.3rem; border-bottom:1px solid #8257e566;';

      titleBar.innerHTML = [
        '<div style="display:flex; align-items:center; gap:0.35rem;"><span style="font-size:0.9rem;">✍️</span><span>' + (editingItemId ? 'Edit Prompt Note' : 'Write Prompt') + '</span></div>',
        '<div style="display:flex; gap:0.3rem; align-items:center;">',
        '  <button id="btn-close-floating-prompt" style="background:#21262d; border:1px solid #da3633; color:#ff7b72; border-radius:4px; cursor:pointer; font-weight:bold; font-size:0.75rem; padding:0.15rem 0.45rem;">✖</button>',
        '</div>'
      ].join('\n');

      var body = document.createElement('div');
      body.id = 'floating-prompt-body';
      body.style.cssText = 'padding:0.6rem; display:flex; flex-direction:column; gap:0.5rem; flex:1; overflow:hidden; box-sizing:border-box; position:relative;';

      var DictationClass = typeof DictationComposer !== 'undefined'
        ? DictationComposer
        : (typeof globalThis !== 'undefined' && globalThis.DictationComposer ? globalThis.DictationComposer
        : (typeof DictationWidget !== 'undefined' ? DictationWidget
        : (typeof globalThis !== 'undefined' ? globalThis.DictationWidget : (typeof window !== 'undefined' ? window.DictationWidget : null))));

      var dictateWidget = null;
      var fallbackInput = null;
      var usedDictation = false;

      if (DictationClass) {
        try {
          dictateWidget = new DictationClass({ compact: true, storageScope: 'luno_prompt_box' });

          if (dictateWidget.element) {
            dictateWidget.element.style.flex = '1';
            dictateWidget.element.style.minHeight = '140px';
            dictateWidget.element.style.borderRadius = '8px';
            dictateWidget.element.style.overflow = 'hidden';
            dictateWidget.element.style.border = '1px solid #8257e5';
          }

          if (textToLoad && dictateWidget.editorContent) {
            dictateWidget.editorContent.textContent = textToLoad;
          }

          var micBtn = dictateWidget.listenBtn || dictateWidget.toggleListenBtn;
          if (micBtn) {
            micBtn.addEventListener('click', function() { usedDictation = true; });
          }

          dictateWidget.subscribe(function(text) {
            if (dictateWidget.adapter?.isListening || dictateWidget.isListening) {
              usedDictation = true;
            }
            try {
              if (text && text.trim()) sessionStorage.setItem(DRAFT_KEY, text);
              else sessionStorage.removeItem(DRAFT_KEY);
            } catch(e){}
          });

          body.appendChild(dictateWidget.getElement());
          card._dictateWidget = dictateWidget;
        } catch (e) {
          dictateWidget = null;
        }
      }

      if (!dictateWidget) {
        fallbackInput = document.createElement('textarea');
        fallbackInput.id = 'floating-prompt-input';
        fallbackInput.placeholder = 'Type instructions or prompt note for LLM...';
        fallbackInput.value = textToLoad;
        fallbackInput.style.cssText = 'width:100%; flex:1; background:#0d1117; color:#7ee787; border:1px solid #8257e5; border-radius:8px; padding:0.55rem; font-family:monospace; font-size:0.82rem; outline:none; box-sizing:border-box; resize:none; font-weight:600; min-height:80px; box-shadow:inset 0 2px 6px rgba(0,0,0,0.5);';

        fallbackInput.oninput = function() {
          try { sessionStorage.setItem(DRAFT_KEY, fallbackInput.value); } catch(e){}
        };
        body.appendChild(fallbackInput);
      }

      var getPromptText = function() {
        if (dictateWidget) {
          return (dictateWidget.getText ? dictateWidget.getText() : (dictateWidget.editorContent ? dictateWidget.editorContent.textContent : '')).trim();
        }
        return fallbackInput ? fallbackInput.value.trim() : '';
      };

      var detectWasDictated = function() {
        if (usedDictation) return true;
        if (dictateWidget && dictateWidget.lattice && dictateWidget.lattice.spans) {
          for (var sp of dictateWidget.lattice.spans.values()) {
            if (sp && /^\d+:/.test(String(sp.key || ''))) return true;
          }
        }
        return false;
      };

      var btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex; gap:0.4rem; flex-shrink:0; align-items:center;';

      var btnAdd = document.createElement('button');
      btnAdd.id = 'btn-add-prompt-outbox';
      btnAdd.style.cssText = 'flex:1.4; padding:0.55rem; background:#8257e5; color:#fff; border:none; border-radius:6px; font-weight:bold; cursor:pointer; font-size:0.8rem; font-family:monospace; box-shadow:0 4px 14px rgba(130,87,229,0.4); display:flex; align-items:center; justify-content:center; gap:0.35rem;';
      btnAdd.innerHTML = '<span>📤</span><span>' + (editingItemId ? 'Save to Outbox' : 'Add to Outbox') + '</span>';

      btnAdd.onclick = function() {
        var val = getPromptText();
        var activeEditId = card.dataset.editingItemId;
        if (val) {
          var isDictated = detectWasDictated();
          var prefix = isDictated ? '🎙️ Prompt: ' : 'Prompt Note: ';
          var title = prefix + val.slice(0, 26);
          var payload = val;
          var promptOpts = {
            type: 'prompt',
            priority: 'high',
            meta: { category: 'prompt', dictated: isDictated }
          };
          var outboxCard = document.querySelector('.outbox-card');

          var commitNote = function() {
            if (activeEditId && typeof OutboxQueue !== 'undefined' && OutboxQueue.updateItem) {
              OutboxQueue.updateItem(activeEditId, title, payload, promptOpts);
            } else if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
              OutboxQueue.addBundle(title, payload, promptOpts);
            }
            if (dictateWidget) {
              dictateWidget.clearContent({ reason: 'sent' });
              dictateWidget.destroy();
            }
            card.dataset.editingItemId = '';
            try { sessionStorage.removeItem(DRAFT_KEY); } catch(e){}
            card.remove();
          };

          if (typeof LunoAnimationEngine !== 'undefined') {
            LunoAnimationEngine.flyElement(btnAdd, outboxCard, {
              label: (isDictated ? '🎙️ ' : '✍️ ') + val.slice(0, 16),
              color: '#d2a8ff',
              glowColor: 'rgba(130, 87, 229, 0.9)',
              icon: isDictated ? '🎙️' : '✍️',
              duration: 550
            });
            LunoAnimationEngine.animateDialogOut(card, outboxCard ? outboxCard.getBoundingClientRect() : null, commitNote);
          } else {
            commitNote();
          }
        }
      };

      var btnCopy = document.createElement('button');
      btnCopy.id = 'btn-copy-prompt-clipboard';
      btnCopy.title = 'Copy prompt and auto-clear after countdown (tap again to keep)';
      btnCopy.style.cssText = 'flex:1.1; padding:0.55rem; background:#161b22; color:#58a6ff; border:1px solid #0088cc; border-radius:6px; font-weight:bold; cursor:pointer; font-size:0.8rem; font-family:monospace; display:flex; align-items:center; justify-content:center; gap:0.35rem;';
      btnCopy.innerHTML = '<span>📋</span><span>Copy</span>';

      btnCopy.onclick = function() {
        if (dictateWidget && dictateWidget.surface && typeof dictateWidget.surface.startCopyClearCountdown === 'function') {
          var curText = getPromptText();
          if (!curText && !dictateWidget.surface._copyClearState) {
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Prompt is empty!', 'info');
            return;
          }
          dictateWidget.surface.startCopyClearCountdown(btnCopy, {
            delayMs: 3200,
            countingHtml: '<span>✓</span><span>Copied · Keep</span>',
            keptHtml: '<span>✓</span><span>Kept!</span>',
            getText: function() { return getPromptText(); },
            onCopied: function() {
              if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
                ClientApp.showToast('Copied! Auto-clearing — tap Copy to keep', 'success', '📋');
              }
            },
            onClear: function() {
              usedDictation = false;
              dictateWidget.clearContent({ skipHistory: true });
              try { sessionStorage.removeItem(DRAFT_KEY); } catch(e){}
            }
          });
          return;
        }
        var val = getPromptText();
        if (!val) {
          if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Prompt is empty!', 'info');
          return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val);
        }
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Copied prompt note to clipboard!', 'success', '📋');
        }
        btnCopy.innerHTML = '<span>✓</span><span>Copied!</span>';
        setTimeout(function() {
          btnCopy.innerHTML = '<span>📋</span><span>Copy</span>';
        }, 1500);
      };

      var btnClear = document.createElement('button');
      btnClear.id = 'btn-clear-prompt-draft';
      btnClear.style.cssText = 'flex:0.9; padding:0.55rem; background:#21262d; color:#ff7b72; border:1px solid #da3633; border-radius:6px; font-weight:bold; cursor:pointer; font-size:0.75rem; font-family:monospace; display:flex; align-items:center; justify-content:center; gap:0.25rem;';
      btnClear.innerHTML = '<span>🧹</span><span>Clear</span>';
      btnClear.onclick = function() {
        usedDictation = false;
        if (dictateWidget) {
          dictateWidget.clearContent({ reason: 'cleared' });
        }
        if (fallbackInput) {
          fallbackInput.value = '';
        }
        try { sessionStorage.removeItem(DRAFT_KEY); } catch(e){}
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Cleared prompt (click Bring back to restore)', 'info', '🧹');
        }
      };

      var btnHide = document.createElement('button');
      btnHide.style.cssText = 'flex:0.7; padding:0.55rem; background:#21262d; color:#c9d1d9; border:1px solid #30363d; border-radius:6px; cursor:pointer; font-size:0.75rem; font-family:monospace;';
      btnHide.textContent = 'Hide';
      btnHide.onclick = function() {
        if (dictateWidget) {
          dictateWidget.stopListening();
          dictateWidget.destroy();
        }
        if (typeof LunoAnimationEngine !== 'undefined') {
          LunoAnimationEngine.animateDialogOut(card, originRect, function() { card.remove(); });
        } else {
          card.remove();
        }
      };

      btnRow.appendChild(btnAdd);
      btnRow.appendChild(btnCopy);
      btnRow.appendChild(btnClear);
      btnRow.appendChild(btnHide);

      body.appendChild(btnRow);
      card.appendChild(titleBar);
      card.appendChild(body);
      document.body.appendChild(card);

      document.getElementById('btn-close-floating-prompt').onclick = function() {
        if (dictateWidget) {
          dictateWidget.stopListening();
          dictateWidget.destroy();
        }
        if (typeof LunoAnimationEngine !== 'undefined') {
          LunoAnimationEngine.animateDialogOut(card, originRect, function() { card.remove(); });
        } else {
          card.remove();
        }
      };

      OutboxPromptBox.setupFloatingPromptDrag(card, titleBar, false, savedGeo);
      if (typeof LunoAnimationEngine !== 'undefined') {
        LunoAnimationEngine.animateDialogIn(card, originRect);
      }

      setTimeout(function() {
        if (dictateWidget && dictateWidget.editorContent) {
          dictateWidget.editorContent.focus();
        } else if (fallbackInput) {
          fallbackInput.focus();
        }
      }, 120);
    }
}

globalThis.OutboxPromptBox = OutboxPromptBox;
if (typeof module !== 'undefined' && module.exports) module.exports = OutboxPromptBox;