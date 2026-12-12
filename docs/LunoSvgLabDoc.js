/**
 * LunoSvgLabDoc
 * Compact demand-paged Power Doc & Living Docs chapter for Luno SVG Lab.
 * Teaches any LLM thread how to trace, live-patch, sample colors, score mismatches,
 * and save clean standalone .svg assets with zero browser refresh.
 */
class LunoSvgLabDoc {
  static getMeta() {
    return {
      kicker: 'Luno Power Tools • 2D Vector Studio',
      title: '🎨 Luno SVG Lab — Live Zero-Refresh Tracing & Protocol',
      subtitle: 'Drive the lazy-loaded 2D SVG studio directly via data-action="svg-patch" or luno.svg() — trace reference images, sample exact pixel colors, measure mismatch hotspots, and export clean SVGs.'
    };
  }

  static manifest() {
    return [
      {
        section: 'svglab_workflow',
        partLabel: 'Part 1 • Recommended AI Workflow',
        title: 'Reference-First Vector Tracing (Nano Banana → SVG Lab)',
        blocks: [
          { id: 'p_workflow', type: 'p' },
          { id: 'sidebar_stages', type: 'sidebar', kicker: 'Fast Convergence Loop', title: '4-Stage Precision Tracing Recipe' }
        ]
      },
      {
        section: 'svglab_protocol',
        partLabel: 'Part 2 • Zero-Refresh Live Patching',
        title: 'Direct Protocol Containers (data-action="svg-patch" & "svg-lab")',
        blocks: [
          { id: 'p_protocol_overview', type: 'p' },
          { id: 'sidebar_patch_schema', type: 'sidebar', kicker: 'JSON Schema', title: 'Declarative Patch Keys & $palette Tokens' }
        ]
      },
      {
        section: 'svglab_client_api',
        partLabel: 'Part 3 • Reference Intelligence & Scripting',
        title: 'Programmatic luno.svg() API in RUN: CLIENT',
        blocks: [
          { id: 'p_client_api', type: 'p' },
          { id: 'sidebar_power_tools', type: 'sidebar', kicker: 'Ecosystem Parity', title: 'Lazy-Loaded Power Tools Suite (SVG Lab, GLB Lab, Image Slicer)' }
        ]
      }
    ];
  }

  static p_workflow() {
      return [
        '**Core Idea (Hybrid Vectorizer → SVG Lab → LLM Polish):** Users can paste any image (`Ctrl+V` or Paste button) anywhere in Luno — `Library/LunoImagePasteRouter.js` pops up a thumbnail chooser to route straight into **⚡ Auto-Trace in SVG Lab**, **🎨 SVG Lab**, **🚀 Standalone Vectorizer (`Vectorizer/index.html`)**, **✏️ QuoraToys Image Editor/Annotator**, or **💾 Save PNG to Project**.',
        '**Built-In Pure-JS Vectorizer (`⚡ Auto-Trace`):** Inside SVG Lab (or standalone `Vectorizer/`), clicking **`⚡ Auto-Trace`** lazily loads the pure-JS OKLab planar vectorizer worker (`Vectorizer/js/core/VectorizerClient.js` + `VectorizerWorker.js`). Its cached `MergeTree` lets the user slide **`Detail`** in real time (`Flat / AI` or `Photo` presets) to generate a clean, gap-free shared-edge Bézier SVG in ~1 second — no manual LLM block-in required unless desired. Pull `Vectorizer/VECTORIZER_SPEC.html` if modifying the vectorizer engine itself.',
        '**Drag-to-Zoom Focus & 2×2 Quad:** Click-and-drag any box directly on the SVG Lab stage to snap into a live **`🔍 Focus`** view with auto-tightened grid spacing. Toggle **`Outline`**, **`Diff`** (`ΔRGB` boosted error where black = match, or `±Signed` Red/Cyan), **`Side-by-Side`**, or **`Quad`** (2×2 live Ref / SVG / Outline / Pixel Diff).',
        '**1-Click Dual Export (`🎯 Focus Capture`):** Copies the high-res **2×2 Diagnostic Quad PNG** straight to your clipboard (`Ctrl+V` into chat) AND simultaneously stages a scoped **Focus JSON Digest** (exact box bounds, dominant box colors, mismatch hotspots, and only the SVG shapes intersecting that box) into **Luno\'s Outbox**!'
      ];
    }

  static sidebar_stages() {
      return [
        '4-Stage Precision Loop:\n' +
        '1. Paste & Auto-Trace: Press Ctrl+V anywhere in Luno with an image → pick ⚡ Auto-Trace in SVG Lab (or open SVG Lab and click ⚡ Auto-Trace). Tune the live cached Detail slider until base geometry is clean.\n' +
        '2. Drag-to-Zoom Detail Focus: Drag a box around one detail (e.g. a wheel, logo, or face), toggle Quad mode, and click 🎯 Focus Capture (Quad PNG → Clipboard, Scoped JSON + box colors + overlapping shapes → Outbox).\n' +
        '3. Pixel Diff Convergence: Use ΔRGB (black = exact match, glowing channels = RGB error) or ±Signed (Red = extra/brighter SVG, Cyan = missing Ref) to refine specific shapes cleanly by ID.\n' +
        '4. Clean Export: Inspect Side-by-Side / Quad on Full frame, then save clean `.svg` (or lossless `.svglab.json`) straight into the active project via 💾 Save.'
      ];
    }
  static p_protocol_overview() {
    return [
      '**Zero-Boilerplate Live Patch Container:** Emit `<script type="application/json" data-action="svg-patch" data-view="full">` inside your single `html` code fence. Luno lazy-loads `LunoSvgLab` if closed, applies the patch live, flashes the viewport border, and keeps Outbox clean (add `data-outbox="always"` if you want the updated summary staged back).',
      '**Raw SVG Import Container:** Emit `<svg data-action="svg-lab" viewBox="0 0 1600 900">...</svg>` to parse any raw `<svg>` directly into editable keyed layers and shapes.'
    ];
  }

  static sidebar_patch_schema() {
    return [
      'Declarative svg-patch JSON Keys:\n' +
      '• reset: true — clear current SVG before applying patch\n' +
      '• stage: { name, stageLabel, width, height, bg, includeBgInExport }\n' +
      '• palette: { key: "#hex" | null } — use "$key" in any fill/stroke\n' +
      '• views: { id: { label, x, y, w, h, majorStep?, minorStep? } | null }\n' +
      '• guides: { clear?, primitives: [{ id, type:"circle"|"ellipse"|"rect", cx, cy, r|rx, ry, rot, color }], guides: [{ id, points:[[x,y],...], color, dashed }], landmarks: [{ id, x, y }] }\n' +
      '• defs: [{ id, tag:"linearGradient", attrs:{...}, children:[...] }]\n' +
      '• layers: [{ id, label, visible?, opacity?, outlineColor?, transform?, replaceElements?, moveBefore?, moveAfter?, delete?, elements:[...] }]\n' +
      '• elements (or shapes): [{ id, layer?, tag:"path"|"ellipse"|"circle"|"rect"|"polygon"|"polyline"|"line"|"text"|"g", attrs:{...}, text?, children?, visible?, outlineColor?, moveBefore?, moveAfter?, delete? }] — existing IDs merge attrs cleanly!\n' +
      '• deleteIds: ["id1", "id2"], layerOrder: ["bg", "mid", "top"]\n' +
      '• viewId: "head", display: { showRef, dimRef, showGrid, showGuides, showArt, outlineOnly, diffMode, artOpacity, showLayers }'
    ];
  }

  static p_client_api() {
      return [
        '**`RUN: CLIENT` Helper (`await luno.svg(opts)`):** Lazy-loads `Library/SvgLabModel.js` + `Library/LunoSvgLab.js`, opens/focuses the dialog, and returns a rich handle:',
        '- **Live Edits & Auto-Trace:** `svg.patch(patchObj)`, `svg.importSvg(svgStr)`, `await svg.autoTrace({ preset: "flat"|"photo", detail: 0.65 })`, `svg.setView(id)`, `svg.setDisplay({ quadMode, diffMode, diffAlgo, ... })`, `svg.undo()`, `svg.redo()`.',
        '- **Focus & Diagnostics:** `await svg.captureFocus(viewId)`, `await svg.renderQuadToCanvas(viewId)`, `await svg.renderPixelDiffCanvas(viewId, { algo: "rgb-boost" | "signed" })`, `svg.getElementsInBounds(bounds)`, `svg.analyzeReference({ createView: true })`, `svg.samplePixel(x, y)`, `svg.samplePoints(pts)`, `svg.sampleRegion(x, y, w, h)`, `await svg.computeMismatch(viewId)`.',
        '- **Workspace I/O & Outbox:** `await svg.saveToProject("assets/name.svg")`, `await svg.loadFromProject("assets/name.svg")`, `await svg.stageDigestToOutbox()`, `svg.getSvg()`, `svg.summary()`.'
      ];
    }

  static sidebar_power_tools() {
      return [
        'Luno Lazy Power Tools Architecture:\n' +
        '• Zero startup bloat — all tools live in Library/ or sibling apps and load only when invoked from 🧰 Tools ▾, global image Ctrl+V, or luno.*.\n' +
        '• 🎨 SVG Lab (2D): Library/SvgLabModel.js + Library/LunoSvgLab.js → luno.svg()\n' +
        '• ⚡ Pure-JS Vectorizer: Vectorizer/ (Worker-backed OKLab planar vectorizer + MergeTree Detail slider, wired into SVG Lab ⚡ Auto-Trace; spec at Vectorizer/VECTORIZER_SPEC.html)\n' +
        '• 🖼️ Image Paste Router: Library/LunoImagePasteRouter.js (Ctrl+V / Paste image anywhere in Luno → route to Auto-Trace, SVG Lab, Vectorizer, QuoraToys, or Project PNG save)\n' +
        '• 🔬 GLB Lab (3D): Library/LunoGlbLab.js + Library/GlbInspectorKit.js → luno.glb()\n' +
        '• ✂️ Image Slicer & Annotator: Library/SpriteAtlasKit.js + QuoraToys/index.html'
      ];
    }
}

globalThis.LunoSvgLabDoc = LunoSvgLabDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoSvgLabDoc;