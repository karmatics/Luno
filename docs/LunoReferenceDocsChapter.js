class LunoReferenceDocsComponent {
  static _selectedPath = 'docs/teleport/03-HANDOFF-AND-NEXT-POWERS.html';

  static render(el) {
      if (!el) return;
      el.innerHTML = '';

      const m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement)
        ? LunoUIComponents.makeElement
        : globalThis.makeElement;

      const choices = [
        { path: 'docs/teleport/03-HANDOFF-AND-NEXT-POWERS.html', label: '🚀 teleport/03-HANDOFF-AND-NEXT-POWERS.html (Master Teleport Dossier)' },
        { path: 'docs/teleport/00-roadmap.html', label: '🌀 teleport/00-roadmap.html (Teleport Roadmap)' },
        { path: 'docs/teleport/01-protocol-and-dsl.html', label: '📡 teleport/01-protocol-and-dsl.html (Protocol & DOM DSL)' },
        { path: 'docs/teleport/02-client-server-outbox.html', label: '🔄 teleport/02-client-server-outbox.html (Client↔Server & Outbox)' },
        { path: 'docs/LunoWorkspaceHandoff.md', label: '📄 LunoWorkspaceHandoff.md (Workspace Dossier)' },
        { path: 'docs/LunoModularizationProposal.md', label: '📄 LunoModularizationProposal.md (v3.8 Core Modularization)' },
        { path: 'docs/AiStudioRelayDocs.js', label: '🤖 AiStudioRelayDocs (AI Studio Relay Architecture)' }
      ];

      const selectEl = m('select', {
        style: {
          flex: '1 1 260px',
          background: '#0d1117',
          color: '#00f2fe',
          border: '1px solid #00f2fe',
          padding: '0.4rem 0.65rem',
          borderRadius: '6px',
          fontSize: '0.78rem',
          fontFamily: 'monospace',
          fontWeight: 'bold',
          cursor: 'pointer',
          outline: 'none'
        }
      }, ...choices.map(c => m('option', { value: c.path, selected: c.path === LunoReferenceDocsComponent._selectedPath }, c.label)));

      const bodyHost = m('div', {
        style: {
          background: '#070a13',
          border: '1px solid #1e293b',
          borderRadius: '8px',
          padding: '1rem',
          color: '#cbd5e1',
          fontSize: '0.82rem',
          lineHeight: '1.55',
          maxHeight: '560px',
          overflowY: 'auto'
        }
      }, 'Select a document above to read on demand...');

      let lastLoadedText = '';

      const loadDoc = async (docPath) => {
        LunoReferenceDocsComponent._selectedPath = docPath;
        bodyHost.innerHTML = '<div style="color:#00f2fe;font-family:monospace;">⚡ Loading ' + docPath + '...</div>';

        try {
          const res = await LunoApiClient.fetchFsRead(docPath, 'Luno');
          if (res && res.success && res.content !== undefined) {
            lastLoadedText = res.content;

            if (docPath === 'docs/AiStudioRelayDocs.js') {
              if (typeof globalThis.AiStudioRelayDocs === 'undefined') {
                try { (new Function(res.content))(); } catch (evalErr) {}
              }
              if (typeof globalThis.AiStudioRelayDocs !== 'undefined' && typeof globalThis.AiStudioRelayDocs.renderDocCard === 'function') {
                bodyHost.innerHTML = '';
                bodyHost.appendChild(globalThis.AiStudioRelayDocs.renderDocCard());
                lastLoadedText = globalThis.AiStudioRelayDocs.getOverviewSection();
                return;
              }
            }

            if (docPath.endsWith('.html')) {
              const cleanHtml = res.content.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
              const docWrap = m('div', { style: { fontFamily: 'system-ui, -apple-system, sans-serif', color: '#e2e8f0' } });
              docWrap.innerHTML = cleanHtml;
              docWrap.querySelectorAll('h1,h2,h3').forEach(h => { h.style.color = '#00f2fe'; h.style.marginTop = '0.9rem'; });
              docWrap.querySelectorAll('code').forEach(c => { c.style.background = '#0d1117'; c.style.color = '#7ee787'; c.style.padding = '1px 5px'; c.style.borderRadius = '4px'; });
              docWrap.querySelectorAll('table').forEach(t => { t.style.width = '100%'; t.style.borderCollapse = 'collapse'; t.style.fontSize = '0.78rem'; });
              docWrap.querySelectorAll('th,td').forEach(td => { td.style.border = '1px solid #30363d'; td.style.padding = '6px 8px'; td.style.textAlign = 'left'; });
              bodyHost.innerHTML = '';
              bodyHost.appendChild(docWrap);
            } else {
              bodyHost.innerHTML = '';
              bodyHost.appendChild(m('pre', {
                style: { margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#7ee787', fontFamily: 'monospace', fontSize: '0.76rem', lineHeight: '1.45' }
              }, res.content));
            }
          } else {
            bodyHost.innerHTML = '<div style="color:#ff7b72;font-family:monospace;">Unable to load: ' + ((res && res.error) || 'Not found') + '</div>';
          }
        } catch (err) {
          bodyHost.innerHTML = '<div style="color:#ff7b72;font-family:monospace;">Error: ' + err.message + '</div>';
        }
      };

      selectEl.onchange = (e) => loadDoc(e.target.value);

      const copyBtn = m('button', {
        style: { padding: '0.38rem 0.7rem', background: '#21262d', color: '#58a6ff', border: '1px solid #0088cc', borderRadius: '6px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.74rem', fontWeight: 'bold' },
        onclick: () => {
          if (lastLoadedText && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(lastLoadedText);
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Copied reference doc!', 'success', '📋');
          }
        }
      }, '📋 Copy');

      const outboxBtn = m('button', {
        style: { padding: '0.38rem 0.7rem', background: '#271052', color: '#d2a8ff', border: '1px solid #8257e5', borderRadius: '6px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.74rem', fontWeight: 'bold' },
        onclick: () => {
          if (lastLoadedText && typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
            OutboxQueue.addBundle('Ref Doc: ' + LunoReferenceDocsComponent._selectedPath, lastLoadedText, { priority: 'normal' });
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Queued reference doc to Outbox!', 'success', '📤');
          }
        }
      }, '📤 Outbox');

      const card = m('div', {
        style: { background: '#161b22', border: '1.5px solid #30363d', borderRadius: '10px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem', fontFamily: 'monospace' }
      },
        m('div', { style: { display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' } }, selectEl, copyBtn, outboxBtn),
        bodyHost
      );

      el.appendChild(card);
      loadDoc(LunoReferenceDocsComponent._selectedPath);
    }
}

class LunoReferenceDocsContent {
  static getMeta() {
    return {
      kicker: 'Archival & HTML/Markdown Reference',
      title: '7. 📂 Reference Guides & Teleport Specs',
      subtitle: 'Read Luno\'s Teleport HTML specs, Workspace Handoff, Modularization Proposal, and AI Studio Relay architecture on demand without leaving DocumentReader.'
    };
  }

  static manifest() {
    return [
      {
        section: 'ref_docs_reader',
        partLabel: 'Chapter 7 • On-Demand Reader',
        title: 'Browse Legacy Markdown, HTML Specs & AI Studio Relay Docs',
        blocks: [
          { id: 'p_ref_intro', type: 'p' },
          { id: 'comp_reference_docs', type: 'component', component: 'LunoReferenceDocsComponent' }
        ]
      }
    ];
  }

  static p_ref_intro() {
    return [
      'All standalone HTML and Markdown reference documents under Luno/docs/ remain lazy-loaded on demand so Luno\'s default bundle stays lean while every guide stays browsable inside DocumentReader.'
    ];
  }
}

globalThis.LunoReferenceDocsComponent = LunoReferenceDocsComponent;
globalThis.LunoReferenceDocsContent = LunoReferenceDocsContent;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LunoReferenceDocsComponent, LunoReferenceDocsContent };
}