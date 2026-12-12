/**
 * LunoModularUiAndSubdivisionDoc
 * Chapter 3 of the Luno Ecosystem Master Plan:
 * Maps Luno's UI widgets for Modular Lego UI reorganization, documents Luno's
 * context subdivisions (visibilitySets) and per-pillar thread handoffs, and
 * provides live RUN: CLIENT runbooks for Extensions, GLB Lab, and Comments.
 */
class LunoModularUiAndSubdivisionDoc {
  static getMeta() {
    return {
      kicker: 'Luno Ecosystem Master Plan • Chapter 3',
      title: '🧱 Modular Lego UI, Subdivisions & Runbooks',
      subtitle: 'De-duplicating Luno’s interface into single-source Lego widgets, subdividing Luno context for focused threads, and exact RUN: CLIENT recipes for Web Pages, GLBs, and Comments.'
    };
  }

  static manifest() {
    return [
      {
        section: 'lego_ui_inventory',
        partLabel: 'Part 1 • UI Reorganization',
        title: 'Luno Widget Inventory & Single-Source Lego Architecture',
        blocks: [
          { id: 'p_lego_problem', type: 'p' },
          { id: 'p_lego_widget_map', type: 'p' },
          { id: 'sidebar_lego_presets', type: 'sidebar', kicker: 'Incremental UX Plan', title: 'Workspace Presets + Toggleable / Drag-and-Drop Lego Dock' }
        ]
      },
      {
        section: 'luno_subdivisions',
        partLabel: 'Part 2 • Context Engineering',
        title: 'Luno Subdivisions & Per-Pillar Fresh-Thread Slices',
        blocks: [
          { id: 'p_luno_slices', type: 'p' },
          { id: 'p_pillar_handoffs', type: 'p' }
        ]
      },
      {
        section: 'live_runbooks',
        partLabel: 'Part 3 • LLM Client Runbooks',
        title: 'Driving Web Pages, GLBs & Comments Directly from Luno',
        blocks: [
          { id: 'p_runbook_ext_and_tp', type: 'p' },
          { id: 'p_runbook_glb_and_comments', type: 'p' }
        ]
      }
    ];
  }

  static p_lego_problem() {
    return [
      '**The Core UI Principle:** Never build duplicate buttons or controls in two places. Every capability in Luno (and across sibling apps) should be constructed **once** as a self-contained widget factory (`render(container, opts)` + `destroy()`), registered in a central **Widget Registry**, and mounted wherever a workspace layout or user-customized dock wants it.',
      '**How We Roll It Out Incrementally:** Start by mapping Luno\'s existing cards and controls into clean Lego blocks, then introduce a lightweight layout/preset switcher (e.g., *Minimal Paster*, *Docs Author*, *3D / GLB Lab*, *Full Cockpit*) backed by `localStorage` — before adding drag-and-drop dock arrangement.'
    ];
  }

  static p_lego_widget_map() {
    return [
      '**Mapped Luno Core Lego Widgets:**',
      '1. **`nav.header` (`LunoSpaHeaderNav`):** Logo, Target Project selector, Split Open (`New Tab` / `In-Page`), View Tabs (`Home`, `Projects`, `Files`, `Docs`), Host selector, `Git Sync`, and `Settings` gear.',
      '2. **`hero.outbox` (`OutboxCard` + `OutboxWidgetRenderer`):** Bundle Code, Write Prompt (with `DictationComposer`), Copy to Clipboard, and live item queue.',
      '3. **`hero.inbox` (`InboxCard` + `ClientAppPaster`):** 1-tap Paste from Chatbot, micro-approval metrics, countdown buffer, and diff inspection.',
      '4. **`panel.starter` (`StarterPanel`):** Quick-launch cards (`New Project`, `Projects Hub`, `All Repos .ZIP`, `GLB Lab`, `Luno Core`).',
      '5. **`drawer.telemetry` (`LunoPlaybackLogger`):** Collapsible boot/patch/error stream with 1-tap Outbox export.',
      '6. **`card.feedback` (`OutputFeedbackCard`):** Colorized diff pills, Auto-Outbox mode cycler (`smart` / `errors-only` / `manual`), and raw execution transcript.',
      '7. **`deck.git` (`ClientAppUI.renderGitDeck`):** Current-project checkpoint/deploy/pull + workspace-wide fleet sync.',
      '8. **`drawer.dev` (`DevDrawer`):** Direct payload textarea & apply button.',
      '9. **SPA Views & Modals:** `ProjectsHub` (`LunoProjectTemplates`), `Files` (`DiskBrowser`), `Docs` (`LunoDocs` + `DocumentReader`), `GlbLab` (`Library/LunoGlbLab`), `ThemeSettings` (`LunoThemeEngine`), `Timeline` (`LunoTimelineDialog`), and `TeleportHub` (`LunoTeleportDocsTab`).'
    ];
  }

  static sidebar_lego_presets() {
    return [
      'Proposed Lego Layout Presets & Dock Model:\n' +
      '• **Minimal Paster:** Only `nav.header`, `hero.outbox`, `hero.inbox`, and `card.feedback` (zero distraction on phones or quick edits).\n' +
      '• **Docs Author:** `nav.header` + `Docs` (`DocumentReader`) + pinned mini `Outbox/Inbox` strip + `Comments Hub`.\n' +
      '• **3D / Extension Lab:** `nav.header` + `Outbox/Inbox` + `GlbLab` / `Teleport` / `Extension` dock.\n' +
      '• **Full Cockpit (Current Default):** All cards visible.\n' +
      '• **User & LLM Customization:** Stored as an ordered widget ID array in `localStorage`; users can toggle/reorder widgets or tell the LLM inside Luno what layout they want.'
    ];
  }

  static p_luno_slices() {
    return [
      '**`Luno/luno.json` Visibility Sets (Pick in Outbox → Bundle Code):**',
      '- **`Full`:** All Luno files (~93 files) when doing broad Luno-wide engineering.',
      '- **`core` / `core-light`:** Pasting, AST patching, Outbox/Inbox, and UI core.',
      '- **`ui-themes`:** `ClientAppUI`, `LunoThemeEngine`, `LunoCssChunks`, `LunoAnimationEngine` (ideal for the Modular Lego UI work!).',
      '- **`outbox-inbox` / `pull-engine`:** Outbox queue, prompt composer, `LunoPromptInstructions`, `LunoContextExtractor`, and `ClientAppPaster`.',
      '- **`storage-deploy`:** `LunoFileSystem`, `LunoApiClient`, `LunoDeployEngine`, `LunoProjectTemplates`, `LunoCheckpointView`.',
      '- **`teleport`:** `LunoTeleportHost`, `LunoTeleportAgentSrc`, `LunoTeleportDocsTab`, and Teleport HTML specs.',
      '- **`cleanup-docs`:** Lean documentation-only bundle (`LunoCleanupPlanDoc`, `LunoPillarCatalogDoc`, `LunoModularUiAndSubdivisionDoc`, `LunoDocs`, and Handoff).'
    ];
  }

  static p_pillar_handoffs() {
    return [
      '**Targeted Thread Handoffs for Active Ecosystem Pillars:**',
      '- **Thread 1 — Unified `LunoExtension` + Dictation:** Target `LunoExtension` (plus `Luno/teleport` + `QuoraToysExtension/features/Aardvark*` & `DrawingTool` when migrating them in). Use `node LunoExtension/scripts/stage.js` (or a Luno `RUN: SERVER` stage button) before clicking Reload in `chrome://extensions`. Retire `QuoraToysExtension` and `AardvarkExtension` once migrated.',
      '- **Thread 2 — `Piano3D` & `Workshop`:** Target `Piano3D` (`glb-and-3d-geometry` or `playalong-and-ui`) or `Workshop` (`workshop-light` / `workshop-accudraw-debug`). Reference `Piano3D/docs/piano3d-llm-handoff.html` & `Workshop/WorkshopModularPlanDoc.js`.',
      '- **Thread 3 — Page / Image Slicer:** Target `QuoraToys` (focus on `MinimalStudioPageSlicer.js`, `MinimalStudioAtlasLab.js`, `Library/SpriteAtlasKit.js`) and `GameTheoryStory` (`AssetAtlas.js`).',
      '- **Thread 4 — CAD, AccuDraw & Curves:** Target `accuCad` (`slices-core` / `drawing-smartline`), `CadPlan` (`lean-architecture`), or `DrawingApp` + `Library/curve/*`.'
    ];
  }

  static p_runbook_ext_and_tp() {
    return [
      '**Driving Web Pages from Luno (`RUN: CLIENT`):**',
      '- **Via `LunoExtension` (`luno.ext`):** List open tabs with `await luno.ext("listTabs")`; scrape a site with `await luno.ext("scrapeStructure", {}, { urlMatch: "quora.com" })`; find shadow-DOM editors with `await luno.ext("findEditables", {}, { urlMatch: "aistudio" })`; walk DOM with `await luno.ext("walkDom", { selector: "main", maxDepth: 4 }, { urlMatch: "..." })`; or scan AI turns with `await luno.ext("scanResponsesAndHtml", {}, { urlMatch: "aistudio" })`.',
      '- **Via Bookmarklet (`luno.tp`):** When an extension isn\'t installed (e.g., mobile browser), click `🌙 Luno Link` and drive `await luno.tp.run({ op: "outline" })` or `await luno.tp.query(...)`.'
    ];
  }

  static p_runbook_glb_and_comments() {
    return [
      '**Driving GLB Inspection from Luno (`RUN: CLIENT`):**',
      '- Call `const { lab, summary } = await luno.glb("assets/models/guitar.glb");` to lazy-load `LunoGlbLab` + `GlbQueryTools` + `GlbLab3D`, load the `.glb`, and return `summary()` (compact mesh/material/bounds JSON) straight back to Outbox via `luno.outbox(...)`.',
      '- You can also run `lab.autoDetectParts()`, `lab.isolateRecord(rec)`, `lab.setRecordColor(rec, "#00f2fe")`, or `lab.splitSelectedByIslands()` interactively.',
      '**Integrating Document Comments & Selective Delete:**',
      '- Open **Docs → 💬 Comments Hub**, select threads, and click **📤 Send to Outbox**.',
      '- Each comment includes `[commentId=... | threadId=...]`. When pasting an LLM response back into Luno, any `<!-- DELETE_COMMENTS: id1, id2 -->` or `<!-- RESOLVE_THREADS: t1 -->` directive deletes/resolves only those specific addressed comments while leaving unaddressed comments active.'
    ];
  }
}

globalThis.LunoModularUiAndSubdivisionDoc = LunoModularUiAndSubdivisionDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoModularUiAndSubdivisionDoc;