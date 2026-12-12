class LunoTeleportHubComponent {
  static render(el) {
    if (typeof LunoTeleportDocsTab !== 'undefined' && typeof LunoTeleportDocsTab.mountUI === 'function') {
      LunoTeleportDocsTab.mountUI(el);
    } else {
      el.innerHTML = '<div style="padding:1rem;color:#ff9800;font-family:monospace;">⚠️ LunoTeleportDocsTab not loaded — refresh Luno once.</div>';
    }
  }
}

class LunoInstructionsHubComponent {
  static render(el) {
    if (typeof LunoPromptInstructions !== 'undefined' && typeof LunoPromptInstructions.mountUI === 'function') {
      LunoPromptInstructions.mountUI(el);
    }
  }
}

class LunoDemandPagedComponent {
  static render(el) {
    el.innerHTML = '';
    if (typeof LunoDocsWidgets !== 'undefined' && typeof LunoDocsWidgets.createDemandPagedSandbox === 'function') {
      el.appendChild(LunoDocsWidgets.createDemandPagedSandbox());
    }
  }
}

class LunoMetricsComponent {
  static render(el) {
    if (typeof LunoMetricsAnalyzer !== 'undefined' && typeof LunoMetricsAnalyzer.mountUI === 'function') {
      LunoMetricsAnalyzer.mountUI(el);
    }
  }
}

class LunoStringifierComponent {
  static render(el) {
    if (typeof LunoRuntimeStringifier !== 'undefined' && typeof LunoRuntimeStringifier.mountUI === 'function') {
      LunoRuntimeStringifier.mountUI(el);
    }
  }
}

class LunoSatelliteToolsComponent {
  static render(el) {
    var m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement) ? LunoUIComponents.makeElement : globalThis.makeElement;
    el.innerHTML = '';
    var tools = [
      { proj: 'LunoTests', title: '🧪 LunoTests (Diagnostic Test Suite)', desc: '63 automated tests verifying AST parsing, backslash parity, and regex handling.', color: '#3fb950', bg: '#238636', btn: '▶ Launch LunoTests' },
      { proj: 'SvgStudio', title: '🎨 SvgStudio (Vector Design Studio)', desc: 'Visual vector editor with real-time zooming, preset gallery, and live stage.', color: '#00f2fe', bg: '#003847', btn: '🎨 Launch SvgStudio' },
      { proj: 'Es6Converter', title: '⚡ Es6Converter (Class Refactoring Tool)', desc: 'Modernizes legacy prototype code and scripts into clean ES6 classes.', color: '#d2a8ff', bg: '#271052', btn: '⚡ Launch Es6Converter' },
      { proj: 'BookmarkletWorkshop', title: '🤖 BookmarkletWorkshop (Legacy Relay Suite)', desc: 'Earlier AI Studio collapsible code block widget suite and encoder.', color: '#f7df1e', bg: '#2c2800', btn: '🤖 Launch Workshop' }
    ];
    var card = m('div', {
      style: { background: '#161b22', border: '1.5px solid #8257e5', borderRadius: '10px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem', fontFamily: 'monospace' }
    },
      m('strong', { style: { color: '#d2a8ff', fontSize: '0.95rem' } }, '🚀 Standalone Sibling Tool Projects'),
      ...tools.map(function(t) {
        return m('div', {
          style: { background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '0.65rem 0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }
        },
          m('div', {},
            m('strong', { style: { color: t.color, fontSize: '0.82rem', display: 'block' } }, t.title),
            m('span', { style: { fontSize: '0.72rem', color: '#8b949e' } }, t.desc)
          ),
          m('button', {
            style: { padding: '0.32rem 0.65rem', background: t.bg, color: t.color === '#3fb950' ? '#fff' : t.color, border: '1px solid ' + t.color + '88', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.72rem', fontFamily: 'monospace' },
            onclick: function() {
              if (typeof ClientApp !== 'undefined' && ClientApp.setTargetProject) ClientApp.setTargetProject(t.proj, { openTab: true });
              if (typeof LunoSpaDock !== 'undefined') LunoSpaDock.mountView('app_' + t.proj);
            }
          }, t.btn)
        );
      })
    );
    el.appendChild(card);
  }
}

class LunoTeleportDocContent {
  static getMeta() {
    return {
      kicker: 'Cross-Site DOM Bridge',
      title: '0. 🌀 Teleport Hub & Roadmap',
      subtitle: 'Connect Luno to external websites (Quora, Google AI Studio, or any webpage) over postMessage using draggable bookmarklets, a CSP-safe DOM DSL, and explicit Outbox pipelines.'
    };
  }

  static manifest() {
    return [
      {
        section: 'teleport_live_hub',
        partLabel: 'Chapter 0 • Live Bridge',
        title: 'Live Bookmarklets, Connected Tabs & DSL Console',
        blocks: [
          { id: 'comp_teleport_hub', type: 'component', component: 'LunoTeleportHubComponent' }
        ]
      },
      {
        section: 'teleport_principles',
        partLabel: 'Chapter 0 • Design Principles',
        title: 'Core Principles & Toolbar Hygiene',
        blocks: [
          { id: 'p_tp_overview', type: 'p' },
          { id: 'sidebar_tp_rules', type: 'sidebar', kicker: 'Non-Negotiable Rules', title: 'Bookmarklets, CSP Safety & Vertical Sliver Ergonomics' }
        ]
      },
      {
        section: 'teleport_roadmap',
        partLabel: 'Chapter 0 • Build Plan',
        title: 'Milestone Checklist & Fresh-Thread Resume',
        blocks: [
          { id: 'p_tp_milestones', type: 'p' },
          { id: 'sidebar_tp_resume', type: 'sidebar', kicker: 'Low-Context Handoff', title: 'How to Resume in a Fresh Thread' }
        ]
      }
    ];
  }

  static p_tp_overview() {
    return [
      "Luno Teleport turns your narrow vertical Luno sliver into a live **DOM Explorer & Tool-Injection Cockpit** for external websites like **Quora** and **Google AI Studio**. Instead of slow LLM round-trips for every DOM probe, the LLM writes a concise `RUN: CLIENT` script that loops directly against the remote tab over `postMessage` and sends one crisp digest back to Outbox.",
      "The transport layer is isolated behind a minimal shim (`window.postMessage` + same-origin `BroadcastChannel` relay today; drop-in Chrome Extension content-script adapter tomorrow), so every DOM verb and extension pack stays 100% identical across both."
    ];
  }

  static sidebar_tp_rules() {
    return [
      "Design Guardrails:\n" +
      "• Bookmarklet Naming Hygiene: NEVER label a bookmarklet 'Drag me to toolbar'—it gets stuck with a goofy name. Use clean toolbar names (`🌙 Luno Link`, `🌙+ Page Kit`, `🌙+ Quora`, `🌙+ AI Studio`) and explain dragging in prose.\n" +
      "• DOM-Only & CSP-Safe: Uses standard DOM APIs only (like DevTools). Zero `eval()` or `new Function()` on strict-CSP target pages.\n" +
      "• Sliver Relay Handoff: Clicking `🌙 Luno Link` opens `?tp_relay=1` which bridges via `BroadcastChannel('luno_teleport_v1')` into your already-open Luno sliver tab (or boots full Luno if none is open)."
    ];
  }

  static p_tp_milestones() {
    return [
      "**✅ Phases 1–6 Complete:** Workspace recon; clean HTML/Living Docs specs; Core Teleport Engine (`LunoTeleportHost.js` + `LunoTeleportAgentSrc.js` + Sliver Relay); interactive Teleport Hub with draggable `🌙 Luno Link` & `🌙+ Page Kit` bookmarklets; Explicit Outbox routing (`data-outbox`, `smart` anti-noise preference) & Client↔Server chaining (`luno.tp`, `luno.server`, `luno.outbox`, `luno.fs`); hardened `LunoPromptInstructions.js`; and unified `DocumentReader` Living Docs.",
      "**⬜ Next — Phases 7–9:** (7) Slim bookmarklet + Trusted-Types-safe `opMount` + live AI Studio & Quora DOM recon; (8) Virtualized/infinite-scroll DOM archiver (`trackVirtual`, `scanScroll`, `archive.get`); (9) Chrome Extension transport parity & `🌙+ Quora` / `🌙+ AI Studio` site packs."
    ];
  }

  static sidebar_tp_resume() {
    return [
      "Fresh-Thread Quickstart:\n" +
      "1. Set Luno Target to `Luno`.\n" +
      "2. In Outbox → Bundle Code, pick the `🎯 teleport` visibility set (lean context, no Library bloat).\n" +
      "3. Ask the LLM to read Chapter 5 or `docs/teleport/03-HANDOFF-AND-NEXT-POWERS.html` and continue from Phase 7."
    ];
  }
}

class LunoTeleportSpecContent {
  static getMeta() {
    return {
      kicker: 'Protocol & Execution Pipeline',
      title: '1. 📡 Teleport Protocol, DOM DSL & Outbox Pipeline',
      subtitle: 'Wire envelope, CSP-safe DOM query/action verbs, secondary extension bookmarklets, and RUN: CLIENT → RUN: SERVER → Outbox chaining.'
    };
  }

  static manifest() {
    return [
      {
        section: 'tp_wire_protocol',
        partLabel: 'Chapter 1 • Transport',
        title: 'Multi-Tab Pairing & Wire Envelope',
        blocks: [
          { id: 'p_wire_overview', type: 'p' },
          { id: 'sidebar_wire_types', type: 'sidebar', kicker: 'Envelope Schema', title: 'Message Types & Origin Security' }
        ]
      },
      {
        section: 'tp_dom_dsl',
        partLabel: 'Chapter 1 • DOM Language',
        title: 'CSP-Safe DOM Query, Action & Pipeline Verbs',
        blocks: [
          { id: 'p_dsl_read', type: 'p' },
          { id: 'p_dsl_act', type: 'p' },
          { id: 'sidebar_dsl_ext', type: 'sidebar', kicker: 'Extensibility', title: 'Pipelines (pipe) & Extension Bookmarklets' }
        ]
      },
      {
        section: 'tp_client_server_outbox',
        partLabel: 'Chapter 1 • Execution Pipeline',
        title: 'Client↔Server Chaining & Explicit Outbox Routing',
        blocks: [
          { id: 'p_luno_ctx', type: 'p' },
          { id: 'sidebar_outbox_modes', type: 'sidebar', kicker: 'Anti-Noise Routing', title: 'data-outbox & Auto-Outbox Preferences' }
        ]
      }
    ];
  }

  static p_wire_overview() {
    return [
      "`LunoTeleportHost` maintains a live multi-tab registry (`_sessions`) so Quora, Google AI Studio, and other sites can be linked simultaneously. Commands target `activeSid` by default, or any specific tab via `{ sid }` or `{ match: 'quora.com' }`.",
      "Every envelope carries `{ __lunoTp: 1, sid, id, type, ts, payload }`. Once `TP_HELLO` registers `(sid, origin, source)`, Host verifies origin on replies and Agent pins `hostOrigin` from the bookmarklet config."
    ];
  }

  static sidebar_wire_types() {
    return [
      "Wire Message Types:\n" +
      "• `TP_HELLO` / `TP_WELCOME`: Handshake with URL, title, viewport, and loaded extensions.\n" +
      "• `TP_CMD` / `TP_RES`: Correlated Promise RPC returning `{ ok, data, error, ms, sid }`.\n" +
      "• `TP_EVENT`: Async stream from `watch` observers, Shadow-DOM `[data-tp-action]` clicks, or `ext-registered`.\n" +
      "• `TP_PING` / `TP_PONG` / `TP_BYE`: 10s heartbeat & clean disconnect on `pagehide`."
    ];
  }

  static p_dsl_read() {
    return [
      "**Read-Only Inspection Verbs:** `page` (URL/title/viewport/activeEl), `outline` (semantic landmark skeleton with short unique selectors and transient `$ref` handles like `r12`), `query` (CSS selector with `visibleOnly`, `limit`, `fields`, `maxText`), `findText` (deepest text or `/regex/i` matches + 3-level ancestor breadcrumbs), `tree` (focused subtree), `ancestors`, `styles`, `attrs`, and async `waitFor` (polls SPA-rendered elements)."
    ];
  }

  static p_dsl_act() {
    return [
      "**Interaction, Visual Debug & UI Verbs:** `highlight` / `unhighlight` (glowing non-blocking overlay boxes with labels), `scroll`, `click`, `focus`, `type` (framework-compatible `InputEvent` dispatch on `<input>`, `<textarea>`, and `[contenteditable]`), `watch` / `unwatch` (throttled `MutationObserver` streaming `TP_EVENT`s), and `mount` / `unmount` (Shadow-DOM-isolated floating or anchored widgets)."
    ];
  }

  static sidebar_dsl_ext() {
    return [
      "Pipelines & Secondary Bookmarklets:\n" +
      "• `pipe`: Runs `steps: [...]` sequentially in one round-trip using `as: 'var'` to bind results, `from: 'var'` to pass element refs forward, and `return: [...]` to keep payloads compact.\n" +
      "• `registerExtension(name, def)`: Secondary bookmarklets (`🌙+ Page Kit`, `🌙+ Quora`) call `window.__LUNO_TELEPORT__.registerExtension(...)` (or queue in `__LUNO_TP_PENDING_EXTS__`) and invoke verbs via `luno.tp.ext(name, cmd, params)`."
    ];
  }

  static p_luno_ctx() {
    return [
      "`RUN: CLIENT` scripts receive `(UITools, ClientApp, luno)`. Use `luno.tp` to drive Teleport, `await luno.server(code, input)` to pass client results into local Node (`env.input` on server), `luno.outbox(title, data)` to stage digests straight into Outbox with a subtle pulse, `luno.fs` for unified local/IndexedDB file access, and `luno.log(...)` for transcript lines."
    ];
  }

  static sidebar_outbox_modes() {
    return [
      "Explicit & Smart Outbox Routing:\n" +
      "• Container Attribute: `data-outbox='always | on-data | on-error | never'` on `RUN: CLIENT` or `RUN: SERVER`.\n" +
      "• Workspace Setting (`LunoSettings.getAutoOutboxMode()`): Toggle directly from the `#feedback` bar between `smart` (auto-stages errors & substantive data while ignoring trivial `{ ok: true }` acks), `errors-only`, and `manual`."
    ];
  }
}

class LunoProtocolDocContent {
  static getMeta() {
    return {
      kicker: 'LLM Collaboration Protocol',
      title: '2. 📋 Protocol Instructions & Demand-Paged Context',
      subtitle: 'Modular LLM system instructions, HTML container directives, surgical AST patching, and interactive demand-paged context pulling.'
    };
  }

  static manifest() {
    return [
      {
        section: 'protocol_instructions',
        partLabel: 'Chapter 2 • System Prompt',
        title: 'Modular LLM Instruction Hub',
        blocks: [
          { id: 'comp_instructions_hub', type: 'component', component: 'LunoInstructionsHubComponent' }
        ]
      },
      {
        section: 'demand_paged_sandbox',
        partLabel: 'Chapter 2 • Context Pulling',
        title: 'Demand-Paged Context Sandbox',
        blocks: [
          { id: 'p_dp_explain', type: 'p' },
          { id: 'comp_context_sandbox', type: 'component', component: 'LunoDemandPagedComponent' }
        ]
      }
    ];
  }

  static p_dp_explain() {
    return [
      "To keep LLM context lean across threads, Luno supports partial bundles (`Public Only`, `Skeletons`, and curated `visibilitySets` in `luno.json`). Whenever an LLM needs an omitted method or file, it emits an `application/luno-request` tag and Luno auto-stages the exact code straight into Outbox."
    ];
  }
}

class LunoToolsDocContent {
  static getMeta() {
    return {
      kicker: 'Workspace Diagnostics',
      title: '3. 🛠️ Metrics, Runtime Stringifier & Satellite Tools',
      subtitle: 'Inspect codebase LOC/token footprints, live browser memory objects, and launch decoupled sibling tool applications.'
    };
  }

  static manifest() {
    return [
      {
        section: 'tools_metrics',
        partLabel: 'Chapter 3 • Analytics',
        title: 'Codebase Metrics & Token Analyzer',
        blocks: [
          { id: 'comp_metrics', type: 'component', component: 'LunoMetricsComponent' }
        ]
      },
      {
        section: 'tools_stringifier',
        partLabel: 'Chapter 3 • Live Memory',
        title: 'Runtime Memory Stringifier',
        blocks: [
          { id: 'comp_stringifier', type: 'component', component: 'LunoStringifierComponent' }
        ]
      },
      {
        section: 'tools_satellites',
        partLabel: 'Chapter 3 • Peer Apps',
        title: 'Decoupled Satellite Sibling Projects',
        blocks: [
          { id: 'comp_satellites', type: 'component', component: 'LunoSatelliteToolsComponent' }
        ]
      }
    ];
  }
}

class LunoArchitectureDocContent {
  static getMeta() {
    return {
      kicker: 'System Architecture',
      title: '4. 🏛️ Core Architecture, Library Resolution & Ecosystem Map',
      subtitle: 'How Luno stays modular, resolves /Library across local servers and GitHub Pages forks, and tracks ecosystem-wide Lego cleanup.'
    };
  }

  static manifest() {
      return [
        {
          section: 'arch_philosophy',
          partLabel: 'Chapter 4 • Core Philosophy',
          title: 'Zero-Boilerplate Apps & 3-Tier Library Resolution',
          blocks: [
            { id: 'p_arch_core', type: 'p' },
            { id: 'sidebar_three_tier', type: 'sidebar', kicker: 'Fork-Aware Loading', title: '3-Tier Shared Library Resolution Chain' }
          ]
        },
        {
          section: 'arch_lego_map',
          partLabel: 'Chapter 4 • Cleanup Ledger',
          title: 'Luno-Sized Lego Architecture & Cleanup Ledger',
          blocks: [
            { id: 'p_lego_summary', type: 'p' },
            { id: 'comp_ecosystem_cleanup', type: 'component', component: 'LunoEcosystemCleanupDoc' },
            { id: 'p_lego_loose_ends', type: 'p' }
          ]
        }
      ];
    }
  static p_arch_core() {
    return [
      "Luno separates the core cockpit (`Luno/`) from shared reusable modules (`Library/`) and standalone sibling applications. Application code stays clean and domain-focused while `LunoLoader.js` and `luno.json` handle script loading, CSS, and dependency resolution.",
      "To keep Luno portable across any user's machine (macOS, Linux, or browser-only static hosting), server scripts always resolve directories dynamically via `env.rootDir`, `env.webRootDir`, `env.lunoRootDir`, and `LunoServer.resolveProjectBaseDir(name)`."
    ];
  }

  static sidebar_three_tier() {
    return [
      "Deterministic Library Fallback:\n" +
      "1. Local Dev Server: `/Library/...` serves directly from the sibling `Library/` folder.\n" +
      "2. User Fork on GitHub Pages: Requests `https://<user>.github.io/Library/...` so custom forks work.\n" +
      "3. Root Fallback: Automatically falls back to `https://karmatics.github.io/Library/...` when a user hasn't forked `Library`."
    ];
  }

  static p_lego_summary() {
    return [
      "**Luno-Sized Lego Philosophy:** Keep individual JS files lean so Luno can inspect, surgically AST-patch, and verify them cleanly within compact context budgets. Reusable 3D, UI, Dictation, and Living Docs engines live once in `Library/` instead of being duplicated across sibling repos."
    ];
  }

  static p_lego_loose_ends() {
    return [
      "**Active Ecosystem Continuation Items:** Gradually slim `Workshop/Workshop.js` and extract `AccuDrawManipulator.attach()` HUD rendering into `Library/manipulator/AccuDrawWidgetHud.js`; deduplicate remaining `Comments/js/` overlaps with `Library/`; and build Teleport site packs for Quora & Google AI Studio."
    ];
  }
}

class LunoNextThreadHandoffContent {
  static getMeta() {
    return {
      kicker: 'Session Wrap-Up & Continuation Brief',
      title: '5. 🚀 Next-Thread Handoff, Meta-Powers & Living Docs Map',
      subtitle: 'Everything a fresh LLM thread needs to jump straight into Phase 7–9: the meta-power vision, live AI Studio & Quora COOP/CSP/Trusted-Types intel, virtualized-DOM tracking, and the verified Living Documentation System file map.'
    };
  }

  static manifest() {
    return [
      {
        section: 'handoff_vision',
        partLabel: 'Chapter 5 • The Vision',
        title: 'The Meta-Power Flywheel (Bookmarklets + Chrome Extension)',
        blocks: [
          { id: 'p_handoff_vision', type: 'p' },
          { id: 'sidebar_site_intel', type: 'sidebar', kicker: 'Verified Live Headers', title: 'Google AI Studio & Quora COOP / CSP / Trusted Types Intel' }
        ]
      },
      {
        section: 'handoff_virtual_dom',
        partLabel: 'Chapter 5 • Next-Wave Features',
        title: 'Phase 7–9 Roadmap: Slim Agent, Virtualized Scroll Archiver & Site Packs',
        blocks: [
          { id: 'p_handoff_next', type: 'p' },
          { id: 'sidebar_virtual_dom', type: 'sidebar', kicker: 'React & Lit/Angular Challenge', title: 'Tracking Unmounted Nodes Across Infinite / Virtualized Scroll' }
        ]
      },
      {
        section: 'handoff_living_docs_map',
        partLabel: 'Chapter 5 • Shared Docs System',
        title: 'Verified Workspace Living Documentation File Map',
        blocks: [
          { id: 'p_living_docs_core', type: 'p' },
          { id: 'sidebar_living_docs_paths', type: 'sidebar', kicker: 'Anchored from env.webRootDir', title: 'Minimal Files to Pull via luno-request' }
        ]
      }
    ];
  }

  static p_handoff_vision() {
    return [
      "**Why Luno Teleport Is a Game-Changer:** Building rich augmentations onto external websites (like hooking voice dictation and drawing/image tools into **Quora**, or tracking/collapsing code across **Google AI Studio**) requires deep, live understanding of their DOM. Luno Teleport turns Luno into a scriptable DOM cockpit where `RUN: CLIENT` scripts drive dozens of DOM probes locally via `luno.tp`, save snapshots via `luno.server(code, input)`, and stage crisp digests straight to Outbox via `luno.outbox(title, data)`.",
      "**Bookmarklets + Chrome Extension Together:** Bookmarklets (`🌙 Luno Link` + secondary `🌙+ ...` packs) give us frictionless iteration without reinstalling anything. The exact same Agent + DSL then drops straight into an unpacked **Chrome Extension** (for zero COOP/CSP friction and shipping to real Quora users—while keeping built-in recon powers to discover DOM hooks for every future feature!)."
    ];
  }

  static sidebar_site_intel() {
    return [
      "Live Header Recon (Verified Dec 2026):\n" +
      "• Google AI Studio (`aistudio.google.com`): Sends `COOP: same-origin-allow-popups` (so `window.open()` + `postMessage` WORKS!) and `CSP: require-trusted-types-for 'script'` (so NEVER use `innerHTML`—upgrade `opMount` to build Shadow-DOM nodes via `createElement` + `textContent`).\n" +
      "• Quora (`quora.com`): Server `fetch` hits Cloudflare 403, proving why running inside the user's authenticated browser session is essential. If logged-in Quora sets `COOP: same-origin`, switch to `<iframe>` relay (if CSP allows) or the Chrome Extension transport adapter.\n" +
      "• Bookmarklet Size: `LunoTeleportAgentSrc.js` currently compiles to ~48 KB href—Phase 7 should inspect why it expanded to 1,026 lines and slim the compiled bookmarklet under ~15 KB."
    ];
  }

  static p_handoff_next() {
    return [
      "**✅ Built & Verified Through Phase 6:** `LunoTeleportAgentSrc.js` (DOM DSL + bookmarklet compiler), `LunoTeleportHost.js` (multi-tab host + `BroadcastChannel` sliver relay), `LunoTeleportDocsTab.js` (draggable `🌙 Luno Link` + `🌙+ Page Kit` + DSL console), `ClientAppPaster.js` (`luno.tp`, `luno.server`, `luno.outbox`, `luno.fs`, `smart` Auto-Outbox), hardened `LunoPromptInstructions.js`, and unified `DocumentReader` Living Docs (`LunoDocs.js` + `LunoDocChapters.js`).",
      "**⬜ Next Up (Phases 7–9):** (7) Slim bookmarklet + make `opMount` Trusted-Types-safe + run first live AI Studio & Quora DOM recon; (8) Add virtualized-scroll tracking (`trackVirtual`, `scanScroll`, `archive.get`); (9) Add Chrome Extension transport adapter + `🌙+ Quora` and `🌙+ AI Studio` site packs."
    ];
  }

  static sidebar_virtual_dom() {
    return [
      "Solving Virtualized / Infinite Scroll (React, Lit, Angular):\n" +
      "• Modern SPAs unmount off-screen nodes (AI Studio unmounts earlier chat turns & code blocks; Quora unmounts scrolled feed cards).\n" +
      "• Planned DSL Verbs: `trackVirtual` (MutationObserver + scroll listener + content fingerprinting into `window.__LUNO_TP_ARCHIVES__`), `scanScroll` (stepwise scroll capture across a container), and `archive.get` (deduplicated history returned to Luno even after nodes leave the DOM)."
    ];
  }

  static p_living_docs_core() {
    return [
      "**Shared Living Documentation Engine (`Library/` + `Comments/`):** ~20 sibling apps (`HomeSetup`, `CadPlan`, `Opus`, `Portal`, `QuoraToys`, etc.) share `Library/DocumentReader.js` + `SidePanel.js` + inline `Comments` + `CadPlanDocumentEditor.js` (double-click in-situ editing) + `CadPlanAardvark.js` (element inspector) + `PartialDocumentEngine.js` (4-level partial slicing). Luno's own **📖 Docs** tab now lazy-loads this same engine on demand so Home stays instant and bundles stay lean.",
      "**Full Reference Dossier:** See `Luno/docs/teleport/03-HANDOFF-AND-NEXT-POWERS.html` for the complete walkthrough and fresh-thread launch recipe."
    ];
  }

  static sidebar_living_docs_paths() {
    return [
      "Verified Workspace Doc Files (anchored from `env.webRootDir` — pull via `application/luno-request`):\n" +
      "• Core (`Library/`): `DocumentReader.js` (3815L — pull SKELETON/METHOD), `SidePanel.js`, `LunoLoader.js`, `UniversalCommentsOverlay.js`, `PartialDocumentEngine.js`, `CadPlanDocumentEditor.js`, `CadPlanItemNotes.js`, `CadPlanAardvark.js`, `CadPlanDataRegistry.js`, `SupabaseCommentsAdapter.js`, `DomBasics.js`, `UITools.js`.\n" +
      "• Inline Comments (`Comments/js/`): `Comments.js`, `CommentThreadView.js`, `CommentNode.js`, `MockServerAPI.js`, `ServerAPI.js`, `CommentToolbar.js`, `UserManager.js`.\n" +
      "• Reference App (`HomeSetup/`): `luno.json`, `HomeSetup.js`, `js/HomeTopologyContent.js`.\n" +
      "• Optional Portal Layer (`Portal/js/`): `PortalContentExtractor.js`, `PortalPromptBuilder.js`, `PortalSummaryEngine.js`."
    ];
  }
}

globalThis.LunoTeleportHubComponent = LunoTeleportHubComponent;
globalThis.LunoInstructionsHubComponent = LunoInstructionsHubComponent;
globalThis.LunoDemandPagedComponent = LunoDemandPagedComponent;
globalThis.LunoMetricsComponent = LunoMetricsComponent;
globalThis.LunoStringifierComponent = LunoStringifierComponent;
globalThis.LunoSatelliteToolsComponent = LunoSatelliteToolsComponent;

globalThis.LunoTeleportDocContent = LunoTeleportDocContent;
globalThis.LunoTeleportSpecContent = LunoTeleportSpecContent;
globalThis.LunoProtocolDocContent = LunoProtocolDocContent;
globalThis.LunoToolsDocContent = LunoToolsDocContent;
globalThis.LunoArchitectureDocContent = LunoArchitectureDocContent;
globalThis.LunoNextThreadHandoffContent = LunoNextThreadHandoffContent;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    LunoTeleportDocContent,
    LunoTeleportSpecContent,
    LunoProtocolDocContent,
    LunoToolsDocContent,
    LunoArchitectureDocContent,
    LunoNextThreadHandoffContent
  };
}