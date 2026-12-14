/**
 * LunoPillarCatalogDoc
 * Detailed subsystem specifications, extension staging topology, 3D/Piano/Workshop
 * component architecture, Image Slicer, CAD/AccuDraw, and Luno meta-tool workflows.
 */
class LunoPillarCatalogDoc {
  static getMeta() {
    return {
      kicker: 'Luno Ecosystem Master Plan • Chapter 2',
      title: '🧩 Subsystem Pillars, Extensions & Cleanup Specs',
      subtitle: 'Deep-dive architecture & cleanup plans for Extensions/Dictation, Workshop/Piano3D, Page & Image Slicer, CAD/AccuDraw, and Luno Core Meta-Tools.'
    };
  }

  static manifest() {
    return [
      {
        section: 'pillar_extensions_dictation',
        partLabel: 'Pillar 1 • Browser Integration & Voice',
        title: 'Chrome Extensions & State-of-the-Art Dictation',
        blocks: [
          { id: 'p_ext_topology', type: 'p' },
          { id: 'sidebar_ext_staging', type: 'sidebar', kicker: 'Build / Unpack Pipeline', title: 'Natural-Layout Source vs. Temporary Staged Vendor Files' }
        ]
      },
      {
        section: 'pillar_workshop_piano',
        partLabel: 'Pillar 2 • 3D Component Testbed & Music',
        title: '3D Workshop Environment & Refactored Three.js Piano',
        blocks: [
          { id: 'p_workshop_piano', type: 'p' },
          { id: 'sidebar_workshop_slices', type: 'sidebar', kicker: 'Lean Context Slices', title: 'Existing Workshop, WorkshopAssets & Piano3D Visibility Sets' }
        ]
      },
      {
        section: 'pillar_slicer_quora',
        partLabel: 'Pillar 3 • Image Processing & Explainers',
        title: 'Page / Image Slicer, Dual-BG Atlas Lab & QuoraToys',
        blocks: [
          { id: 'p_slicer_quora', type: 'p' }
        ]
      },
      {
        section: 'pillar_cad_curves',
        partLabel: 'Pillar 4 • Precision Geometry',
        title: 'AccuDraw CAD Engine, Curve Drawing & Manipulators',
        blocks: [
          { id: 'p_cad_curves', type: 'p' }
        ]
      },
      {
        section: 'pillar_luno_meta',
        partLabel: 'Pillar 5 • Luno Cockpit Upgrades',
        title: 'Comments -> LLM Delete Loop, GLB Scraper & Web-Page Bridge',
        blocks: [
          { id: 'p_luno_meta_tools', type: 'p' },
          { id: 'sidebar_lego_ui_challenge', type: 'sidebar', kicker: 'Next Architecture Spec', title: 'Modular Lego UI & Avoiding Button Duplication' }
        ]
      }
    ];
  }

  static p_ext_topology() {
    return [
      '**Three Extension Folders Discovered in Workspace:**',
      '- **`LunoExtension/` (26 total files including staged `vendor/` copies):** Unified Manifest V3 extension (`Luno Dictation & Power Tools`) containing `features/AardvarkInlineDictation.js`, `features/TargetTether.js`, `features/SiteBridge.js`, `content/DictationFieldBadge.js`, `background.js` (`LUNO_TAB_RPC`), and `scripts/stage.js`.',
      '- **`QuoraToysExtension/` (27 files):** Swiss Army knife extension (`QuoraToys & Power Tools`) bundling `QuoraToysInSitu`, `QuoraBridge`, `LunoTeleportAgentSrc`, `Aardvark` (`AardvarkOverlay`, `AardvarkActions`, `AardvarkStyleEditor`, `AardvarkRadialMenu`), `DrawingTool` + `CurveFitter`, and `AardvarkDictation`.',
      '- **`AardvarkExtension/` (66 total files):** Older legacy extension (`v1.1.1`) carrying `BookMarksOrganizer`, `YouTubeContent.js`, `PlayerBridge.js`, `YoloTargetAgent.js`, `LlmHelper.js`, plus older copies of Aardvark, DrawingTool, and Dictation.',
      '**Dictation Core:** Lives canonically in `Library/` (`DictationLattice.js`, `DictationPolicy.js`, `DictationVoiceEditor.js`, `DictationEngineAdapter.js`, `LatticeOverlaySvg.js`, `LatticeSurface.js`, `DictationTimelineDrawer.js`, `DictationComposer.js`, `DictationWidget.js`), exercised by `DictationLab/` and `DictationExperiment/`.'
    ];
  }

  static sidebar_ext_staging() {
    return [
      'Why Duplicate Vendor Files Exist Inside Extensions:\n' +
      '• Chrome extensions cannot import sibling `/Library/...` or `/QuoraToys/...` URLs directly when loaded unpacked.\n' +
      '• `LunoExtension/scripts/stage.js` copies canonical files from `Library/`, `QuoraToys/`, and `Luno/teleport/` into `LunoExtension/vendor/` (temporary duplicates for Load Unpacked).\n' +
      '• Goal: Keep source editing in natural `Library/` / `QuoraToys/` / `Luno/` files, hit 1-tap Stage/Build before clicking Reload in `chrome://extensions`, and merge any missing `QuoraToysExtension` / `AardvarkExtension` capabilities into the unified extension.'
    ];
  }

  static p_workshop_piano() {
    return [
      '**`Workshop/` + `WorkshopAssets/` (3D Component Environment):** `Workshop` is the Cyberpunk Workshop room shell (`CyberpunkWorkshop.js`, `WorkshopRoomLayout.js`, `WorkshopRaycaster.js`, `WorkshopSidebarUI.js`, `WorkshopDocs.js`) where standalone dual-mode 3D apps and `WorkshopAssets` props drop into a shared lit environment (`ThreeJSLoader` + `SceneObjectInteractor` + `AccuDrawManipulator` + `SupportSurface3D`).',
      '**`Piano3D/` & `AardvarkPlaylist/` (Refactored Three.js Piano):** `Piano3D` decouples the 3D Wurlitzer/keyboard (`KeyboardCase3D`, `FallingNotes3D`, `PianoEffects3D`, `HologramProjector3D`, `GlowTunesBridge`, `GlbLab3D`, `GlbQueryTools`) while sharing `KeyGeometry`/`KeyVisuals` from `AardvarkPlaylist/piano3d/` and `Library/PianoPerformanceKit.js` + `Library/sound_engines/*`.',
      '**Cleanup & Docs Goal:** Document & elevate `Piano3D` + `Workshop` integration (including its internal docs/handoff) and finish extracting remaining inline exhibit wiring out of `Workshop.js`.'
    ];
  }

  static sidebar_workshop_slices() {
    return [
      'Already-Configured Lean Slices:\n' +
      '• `Workshop`: `workshop-light`, `workshop-accudraw-debug`, `workshop-exhibits-integration`.\n' +
      '• `WorkshopAssets`: `assets-integration-light`, `assets-props-and-luxo`, `assets-midi-and-audio`.\n' +
      '• `Piano3D`: `piano-asset-lean`, `glb-and-3d-geometry`, `playalong-and-ui`.'
    ];
  }

  static p_slicer_quora() {
      return [
        '**Unified 2D Visuals, Sprite-Atlas & Shared Asset Registry (`LunoAssets` + `LunoSpriteAtlas` + `SpriteSheetStudio`):**',
        '- **`Library/LunoAssets.js` (`Luno_Assets_DB` + `BroadcastChannel("luno_assets_v1")`):** Shared cross-app asset bus (`saveAsset`, `getAsset`, `listAssets`, `saveSheet`, `getSheet`, `onChange`) linking 2D sprite sheets, sliced decals, 3D `.glb` props, CAD sketches, and transparent WebGL snapshots.',
        '- **`Library/LunoSpriteAtlas.js` & `Library/SpriteSheetStudio.js`:** Runtime sprite atlas (`registerManifest`, `iconHtml` SVG blueprint fallbacks, `getCellDataUrl`, `getCellCanvas` for direct `THREE.CanvasTexture` binding, and `ReconGrid` with `data-luno-recon-overlay="2d"`, `z-index: 22`, `pointer-events: none`).',
        '- **`Library/SpriteAtlasKit.js` & `QuoraToys/`:** Flexible shelf-packed Dual-BG Gemini matte knockout & page slicing (`MinimalStudioPageSlicer.js`, `MinimalStudioAtlasLab.js`), powering `GameTheoryStory`, `QuoraToys`, and `AlphaChannelMagic`.'
      ];
    }

  static p_cad_curves() {
      return [
        '**AccuDraw, SmartLine & Standardized Lazy Loading (`LunoLoader.loadSlice`):** Originated with Rob Brown\'s patented Bentley Systems AccuDraw constraint engine (`accudraw/` & `ValuationOfAccudraw/`), now modularized under **`Library/cad/`**, **`Library/manipulator/`** (`AccuDrawManipulator.js`), **`Library/CadModules.js`**, **`Library/CameraViewTools.js`**, and **`Library/ViewDepth3D.js`**.',
        '**Standardized `luno.json` `lazySlices` Pattern (`StarterTemplate` & `Skateboard`):** Apps stay lean at boot by declaring `lazySlices` (`3d`, `view3d`, `cad`, `manipulator`, `sprites`, `assets`) in `luno.json` and loading them on demand via `LunoLoader.loadSlice(...)` or `app.loadAccuDraw(...)`. **`Skateboard`** demonstrates the Human + AI 3D CAD loop: align a reference photo behind transparent 3D, sketch millimeter paths/splines/arcs with full AccuDraw shortcuts + `LMB+RMB` tentative snap, toggle Model vs. Sketch vs. Overlay layers, and export `skateboard-sketch-v1` JSON + `LunoAssets` snapshots. **`Library/GeometryInspector.js`** shares the `data-luno-recon-overlay="3d"` (`z-index: 22`, `pointer-events: none`) contract alongside 2D `ReconGrid`.'
      ];
    }
  static p_luno_meta_tools() {
      return [
        '**1. Comments -> Outbox -> Selective LLM Delete:** `DocumentReader` stores inline comments in `MockServerAPI` (`comments_local_db_v1`) and displays them in `openCommentsHub`. Supports 1-tap **📤 Send to Outbox** and `ClientAppPaster` execution of explicit LLM directives (`<!-- DELETE_COMMENTS: id1, id2 -->` / `<!-- RESOLVE_THREADS: thread1 -->`) so the LLM deletes only the comments it actually integrates/addresses.',
        '**2. Live SVG Lab, Pure-JS Vectorizer & Image Paste Router:** `Library/LunoSvgLab.js` + `Library/SvgLabModel.js` provide zero-refresh 2D SVG tracing (`data-action="svg-patch"` / `luno.svg()`), drag-to-zoom **2×2 Focus Quad** (`Ref | SVG | Outline | ΔRGB/±Signed Diff`), 1-click **`🎯 Focus Capture`** (Quad PNG → Clipboard + scoped JSON → Outbox), and built-in **`⚡ Auto-Trace`** powered by the standalone pure-JS planar **`Vectorizer/`** app (Worker-backed OKLab watershed + Ward `MergeTree` live Detail slider; see `Luno/docs/LunoSvgLabDoc.js` & `Vectorizer/VECTORIZER_SPEC.html`). Pasting any image (`Ctrl+V` or Paste button) anywhere in Luno triggers the lazy-loaded **`Library/LunoImagePasteRouter.js`** chooser.',
        '**3. Client-Side GLB Scraper (`Library/LunoGlbLab.js`):** Lazy-loads `GlbQueryTools.js` & `GlbLab3D.js` on demand (zero startup overhead) and exposes `globalThis.activeGlbLab` + `LunoGlbLab.open({ url })` so `RUN: CLIENT` scripts can load, measure, inspect mesh/material hierarchies, and export digests straight to Outbox.',
        '**4. Live Web-Page Bridge (`SiteBridge` + `LunoTeleport`):** `LunoExtension` injects `SiteBridge.js` on `<all_urls>` (`LUNO_EXT_RPC_REQ` -> `background.js` `LUNO_TAB_RPC` -> `SiteBridge._handleRpc`), complementing `Luno/teleport/` (`LunoTeleportHost` <-> bookmarklet `LunoTeleportAgentSrc`).'
      ];
    }
  static sidebar_lego_ui_challenge() {
    return [
      'Modular Lego UI Goals (Step 4 Deep Dive):\n' +
      '• Single source of truth per UI widget/button (create once as a pure factory, mount into multiple views or user-arranged docks).\n' +
      '• Support both curated workspace modes (Minimal Paster, Docs Author, 3D Lab, Full Cockpit) and incremental drag-and-drop / toggleable Lego docks.\n' +
      '• Easy natural-language customization directly inside Luno.'
    ];
  }
}

globalThis.LunoPillarCatalogDoc = LunoPillarCatalogDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoPillarCatalogDoc;