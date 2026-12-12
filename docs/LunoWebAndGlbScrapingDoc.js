/**
 * LunoWebAndGlbScrapingDoc
 * Living Dossier & Fresh-Thread Launchpad for:
 * 1. Web Scraping & Live Page Bridge (LunoExtension luno.ext + Teleport luno.tp)
 * 2. Site-by-Site Dictation & Adapter Optimization Workflow
 * 3. Google AI Studio Live Companion, Broken Code-Block Recovery & Bidirectional Outbox Loop
 * 4. GLB Scraping & 3D Scene Inspection (luno.glb + LunoGlbLab + GlbInspectorKit)
 */
class LunoWebAndGlbScrapingDoc {
  static getMeta() {
    return {
      kicker: 'Active Sprint • Fresh-Thread Launchpad',
      title: '🕸️ Web Scraping, AI Studio Companion & GLB Lab',
      subtitle: 'Architecture, exact file map, visibility sets, and next-step specs for luno.ext / luno.tp web scraping, site dictation tuning, AI Studio smart code-block controls, and luno.glb 3D inspection.'
    };
  }

  static manifest() {
      return [
        {
          section: 'interactive_site_explorer_lab',
          partLabel: 'Live Interactive Lab • Talk to Any Open Tab',
          title: 'AI Studio & Web Page Live Explorer, Highlighter & Scroll Console',
          blocks: [
            { id: 'comp_web_scraper_lab', type: 'component', component: 'LunoWebScraperLabWidget' }
          ]
        },
        {
          section: 'scraping_bridge_map',
          partLabel: 'Part 1 • Where Everything Lives',
          title: 'Two-Sided Bridge: Luno Extension (luno.ext) vs. Teleport Bookmarklet (luno.tp)',
          blocks: [
            { id: 'p_bridge_overview', type: 'p' },
            { id: 'sidebar_bridge_files', type: 'sidebar', kicker: 'Exact File Ownership', title: 'Luno vs. LunoExtension vs. Library vs. BookmarkletWorkshop' }
          ]
        },
        {
          section: 'site_dictation_optimization',
          partLabel: 'Part 2 • Multi-Site Dictation & Scraping',
          title: 'Site-by-Site Recon & Dictation Optimization Loop',
          blocks: [
            { id: 'p_site_loop', type: 'p' },
            { id: 'sidebar_site_verbs', type: 'sidebar', kicker: 'RUN: CLIENT Cookbook', title: 'Inspecting & Highlighting Any Open Chrome Tab from Luno' }
          ]
        },
        {
          section: 'aistudio_live_companion',
          partLabel: 'Part 3 • Google AI Studio Companion (Next Build Focus)',
          title: 'Bidirectional AI Studio Bridge, Broken Code-Block Detection & Controls',
          blocks: [
            { id: 'p_aistudio_vision', type: 'p' },
            { id: 'p_aistudio_codeblocks', type: 'p' },
            { id: 'sidebar_aistudio_constraints', type: 'sidebar', kicker: 'Critical AI Studio Rules', title: 'Trusted Types, Virtualized Scroll & Existing Widget Foundations' }
          ]
        },
        {
          section: 'glb_scraping_lab',
          partLabel: 'Part 4 • 3D GLB Scraping',
          title: 'Client-Side GLB Inspection & Manipulation (luno.glb)',
          blocks: [
            { id: 'p_glb_overview', type: 'p' },
            { id: 'sidebar_glb_api', type: 'sidebar', kicker: 'RUN: CLIENT + Headless Kit', title: 'luno.glb() Runtime API & Visibility Set' }
          ]
        },
        {
          section: 'fresh_thread_quickstart',
          partLabel: 'Part 5 • Fresh-Thread Launch',
          title: 'Multi-Select Visibility Sets for Instant New Threads',
          blocks: [
            { id: 'p_visibility_quickstart', type: 'p' }
          ]
        }
      ];
    }
  static p_bridge_overview() {
    return [
      '**Two Complementary Ways Luno Talks to Live Web Pages:**',
      '1. **Chrome Extension Bridge (`luno.ext` in `LunoExtension/` — Primary on Desktop Chrome):** `ClientAppPaster.js` exposes `luno.ext(op, args, opts)` inside `RUN: CLIENT`. It posts `LUNO_EXT_RPC_REQ` on `window`, which `LunoExtension/features/SiteBridge.js` (content script running on `<all_urls>`, including Luno itself) relays via `chrome.runtime.sendMessage({ action: "LUNO_TAB_RPC" })` to `LunoExtension/background.js`. `background.js` auto-injects `SiteBridge.js` + `TargetTether.js` into the target tab (matched by `tabId` or `urlMatch`) and executes the RPC inside that tab with zero COOP/popup/CSP friction.',
      '2. **Bookmarklet Teleport (`luno.tp` in `Luno/teleport/` — Extensionless / Mobile Fallback):** `LunoTeleportHost.js` pairs with the `🌙 Luno Link` bookmarklet (`LunoTeleportAgentSrc.js`) over `window.open` + `postMessage` + `BroadcastChannel` sliver relay (`?tp_relay=1`). Both channels serve the same goal: fast, scripted DOM recon and real-time page interaction driven from Luno.'
    ];
  }

  static sidebar_bridge_files() {
    return [
      'What Lives Where:\n' +
      '• Luno/app/ClientAppPaster.js — RUN: CLIENT sandbox injecting (UITools, ClientApp, luno) with luno.ext, luno.tp, luno.glb, luno.server, luno.outbox, luno.fs.\n' +
      '• LunoExtension/background.js — runTabBridgeRpc (LUNO_TAB_RPC), injectDictation (Alt+Shift+D), scrapeActiveSite.\n' +
      '• LunoExtension/features/SiteBridge.js (v2.0.0) — Extension-side RPC server in target tabs (walkDom, outline, tree, ancestors, findText, queryElements, findEditables, fillTextField, clickElement, scroll, highlight, watchMutations, extractTurns, scanResponsesAndHtml, scrapeStructure, pipe) + LUNO_EXT_RPC_REQ window relay.\n' +
      '• LunoExtension/features/TargetTether.js — TargetTether.getSiteAdapter(host), writeToElement() (React/ProseMirror/Lexical/contenteditable), and startPinDrop().\n' +
      '• LunoExtension/features/AardvarkInlineDictation.js + content/DictationFieldBadge.js — Floating 🎙️ field badge & Lattice inline dictation takeover.\n' +
      '• LunoExtension/scripts/stage.js — Stages Library/dictation/* + LunoTeleportAgentSrc.js into LunoExtension/vendor/.\n' +
      '• BookmarkletWorkshop/ — Earlier AI Studio code/prompt collapser & queue prototypes (CodeCollapserWidget.js, PromptCollapserWidget.js, ResponseGroupWidget.js, AiStudioQueue.js) ready to port/upgrade into LunoExtension.'
    ];
  }

  static p_site_loop() {
      return [
        '**How We Optimize Dictation & Scraping Across Dozens of Websites:**',
        '1. Open the target website in Chrome alongside Luno.',
        '2. From Luno (`RUN: CLIENT`), list open tabs (`await luno.ext("listTabs")`) and run `scrapeStructure`, `findEditables`, `outline`, `tree`, `inspectCodeBlocks`, or `extractQuoraFeed` against that tab via `{ tabId }` or `{ urlMatch: "..." }`.',
        '3. Use `highlight` to visually verify matched fields/buttons on the live page, and test `fillTextField` / `clickElement` with React, Angular, Lexical, ProseMirror, Draft.js, Quora `.doc > .section`, or Shadow-DOM inputs.',
        '4. Verified blueprints live under `Luno/docs/teleport/sites/` (`aistudio-dom-architecture.html` and `quora-dom-architecture.html`). Record site-specific selector & commit quirks in `LunoExtension/features/TargetTether.js` (`getSiteAdapter(host)` and `writeToElement`, including Rich-Caret mode for Answer editors with photos), `AardvarkInlineDictation.js`, and `DictationFieldBadge.js`, then reload the unpacked extension.'
      ];
    }
  static sidebar_site_verbs() {
    return [
      'RUN: CLIENT Quick Recipes:\n' +
      '• List tabs: const tabs = await luno.ext("listTabs");\n' +
      '• Scrape page: const s = await luno.ext("scrapeStructure", {}, { urlMatch: "quora.com" });\n' +
      '• Find shadow/hidden editors: await luno.ext("findEditables", {}, { urlMatch: "aistudio" });\n' +
      '• Highlight live elements: await luno.ext("highlight", { selector: "ms-code-block", color: "#00f2fe", label: "Code", ms: 3000 }, { urlMatch: "aistudio" });\n' +
      '• Extract AI turns: await luno.ext("extractTurns", { maxTurns: 8 }, { urlMatch: "aistudio" });\n' +
      '• Stage digest straight to Outbox: luno.outbox("Site Recon", s);'
    ];
  }

  static p_aistudio_vision() {
    return [
      '**Live Bidirectional Companion Between Luno and Google AI Studio (`aistudio.google.com`):**',
      'Beyond one-shot scraping, we want a persistent real-time link where Luno can act on the live AI Studio page and AI Studio can talk straight back to Luno:',
      '- **Outbox -> AI Studio (Auto-Send):** Push an Outbox bundle or prompt directly into AI Studio\'s prompt box (via `fillTextField` + optional Run trigger) so you don\'t have to manually copy-paste every turn.',
      '- **AI Studio -> Luno (Inbox / Outbox):** 1-tap buttons on individual code blocks or whole turns that send payloads straight to Luno Inbox (to apply patches) or stage diagnostic snippets into Luno Outbox.',
      '- **Real-Time Page Actions from Luno:** Highlight specific blocks/elements on AI Studio, expand/collapse turns or code panels, or pop up a floating Trusted-Types-safe interactive drop/preview box right on the AI Studio page.'
    ];
  }

