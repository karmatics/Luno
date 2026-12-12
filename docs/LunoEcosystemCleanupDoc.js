/**
 * LunoEcosystemCleanupDoc
 * In-app readable documentation covering the Luno-Sized Lego Architecture,
 * centralized Assets/ hub, Library/ modularization, Basic3D starter template,
 * cleanup ledger, and remaining loose ends.
 */
class LunoEcosystemCleanupDoc {
  static getSections() {
    return [
      {
        title: '1. Core Philosophy: Luno-Sized Lego Architecture',
        color: '#00f2fe',
        items: [
          'Small, Focused Modules: Keep individual JS files lean so Luno can inspect, patch, and verify them cleanly within context/package limits.',
          'Workshop as Pure Outer Shell: CyberpunkWorkshop outlines room walls, trusses, balcony, staircase, and parametric wall openings (e.g., movable/resizable fireplace cutout API coupled in real time with HoloFireplace). Props and exhibits live in WorkshopAssets or standalone apps.',
          'Dual-Mode Asset Apps: Standalone apps (Fireplace, ChristmasTree, CyberSteamPunk, teacup, Gears, DjController, human, PleasureAndPain) run independently AND mount into Workshop with optional expandable inspector dialogs.',
          'Promote Reusable Code to Library/ + Basic3D Template: Core 3D utilities (ModelLoader, Simple3dShapes, JogShuttleWheel, AccuDrawManipulator + manipulator/*, CadModules + cad/*) live once in Library/. Basic3D serves as the forkable starter template documenting Library/ Lego blocks.',
          'Single Assets/ Hub: Shared GLBs (microphone.glb [Shure SH55], guitar.glb, officechair.glb), HDRs (venice_sunset_1k.hdr), and shared cross-app images resolve via ThreeJSLoader.resolveAppUrl("Assets/...").'
        ]
      },
      {
        title: '2. Completed Refactoring & Deduplication (Batches #1-#17)',
        color: '#3fb950',
        items: [
          'Security: Stripped embedded GitHub PATs from .git/config in Gears, Workshop, and human.',
          'Assets/ Hub & Media Dedup: Removed unused/ugly root GLBs (retro_microphone.glb, vintage_microphone.glb, couch.glb, office_chair.glb), 27 duplicate venice_sunset_1k.hdr files, and 80.9 MB of duplicated JobsAndAI/situation images.',
          'Workshop & WorkshopAssets: Removed 10 pre-split leftovers and 3 GLBs from Workshop/; cleaned WorkshopAssets/src/; initialized git for Assets/ and WorkshopAssets/; added real-time parametric fireplace wall-cutout API (front/right/left) + live WorkshopRaycaster drag coupling.',
          'AccuDrawManipulator & CAD Hub: Split 5,254L Library/AccuDrawManipulator.js into 7 modules under Library/manipulator/ + 2,755L core facade with auto-expansion in LunoLoader & ThreeJSLoader; synced all 14 diverged CAD files from accuCad/js/ -> Library/cad/ and deduplicated 39 identical files (12,417L) out of accuCad/js/.',
          'Starter Template Promotion: Promoted ModelLoader.js, Simple3dShapes.js, and JogShuttleWheel.js into Library/, deduplicating 29 redundant copies across 3D apps and upgrading Basic3D as the forkable template.',
          'Quarantine, Comments, 3D src/ & _archive/: Removed _quarantine_commentsdocs (43,962L), Comments dead subfolders (26,644L + 2,719L), 23 runner.mjs copies, 12 unreferenced 3D src/ dirs (8,648L), Luno dead files (457L), Library dead files (3,070L), and fixed CadPlan/luno.json. Archived 12 retired/clone dirs (~96,892L) into _archive/.'
        ]
      },
      {
        title: '3. Remaining Loose Ends & Continuation Queue',
        color: '#d2a8ff',
        items: [
          'Workshop.js Shell Slimming: Workshop/Workshop.js (1,603L) still holds some exhibit mounting & UI forwarding wrappers that can gradually move into AssetCatalog adapters or WorkshopSidebarUI.',
          'AccuDrawManipulator.attach() HUD Split: attach() still contains ~780L of inline 3D HUD/chip DOM & canvas rendering that can be extracted to Library/manipulator/AccuDrawWidgetHud.js.',
          'Comments/ Library Overlap: Comments/js/ still holds local copies of CadPlanAardvark, CadPlanDocumentEditor, CadPlanItemNotes, and CommunityOracle alongside Library/.',
          'Heavy Model Centralization: human/ (robot.glb 45.6 MB, Xbot.glb, SambaDancing.fbx) and Portal/assets/models/ (ferrari.glb, dremel.glb) remain local to their repos for standalone GitHub Pages; evaluate linking via Assets/models/ if desired.',
          'Non-App Root Folders: temp/cadcraft/ (705 Rust files) and asdfasdf/ (4 JPGs) remain at workspace root for manual review.',
          'Git Token Rotation & Push: Revoke the previously exposed GitHub PAT on GitHub and push updated repos (including Assets/ and WorkshopAssets/).'
        ]
      }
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

    const wrap = m('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '0.85rem', fontFamily: 'monospace' }
    });

    for (const sec of LunoEcosystemCleanupDoc.getSections()) {
      const card = m('div', {
        style: {
          background: '#161b22',
          border: '1px solid #30363d',
          borderLeft: '4px solid ' + sec.color,
          borderRadius: '8px',
          padding: '0.9rem 1rem'
        }
      },
        m('h3', { style: { color: sec.color, margin: '0 0 0.55rem 0', fontSize: '0.95rem' } }, sec.title),
        m('ul', { style: { margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', color: '#c9d1d9', fontSize: '0.78rem', lineHeight: '1.45' } },
          ...sec.items.map(it => m('li', {}, it))
        )
      );
      wrap.appendChild(card);
    }
    container.appendChild(wrap);
  }

  static render(container) {
      return LunoEcosystemCleanupDoc.mountUI(container);
    }
}

globalThis.LunoEcosystemCleanupDoc = LunoEcosystemCleanupDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoEcosystemCleanupDoc;