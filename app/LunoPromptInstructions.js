class LunoPromptInstructions {
  constructor() {}

  static activeModelTarget = (typeof localStorage !== 'undefined' && localStorage.getItem('luno_llm_target_flavor')) || 'universal';

  static setModelTarget(flavor) {
    LunoPromptInstructions.activeModelTarget = flavor || 'universal';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('luno_llm_target_flavor', LunoPromptInstructions.activeModelTarget);
      }
    } catch (e) {}
  }

  static getSystemPreamble() {
    return [
      '### 🌙 LUNO WORKSPACE — LLM PROTOCOL',
      'You are editing a live local workspace via Luno. The user copies your response and 1-tap pastes it into Luno, which parses your HTML containers and applies them directly to disk.',
      'Note: User prompts at the top are often voice-dictated; interpret minor ASR typos from context (e.g. "Luna" -> "Luno", "clubs" -> "Claude").'
    ].join('\n');
  }

  static getEnglishSandwichRule() {
    return [
      'RESPONSE FORMAT & STEP-BY-STEP WORKFLOW:',
      '1. ENGLISH SANDWICH: Brief explanation BEFORE one single ```html code fence, and a concise summary + updated plan AFTER.',
      '2. NEVER DELIVER ZIP FILES OR SEPARATE ARTIFACTS: Always output all code/requests directly inside ONE ```html block in your answer so it can be pasted into Luno.',
      '3. STEP-BY-STEP PLANNING (DEFAULT): Unless told to do it in one step, break larger tasks into ~3-6 short, reliable steps. Outline the steps ahead and show any amended/inserted steps at the end of every response.'
    ].join('\n');
  }

  static getSingleCodeBlockRule() {
    var scr = 'scr' + 'ipt';
    return [
      'DEMAND-PAGED CONTEXT PULLING (NEVER GUESS OMITTED CODE):',
      '• Files marked "// [LUNO-PARTIAL: ...]" have trimmed methods (often internal "_" methods or bodies) to keep bundles lean.',
      '• NEVER guess omitted implementations or patch unseen methods. Instead, pull what you need inside your ```html block — Luno auto-stages the result into the user\'s Outbox and flashes it for them to send back:',
      '  - Full file:       <' + scr + ' type="application/luno-request" data-kind="FILE" data-file="Proj/path.js"></' + scr + '>',
      '  - Method(s):       <' + scr + ' type="application/luno-request" data-kind="METHOD" data-file="Proj/path.js" data-method="Class.m1, Class.m2"></' + scr + '>',
      '  - Public/Internal: <' + scr + ' type="application/luno-request" data-kind="PUBLIC" data-file="Proj/path.js"></' + scr + '> (or data-kind="INTERNAL" for _methods; optional data-exclude="m1,m2")',
      '  - Skeleton/Lines:  data-kind="SKELETON" or data-kind="LINES" data-lines="10-80"'
    ].join('\n');
  }

  static getContainerDirectivesSpec() {
      var scr = 'scr' + 'ipt';
      return [
        'HTML CONTAINERS (ALL IN ONE ```html BLOCK, ANCHORED FROM WORKSPACE ROOT):',
        '• Always anchor data-file from root: "ProjectName/path/file.js", "Luno/app/...", or "Library/...".',
        '• Default to SURGICAL METHOD PATCHES (full-file writes only for brand-new files or >80% rewrites):',
        '  <' + scr + ' data-file="Proj/file.js" data-method="Class.method" data-action="patch">',
        '  static async method(args) { /* complete method body, no "// ..." omissions */ }',
        '  </' + scr + '>',
        '• Whole-class swap / reset (ideal when turning a forked StarterTemplate into a new app while keeping exports): data-action="replace-class" (pass new class or methods) or data-action="clear-class" (resets to minimal constructor/run/destroy).',
        '• Full new file: <' + scr + ' data-file="Proj/NewFile.js">...</' + scr + '> (also <style>, <template> for HTML/docs, <svg>). Lazy-load optional Library/ modules via LunoLoader.lazyLoad(["Library/ThreeJSLoader.js"]) or LunoLoader.ensureDocsLoaded().',
        '• VECTOR ICONS (Library/SvgIcons.js): Draw clean 24x24 icons on demand via SvgIcons.draw("home", { size, color }) using DomBasics makeElement; keep apps lean by syncing per-app icon subsets (AppIcons.js) via 🧰 Tools -> Icon Library (Library/LunoIconLab.js) or SvgIcons.buildSubsetCode().',
        '• DUAL-MODE LEGO 3D ASSETS: Keep 3D apps composable with Workshop / WorkshopAssets by exposing buildInto(THREE, parentObj, opts) with +Z front & y=0 floor-seated local origin, static getAssetSpec(), and lazy app.loadAccuDraw() / CameraViewTools / ViewDepth3D hooks.',
        '• LIVE SVG LAB (zero-refresh 2D SVG tracing/editing via <' + scr + ' type="application/json" data-action="svg-patch">{...}</' + scr + '>, <svg data-action="svg-lab">...</svg>, or luno.svg()): pull Luno/docs/LunoSvgLabDoc.js for full schema.',
        '• ORDERED EXECUTION PIPELINE (3 EXPLICIT TARGETS — NEVER use deprecated RUN: CLIENT):',
        '  File patches save to disk first, then all RUN: SERVER / RUN: LUNO / RUN: APP blocks execute in EXACT DOCUMENT ORDER, automatically feeding each step\'s return value into the next step\'s `prev` (and `steps[index]` / `steps[data-id]`). All accept optional `data-id="name"`, `data-outbox="always|on-data|on-error|never"`, and `data-continue-on-error="true"`:',
        '  1) LOCAL NODE — RUN: SERVER (Node.js recon/transforms/GLB inspection; NEVER guess OS paths or assume node_modules—use env.rootDir [active project], env.webRootDir [parent workspace], env.lunoRootDir, LunoServer.resolveProjectBaseDir("Proj"), env.prev, env.steps, env.input, and Node built-ins):',
        '     <' + scr + ' data-file="RUN: SERVER" data-action="run-server" data-id="s1" data-outbox="on-data">const fs = require("fs"); return { root: env.rootDir };</' + scr + '>',
        '  2) LUNO COCKPIT — RUN: LUNO (runs in the Luno browser window; receives (UITools, ClientApp, luno) with luno.prev, luno.steps, luno.app(code, input, opts), luno.apps(), luno.server(code, input), luno.ext [Chrome extension live-tab RPC], luno.tp [Teleport], luno.svg, luno.glb, luno.outbox(title, data), luno.fs):',
        '     <' + scr + ' data-file="RUN: LUNO" data-action="run-luno" data-id="l1">return { prev: luno.prev, apps: await luno.apps() };</' + scr + '>',
        '  3) ACTIVE TARGET APP — RUN: APP (runs inside the live target app via built-in Library/LunoAppBridge.js—prefers iframe/tab opened by this Luno, then same-origin tab, then LunoExtension if installed; receives (app, env) where app is the booted app instance and env has prev, steps, container, meta, log(), sendToLuno(); optional data-project="Proj" and data-reload="true" to reload app after file patches):',
        '     <' + scr + ' data-file="RUN: APP" data-action="run-app" data-id="a1">return { info: env.getInfo(), prev: env.prev };</' + scr + '>',
        '• DEMAND-PAGED POWER DOCS & TOOLS (pull via luno-request only when working in these domains):',
        '  - Live SVG Lab (data-action="svg-patch" / luno.svg): Luno/docs/LunoSvgLabDoc.js',
        '  - Live Web Scraping (luno.ext / luno.tp) & GLB 3D Scraping (luno.glb): Luno/docs/LunoWebAndGlbScrapingDoc.js',
        '  - MIDI Controllers (Photo -> Nano Banana -> SVG -> 2D/3D, MidiInputHandler, MidiControlBridge & Guided Learn): Luno/docs/LunoMidiControllerDoc.js',
        '  - Image Slicer & Dual-BG Sprite Atlas: Library/SpriteAtlasKit.js, QuoraToys/js/MinimalStudioPageSlicer.js',
        '  - Extension Dictation & Site Scraping Handoff / Roadmap: LunoExtension/SITE_SCRAPING_HANDOFF.html, LunoExtension/DICTATION_ROADMAP.html',
        '  - Verified Site DOM Blueprints: Luno/docs/teleport/sites/ (quora, aistudio, llm-chat, youtube)'
      ].join('\n');
    }
  static getSyntaxSafetyRules() {
      return [
        'SAFETY RULES:',
        '1. Never write a literal closing script tag inside JS strings — split it: "</" + "script>".',
        '2. Never place nested triple backticks inside the ```html response block (breaks AI Studio markdown rendering); write documentation files as clean HTML (<template data-file="...html">) rather than markdown with fenced code blocks.',
        '3. Export ES6 classes to globalThis.ClassName and module.exports.',
        '4. Keep responses concise; do reconnaissance via RUN: SERVER (using env.rootDir / env.webRootDir) or luno-request before editing unfamiliar code.'
      ].join('\n');
    }
  static getAiStudioSpecificRules() {
    return [
      'GOOGLE AI STUDIO & GEMINI STREAMING RULES:',
      '• Keep method replacements surgical and modular so they stream cleanly.',
      '• Always maintain exact HTML container attribute names (data-file, data-method, data-action).',
      '• Never omit code inside surgical patches with comments like // ... keep complete methods.'
    ].join('\n');
  }

  static getClaudeSpecificRules() {
    return '• No downloadable zip files, artifacts, or split code blocks — emit ONE ```html block directly in the reply.';
  }
  static getChatGptSpecificRules() {
      return [
        'OPENAI CHATGPT SPECIFIC RULES:',
        '• Prefer surgical method patches over full file rewrites for existing codebase files.',
        '• Never split multiple file updates into separate language blocks.',
        '• Place all script, style, template, and svg containers in a single html container.',
        '• Include complete, executable code without truncated helper placeholders.'
      ].join('\n');
    }

  static assembleFullInstructions(flavorOverride) {
    var flavor = flavorOverride || LunoPromptInstructions.activeModelTarget || 'universal';
    var extra = '';
    if (flavor === 'claude') extra = LunoPromptInstructions.getClaudeSpecificRules();
    else if (flavor === 'chatgpt') extra = LunoPromptInstructions.getChatGptSpecificRules();

    var parts = [
      LunoPromptInstructions.getSystemPreamble(),
      LunoPromptInstructions.getEnglishSandwichRule(),
      LunoPromptInstructions.getSingleCodeBlockRule(),
      LunoPromptInstructions.getContainerDirectivesSpec(),
      LunoPromptInstructions.getSyntaxSafetyRules()
    ];
    if (extra) parts.push(extra);
    return parts.join('\n\n') + '\n';
  }
  static mountUI(container) {
    if (!container) return;
    container.innerHTML = '';

    var m = (typeof LunoUIComponents !== 'undefined' && LunoUIComponents.makeElement)
      ? LunoUIComponents.makeElement
      : function(tag, attrs) {
          var el = document.createElement(tag || 'div');
          if (attrs && typeof attrs === 'object') Object.assign(el, attrs);
          for (var i = 2; i < arguments.length; i++) {
            var c = arguments[i];
            if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
          }
          return el;
        };

    var currentFlavor = LunoPromptInstructions.activeModelTarget || 'universal';

    var flavorSelect = m('select', {
      id: 'luno-instruction-flavor-select',
      style: {
        background: '#0d1117',
        color: '#00f2fe',
        border: '1px solid #00f2fe',
        padding: '0.35rem 0.65rem',
        borderRadius: '6px',
        fontFamily: 'monospace',
        fontSize: '0.8rem',
        fontWeight: 'bold',
        cursor: 'pointer'
      },
      onchange: function(e) {
        LunoPromptInstructions.setModelTarget(e.target.value);
        LunoPromptInstructions.mountUI(container);
      }
    },
      m('option', { value: 'universal', selected: currentFlavor === 'universal' }, '🌐 Universal AI Preset'),
      m('option', { value: 'aistudio', selected: currentFlavor === 'aistudio' }, '🤖 Google AI Studio & Gemini'),
      m('option', { value: 'claude', selected: currentFlavor === 'claude' }, '🧠 Anthropic Claude'),
      m('option', { value: 'chatgpt', selected: currentFlavor === 'chatgpt' }, '⚡ OpenAI ChatGPT')
    );

    var sections = [
      { id: 'preamble', title: '1. System Role Preamble', text: LunoPromptInstructions.getSystemPreamble() },
      { id: 'sandwich', title: '2. English Sandwich Rule', text: LunoPromptInstructions.getEnglishSandwichRule() },
      { id: 'codeblock', title: '3. Single Code Block Rule', text: LunoPromptInstructions.getSingleCodeBlockRule() },
      { id: 'containers', title: '4. HTML Container Directives Spec', text: LunoPromptInstructions.getContainerDirectivesSpec() },
      { id: 'syntax', title: '5. Syntax & Parser Safety Rules', text: LunoPromptInstructions.getSyntaxSafetyRules() }
    ];

    var sectionCards = sections.map(function(sec) {
      return m('div', {
        style: { background: '#0d1117', border: '1px solid #30363d', borderRadius: '8px', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }
      },
        m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
          m('strong', { style: { color: '#00f2fe', fontSize: '0.85rem' } }, sec.title)
        ),
        m('pre', {
          style: { background: '#070a13', border: '1px solid #1e293b', borderRadius: '6px', padding: '0.55rem', color: '#7ee787', fontSize: '0.74rem', fontFamily: 'monospace', whiteSpace: 'pre-wrap', margin: 0, maxHeight: '160px', overflowY: 'auto' },
          textContent: sec.text
        }),
        m('div', { style: { display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' } },
          m('button', {
            style: { padding: '0.25rem 0.55rem', background: '#161b22', color: '#58a6ff', border: '1px solid #0088cc', borderRadius: '4px', fontSize: '0.7rem', cursor: 'pointer', fontFamily: 'monospace' },
            onclick: function() {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(sec.text);
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Copied rule to clipboard!', 'success', '📋');
              }
            }
          }, '📋 Copy Rule'),
          m('button', {
            style: { padding: '0.25rem 0.55rem', background: '#271052', color: '#d2a8ff', border: '1px solid #8257e5', borderRadius: '4px', fontSize: '0.7rem', cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' },
            onclick: function() {
              if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                OutboxQueue.addBundle('Rule: ' + sec.title, sec.text);
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Queued rule to Outbox!', 'success', '📤');
              }
            }
          }, 'Outbox ➔')
        )
      );
    });

    var masterCard = m('div', {
      style: {
        background: '#161b22',
        border: '2px solid #8257e5',
        borderRadius: '10px',
        padding: '1rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        boxShadow: '0 4px 16px rgba(130,87,229,0.2)'
      }
    },
      m('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' } },
        m('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' } },
          m('h3', { style: { color: '#d2a8ff', fontSize: '1.05rem', margin: 0 } }, '📋 Modular LLM Protocol Instruction Hub'),
          flavorSelect
        ),
        m('div', { style: { display: 'flex', gap: '0.4rem' } },
          m('button', {
            style: { padding: '0.4rem 0.75rem', background: '#238636', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', fontFamily: 'monospace' },
            onclick: function() {
              var full = LunoPromptInstructions.assembleFullInstructions(currentFlavor);
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(full);
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Copied Master Instructions (' + currentFlavor + ')!', 'success', '📋');
              }
            }
          }, '📋 Copy Master Prompt'),
          m('button', {
            style: { padding: '0.4rem 0.75rem', background: '#8257e5', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', fontFamily: 'monospace' },
            onclick: function() {
              var full = LunoPromptInstructions.assembleFullInstructions(currentFlavor);
              if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
                OutboxQueue.addBundle('Luno Protocol Instructions (' + currentFlavor + ')', full, { priority: 'high' });
                if (typeof ClientApp !== 'undefined' && ClientApp.showToast) ClientApp.showToast('Queued Master Instructions to Outbox!', 'success', '📤');
              }
            }
          }, '📤 Send to Outbox')
        )
      ),
      m('p', { style: { fontSize: '0.78rem', color: '#8b949e', margin: 0, lineHeight: '1.4' } },
        'These modular instruction blocks teach any LLM how to format files and surgical patches using the HTML Container Protocol.'
      ),
      m('div', { style: { display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.4rem' } }, ...sectionCards)
    );

    container.appendChild(masterCard);
  }

  static getSystemInstructions(flavorOverride) {
      return LunoPromptInstructions.assembleFullInstructions(flavorOverride);
    }
}

globalThis.LunoPromptInstructions = LunoPromptInstructions;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoPromptInstructions;