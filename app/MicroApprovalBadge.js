class MicroApprovalBadge {
  constructor() {}

  static calculateMetrics(payloadText) {
      payloadText = payloadText || '';
      if (!payloadText || typeof payloadText !== 'string') {
        return { targets: 0, methodPatches: 0, methodDeletions: 0, serverScripts: 0, lunoScripts: 0, appScripts: 0, deprecatedClientScripts: 0, svgPatches: 0, contextRequests: 0, totalLines: 0 };
      }

      const parsed = typeof LunoPayloadParser !== 'undefined' && LunoPayloadParser.parse
        ? LunoPayloadParser.parse(payloadText)
        : { files: [], runSteps: [], svgPatches: [], requests: [] };

      const steps = Array.isArray(parsed.runSteps) ? parsed.runSteps : [];
      const lines = payloadText.split('\n');
      const methodPatches = parsed.files.filter(f => f.methodSpec || f.action === 'patch').length;
      const methodDeletions = parsed.files.filter(f => f.action === 'delete').length;
      const serverScripts = steps.filter(s => s.kind === 'server' || s.kind === 'peer-server').length;
      const lunoScripts = steps.filter(s => s.kind === 'luno').length;
      const appScripts = steps.filter(s => s.kind === 'app').length;
      const deprecatedClientScripts = steps.filter(s => s.kind === 'deprecated-client').length;
      const svgPatches = parsed.svgPatches ? parsed.svgPatches.length : 0;
      const contextRequests = parsed.requests ? parsed.requests.length : 0;
      const hasNonFile = serverScripts || lunoScripts || appScripts || deprecatedClientScripts || svgPatches || contextRequests;
      const targets = parsed.files.length || (hasNonFile ? 0 : (payloadText.trim() ? 1 : 0));

      return {
        targets,
        methodPatches,
        methodDeletions,
        serverScripts,
        lunoScripts,
        appScripts,
        deprecatedClientScripts,
        svgPatches,
        contextRequests,
        totalLines: lines.length
      };
    }

  static renderInlineBadge(payloadText, containerId) {
      containerId = containerId || 'inbox-metrics-badge';
      const el = typeof document !== 'undefined' ? document.getElementById(containerId) : null;
      if (!el) return;

      const m = MicroApprovalBadge.calculateMetrics(payloadText);
      const badges = [];

      if (m.targets > 0) {
        badges.push(`<span style="color:#58a6ff; font-weight:bold;">🎯 ${m.targets} target(s)</span>`);
      }
      if (m.methodPatches > 0) {
        badges.push(`<span style="color:#00f2fe; font-weight:bold;">✂️ ${m.methodPatches} patch</span>`);
      }
      if (m.methodDeletions > 0) {
        badges.push(`<span style="color:#ff7b72; font-weight:bold;">🗑️ ${m.methodDeletions} deletion</span>`);
      }
      if (m.svgPatches > 0) {
        badges.push(`<span style="color:#34d399; font-weight:bold;">🎨 ${m.svgPatches} svg live</span>`);
      }
      if (m.serverScripts > 0) {
        badges.push(`<span style="color:#e3b341; font-weight:bold;">⚡ ${m.serverScripts} server</span>`);
      }
      if (m.lunoScripts > 0) {
        badges.push(`<span style="color:#00f2fe; font-weight:bold;">🌙 ${m.lunoScripts} luno</span>`);
      }
      if (m.appScripts > 0) {
        badges.push(`<span style="color:#3fb950; font-weight:bold;">📱 ${m.appScripts} app</span>`);
      }
      if (m.deprecatedClientScripts > 0) {
        badges.push(`<span style="color:#ff7b72; font-weight:bold;">⚠️ ${m.deprecatedClientScripts} deprecated RUN: CLIENT</span>`);
      }
      if (m.contextRequests > 0) {
        badges.push(`<span style="color:#a371f7; font-weight:bold;">🧠 ${m.contextRequests} req</span>`);
      }

      let lineStats = `<span style="color:#8b949e;">📄 ${m.totalLines} lines</span>`;
      let inspectPill = (m.targets > 0 && typeof DiffApprovalModal !== 'undefined')
        ? `<span class="badge-inspect-link" style="color:#00f2fe; background:#003847; padding:0.1rem 0.4rem; border-radius:4px; font-weight:bold; cursor:pointer;" title="Click to inspect diffs now">🔍 Inspect</span>`
        : '';

      el.innerHTML = `
        <span style="display:inline-flex; align-items:center; gap:0.4rem; background:#0d1117; border:1px solid #30363d; padding:0.2rem 0.5rem; border-radius:12px; font-size:0.72rem; font-family:monospace; flex-wrap:wrap;">
          ${badges.join('<span style="color:#30363d;">|</span>')}
          ${badges.length > 0 ? '<span style="color:#30363d;">|</span>' : ''}
          ${lineStats}
          ${inspectPill ? ('<span style="color:#30363d;">|</span>' + inspectPill) : ''}
        </span>
      `;

      const inspectBtn = el.querySelector('.badge-inspect-link');
      if (inspectBtn) {
        inspectBtn.onclick = (e) => {
          e.stopPropagation();
          DiffApprovalModal.open({
            payloadText: payloadText,
            onConfirm: () => {}
          });
        };
      }
    }
}

globalThis.MicroApprovalBadge = MicroApprovalBadge;
if (typeof module !== "undefined" && module.exports) module.exports = MicroApprovalBadge;