  static p_aistudio_codeblocks() {
    return [
      '**Smart Code-Block Detection, Broken-Block Recovery & Expand/Collapse UI:**',
      '- **Show, Expand & Contract All Code Blocks:** Index every code block across turns (`ms-code-block` and standalone `<pre>`), persist expand/collapse state across virtualized scrolling, let the user inspect/read the code directly, and expose **1-tap Send to Luno** controls.',
      '- **Detect Broken vs. Clean Code Blocks:** When an LLM response accidentally includes nested triple backticks or an unclosed fence, AI Studio splits the output partway through — leaving raw `<script data-file="...">`, `</` + `script>`, `<template data-file=...>`, or half-parsed code leaking inside prose (`ms-text-chunk`) alongside fragmented `ms-code-block` nodes.',
      '- **Smart Reconstruction:** The scanner must distinguish clean self-contained code blocks from broken/split fence renders, flag broken blocks visually in the UI, and stitch the fragmented prose + `ms-code-block` segments back into one valid Luno HTML payload before sending to Luno.'
    ];
  }

  static sidebar_aistudio_constraints() {
      return [
        'Verified AI Studio DOM & Constraints (see aistudio-dom-architecture.html):\n' +
        '• Angular + Material: <ms-autoscroll-container> is the scroll viewport; all <ms-chat-turn> nodes stay in DOM (no virtual unmounting on turns); <ms-items-scrollbar> dots (#scrollbar-item-<UUID>) map 1:1 to user turns (#turn-<UUID>).\n' +
        '• Code Blocks (<ms-code-block>): <mat-expansion-panel> keeps full <pre><code> text in the DOM even when collapsed (aria-expanded="false"). Toggle via button[data-test-id="expand-icon-button"].\n' +
        '• Prompt Composer: textarea[aria-label="Enter a prompt"], Run via ms-run-button > button.ctrl-enter-submits, and long pastes become <ms-prompt-media> chips with button[aria-label="Inline media"] / "Remove media".\n' +
        '• Trusted Types Enforced: NEVER assign innerHTML on AI Studio; build injected UI strictly via createElement() + textContent + Shadow DOM.\n' +
        '• Widget Foundations: BookmarkletWorkshop/CodeCollapserWidget.js, PromptCollapserWidget.js, ResponseGroupWidget.js, and AiStudioQueue.js.'
      ];
    }
  static p_glb_overview() {
    return [
      '**On-Demand GLB Scraping & 3D Geometry Inspection (`luno.glb`):**',
      'Luno stays lean on startup while giving `RUN: CLIENT` scripts full programmatic access to 3D `.glb`/`.gltf` inspection via `await luno.glb(url)`.',
      '- `Library/LunoGlbLab.js` lazy-loads `ThreeJSLoader.js`, `Piano3D/src/GlbQueryTools.js`, and `Piano3D/src/GlbLab3D.js`, opens the interactive GLB Viewport + Inspector, binds `globalThis.activeGlbLab`, and returns `{ ok, lab, threeApp, queryTools, summary(opts) }`.',
      '- `Library/GlbInspectorKit.js` provides low-level binary GLB chunk parsing (`parseGlbBinary`, `inspectGlbBuffer`, `inspectGlbFile` in Node/browser), Three.js scene tree inspection (`inspectThreeScene`), and corridor flattening helpers.'
    ];
  }

  static sidebar_glb_api() {
    return [
      'GLB Scraping Quick Recipe (RUN: CLIENT):\n' +
      'const { lab, queryTools, summary } = await luno.glb("assets/models/guitar.glb");\n' +
      'const digest = summary({ maxNodes: 120 });\n' +
      'luno.outbox("GLB Mesh Digest", digest);\n' +
      '// Interactive helpers also available on lab:\n' +
      '// lab.autoDetectParts(), lab.isolateRecord(rec), lab.setRecordColor(rec, "#00f2fe")'
    ];
  }

  static p_visibility_quickstart() {
    return [
      '**How to Launch a Brand-New Thread with Tiny, Focused Context:**',
      '1. Set Luno Target to **`Luno`** and click **Outbox → Bundle Code**.',
      '2. Thanks to **Multi-Select Visibility Sets**, check any combination of sets you want to work on:',
      '   - **`web-scraping`**: `LunoExtension` (`background.js`, `SiteBridge.js`, `TargetTether.js`, `DictationFieldBadge.js`) + `Luno/teleport/*` + `ClientAppPaster.js:public` + this doc.',
      '   - **`glb-scraping`**: `Library/LunoGlbLab.js` + `Library/GlbInspectorKit.js` + `Piano3D/src/GlbQueryTools.js:skeleton` + `Piano3D/src/GlbLab3D.js:skeleton` + `ClientAppPaster.js:public` + this doc.',
      '   - **`ai-studio-bridge`**: `LunoExtension` bridge + `BookmarkletWorkshop/*` code-block collapser widgets + `OutboxQueue.js:public` + `ClientAppPaster.js:public` + this doc.',
      '   - **`cleanup-docs`** (or **`teleport`**): Living Docs & Roadmap chapters when planning or editing docs.',
      '3. If working strictly inside the extension without Luno core, switch Target to **`LunoExtension`** and pick **`site-bridge`** or **`dictation`**.'
    ];
  }
}

globalThis.LunoWebAndGlbScrapingDoc = LunoWebAndGlbScrapingDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoWebAndGlbScrapingDoc;