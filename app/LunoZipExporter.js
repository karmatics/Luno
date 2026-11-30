class LunoZipExporter {
  constructor() {}

  static crc32Table = null;

  static getCrc32Table() {
    if (LunoZipExporter.crc32Table) return LunoZipExporter.crc32Table;
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    LunoZipExporter.crc32Table = table;
    return table;
  }

  static crc32(bytes) {
    var table = LunoZipExporter.getCrc32Table();
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  static createZip(filesMap) {
        var textEncoder = new TextEncoder();
        var fileRecords = [];
        var offset = 0;

        var now = new Date();
        var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
        var dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

        for (var rawPath in filesMap) {
          if (!Object.prototype.hasOwnProperty.call(filesMap, rawPath)) continue;
          var cleanPath = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
          var content = filesMap[rawPath];
          if (content === undefined || content === null) content = '';

          var dataBytes;
          if (content instanceof Uint8Array) {
            dataBytes = content;
          } else if (content instanceof ArrayBuffer) {
            dataBytes = new Uint8Array(content);
          } else {
            dataBytes = textEncoder.encode(String(content));
          }

          var nameBytes = textEncoder.encode(cleanPath);
          var fileCrc = LunoZipExporter.crc32(dataBytes);

          var localHeader = new Uint8Array(30 + nameBytes.length + dataBytes.length);
          var view = new DataView(localHeader.buffer);

          view.setUint32(0, 0x04034b50, true);
          view.setUint16(4, 20, true);
          view.setUint16(6, 0, true);
          view.setUint16(8, 0, true);
          view.setUint16(10, dosTime, true);
          view.setUint16(12, dosDate, true);
          view.setUint32(14, fileCrc, true);
          view.setUint32(18, dataBytes.length, true);
          view.setUint32(22, dataBytes.length, true);
          view.setUint16(26, nameBytes.length, true);
          view.setUint16(28, 0, true);

          localHeader.set(nameBytes, 30);
          localHeader.set(dataBytes, 30 + nameBytes.length);

          fileRecords.push({
            localHeader: localHeader,
            nameBytes: nameBytes,
            crc: fileCrc,
            size: dataBytes.length,
            offset: offset
          });

          offset += localHeader.length;
        }

        var centralDirOffset = offset;
        var centralDirHeaders = [];
        var centralDirSize = 0;

        for (var j = 0; j < fileRecords.length; j++) {
          var r = fileRecords[j];
          var cdHeader = new Uint8Array(46 + r.nameBytes.length);
          var cdView = new DataView(cdHeader.buffer);

          cdView.setUint32(0, 0x02014b50, true);
          cdView.setUint16(4, 20, true);
          cdView.setUint16(6, 20, true);
          cdView.setUint16(8, 0, true);
          cdView.setUint16(10, 0, true);
          cdView.setUint16(12, dosTime, true);
          cdView.setUint16(14, dosDate, true);
          cdView.setUint32(16, r.crc, true);
          cdView.setUint32(20, r.size, true);
          cdView.setUint32(24, r.size, true);
          cdView.setUint16(28, r.nameBytes.length, true);
          cdView.setUint16(30, 0, true);
          cdView.setUint16(32, 0, true);
          cdView.setUint16(34, 0, true);
          cdView.setUint16(36, 0, true);
          cdView.setUint32(38, 0x81a40000, true);
          cdView.setUint32(42, r.offset, true);

          cdHeader.set(r.nameBytes, 46);
          centralDirHeaders.push(cdHeader);
          centralDirSize += cdHeader.length;
        }

        var eocd = new Uint8Array(22);
        var eocdView = new DataView(eocd.buffer);
        eocdView.setUint32(0, 0x06054b50, true);
        eocdView.setUint16(4, 0, true);
        eocdView.setUint16(6, 0, true);
        eocdView.setUint16(8, fileRecords.length, true);
        eocdView.setUint16(10, fileRecords.length, true);
        eocdView.setUint32(12, centralDirSize, true);
        eocdView.setUint32(16, centralDirOffset, true);
        eocdView.setUint16(20, 0, true);

        var blobParts = [];
        for (var k = 0; k < fileRecords.length; k++) {
          blobParts.push(fileRecords[k].localHeader);
        }
        for (var m = 0; m < centralDirHeaders.length; m++) {
          blobParts.push(centralDirHeaders[m]);
        }
        blobParts.push(eocd);

        return new Blob(blobParts, { type: 'application/zip' });
      }
  static async downloadProjectAsZip(projectName) {
    var pName = projectName || (typeof ClientApp !== 'undefined' && ClientApp.getTargetProject ? ClientApp.getTargetProject() : 'Luno');

    try {
      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast('Preparing ZIP package for [' + pName + ']...', 'info', '📦');
      }

      var codeData = await LunoApiClient.fetchAllCode(pName, { includeProjectLibrary: true });
      if (!codeData || !codeData.filesMap || Object.keys(codeData.filesMap).length === 0) {
        throw new Error('No files found for project [' + pName + ']');
      }

      var exportFiles = {};
      for (var fPath in codeData.filesMap) {
        if (!Object.prototype.hasOwnProperty.call(codeData.filesMap, fPath)) continue;
        var cleanRel = fPath.replace(/\\/g, '/');
        if (cleanRel.startsWith(pName + '/')) {
          cleanRel = cleanRel.slice(pName.length + 1);
        }
        exportFiles[cleanRel] = codeData.filesMap[fPath];
      }

      var zipBlob = LunoZipExporter.createZip(exportFiles);
      var blobUrl = URL.createObjectURL(zipBlob);
      var a = document.createElement('a');
      a.href = blobUrl;
      a.download = pName + '.zip';
      document.body.appendChild(a);
      a.click();

      setTimeout(function() {
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      }, 1000);

      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast('Downloaded ' + pName + '.zip (' + (zipBlob.size / 1024).toFixed(1) + ' KB)!', 'success', '💾');
      }
    } catch (err) {
      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast('ZIP Export Error: ' + err.message, 'error', '❌');
      }
    }
  }

  static async downloadAllProjectsAsZip() {
      try {
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Preparing full workspace ZIP backup of all repos...', 'info', '📦');
        }

        var projectsData = await LunoApiClient.fetchProjectsList();
        var projects = (projectsData && projectsData.projects) || [];
        if (projects.length === 0) projects = [{ name: 'Luno' }];

        var allExportFiles = {};
        var totalFileCount = 0;

        for (var i = 0; i < projects.length; i++) {
          var p = projects[i];
          var pName = p.name;
          if (!pName) continue;

          try {
            var codeData = await LunoApiClient.fetchAllCode(pName, {
              includeProjectLibrary: false,
              includeAllLibrary: false
            });

            if (codeData && codeData.filesMap) {
              for (var fPath in codeData.filesMap) {
                if (!Object.prototype.hasOwnProperty.call(codeData.filesMap, fPath)) continue;
                var cleanPath = fPath.replace(/\\/g, '/');
                var archivePath = cleanPath;
                if (!archivePath.startsWith(pName + '/')) {
                  archivePath = pName + '/' + archivePath;
                }
                allExportFiles[archivePath] = codeData.filesMap[fPath];
                totalFileCount++;
              }
            }
          } catch (pErr) {
            console.warn('[LunoZipExporter] Skipping project ' + pName + ' in backup:', pErr.message);
          }
        }

        // Add a helper clone script right inside the zip root
        allExportFiles['clone-all-repos.sh'] = LunoZipExporter.getCloneScriptText();
        totalFileCount++;

        if (totalFileCount === 0) {
          throw new Error('No project files found to export.');
        }

        var zipBlob = LunoZipExporter.createZip(allExportFiles);
        var blobUrl = URL.createObjectURL(zipBlob);
        var a = document.createElement('a');
        a.href = blobUrl;
        a.download = 'LunoProjects_All_Repos_' + new Date().toISOString().slice(0, 10) + '.zip';
        document.body.appendChild(a);
        a.click();

        setTimeout(function() {
          document.body.removeChild(a);
          URL.revokeObjectURL(blobUrl);
        }, 1000);

        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Downloaded all repos backup (' + totalFileCount + ' files, ' + (zipBlob.size / 1024).toFixed(1) + ' KB)!', 'success', '💾');
        }
      } catch (err) {
        if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
          ClientApp.showToast('Full Backup Error: ' + err.message, 'error', '❌');
        }
      }
    }

  static getCloneScriptText(account) {
        var acct = account || (typeof LunoDeployEngine !== 'undefined' && LunoDeployEngine.getGithubAccount ? LunoDeployEngine.getGithubAccount() : '') || '<your-github-username>';
        var repoSet = new Set(['Luno', 'Library']);

        try {
          var cached = localStorage.getItem('luno_cached_projects_list');
          if (cached) {
            var parsed = JSON.parse(cached);
            if (Array.isArray(parsed)) {
              parsed.forEach(function(p) { if (p && p.name) repoSet.add(p.name); });
            }
          }
        } catch (e) {}

        var mappings = (typeof LunoDeployEngine !== 'undefined' && LunoDeployEngine.getRepoMappings) ? LunoDeployEngine.getRepoMappings() : {};
        Object.values(mappings).forEach(function(r) { if (r) repoSet.add(r); });
        var repoList = Array.from(repoSet);

        return [
          '#!/usr/bin/env bash',
          '# 🌙 Luno Workspace - Multi-Repository Clone & Sync Script',
          '# Account: ' + acct,
          'set -e',
          '',
          'TARGET_DIR="${1:-LunoProjects}"',
          'echo "============================================================"',
          'echo "🌙 Cloning repositories for ' + acct + ' into: $TARGET_DIR"',
          'echo "============================================================"',
          'mkdir -p "$TARGET_DIR"',
          'cd "$TARGET_DIR"',
          '',
          'REPOS=(' + repoList.map(function(r) { return '"' + r + '"'; }).join(' ') + ')',
          '',
          'for repo in "${REPOS[@]}"; do',
          '  if [ -d "$repo/.git" ]; then',
          '    echo "🔄 Updating $repo..."',
          '    (cd "$repo" && git pull || true)',
          '  else',
          '    echo "⬇️  Cloning $repo..."',
          '    git clone "https://github.com/' + acct + '/$repo.git" || git clone "git@github.com:' + acct + '/$repo.git" || echo "⚠️ Notice: $repo not found on remote (can be created later)"',
          '  fi',
          'done',
          '',
          'echo ""',
          'echo "✅ Repositories ready in $(pwd)!"',
          'echo "To launch Luno Workspace:"',
          'echo "  cd Luno && node server.js"',
          'echo "  (Then open http://localhost:8080 in your browser)"'
        ].join('\n') + '\n';
      }
  static downloadCloneScript() {
      var text = LunoZipExporter.getCloneScriptText();
      var blob = new Blob([text], { type: 'application/x-sh' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'clone-all-repos.sh';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
      if (typeof ClientApp !== 'undefined' && ClientApp.showToast) {
        ClientApp.showToast('Downloaded clone-all-repos.sh! Run in terminal to clone/update all repos.', 'success', '📜');
      }
    }
}

globalThis.LunoZipExporter = LunoZipExporter;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoZipExporter;