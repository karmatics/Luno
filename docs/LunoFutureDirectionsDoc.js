/**
 * LunoFutureDirectionsDoc
 * Chapter 4 of the Luno Ecosystem Master Plan:
 * Consolidates all future engineering directions, known bugs/loose ends, and
 * technical handoff details across LunoExtension, Piano3D/Workshop, Image Slicer,
 * CAD/AccuDraw, Teleport, and Comments/LiveContact so nothing is lost across threads.
 */
class LunoFutureDirectionsDoc {
  static getMeta() {
    return {
      kicker: 'Luno Ecosystem Master Plan • Chapter 4',
      title: '🔭 Future Directions, Loose Ends & Technical Backlog',
      subtitle: 'Consolidated engineering backlog across LunoExtension, Piano3D & Workshop, Page Slicer, CAD/AccuDraw, Teleport, and Living Docs.'
    };
  }

  static manifest() {
    return [
      {
        section: 'future_extension_unification',
        partLabel: 'Direction 1 • Unified Chrome Extension',
        title: 'Consolidating Everything into LunoExtension',
        blocks: [
          { id: 'p_future_ext', type: 'p' },
          { id: 'sidebar_ext_migration', type: 'sidebar', kicker: 'Migration Checklist', title: 'Retiring QuoraToysExtension & AardvarkExtension into LunoExtension' }
        ]
      },
      {
        section: 'future_piano_workshop',
        partLabel: 'Direction 2 • Piano3D, Workshop & GLB Pipeline',
        title: '3D Geometry, Selective Mirroring, SmartPlane UX & Shell Slimming',
        blocks: [
          { id: 'p_future_piano', type: 'p' },
          { id: 'p_future_workshop', type: 'p' }
        ]
      },
      {
        section: 'future_slicer_cad_teleport',
        partLabel: 'Direction 3 • Slicer, CAD, Teleport & LiveContact',
        title: 'Image Slicer, CAD/Curves, Teleport Phase 7–9 & Infrastructure',
        blocks: [
          { id: 'p_future_slicer_cad', type: 'p' },
          { id: 'p_future_teleport_infra', type: 'p' }
        ]
      }
    ];
  }

  static p_future_ext() {
    return [
      '**Single Unified Extension (`LunoExtension/`):** `LunoExtension` is the canonical Manifest V3 extension going forward, while `QuoraToysExtension` and `AardvarkExtension` are kept on disk only as legacy reference.',
      '**What Already Works in `LunoExtension`:** `LUNO_TAB_RPC` (`listTabs`, `walkDom`, `queryElements`, `findEditables` piercing Shadow DOM, `watchMutations`, `scrapeStructure`, `scanResponsesAndHtml`, `fillTextField`), `TargetTether` (Quora, AI Studio, Gmail adapters + pin-drop), `AardvarkInlineDictation`, and `LunoExtension/scripts/stage.js` (`LunoExtensionStager`).'
    ];
  }

  static sidebar_ext_migration() {
    return [
      'Remaining LunoExtension Consolidation Steps:\n' +
      '• Port `Aardvark` DOM inspector (`Aardvark.js`, `AardvarkActions`, `AardvarkOverlay`, `AardvarkRadialMenu`, `AardvarkStyleEditor`) and `DrawingTool` + `QuoraToysInSitu` from `QuoraToysExtension/` into `LunoExtension/` (or stage from `Library/` / `QuoraToys/` via `stageMap`).\n' +
      '• Add `MinimalStudioPageSlicer.js` & `SpriteAtlasKit.js` to `LunoExtension/luno.json` `stageMap` if needed in-page.\n' +
      '• Wire a 1-tap **"Stage LunoExtension"** action in Luno (`RUN: SERVER` calling `LunoExtensionStager.stage`) before clicking Reload in `chrome://extensions`.'
    ];
  }

  static p_future_piano() {
    return [
      '**`Piano3D` & `AardvarkPlaylist` Backlog (from `Piano3D/docs/piano3d-llm-handoff.html`):**',
      '- **Repair Truncated `HologramProjector3D.js`:** Currently only 61 lines on disk; restore `_build()`, `toggle()`, `setDeployed()`, `update()`, and `dispose()`.',
      '- **Selective Programmatic Mirroring (`GlbQueryTools.js`):** Replace blanket mirror detection with explicit per-part `mirrorX` whitelist (symmetric legs, brackets, pedals) so cabinet walls and asymmetric wood grain are never unintentionally collapsed.',
      '- **90° Horizontal Note-Highway Clearance:** Add parameterized open-throat / rear-deck clearance in procedural `KeyboardCase3D` (preserving walnut look) and corridor splitting in `GlbLab3D` for imported piano GLBs.',
      '- **Walnut Wood Shader Normalization + Pre-Roll Ad Filter:** Calibrate `uWoodInvScale` across scaled GLBs vs. procedural boards; filter YouTube pre-roll ads in `Library/VideoPlayer.js` + `Synchronizer.js`; gradually replace monolithic UIs in `AardvarkPlaylist/js/ui/*` and `guessTheNoteGame` with shared `Library/PianoPerformanceKit.js` & `Piano3DAsset`.'
    ];
  }

  static p_future_workshop() {
    return [
      '**`Workshop` & `WorkshopAssets` Backlog (from `Workshop/WorkshopModularPlanDoc.js`):**',
      '- **SmartPlane Widget UX (`Library/AccuDrawManipulator.js`):** Add World vs. Object-Local coordinate mode toggle, billboarded in-scene micro-controls beside the 3D ring, draggable telemetry labels with remembered offset, and extract `attach()` inline HUD into `Library/manipulator/AccuDrawWidgetHud.js`.',
      '- **Hierarchy Tree Picking & Soft Gravity:** Intermediate default selection on composite assemblies with inline parent/child stepping (`HierarchyGroupKit`), plus `SupportSurface3D` top-up soft grounding.',
      '- **Shell Slimming:** Gradually extract remaining inline exhibit mounting & UI wrappers from `Workshop/Workshop.js` (1,609L) into `AssetCatalog` adapters and `WorkshopSidebarUI`.'
    ];
  }

  static p_future_slicer_cad() {
    return [
      '**Page / Image Slicer & Visual Studio (`QuoraToys` + `GameTheoryStory` + `AlphaChannelMagic`):**',
      '- Continue refining `QuoraToys/js/MinimalStudioPageSlicer.js` (1,624L), `MinimalStudioAtlasLab.js` (775L), and `Library/SpriteAtlasKit.js` (926L) — Dual-BG Gemini sheet generation, automated difference-matting knockout, File System Access directory saves, and `BroadcastChannel` live sprite push into explainer apps like `GameTheoryStory`.',
      '**CAD, AccuDraw & Curve Drawing (`accuCad`, `CadPlan`, `DrawingApp`, `TouchController`, `squircle`):**',
      '- Make `Library/P2PConnector.js` fail silently/non-blocking when signaling servers are unreachable; finish integrating `DrawingApp` splines (`Library/curve/*`) and `TouchController` mobile pairing.'
    ];
  }

  static p_future_teleport_infra() {
    return [
      '**Teleport Phases 7–9 (`Luno/teleport/`):** Slim `LunoTeleportAgentSrc.js` bookmarklet payload (<18 KB), upgrade `opMount` to a Trusted-Types-safe JSON DOM builder (zero `innerHTML` for AI Studio), and add virtualized/infinite-scroll DOM archiving (`trackVirtual`, `scanScroll`, `archive.get`).',
      '**Living Docs, Comments & `LiveContact`:** Deduplicate remaining `Comments/js/` copies of `CadPlan*` against `Library/`, keep refining the `Comments -> Outbox -> Selective LLM Delete` loop, and wire `LiveContact` free-tier realtime hub / GLB & asset hosting (`SupabaseCommentsAdapter`).'
    ];
  }
}

globalThis.LunoFutureDirectionsDoc = LunoFutureDirectionsDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoFutureDirectionsDoc;