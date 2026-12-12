/**
 * LunoUnifiedDocsPlan
 * Living unification roadmap & temporary technical file inventory for completing
 * Luno's alignment with the shared Library/DocumentReader + Comments + PartialDocumentEngine stack.
 * Formatted natively for DocumentReader (getMeta / manifest / static block methods)
 * with a mountUI() fallback renderer. Prune Part 2 once unification tasks are complete.
 */
class LunoUnifiedDocsPlan {
  static getMeta() {
    return {
      kicker: 'Luno Core Documentation Unification',
      title: '6. 📚 Unified Docs Plan & Verified File Map',
      subtitle: 'Status, remaining integration tasks, and verified workspace file map for unifying all Luno docs on the shared DocumentReader, Comments, and PartialDocumentEngine system.'
    };
  }

  static manifest() {
    return [
      {
        section: 'unified_status_and_concept',
        partLabel: 'Chapter 6 • Concept & Current State',
        title: 'Shared Living Docs Standard & What Is Already Wired',
        blocks: [
          { id: 'p_concept_overview', type: 'p' },
          { id: 'p_already_wired', type: 'p' },
          { id: 'sidebar_remaining_gaps', type: 'sidebar', kicker: 'Next Engineering Steps', title: 'Remaining Gaps to Complete Full Unification' }
        ]
      },
      {
        section: 'temporary_file_inventory',
        partLabel: 'Chapter 6 • Temporary Technical Reference',
        title: 'Verified Workspace File Inventory (Prune After Migration)',
        blocks: [
          { id: 'p_temp_notice', type: 'p' },
          { id: 'sidebar_library_core', type: 'sidebar', kicker: 'Library/ Core Engine', title: 'Shared Reader, Comments, Partial & Editor Modules' },
          { id: 'sidebar_comments_runtime', type: 'sidebar', kicker: 'Comments/ Runtime', title: 'Inline Comment Threading & Storage Modules' },
          { id: 'sidebar_portal_and_reference', type: 'sidebar', kicker: 'Portal/ & HomeSetup/', title: 'Composer Layer & Reference Consumer' },
          { id: 'sidebar_luno_targets', type: 'sidebar', kicker: 'Luno/ Target Files', title: 'Luno Documentation Files & Legacy Docs to Consolidate' }
        ]
      },
      {
        section: 'ecosystem_parity_list',
        partLabel: 'Chapter 6 • Ecosystem Parity',
        title: 'Sibling Projects Using This Standard',
        blocks: [
          { id: 'sidebar_doc_consumers', type: 'sidebar', kicker: '20 Verified Consumers', title: 'Projects Sharing DocumentReader / universalComments' }
        ]
      }
    ];
  }

  static p_concept_overview() {
    return [
      'Across LunoProjects, 20 sibling applications share one Living Documentation Engine centered in Library/ and Comments/: structured multi-chapter content classes (getMeta, manifest, static block methods), DocumentReader + SidePanel TOC navigation, hover-anywhere inline Comments (UniversalCommentsOverlay), double-click in-situ editing (CadPlanDocumentEditor), element inspection (CadPlanAardvark + CadPlanItemNotes), and 4-level partial composition (PartialDocumentEngine).',
      'Bringing this system completely into Luno ensures that Luno\'s own guides, protocol specs, and handoff notes are written, commented on, edited, exported, and partially composed in the exact same way as every other project in the workspace.'
    ];
  }

  static p_already_wired() {
      return [
        'Completed in Luno & Shared Libraries: (1) Luno/docs/LunoDocs.js uses native embedded: true DocumentReader mode (scoped toolbar, progress track, theme classes, SidePanel safe-area offsets, and full teardown on tab switch); (2) Luno/docs/LunoDocChapters.js + LunoEcosystemCleanupDoc.js + LunoUnifiedDocsPlan.js + LunoReferenceDocsChapter.js expose all 8 chapters (Teleport Hub, DSL/Outbox, Protocol, Tools, Architecture + Lego Cleanup, Next-Thread Handoff, Unified Docs Plan, and On-Demand Reference Guides); (3) Library/CadPlanDocumentEditor.js & CadPlanItemNotes.js resolve Luno chapter/component edits to exact Luno/docs/*.js paths; and (4) Portal/js/PortalContentExtractor.js indexes all 8 Luno Living Docs chapters inside Portal\'s Partial Document Composer.',
        'Interactive Luno utilities (LunoTeleportDocsTab, LunoPromptInstructions, LunoDocsWidgets, LunoMetricsAnalyzer, LunoRuntimeStringifier, LunoEcosystemCleanupDoc, LunoReferenceDocsComponent) mount inside DocumentReader as embedded components.'
      ];
    }

  static sidebar_remaining_gaps() {
      return [
        'Remaining Verification & Polish (Erase Technical File List Below Once Verified):\n' +
        '1. Live Browser Verification: Refresh Luno, open 📖 Docs, step through Chapters 0–7, toggle ☰ Chapters sidebar, test ✎ Edit double-click + hover 💬 inline comments + 🧩 +Partial pills, and verify Portal Partial Builder lists Luno chapters.\n' +
        '2. Prune Temporary Inventory: Once live browser verification passes, remove or condense Part 2 (the temporary workspace file inventory) from LunoUnifiedDocsPlan.js.'
      ];
    }
  static p_temp_notice() {
    return [
      'Temporary Technical Reference (Verified against env.webRootDir): This file map captures the exact paths and line counts needed for completing the remaining unification tasks without scanning unrelated 3D or test-harness code. Condense or remove this inventory once all tasks above are finished.'
    ];
  }

  static sidebar_library_core() {
    return [
      'Shared Documentation, Comments & Editing Core (Library/):\n' +
      '• Library/LunoLoader.js (498L) — manifest loader + ensureCommentsLoaded() + ensurePartialEngineLoaded() + universalComments\n' +
      '• Library/DocumentReader.js (3,815L) — core multi-chapter reader, inline comment slots, Comments Hub, Markdown export\n' +
      '• Library/SidePanel.js (235L) — collapsible chapter/outline sidebar\n' +
      '• Library/UniversalCommentsOverlay.js (304L) — hover-anywhere inline comments on any element\n' +
      '• Library/PartialDocumentEngine.js (352L) — 4-level partial doc composition (Project -> Chapter -> Section -> Block)\n' +
      '• Library/CadPlanDocumentEditor.js (419L) — in-situ double-click editor & surgical patch generator\n' +
      '• Library/CadPlanItemNotes.js (1,147L) — element locators, directives & prompt compiler\n' +
      '• Library/CadPlanAardvark.js (754L) — hover/touch element inspector\n' +
      '• Library/CadPlanDataRegistry.js (97L) — DOM block/section/page context lookup\n' +
      '• Library/SupabaseCommentsAdapter.js (209L) — Supabase / localStorage comment adapter\n' +
      '• Library/DomBasics.js (73L) & Library/UITools.js (850L) — DOM helpers & floating dialogs'
    ];
  }

  static sidebar_comments_runtime() {
    return [
      'Inline Comments Runtime (Comments/ — excluding TestHarness & duplicate CadPlan* copies):\n' +
      '• Comments/luno.json (67L)\n' +
      '• Comments/js/Comments.js (903L)\n' +
      '• Comments/js/CommentThreadView.js (564L)\n' +
      '• Comments/js/CommentNode.js (504L)\n' +
      '• Comments/js/MockServerAPI.js (605L)\n' +
      '• Comments/js/ServerAPI.js (256L)\n' +
      '• Comments/js/CommentToolbar.js (127L)\n' +
      '• Comments/js/UserManager.js (164L)'
    ];
  }

  static sidebar_portal_and_reference() {
    return [
      'Reference Consumer & Portal Composer Layer:\n' +
      '• HomeSetup/luno.json, HomeSetup/HomeSetup.js, HomeSetup/js/HomeTopologyContent.js — reference DocumentReader + SidePanel + CadPlanAardvark app\n' +
      '• Portal/luno.json (102L), Portal/js/PortalContentExtractor.js (484L), Portal/js/PortalPromptBuilder.js (524L), Portal/js/PortalSummaryEngine.js (197L) — cross-project doc/prompt composer'
    ];
  }

  static sidebar_luno_targets() {
    return [
      'Luno Documentation Files (Luno/):\n' +
      '• Luno/luno.json & Luno/app/LunoSpaDock.js\n' +
      '• Luno/docs/LunoDocs.js (264L), Luno/docs/LunoDocChapters.js, Luno/docs/LunoUnifiedDocsPlan.js\n' +
      '• Luno/docs/LunoTeleportDocsTab.js (475L), Luno/docs/LunoDocsWidgets.js (144L), Luno/docs/LunoMetricsAnalyzer.js (341L)\n' +
      '• Luno/docs/LunoEcosystemCleanupDoc.js (94L), Luno/docs/AiStudioRelayDocs.js (146L)\n' +
      '• Luno/docs/LunoWorkspaceHandoff.md (155L), Luno/docs/LunoModularizationProposal.md (38L)\n' +
      '• Luno/docs/teleport/00-roadmap.html (72L), 01-protocol-and-dsl.html (135L), 02-client-server-outbox.html (88L), 03-HANDOFF-AND-NEXT-POWERS.html'
    ];
  }

  static sidebar_doc_consumers() {
    return [
      '20 Sibling Projects Currently Using DocumentReader / universalComments:\n' +
      'CadPlan, Comments, Community, DictationExperiment, DictationLab, EconomicsOfAutomation, ExplainCalculus, GameTheoryStory, HomeSetup, JobsAndAI, Library, Opus, Portal, QuoraToys, TouchController, ValuationOfAccudraw, Voting, Workshop, accudraw, situation'
    ];
  }

  static mountUI(container) {
    if (!container) return;
    container.innerHTML = '';
    const m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement)
      ? LunoUIComponents.makeElement
      : (tag, attrs, ...children) => {
          const el = document.createElement(tag || 'div');
          if (attrs && typeof attrs === 'object') {
            for (const [k, v] of Object.entries(attrs)) {
              if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
              else el[k] = v;
            }
          }
          children.flat().forEach(c => {
            if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
          });
          return el;
        };

    const meta = LunoUnifiedDocsPlan.getMeta();
    const wrap = m('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '0.85rem', fontFamily: 'monospace' }
    },
      m('div', {
        style: { background: '#161b22', border: '1px solid #00f2fe', borderRadius: '8px', padding: '0.9rem 1rem' }
      },
        m('div', { style: { fontSize: '0.7rem', color: '#00f2fe', textTransform: 'uppercase', fontWeight: 'bold' } }, meta.kicker),
        m('h2', { style: { color: '#f0f6fc', margin: '0.25rem 0', fontSize: '1.05rem' } }, meta.title),
        m('p', { style: { color: '#94a3b8', margin: 0, fontSize: '0.78rem', lineHeight: '1.45' } }, meta.subtitle)
      )
    );

    for (const sec of LunoUnifiedDocsPlan.manifest()) {
      const card = m('div', {
        style: { background: '#161b22', border: '1px solid #30363d', borderLeft: '4px solid #38bdf8', borderRadius: '8px', padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }
      },
        m('div', { style: { fontSize: '0.68rem', color: '#8b949e', textTransform: 'uppercase' } }, sec.partLabel),
        m('h3', { style: { color: '#38bdf8', margin: 0, fontSize: '0.95rem' } }, sec.title)
      );

      for (const blk of sec.blocks) {
        const fn = LunoUnifiedDocsPlan[blk.id];
        if (typeof fn !== 'function') continue;
        const lines = fn();
        if (blk.type === 'sidebar') {
          card.appendChild(m('div', {
            style: { background: '#0d1117', border: '1px solid #21262d', borderLeft: '3px solid #d2a8ff', borderRadius: '6px', padding: '0.65rem 0.8rem' }
          },
            m('div', { style: { color: '#d2a8ff', fontWeight: 'bold', fontSize: '0.76rem', marginBottom: '0.35rem' } }, `${blk.kicker}: ${blk.title}`),
            m('pre', { style: { margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#cbd5e1', fontSize: '0.74rem', lineHeight: '1.45', fontFamily: 'monospace' } }, lines.join('\n'))
          ));
        } else {
          for (const p of lines) {
            card.appendChild(m('p', { style: { margin: 0, color: '#c9d1d9', fontSize: '0.78rem', lineHeight: '1.5' } }, p));
          }
        }
      }
      wrap.appendChild(card);
    }

    container.appendChild(wrap);
  }
}

globalThis.LunoUnifiedDocsPlan = LunoUnifiedDocsPlan;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoUnifiedDocsPlan;