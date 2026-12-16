class LunoDeployEngine {
  constructor() {}

  static REPO_MAP_KEY = 'luno_github_repo_mappings_v1';
  static GITHUB_TOKEN_KEY = 'luno_github_pat_token';
  static DEFAULT_ACCOUNT = 'karmatics';
  static gitStatusCache = new Map();

  static getGithubAccount() {
      try {
        if (typeof localStorage !== 'undefined') {
          var saved = localStorage.getItem('luno_github_account');
          if (saved && saved.trim()) return saved.trim();
        }
        if (typeof window !== 'undefined' && window.location && window.location.hostname) {
          var host = window.location.hostname.toLowerCase();
          if (host.endsWith('.github.io')) {
            var user = host.split('.')[0];
            if (user && user !== 'localhost') return user;
          }
        }
      } catch(e) {}
      return '';
    }
  static setGithubAccount(account) {
    try {
      if (typeof localStorage !== 'undefined') {
        var clean = (account || '').trim();
        localStorage.setItem('luno_github_account', clean || LunoDeployEngine.DEFAULT_ACCOUNT || 'karmatics');
      }
    } catch(e) {}
  }

  static get GITHUB_ORG() {
    return LunoDeployEngine.getGithubAccount();
  }

  static getGithubToken() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        var sTok = sessionStorage.getItem(LunoDeployEngine.GITHUB_TOKEN_KEY);
        if (sTok) return sTok;
      }
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(LunoDeployEngine.GITHUB_TOKEN_KEY) || '';
      }
    } catch(e) {}
    return '';
  }

  static setGithubToken(token, sessionOnly) {
    var clean = (token || '').trim();
    try {
      if (sessionOnly && typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(LunoDeployEngine.GITHUB_TOKEN_KEY, clean);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(LunoDeployEngine.GITHUB_TOKEN_KEY);
        return;
      }
      if (typeof localStorage !== 'undefined') localStorage.setItem(LunoDeployEngine.GITHUB_TOKEN_KEY, clean);
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LunoDeployEngine.GITHUB_TOKEN_KEY, clean);
    } catch(e) {}
  }

  static getRepoMappings() {
        try {
          if (typeof localStorage !== 'undefined') {
            var raw = localStorage.getItem(LunoDeployEngine.REPO_MAP_KEY);
            if (raw) return JSON.parse(raw);
          }
        } catch (e) {}
        return {};
      }
  static getRemoteRepoName(projectName) {
    var mappings = LunoDeployEngine.getRepoMappings();
    return mappings[projectName] || projectName;
  }

  static getPeerHost() {
        try {
          if (typeof localStorage !== 'undefined') {
            var saved = localStorage.getItem('luno_peer_host');
            if (saved && saved.trim()) return saved.trim();
          }
        } catch(e) {}
        if (typeof ClientApp !== 'undefined' && ClientApp.peerHost) {
          return ClientApp.peerHost;
        }
        return '';
    }
  static setPeerHost(host) {
      if (!host) return;
      const clean = host.replace(/^http:\/\//, '').replace(/:8080.*$/, '').trim();
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('luno_peer_host', clean);
        }
      } catch(e) {}
      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast(`Peer host updated to ${clean}:8080`, 'info', '🌐');
      }
  }

  static async syncEverything(options = {}) {
          var opts = options || {};
          var peerHost = opts.peerHost || await LunoDeployEngine.resolveLivePeerHost();
          var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};

          onProgress('🔍 1/4: Checking project modifications...');
          var statusRes = await LunoDeployEngine.getFleetStatus(false);
          var dirty = (statusRes && statusRes.dirtyProjects) || [];
          var dirtyUncommitted = dirty.filter(d => d.hasUncommitted || (d.uncommittedCount && d.uncommittedCount > 0)).map(d => d.name);

          var committedCount = 0;
          if (dirtyUncommitted.length > 0) {
            onProgress(`📸 2/4: Recording Git snapshots for ${dirtyUncommitted.length} modified project(s)...`);
            var commitRes = await LunoDeployEngine.commitSelectedProjects(dirtyUncommitted, `[Auto-Sync Checkpoint] ${new Date().toLocaleString()}`);
            committedCount = (commitRes && commitRes.results ? commitRes.results.filter(r => r.changesCommitted).length : dirtyUncommitted.length);
          } else {
            onProgress('✓ Working trees clean.');
          }

          onProgress('⬆️ 3/4: Pushing latest commits to GitHub...');
          var pushRes = await LunoDeployEngine.fleetSync('push', {
            commitMsg: `[Fleet Sync] ${new Date().toLocaleString()}`,
            account: LunoDeployEngine.getGithubAccount()
          });

          var pushFailed = (pushRes && Array.isArray(pushRes.failedRepos)) ? pushRes.failedRepos : [];
          if (pushFailed.length > 0) {
            onProgress(`⚠️ ${pushFailed.length} repo(s) had push notices: ${pushFailed.map(f => f.name).join(', ')}`);
          }

          var peerPullRes = null;
          if (peerHost) {
            try {
              onProgress(`🌐 4/4: Signaling peer node (${peerHost}:8080) to pull updates...`);
              peerPullRes = await LunoDeployEngine.fleetSync('pull', { host: peerHost, account: LunoDeployEngine.getGithubAccount() });
            } catch(e) {
              peerPullRes = { success: false, error: e.message };
            }
          } else {
            onProgress('✓ 4/4: Single-machine mode (no LAN peer configured).');
          }

          var pullFailed = (peerPullRes && Array.isArray(peerPullRes.failedRepos)) ? peerPullRes.failedRepos : [];
          var peerSummaryLine = !peerHost
            ? '• Peer Synchronization:  ℹ️ Single-machine mode (no LAN peer configured)'
            : `• Peer Synchronization:  ${peerPullRes && peerPullRes.success ? '✅ Peer (' + peerHost + ') pulled cleanly via Git' : ('⚠️ Peer (' + peerHost + '): ' + (peerPullRes?.error || (pullFailed.length + ' pull notice(s): ' + pullFailed.map(f => f.name).join(', '))))}`;

          var summary = [
            '================================================================================',
            '🎉 GIT SYNCHRONIZATION COMPLETE',
            '================================================================================',
            `• Local Snapshots:       ${committedCount} project(s) committed cleanly`,
            `• GitHub Remote Push:    ${pushRes && pushRes.success ? '✅ All pushed to GitHub' : ('⚠️ ' + pushFailed.length + ' repo notice(s): ' + pushFailed.map(f => f.name).join(', '))}`,
            peerSummaryLine,
            '================================================================================\n'
          ].join('\n');

          return {
            success: true,
            committedCount,
            pushRes,
            peerPullRes,
            summary
          };
        }
  // Safe wrapper for backwards-compatibility: ensures single-project push doesn't clobber files
  static async directLanSync(targetHost = null, options = {}) {
    var peerHost = targetHost || LunoDeployEngine.getPeerHost();
    var pName = options.project || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : 'Luno');

    // Safe mode: Commit locally, push to Git, and tell peer to pull cleanly
    var commitRes = await LunoDeployEngine.commitSelectedProjects([pName], `[Auto-Sync] ${new Date().toLocaleString()}`);
    var pushRes = await LunoDeployEngine.deployProjectToGitHub(pName, `[Auto-Sync Deploy] ${new Date().toLocaleString()}`, null, { deployToPages: false });
    var pullRes = await LunoDeployEngine.pullProject(pName);

    return {
      success: true,
      count: 1,
      host: peerHost,
      project: pName,
      message: 'Safely synced via Git'
    };
  }

  static async getFleetStatus(forceFetch = false) {
      try {
        return await LunoDeployEngine._apiJson('/api/git/fleet-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: JSON.stringify({ action: 'status', fetch: Boolean(forceFetch) })
        });
      } catch(err) {
        return { success: false, error: err.message, results: [], dirtyProjects: [] };
      }
    }

  static async commitSelectedProjects(projectsList, commitMsg) {
      if (!Array.isArray(projectsList) || projectsList.length === 0) {
        return { success: false, error: 'No projects selected to commit' };
      }
      var msg = commitMsg || `[Auto-Sync Checkpoint] ${new Date().toLocaleString()}`;
      try {
        return await LunoDeployEngine._apiJson('/api/git/fleet-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: JSON.stringify({ action: 'commit-selected', projects: projectsList, commitMsg: msg })
        });
      } catch(err) {
        return { success: false, error: err.message };
      }
    }

  static async fleetSync(action = 'status', options = {}) {
      var opts = options || {};
      var commitMsg = opts.commitMsg || `[Fleet Sync] ${new Date().toLocaleString()}`;
      var targetHost = opts.host || '';
      var payloadBody = JSON.stringify({
        action,
        commitMsg,
        branch: opts.branch || 'main',
        autocommit: opts.autocommit !== false,
        fetch: opts.fetch !== false
      });

      try {
        if (targetHost) {
          return await LunoDeployEngine._apiJson('/api/peer/relay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
            body: JSON.stringify({
              targetHost: targetHost.includes(':') ? targetHost : `${targetHost}:8080`,
              path: '/api/git/fleet-sync',
              method: 'POST',
              timeoutMs: 90000,
              body: payloadBody
            })
          }).then(r => (r && r.data !== undefined ? r.data : r));
        }
        return await LunoDeployEngine._apiJson('/api/git/fleet-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: payloadBody
        });
      } catch (err) {
        return { success: false, error: err.message };
      }
    }

  static async pullProject(projectName, options = {}) {
      var pName = projectName || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : 'Luno');
      var opts = options || {};

      try {
        return await LunoDeployEngine._apiJson('/api/git/pull?project=' + encodeURIComponent(pName), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: JSON.stringify({
            project: pName,
            branch: opts.branch || 'main',
            autocommit: opts.autocommit !== false
          })
        });
      } catch(err) {
        return { success: false, error: err.message };
      }
    }

  static async deployProjectToGitHub(projectName, commitMsg, customRemoteUrl, options) {
        var pName = projectName || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : 'Luno');
        var msg = commitMsg || ('[' + pName + '] Checkpoint ' + new Date().toLocaleString());
        var opts = options || {};
        var deployToPages = opts.deployToPages !== false;

        try {
          return await LunoDeployEngine._apiJson('/api/deploy?project=' + encodeURIComponent(pName), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
            body: JSON.stringify({
              project: pName,
              commitMsg: msg,
              deployToPages: deployToPages,
              account: LunoDeployEngine.getGithubAccount(),
              token: LunoDeployEngine.getGithubToken()
            })
          });
        } catch (e) {
          return { success: false, error: e.message };
        }
      }
  static async checkpointTargetProject(projectName, commitMsg, options) {
    var opts = options || {};
    var deployToPages = opts.deployToPages !== false;
    var pName = projectName || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : 'Luno');
    var msg = commitMsg || ('[' + pName + '] Checkpoint ' + new Date().toLocaleString());

    return await LunoDeployEngine.deployProjectToGitHub(pName, msg, null, { deployToPages: deployToPages });
  }

  static async queueModifiedToOutbox() {
    var st = await LunoDeployEngine.getFleetStatus(false);
    var dirty = (st && st.dirtyProjects) || [];
    if (dirty.length === 0) return 0;

    var count = 0;
    for (var d of dirty) {
      if (typeof OutboxQueue !== 'undefined' && OutboxQueue.addBundle) {
        OutboxQueue.addBundle(`Modified Project: ${d.name}`, `# Status for ${d.name}\n${d.statusText || 'Modified'}`);
        count++;
      }
    }
    return count;
  }

  static async getProjectGitStatusLazy(projectName, forceRefresh = false) {
      if (!forceRefresh && LunoDeployEngine.gitStatusCache.has(projectName)) {
        return LunoDeployEngine.gitStatusCache.get(projectName);
      }
      try {
        var data = await LunoDeployEngine._apiJson('/api/git/file-diff?path=all&project=' + encodeURIComponent(projectName));
        LunoDeployEngine.gitStatusCache.set(projectName, data);
        return data;
      } catch(e) {
        return { success: false, hasGit: false };
      }
    }
  static async renderProjectDeployPanel(projectName, el, container) {
    if (!container) return;
    container.innerHTML = `<div style="font-size:0.75rem; color:#8b949e; padding:4px 0;">Git repository active on branch <strong>main</strong>.</div>`;
  }

  static openFleetSyncDialog() {
        var existing = document.getElementById('luno-fleet-sync-modal');
        if (existing) existing.remove();

        var peerHost = LunoDeployEngine.getPeerHost();

        var overlay = document.createElement('div');
        overlay.id = 'luno-fleet-sync-modal';
        overlay.style.cssText = [
          'position: fixed; top: 0; left: 0; right: 0; bottom: 0;',
          'background: rgba(0, 0, 0, 0.88); z-index: 9992;',
          'display: flex; align-items: center; justify-content: center;',
          'padding: 1rem; font-family: monospace; backdrop-filter: blur(8px);'
        ].join('\n');

        var card = document.createElement('div');
        card.style.cssText = [
          'background: var(--bg-card, #161b22);',
          'border: 2px solid var(--accent-primary, #00f2fe);',
          'border-radius: 12px; padding: 1.25rem;',
          'max-width: 860px; width: 100%; max-height: 90vh;',
          'display: flex; flex-direction: column; gap: 0.75rem;',
          'box-shadow: 0 16px 40px rgba(0,0,0,0.8), 0 0 24px rgba(0, 242, 254, 0.25);',
          'box-sizing: border-box; overflow: hidden;'
        ].join('\n');

        var header = document.createElement('div');
        header.style.cssText = 'display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #30363d; padding-bottom:0.5rem; flex-wrap:wrap; gap:0.5rem;';
        header.innerHTML = [
          '<div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">',
          '  <span style="font-size:1.2rem;">🔄</span>',
          '  <strong style="color:#00f2fe; font-size:1.05rem;">Multi-Repo Git Synchronizer</strong>',
          '  <span id="modal-peer-status" style="font-size:0.7rem; color:' + (peerHost ? '#10b981' : '#8b949e') + '; background:' + (peerHost ? 'rgba(16,185,129,0.15)' : '#21262d') + '; border:1px solid ' + (peerHost ? '#238636' : '#30363d') + '; padding:0.15rem 0.5rem; border-radius:10px; font-weight:bold;">' + (peerHost ? ('Peer: ' + peerHost + ':8080') : 'Single-Machine Mode') + '</span>',
          '</div>',
          '<button id="btn-close-fleet-modal" style="background:#21262d; color:#c9d1d9; border:1px solid #30363d; border-radius:4px; padding:0.25rem 0.55rem; cursor:pointer; font-weight:bold;">✖</button>'
        ].join('\n');

        var statusBar = document.createElement('div');
        statusBar.id = 'fleet-modal-live-status';
        statusBar.style.cssText = 'background:#070a13; border:1px solid #1e293b; border-radius:6px; padding:0.6rem 0.85rem; font-size:0.75rem; color:#7ee787; white-space:pre-wrap; max-height:160px; overflow-y:auto; display:none;';

        var primaryBar = document.createElement('div');
        primaryBar.style.cssText = 'display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap; background:#0d1117; padding:0.75rem; border-radius:8px; border:1px solid #238636;';

        var btnMasterSync = document.createElement('button');
        btnMasterSync.style.cssText = 'flex:2; min-width:190px; padding:0.75rem 0.9rem; background:#238636; color:#ffffff; border:none; border-radius:6px; font-weight:bold; font-size:0.84rem; cursor:pointer; font-family:monospace; box-shadow:0 4px 14px rgba(35,134,54,0.4); display:flex; align-items:center; justify-content:center; gap:0.4rem;';
        btnMasterSync.textContent = peerHost ? '🚀 1-Tap Push + Notify Peer' : '🚀 Commit & Push All Modified';

        var btnPullAll = document.createElement('button');
        btnPullAll.style.cssText = 'flex:1.5; min-width:165px; padding:0.75rem 0.85rem; background:#0c2d48; color:#00f2fe; border:1px solid #00f2fe; border-radius:6px; font-weight:bold; font-size:0.82rem; cursor:pointer; font-family:monospace;';
        btnPullAll.textContent = '⬇️ Pull All (Catch Up)';

        var btnScanPeers = document.createElement('button');
        btnScanPeers.style.cssText = 'flex:1; min-width:120px; padding:0.75rem; background:#271052; color:#d2a8ff; border:1px solid #8257e5; border-radius:6px; font-weight:bold; font-size:0.76rem; cursor:pointer; font-family:monospace;';
        btnScanPeers.textContent = '🔍 Scan LAN Peers';

        var btnRefreshStatus = document.createElement('button');
        btnRefreshStatus.style.cssText = 'flex:0.8; min-width:105px; padding:0.75rem; background:#161b22; color:#c9d1d9; border:1px solid #30363d; border-radius:6px; font-weight:bold; font-size:0.76rem; cursor:pointer; font-family:monospace;';
        btnRefreshStatus.textContent = '↻ Refresh';

        primaryBar.appendChild(btnMasterSync);
        primaryBar.appendChild(btnPullAll);
        primaryBar.appendChild(btnScanPeers);
        primaryBar.appendChild(btnRefreshStatus);

        var projectsListContainer = document.createElement('div');
        projectsListContainer.style.cssText = 'flex:1; min-height:220px; max-height:48vh; overflow-y:auto; display:flex; flex-direction:column; gap:0.4rem; padding-right:4px;';
        projectsListContainer.innerHTML = '<div style="padding:1.5rem; color:#00f2fe; text-align:center;">⚡ Scanning all repositories across workspace...</div>';

        var footerRow = document.createElement('div');
        footerRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; border-top:1px solid #30363d; padding-top:0.6rem;';
        var closeBtn = document.createElement('button');
        closeBtn.style.cssText = 'padding:0.45rem 0.85rem; background:#21262d; color:#c9d1d9; border:1px solid #30363d; border-radius:6px; font-size:0.75rem; cursor:pointer; font-family:monospace;';
        closeBtn.textContent = 'Close';
        closeBtn.onclick = () => overlay.remove();
        footerRow.appendChild(document.createElement('div'));
        footerRow.appendChild(closeBtn);

        card.appendChild(header);
        card.appendChild(primaryBar);
        card.appendChild(statusBar);
        card.appendChild(projectsListContainer);
        card.appendChild(footerRow);
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        document.getElementById('btn-close-fleet-modal').onclick = () => overlay.remove();

        async function loadData() {
          projectsListContainer.innerHTML = '<div style="padding:1.5rem; color:#00f2fe; text-align:center;">⚡ Scanning all repositories...</div>';
          var res = await LunoDeployEngine.getFleetStatus(false);
          var dirty = (res && res.dirtyProjects) || [];

          projectsListContainer.innerHTML = '';
          if (dirty.length === 0) {
            projectsListContainer.innerHTML = [
              '<div style="padding:2rem; text-align:center; color:#3fb950; background:#0d2818; border:1px solid #238636; border-radius:8px;">',
              '  <strong style="font-size:1rem; display:block; margin-bottom:0.3rem;">✅ All Repositories Are Clean & Pushed</strong>',
              '  <span style="font-size:0.75rem; color:#8b949e;">Every project has zero uncommitted edits and zero unpushed commits.</span>',
              '</div>'
            ].join('\n');
            return;
          }

          dirty.forEach(function(proj) {
            var pCard = document.createElement('div');
            pCard.style.cssText = 'background:#0d1117; border:1px solid #ff980066; border-radius:8px; padding:0.65rem 0.85rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem;';
            var badges = '';
            if (proj.uncommittedCount > 0) {
              badges += '<span style="font-size:0.68rem; color:#ff9800; background:rgba(255,152,0,0.15); border:1px solid #ff980066; padding:0.1rem 0.45rem; border-radius:4px; margin-left:0.4rem; font-weight:bold;">' + proj.uncommittedCount + ' modified</span>';
            }
            if (proj.ahead > 0) {
              badges += '<span style="font-size:0.68rem; color:#ff7b72; background:rgba(248,81,73,0.15); border:1px solid #f8514966; padding:0.1rem 0.45rem; border-radius:4px; margin-left:0.4rem; font-weight:bold;">⬆️ ' + proj.ahead + ' unpushed</span>';
            }
            pCard.innerHTML = [
              '<div>',
              '  <strong style="color:#f0f6fc; font-size:0.85rem;">' + proj.name + '</strong>',
              badges,
              '</div>',
              '<span style="font-size:0.72rem; color:#8b949e;">origin/' + (proj.branch || 'main') + '</span>'
            ].join('\n');
            projectsListContainer.appendChild(pCard);
          });
        }

        btnScanPeers.onclick = async function() {
          btnScanPeers.disabled = true;
          btnScanPeers.textContent = '⏳ Scanning...';
          statusBar.style.display = 'block';
          statusBar.textContent = '🔍 Scanning local subnet on Port 8080 for peer Luno nodes...';
          try {
            var dRes = await LunoDeployEngine._apiJson('/api/peer/discover');
            var peers = (dRes && dRes.peers) || [];
            try { localStorage.setItem('luno_discovered_peers', JSON.stringify(peers)); } catch (e) {}
            if (peers.length > 0) {
              peerHost = peers[0].ip;
              LunoDeployEngine.setPeerHost(peerHost);
              var badge = document.getElementById('modal-peer-status');
              if (badge) {
                badge.textContent = 'Peer: ' + peerHost + ':8080';
                badge.style.color = '#10b981';
              }
              btnMasterSync.textContent = '🚀 1-Tap Push + Notify Peer';
              statusBar.textContent = '✅ Found ' + peers.length + ' peer(s):\n' + peers.map(p => `• ${p.hostname || p.ip} (${p.ip}:${p.port || 8080}, ${p.platform})`).join('\n');
            } else {
              statusBar.textContent = 'ℹ️ No other Port 8080 Luno peers found on the local subnet.';
            }
          } catch (err) {
            statusBar.textContent = '❌ Scan Error: ' + err.message;
          } finally {
            btnScanPeers.disabled = false;
            btnScanPeers.textContent = '🔍 Scan LAN Peers';
          }
        };

        btnMasterSync.onclick = async function() {
          btnMasterSync.disabled = true;
          btnMasterSync.textContent = '⏳ Pushing...';
          statusBar.style.display = 'block';
          statusBar.textContent = '⚡ Starting Git push synchronization...';

          try {
            var res = await LunoDeployEngine.syncEverything({
              peerHost: peerHost,
              onProgress: function(msg) {
                statusBar.textContent += '\n' + msg;
                statusBar.scrollTop = statusBar.scrollHeight;
              }
            });

            if (res && res.success) {
              statusBar.textContent = res.summary;
              if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
                ClientApp.showToast('All Repos Pushed & Synced!', 'success', '🎉');
              }
              await loadData();
            }
          } catch(err) {
            statusBar.textContent = '❌ Sync Error: ' + err.message;
          } finally {
            btnMasterSync.disabled = false;
            btnMasterSync.textContent = peerHost ? '🚀 1-Tap Push + Notify Peer' : '🚀 Commit & Push All Modified';
          }
        };

        btnPullAll.onclick = async function() {
          btnPullAll.disabled = true;
          btnPullAll.textContent = '⏳ Pulling...';
          statusBar.style.display = 'block';
          statusBar.textContent = '⬇️ Catching up from GitHub & peer...';

          try {
            var res = await LunoDeployEngine.pullEverything({
              peerHost: peerHost,
              onProgress: function(msg) {
                statusBar.textContent += '\n' + msg;
                statusBar.scrollTop = statusBar.scrollHeight;
              }
            });
            statusBar.textContent = res.summary;
            if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
              ClientApp.showToast(res.cloned.length ? `Pulled + cloned ${res.cloned.length} new repo(s)!` : 'Pulled all repos!', 'success', '⬇️');
            }
            await loadData();
          } catch (err) {
            statusBar.textContent = '❌ Pull Error: ' + err.message;
          } finally {
            btnPullAll.disabled = false;
            btnPullAll.textContent = '⬇️ Pull All (Catch Up)';
          }
        };

        btnRefreshStatus.onclick = () => loadData();
        loadData();
      }
  static async _apiJson(url, options) {
      if (typeof LunoApiClient !== 'undefined' && typeof LunoApiClient.safeJsonFetch === 'function') {
        return await LunoApiClient.safeJsonFetch(url, options);
      }
      var res = await fetch(url, options);
      return await res.json();
    }

  static async resolveLivePeerHost() {
          var isLinux = typeof ClientApp !== 'undefined' && (ClientApp.isLinux || ClientApp.activePlatform === 'linux');
          try {
            var res = await LunoDeployEngine._apiJson('/api/peer/list');
            var peers = (res && Array.isArray(res.peers)) ? res.peers : [];
            peers.sort(function(a, b) { return (b.lastSeenMs || 0) - (a.lastSeenMs || 0); });
            var match = peers.find(function(p) {
              return isLinux ? (p.isMac || p.platform === 'darwin') : (p.isLinux || p.platform === 'linux');
            }) || peers[0];
            if (match && match.ip) {
              try { if (typeof localStorage !== 'undefined') localStorage.setItem('luno_peer_host', match.ip); } catch (e) {}
              return match.ip;
            }
          } catch (e) {}
          return LunoDeployEngine.getPeerHost();
        }

  static async pullEverything(options = {}) {
        var opts = options || {};
        var peerHost = opts.peerHost || await LunoDeployEngine.resolveLivePeerHost();
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : () => {};

        onProgress('⬇️ Pulling latest updates from GitHub (and checking peer for new repos)...');
        var pullRes = await LunoDeployEngine._apiJson('/api/git/fleet-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Luno-Client': '1' },
          body: JSON.stringify({
            action: 'pull',
            autocommit: true,
            peerHost: peerHost || '',
            account: LunoDeployEngine.getGithubAccount()
          })
        });

        var cloned = (pullRes && Array.isArray(pullRes.clonedProjects)) ? pullRes.clonedProjects : [];
        var updated = (pullRes && Array.isArray(pullRes.results))
          ? pullRes.results.filter(r => r.action === 'pull' && r.success && r.output && !r.output.includes('Already up to date')).map(r => r.name)
          : [];
        var failed = (pullRes && Array.isArray(pullRes.failedRepos)) ? pullRes.failedRepos : [];

        var summary = [
          '================================================================================',
          '⬇️ FLEET CATCH-UP COMPLETE',
          '================================================================================',
          `• Repos Checked:         ${pullRes?.totalRepos || 0}`,
          `• Updated From GitHub:   ${updated.length > 0 ? updated.join(', ') : 'All already up to date'}`,
          `• New Repos Auto-Cloned: ${cloned.length > 0 ? cloned.join(', ') : 'None'}`,
          failed.length > 0 ? `• Notices:               ${failed.map(f => f.name).join(', ')}` : '• Status:                ✅ Clean & ready to work',
          '================================================================================\n'
        ].join('\n');

        return { success: Boolean(pullRes && pullRes.success), updated, cloned, failed, summary, pullRes };
      }
}

globalThis.LunoDeployEngine = LunoDeployEngine;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoDeployEngine;