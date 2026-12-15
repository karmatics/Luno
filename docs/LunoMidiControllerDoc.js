/**
 * LunoMidiControllerDoc
 * Demand-paged Power Doc & Living Docs chapter for building, wiring, and sharing
 * 2D SVG & 3D MIDI hardware controllers in Luno (Photo -> Nano Banana -> Vectorizer/SVG
 * -> Parametric 2D/3D Model -> Shared MidiInputHandler & MidiControlBridge Guided Learn).
 */
class LunoMidiControllerDoc {
  static getMeta() {
    return {
      kicker: 'Luno Power Tools • Web MIDI & Hardware Surfaces',
      title: '🎛️ Luno MIDI Controller Guide — Photo to 2D/3D & Guided Learn',
      subtitle: 'Turn any physical MIDI controller into an exact-dimension 2D SVG + optional 3D Lego asset, capture real hardware quirks with Guided Learn, and wire it cleanly without coupling personal hardware to shared apps.'
    };
  }

  static manifest() {
    return [
      {
        section: 'midi_photo_to_svg',
        partLabel: 'Part 1 • Exact Dimensions Without Guessing',
        title: 'Photo → Nano Banana Line Drawing → Vectorizer SVG → Canonical Model',
        blocks: [
          { id: 'p_photo_pipeline', type: 'p' },
          { id: 'sidebar_photo_steps', type: 'sidebar', kicker: 'Recommended Pipeline', title: '4-Step Hardware-to-SVG Recipe' }
        ]
      },
      {
        section: 'midi_dual_2d_3d',
        partLabel: 'Part 2 • Architecture & Separation of Concerns',
        title: '2D-First Surfaces, Optional 3D Lego & Keeping Personal Hardware Separate',
        blocks: [
          { id: 'p_architecture', type: 'p' },
          { id: 'sidebar_file_map', type: 'sidebar', kicker: 'Workspace Map', title: 'Shared Core vs. Example Hardware Projects' }
        ]
      },
      {
        section: 'midi_bus_and_learn',
        partLabel: 'Part 3 • Web MIDI Bus, Control Quirks & LLM Wiring',
        title: 'MidiInputHandler, MidiControlBridge & Guided Learn JSON Export',
        blocks: [
          { id: 'p_midi_bus', type: 'p' },
          { id: 'p_control_types', type: 'p' },
          { id: 'sidebar_learn_loop', type: 'sidebar', kicker: 'Zero-Guess Wiring', title: 'Guided Learn → Copy JSON → LLM Wiring Loop' }
        ]
      }
    ];
  }

  static p_photo_pipeline() {
    return [
      '**Why SVG-First Beats Guessing Dimensions:** Asking an LLM to eyeball knob/button coordinates from a raw photo leads to drift and wrong proportions. Instead, capture a **square-on, top-down photograph** of the physical MIDI device, then use an image generator (such as **Nano Banana**) to convert it into a crisp, **rectilinear line drawing** free of lens glare, reflections, and perspective skew.',
      '**Vectorize for Exact Geometry:** Paste the rectilinear line drawing (`Ctrl+V`) into Luno and send it to **⚡ Auto-Trace in SVG Lab** (or standalone `Vectorizer/index.html` — see `Luno/docs/LunoSvgLabDoc.js`). The resulting `.svg` (like `PianoMidiController/iconKeyboardPanel.svg` at `1952×2143`) gives exact pixel bounding boxes and centers for every button, slider, knob, wheel, and LED.',
      '**Extract One Canonical Model:** Store those measured coordinates once in a parametric spec (`ControlPanelModel.js` or `MidiControllerProfiles.js`). Fix minor camera artifacts right in the model—for example, centering rotary knobs on their **lowest base circle** (rather than a tilted top cap) and making paired Pitch/Mod wheel slots symmetric.'
    ];
  }

  static sidebar_photo_steps() {
    return [
      'Hardware-to-Model Pipeline:\n' +
      '1. Square-On Photo: Shoot the controller straight overhead with even lighting.\n' +
      '2. Nano Banana Rectilinear Pass: Prompt an image generator to convert the photo into a clean, flat, rectilinear black-on-white technical line drawing.\n' +
      '3. Vectorize to SVG: Paste into Luno -> ⚡ Auto-Trace in SVG Lab (or Vectorizer) and save the .svg into your controller project.\n' +
      '4. Parametric Model: Read exact pixel bounds/centers from the SVG into a single Model class (shared 1:1 by both 2D SVG and 3D builders).'
    ];
  }

  static p_architecture() {
    return [
      '**2D-First, 3D Optional:** Most day-to-day usage works best with a lightweight, floating **2D SVG** panel (`ControlPanelSvgRenderer.js` / `ControllerSurface2D.js` / `MidiSurface2D.js`). Reserve **3D hardware models** (`ControlPanel3DBuilder.js`, `DjController`) for demos, spatial visualization beside `Piano3D`, or `Workshop` scenes—and wire both 2D and 3D to the **same canonical model and `MidiControlBridge`** so states, LEDs, and MIDI Learn stay 100% synced.',
      '**Separate Personal Hardware From Shareable Core:** Never hardcode personal MIDI devices into shared apps (`Piano3D`, `AardvarkPlaylist`, `Workshop`). Instead, shared apps expose semantic **Target Adapters** (`PianoPerformanceKit.getMidiTargetSpec()` / `dispatchMidiAction()`, or `WorkshopAssets/SceneControlRouter.js`). Personal controller projects (`PianoMidiController/` for iCON iKeyboard X, `DjController/` for DJ-Tech MIX-101) stay self-contained, pluggable examples that anyone can copy or swap for their own hardware.',
      '**Dual-Mode Lego 3D Hooks:** Expose `buildInto(THREE, parentObj, opts)` (+Z front, `y=0` floor-seated), `static getAssetSpec()`, and `static openOverlayForTarget({ perfCtrl, piano, mode, env })` so any controller drops into `WorkshopAssets/ExternalAssetAdapters.js` and `Piano3D`'s `🎛️ Panel` button seamlessly.'
    ];
  }

  static sidebar_file_map() {
    return [
      'Shareable Core (Library/):\n' +
      '• Library/MidiInputHandler.js — Single shared Web MIDI bus (inputs, outputs, priority & claim-before-note routing)\n' +
      '• Library/MidiControlBridge.js — Hardware-agnostic decoder, persistence, LED feedback, Guided Learn wizard & LLM JSON export\n' +
      '• Library/PianoPerformanceKit.js — Universal MIDI Target Adapter (getMidiTargetSpec / dispatchMidiAction) for Piano3D & AardvarkPlaylist\n' +
      '\n' +
      'Optional Hardware Examples:\n' +
      '• PianoMidiController/ — iCON iKeyboard X (SVG -> ControlPanelModel -> 2D SVG + 3D Builder + openOverlayForTarget)\n' +
      '• DjController/ — DJ-Tech MIX-101 (mm profile -> 2D ControllerSurface2D + 3D HardwareBuilder)\n' +
      '• WorkshopAssets/SceneControlRouter.js & ExternalAssetAdapters.js — 3D scene target routing & Lego registration'
    ];
  }

  static p_midi_bus() {
    return [
      '**Never Overwrite `input.onmidimessage`:** Always connect through `Library/MidiInputHandler.js` (`await MidiInputHandler.initAsync()`, `MidiInputHandler.addHandler(fn, { priority, portFilter })`). Multiple listeners coexist cleanly on the same page.',
      '**Preventing Control vs. Piano Note Collisions:** DAW/Mackie control panels (like the iCON iKeyboard X) often emit `Note On/Off` (`0x90`/`0x80`) for transport buttons (`Play`, `Stop`, `Rec`, `Solo`, `Mute`) or capacitive fader touch-sense. `MidiControlBridge` registers at `priority: 25` and returns `true` (claiming bound control signatures) so those packets never fall through to `priority: 0` piano keybed note listeners (`Piano3DAsset`, `AardvarkPlaylist/js/MidiInputManager.js`).',
      '**Bidirectional LED Feedback:** Use `bridge.sendFeedback(controlId, { lit, value })` (powered by `MidiInputHandler.send(bytes, portFilter)`) to illuminate physical controller button LEDs and meter rings from software state.'
    ];
  }

  static p_control_types() {
    return [
      '**Distinguishing Hardware Control Behaviors:** Real MIDI devices mix very different signal types on the same panel, and `MidiControlBridge` classifies and decodes each:',
      '• **`button`** (`momentary` or `toggle`): Note `0x90`/`0x80` or CC `0xB0` (`>=64` press, `0` release). Supports press/release events and LED feedback.',
      '• **`pot` / `fader`**: Continuous 7-bit CC (`0..127`), 14-bit CC MSB/LSB pairs (`CC 0..31` + `32..63`), or 14-bit PitchBend (`0xE0`). Optional soft-takeover (`SceneControlRouter.applySmartSlider`).',
      '• **`encoder` / `jog`**: Infinite rotary wheels—auto-detects relative offset-binary (`64±n`), 2s-complement (`1..16` / `112..127`), or absolute wrap deltas.',
      '• **`wheel`**: Spring-return bipolar PitchBend (`0xE0`, center `0.5`) vs. unipolar Mod wheel (`CC#1`, `0..1`).',
      '• **`touch_fader`**: Capacitive finger strips—supports CC, 14-bit Mackie PitchBend faders, and optional paired touch-sense Note (`touchSig`) + value streams.'
    ];
  }

  static sidebar_learn_loop() {
    return [
      'Guided Learn -> LLM Wiring Workflow:\n' +
      '1. Open the Guided Learn dialog: bridge.openLearnWizard({ env }) (or hold any 2D/3D control while moving physical hardware).\n' +
      '2. Step through each button, knob, encoder, touch strip, and wheel—MidiControlBridge logs raw packets, min/max, unique counts, and inferred encoding.\n' +
      '3. Click "📋 Copy JSON for LLM" to export a compact luno-midi-learn-report-v1 bundle (ports + controls + observed signals + active targetActions).\n' +
      '4. Paste the JSON into Luno and ask the LLM to write the final action mapping & quirks handling for your device!'
    ];
  }
}

globalThis.LunoMidiControllerDoc = LunoMidiControllerDoc;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoMidiControllerDoc;