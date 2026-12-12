/**
 * LunoCleanupPlanDoc
 * Living Master Plan & Architecture Dossier for the Luno Ecosystem Cleanup.
 * Uses DocumentReader's native manifest/block format so Rob and future LLM threads
 * can inspect, comment inline, and incrementally refine every project's roadmap.
 */
class LunoCleanupPlanDoc {
  static getMeta() {
    return {
      kicker: 'Luno Ecosystem Master Plan • Living Document',
      title: '🗺️ Ecosystem Cleanup & Modular Architecture Plan',
      subtitle: 'Prioritized roadmap, active vs. dormant workspace inventory (keep all folders, focus only on active tracks), modular Lego UI strategy, and fresh-thread handoff specs.'
    };
  }

  static manifest() {
    return [
      {
        section: 'cleanup_vision',
        partLabel: 'Section 1 • Philosophy & Goals',
        title: 'Everything-as-Code, Keep Everything & Composable Lego UI',
        blocks: [
          { id: 'p_vision_core', type: 'p' },
          { id: 'sidebar_subdivision_goal', type: 'sidebar', kicker: 'Context Hygiene', title: 'Subdividing Luno for Lean Focused Threads' }
        ]
      },
      {
        section: 'cleanup_priorities',
        partLabel: 'Section 2 • Immediate Execution Sequence',
        title: 'Top Priorities & Ecosystem Workstreams',
        blocks: [
          { id: 'p_immediate_priorities', type: 'p' },
          { id: 'p_tracks_overview', type: 'p' },
          { id: 'sidebar_tooling_upgrades', type: 'sidebar', kicker: 'Luno Meta-Tools', title: 'Comments -> LLM Selective Delete, Client GLB Scraper & Web-Page Bridge' }
        ]
      },
      {
        section: 'ecosystem_inventory_triage',
        partLabel: 'Section 3 • Workspace Map (85 Folders)',
        title: 'Active Workstreams vs. Reference / On-Hold Catalog',
        blocks: [
          { id: 'p_triage_core_and_ext', type: 'p' },
          { id: 'p_triage_3d_music_slicer', type: 'p' },
          { id: 'p_triage_cad_docs_apps', type: 'p' },
          { id: 'sidebar_triage_dormant', type: 'sidebar', kicker: 'Reference / On-Hold', title: 'Completed Exhibits, Prototypes & Historical Folders (Kept on Disk)' }
        ]
      }
    ];
  }

  static p_vision_core() {
    return [
      '**Everything as Code:** Across the Luno ecosystem, 3D geometry, interactive simulations, UI layouts, and Living Documentation (`DocumentReader`, `SidePanel`, inline `Comments`) are all authored as modular JavaScript/HTML code.',
      '**Keep Everything, Focus Selectively:** Nothing needs to be aggressively purged or archived — we keep experiments and historical forks on disk as reference, while clearly separating **Active Priorities** from **Dormant / On-Hold** apps so LLM context stays razor-sharp.',
      '**Modular Lego UI:** Over ~2+ years of rapid development, Luno accumulated huge capability alongside sprawling buttons. The target UI direction is **composable Lego UI**: define each widget/button once in one function, and mount it into drag-and-drop / toggleable Lego docks or tailored presets one step at a time.'
    ];
  }

  static sidebar_subdivision_goal() {
    return [
      'Luno Bundle Subdivision Strategy:\n' +
      '• Full Luno (`Full`): When doing hardcore work on Luno itself (91 files, ~25k LOC).\n' +
      '• Curated Slices (`visibilitySets` in `Luno/luno.json`): Pull only the exact Luno modules needed for a task (`core-light`, `teleport`, `pull-engine`, `cleanup-docs`, etc.).\n' +
      '• Project-Specific Threads: Future threads receive tight context on one domain (e.g., Extension + Dictation, Piano3D + Workshop, Image Slicer, AccuDraw/CAD) plus a distilled summary of the wider ecosystem.'
    ];
  }

  static p_immediate_priorities() {
      return [
        '**Immediate First Projects (In Order):**',
        '1. **Web Scraping, Extension Bridge & Multi-Site Dictation Optimization (`LunoExtension` + `Luno/teleport/`):** Use `luno.ext` (`SiteBridge.js` + `background.js` `LUNO_TAB_RPC`) and `luno.tp` to inspect a wide range of target websites, test field detection/injection (`TargetTether.getSiteAdapter`), and tune dictation ergonomics per site.',
        '2. **Google AI Studio Live Companion & Smart Code-Block Inspector:** Maintain a live bidirectional Luno <-> AI Studio connection (auto-send Outbox -> AI Studio, Send-to-Luno Inbox/Outbox, real-time highlights & Trusted-Types-safe popups), detect clean vs. broken/leaked code blocks across turns, and add expand/collapse + code inspection + Send-to-Luno controls.',
        '3. **GLB Scraping & 3D Inspection (`luno.glb`):** Use `Library/LunoGlbLab.js`, `Library/GlbInspectorKit.js`, and `Piano3D/src/GlbQueryTools.js` via `RUN: CLIENT` (`await luno.glb(url)`) to inspect, measure, isolate, and summarize `.glb` assets straight back into Outbox.',
        '4. **Comments -> Outbox -> Selective LLM Delete:** Gather inline document comments into Outbox, let the LLM integrate relevant ones into docs, and emit explicit delete directives (`<!-- DELETE_COMMENTS: ... -->`) for only the comments addressed.'
      ];
    }
  static p_tracks_overview() {
    return [
      '**Ongoing & Future Workstreams Recorded for Continuity:**',
      '1. **Workshop & Piano3D:** `Workshop` (3D component testbed with lighting, props, and docs-as-code) + `WorkshopAssets` + refactored Three.js `Piano3D` play-along + `AardvarkPlaylist`.',
      '2. **Page / Image Slicer & Matting:** `Library/SpriteAtlasKit.js` + `QuoraToys` Dual-BG Sprite Atlas Lab (`MinimalStudioPageSlicer.js`, `MinimalStudioAtlasLab.js`), powering `GameTheoryStory` and `QuoraToys`, plus `AlphaChannelMagic`.',
      '3. **CAD, AccuDraw & Curve Drawing:** `accuCad`, `CadPlan`, `Library/cad/*`, `Library/manipulator/*`, `Library/curve/*`, `DrawingApp`, `TouchController`, and `squircle`.',
      '4. **Luno UI Reorganization:** Incremental migration toward toggleable / drag-and-drop Lego docks built from single-source widget factories.'
    ];
  }

  static sidebar_tooling_upgrades() {
    return [
      'Luno Meta-Workflow Enhancements:\n' +
      '• **Comments -> Outbox -> Selective LLM Delete:** `DocumentReader.openCommentsHub` -> Outbox -> LLM patches doc + emits selective `<!-- DELETE_COMMENTS: ... -->` / `<!-- RESOLVE_THREADS: ... -->` processed by `ClientAppPaster`.\n' +
      '• **Client-Side GLB Scraper (`LunoGlbLab`):** On-demand GLB inspector in `Library/LunoGlbLab.js` + `GlbInspectorKit.js` callable directly via `RUN: CLIENT` without bloating Luno startup.\n' +
      '• **Live Webpage Bridge:** `LunoExtension` (`LUNO_EXT_RPC_REQ` -> `background.js` `LUNO_TAB_RPC` -> `SiteBridge.js`) + `Luno/teleport/` (`LunoTeleportHost` <-> `LunoTeleportAgentSrc`).'
    ];
  }

  static p_triage_core_and_ext() {
    return [
      '**1. Core Platform & Shared Hubs (Active):** `Luno` (91 files, 25k LOC), `Library` (133 files, 70.6k LOC), `assets` (20 shared `.glb`/`.hdr`/media files, 54 MB).',
      '**2. Extensions & Dictation (Active Priority #1):** `LunoExtension` (26 files incl. staged `vendor/`), `QuoraToysExtension` (27 files), `AardvarkExtension` (66 files — legacy reference), `DictationLab` (8 files), `DictationExperiment` (4 files), `aardvarkBookmarklet` (6 files), `BookmarkletWorkshop` (14 files).'
    ];
  }

  static p_triage_3d_music_slicer() {
    return [
      '**3. Workshop, 3D Exhibits & Music:** `Workshop` (15 files, 6k LOC), `WorkshopAssets` (23 files, 10.7k LOC), `Piano3D` (11 files, 9.3k LOC), `AardvarkPlaylist` (69 files, 28k LOC), `pianorolls` (1,117 MIDI/roll files), `playlists` (3 files), `guessTheNoteGame` (20 files), plus standalone dual-mode exhibits (`Gears`, `ChristmasTree`, `CyberSteamPunk`, `DNABases`, `DjController`, `Fireplace`, `HoloStand`, `JackOLantern`, `PleasureAndPain`, `human`, `teacup`, `BulbAndButton`).',
      '**4. Image Slicer & Visual Processing:** `QuoraToys` (23 files, 14.5k LOC), `GameTheoryStory` (8 files, 2.7k LOC), `AlphaChannelMagic` (7 files, 3.5k LOC), `FindTheDifferenceCheater` (5 files), `PageBorderSvg` (6 files).'
    ];
  }

  static p_triage_cad_docs_apps() {
    return [
      '**5. CAD, AccuDraw & Curves:** `CadPlan` (105 files, 24.7k LOC), `accuCad` (25 files, 6.7k LOC), `accudraw` (48 files, 86 MB archive), `ValuationOfAccudraw` (5 files), `DrawingApp` (16 files, 7.4k LOC), `TouchController` (11 files), `squircle` (8 files), plus `Luno/CompassApp` & `Luno/KeyCommandApp`.',
      '**6. Living Docs, Portals & Essays:** `Portal` (28 files, 14.5k LOC), `Opus` (15 files), `HomeSetup` (33 files), `Comments` (41 files, 12.4k LOC), `ExplainCalculus` (10 files), `LiveContact` (9 files), `EconomicsOfAutomation` (47 files), `JobsAndAI` (11 files), `situation` (20 files), `Community` (4 files), `Voting` (14 files), `TaxChart` (6 files).'
    ];
  }

  static sidebar_triage_dormant() {
    return [
      'Dormant / Reference / Experiment Folders (Kept on Disk, Not Active Unless Targeted):\n' +
      '• **Dev Utilities:** `Es6Converter`, `SvgStudio`, `RunOnServerTools`.\n' +
      '• **3D Experiments & Scene Generators:** `OrganicTree`, `Basic3D`, `ElfHouse` (wireframe forest views for Gemini Nano Banana), `Bunny3d`, `Ergoman`, `FallingWater`, `FourDFun`, `House`, `Hypercube`, `TrainSet`, `Trippy`, `Truck`, `DirectionalNeuronGeometry`, `TriBlob`, `LegoPuzzle`, `LegoDetective`.\n' +
      '• **2D Games / Dialog Demos:** `AlphabetGame`, `BasicsWithDialogBox`, `Bunny`, `BirdHumanClades`, `CurriculumExample`, `Calculator`, `MathStorm`, `Penrose`.\n' +
      '• **Leftover / Scratch:** `Proj` (1 placeholder line), `ChristmasTree copy`, `asdfasdf` (4 JPGs), `temp/cadcraft`, `_archive` (219 files).'
    ];
  }
}

globalThis.LunoCleanupPlanDoc = LunoCleanupPlanDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoCleanupPlanDoc;