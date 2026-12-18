const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

class LunoServer {

  static async handleAllCode(req, res, url) {
            try {
              const targetProj = (url && url.searchParams && url.searchParams.get('project')) || 'Luno';
              const includeAllLib = (url && url.searchParams && (url.searchParams.get('allLibrary') === 'true' || url.searchParams.get('includeAllLibrary') === 'true'));
              const includeProjectLib = (url && url.searchParams && url.searchParams.get('projectLibrary') === 'true');
              const includeVisExtras = (url && url.searchParams && url.searchParams.get('visibilityExtras') === 'true');

              const projDir = LunoServer.resolveProjectBaseDir(targetProj);
              const webRoot = LunoServer.getWebRootDir();
              const libraryDir = path.join(webRoot, 'Library');

              const filesMap = {};
              const manifest = [];
              const skippedLargeFiles = [];
              const visibilityOnlyPaths = [];
              const projFolder = targetProj || path.basename(projDir) || 'Luno';

              const MAX_FILE_BYTES = 2000000;
              const MAX_DECLARED_BYTES = 5000000;

              const declaredRelSet = new Set();
              let projMeta = null;
              const lunoJsonP = path.join(projDir, 'luno.json');
              if (fs.existsSync(lunoJsonP)) {
                try {
                  projMeta = JSON.parse(fs.readFileSync(lunoJsonP, 'utf8'));
                  const addDeclared = (p) => {
                    if (!p || typeof p !== 'string') return;
                    let clean = p.replace(/\\/g, '/').replace(/^\/+/, '').trim();
                    if (clean.startsWith(projFolder + '/')) clean = clean.slice(projFolder.length + 1);
                    if (clean) declaredRelSet.add(clean);
                  };
                  if (projMeta.entrypoint && projMeta.entrypoint.file) addDeclared(projMeta.entrypoint.file);
                  [].concat(projMeta.main || [], projMeta.styles || [], projMeta.files || []).forEach(addDeclared);
                } catch (e) {}
              }

              const binaryExts = new Set([
                '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff',
                '.hdr', '.exr', '.glb', '.gltf', '.bin', '.obj', '.fbx',
                '.mp4', '.mov', '.webm', '.avi', '.mp3', '.wav', '.ogg', '.m4a',
                '.woff', '.woff2', '.ttf', '.otf', '.eot',
                '.zip', '.tar', '.gz', '.pdf', '.exe', '.dmg', '.dll', '.so', '.wasm'
              ]);
              const allowedTextExts = new Set([
                '.js', '.mjs', '.json', '.html', '.htm', '.css', '.svg', '.md', '.txt',
                '.sh', '.php', '.ts', '.tsx', '.jsx', '.glsl', '.vert', '.frag', '.yml', '.yaml', '.xml'
              ]);
              const skipDirs = new Set([
                'node_modules', 'vendor', 'acorn', 'simpleversion', 'archive',
                'assets', 'images', 'thumbs', 'videos', 'audio', 'fonts',
                'recovered_content', 'backup', 'backups'
              ]);

              function scanTextFiles(dir, depth, relBase = '') {
                if (depth > 6 || !fs.existsSync(dir)) return;
                const list = fs.readdirSync(dir, { withFileTypes: true });
                for (const it of list) {
                  const name = it.name;
                  const lowerName = name.toLowerCase();

                  if (
                    name.startsWith('.') ||
                    name.startsWith('_') ||
                    skipDirs.has(lowerName) ||
                    lowerName.endsWith('.bak') ||
                    lowerName.includes('.old_') ||
                    /(?:^Copy of |\sCopy(?:\s\d+)?(?:\.|$))/i.test(name) ||
                    name === 'bundle.js' ||
                    name === 'package-lock.json'
                  ) continue;

                  if (lowerName === 'library' && depth === 0 && projFolder.toLowerCase() !== 'library') continue;
                  if (lowerName === 'playlists' && projFolder === 'AardvarkPlaylist') continue;
                  if (lowerName === 'test' && projFolder === 'Luno') continue;

                  const currentRel = relBase ? (relBase + '/' + name) : name;
                  const fullP = path.join(dir, name);

                  if (it.isDirectory()) {
                    scanTextFiles(fullP, depth + 1, currentRel);
                  } else {
                    const ext = path.extname(name).toLowerCase();
                    if (binaryExts.has(ext) || !allowedTextExts.has(ext)) continue;
                    if (ext === '.md' && currentRel.includes('archive/')) continue;
                    if (currentRel.startsWith('state/') && lowerName.includes('recon') && ext === '.json') continue;

                    try {
                      const stat = fs.statSync(fullP);
                      const limit = declaredRelSet.has(currentRel) ? MAX_DECLARED_BYTES : MAX_FILE_BYTES;
                      if (stat.size < limit) {
                        const fileData = fs.readFileSync(fullP, 'utf8');
                        const key = projFolder + '/' + currentRel;
                        manifest.push(key);
                        filesMap[key] = fileData;
                      } else {
                        skippedLargeFiles.push({ path: projFolder + '/' + currentRel, size: stat.size, limit });
                      }
                    } catch (e) {}
                  }
                }
              }

              if (fs.existsSync(projDir)) {
                scanTextFiles(projDir, 0, '');
              }

              if (includeProjectLib || includeAllLib || projFolder.toLowerCase() === 'library') {
                let libsToInclude = [];

                if (includeAllLib && fs.existsSync(libraryDir)) {
                  libsToInclude = fs.readdirSync(libraryDir).filter(f => f.endsWith('.js'));
                } else if (projMeta && fs.existsSync(libraryDir)) {
                  libsToInclude = Array.isArray(projMeta.library) ? projMeta.library : [];
                }

                libsToInclude.forEach(lib => {
                  if (!lib || typeof lib !== 'string') return;
                  const cleanLib = lib.replace(/^(?:Library|library)[\/\\]/i, '').trim();
                  const libFull = path.join(libraryDir, cleanLib);
                  if (fs.existsSync(libFull)) {
                    try {
                      const stat = fs.statSync(libFull);
                      if (stat.size < MAX_FILE_BYTES) {
                        const libContent = fs.readFileSync(libFull, 'utf8');
                        const key = 'Library/' + cleanLib;
                        if (!manifest.includes(key)) {
                          manifest.push(key);
                          filesMap[key] = libContent;
                        }
                      } else {
                        skippedLargeFiles.push({ path: 'Library/' + cleanLib, size: stat.size, limit: MAX_FILE_BYTES });
                      }
                    } catch (e) {}
                  }
                });
              }

              if (includeVisExtras && projMeta && projMeta.visibilitySets && typeof projMeta.visibilitySets === 'object') {
                const extraPaths = new Set();
                const addExtraEntry = (entry) => {
                  const raw = typeof entry === 'string' ? entry : (entry && (entry.path || entry.file));
                  if (!raw || typeof raw !== 'string') return;
                  const clean = raw.trim().replace(/:(full|public|skeleton)$/i, '').replace(/\\/g, '/').replace(/^\/+/, '');
                  if (clean) extraPaths.add(clean);
                };

                Object.values(projMeta.visibilitySets).forEach(setDef => {
                  const fArr = Array.isArray(setDef) ? setDef : (setDef && Array.isArray(setDef.files) ? setDef.files : []);
                  const lArr = (setDef && Array.isArray(setDef.library)) ? setDef.library : [];
                  fArr.forEach(addExtraEntry);
                  lArr.forEach(p => {
                    const raw = typeof p === 'string' ? p : (p && (p.path || p.file));
                    if (!raw) return;
                    const clean = raw.trim().replace(/\\/g, '/').replace(/^\/+/, '');
                    addExtraEntry(clean.toLowerCase().startsWith('library/') ? clean : ('Library/' + clean));
                  });
                });

                extraPaths.forEach(ep => {
                  if (filesMap[ep] !== undefined || filesMap[projFolder + '/' + ep] !== undefined) return;
                  const ext = path.extname(ep).toLowerCase();
                  if (binaryExts.has(ext) || !allowedTextExts.has(ext)) return;
                  const resolved = path.resolve(webRoot, ep);
                  if (!resolved.startsWith(webRoot) || !fs.existsSync(resolved)) return;
                  try {
                    const stat = fs.statSync(resolved);
                    if (stat.isFile() && stat.size < MAX_FILE_BYTES) {
                      const content = fs.readFileSync(resolved, 'utf8');
                      const canonical = path.relative(webRoot, resolved).replace(/\\/g, '/');
                      if (filesMap[canonical] === undefined) {
                        manifest.push(canonical);
                        filesMap[canonical] = content;
                        visibilityOnlyPaths.push(canonical);
                      }
                    }
                  } catch (e) {}
                });
              }

              LunoServer.sendJSON(res, 200, {
                success: true,
                activeProjectName: projFolder,
                activeRootDir: projDir.replace(/\\/g, '/'),
                manifest: manifest,
                filesMap: filesMap,
                visibilityOnlyPaths: visibilityOnlyPaths,
                skippedLargeFiles: skippedLargeFiles
              });
            } catch (err) {
              LunoServer.sendJSON(res, 500, { success: false, error: err.message, stack: err.stack });
            }
          }
  static getRootDir() {
    if (!LunoServer._rootDir) {
      const envRoot = process.env.LUNO_ROOT || process.env.WORKSPACE_ROOT;
      if (envRoot && fs.existsSync(envRoot)) {
        LunoServer._rootDir = path.resolve(envRoot);
      } else {
        const defaultRoot = path.resolve(__dirname, "..");
        LunoServer._rootDir = fs.existsSync(defaultRoot) ? defaultRoot : process.cwd();
      }
    }
    return LunoServer._rootDir;
  }

  static setRootDir(val) {
    if (val) {
      LunoServer._rootDir = path.resolve(val);
    }
  }

  static getWebRootDir() {
    const currentRoot = LunoServer.getRootDir();
    const parent = path.dirname(currentRoot);
    if (path.basename(currentRoot).toLowerCase() === 'luno' || fs.existsSync(path.join(parent, 'Luno'))) {
      return parent;
    }
    return currentRoot;
  }

  static resolveProjectBaseDir(projectName) {
    if (!projectName || typeof projectName !== 'string' || !projectName.trim()) {
      return LunoServer.getRootDir();
    }
    const webRoot = LunoServer.getWebRootDir();
    return path.resolve(webRoot, projectName.trim());
  }

  static getGitRootDir() {
    let curr = LunoServer.getRootDir();
    while (curr && curr !== path.parse(curr).root) {
      if (fs.existsSync(path.join(curr, ".git"))) return curr;
      const parent = path.dirname(curr);
      if (parent === curr) break;
      curr = parent;
    }
    return LunoServer.getRootDir();
  }

  static get VERSION() {
      try {
        const lunoJsonPath = path.join(LunoServer.getRootDir(), "luno.json");
        if (fs.existsSync(lunoJsonPath)) {
          const meta = JSON.parse(fs.readFileSync(lunoJsonPath, "utf8"));
          if (meta.version) return "v" + meta.version.replace(/^v/, "");
        }
      } catch (e) {}
      return "v3.8.0";
  }
  static sendJSON(res, status, data) {
    if (res.headersSent) return;
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
    res.end(JSON.stringify(data));
  }

  static isWritableWorkspacePath(targetFullPath) {
    if (!targetFullPath || typeof targetFullPath !== "string") return false;
    const norm = targetFullPath.replace(/\\/g, "/");
    const activeRoot = LunoServer.getRootDir().replace(/\\/g, "/");
    const webRoot = LunoServer.getWebRootDir().replace(/\\/g, "/");
    const normCwd = process.cwd().replace(/\\/g, "/");

    return norm.startsWith(activeRoot) || norm.startsWith(webRoot) || norm.startsWith(normCwd);
  }

  static ensureGitignoreDefaults() {
      try {
        const gitRoot = LunoServer.getGitRootDir();
        const giPath = path.join(gitRoot, '.gitignore');
        const ignoreEntries = ['*.bak', '*.oldschool.bak', 'node_modules', '.checkpoints', '.luno-peers.json', '.luno-local.json'];
        let existingContent = fs.existsSync(giPath) ? fs.readFileSync(giPath, 'utf8') : '';
        let added = false;
        for (const entry of ignoreEntries) {
          if (!existingContent.includes(entry)) {
            existingContent += (existingContent.endsWith('\n') ? '' : '\n') + entry + '\n';
            added = true;
          }
        }
        if (added) {
          fs.writeFileSync(giPath, existingContent, 'utf8');
        }
      } catch (e) {}
    }
  static getAllFiles(dir, fileList = [], ignoreDirs = ["node_modules", ".git", "dist", "build", ".checkpoints", "_claude_salvage", "simpleVersion"], maxDepth = 6, currentDepth = 0, rootScanDir = null) {
    const baseScanDir = rootScanDir || dir;
    if (currentDepth > maxDepth || !fs.existsSync(dir)) return fileList;
    try {
      const items = fs.readdirSync(dir);
      for (const name of items) {
        if (name.endsWith('.bak')) continue;
        const fullPath = path.join(dir, name);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            if (ignoreDirs.includes(name) || name.startsWith('.') || name.startsWith('_')) continue;
            LunoServer.getAllFiles(fullPath, fileList, ignoreDirs, maxDepth, currentDepth + 1, baseScanDir);
          } else if (stat.isFile()) {
            const relPath = path.relative(baseScanDir, fullPath).replace(/\\/g, "/");
            fileList.push({ fullPath, relPath, name, size: stat.size });
          }
        } catch (statErr) {}
      }
    } catch (e) {}
    return fileList;
  }

  static sanitizeAndResolvePath(relPath, baseDir) {
      const webRoot = LunoServer.getWebRootDir();
      if (!relPath || typeof relPath !== 'string' || !relPath.trim()) {
        return baseDir || LunoServer.getRootDir();
      }

      let normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
      if (normalized.startsWith('Luno Workspace/')) normalized = normalized.slice(15).trim();
      if (normalized.startsWith('LunoProjects/')) normalized = normalized.slice(13).trim();

      if (normalized === 'server.js' || normalized === 'LunoProjects/server.js' || normalized === 'Luno/server.js') {
        return path.join(webRoot, 'Luno', 'server.js');
      }

      if (normalized === 'LunoLoader.js' || normalized === 'app/LunoLoader.js' || normalized === 'Luno/app/LunoLoader.js' || normalized === 'Library/LunoLoader.js') {
        return path.join(webRoot, 'Library', 'LunoLoader.js');
      }

      const targetDir = baseDir || LunoServer.getRootDir();

      if (normalized.startsWith('Luno/')) {
        const afterLuno = normalized.slice(5);
        const lunoInWebRoot = path.join(webRoot, 'Luno', afterLuno);
        if (fs.existsSync(lunoInWebRoot)) return lunoInWebRoot;
        const lunoInTarget = path.join(targetDir, afterLuno);
        if (fs.existsSync(lunoInTarget)) return lunoInTarget;
      }

      if (
        normalized.startsWith('app/') ||
        normalized.startsWith('core/') ||
        normalized.startsWith('browser/') ||
        normalized.startsWith('docs/') ||
        normalized.startsWith('test/')
      ) {
        const lunoPath = path.join(LunoServer.getRootDir(), normalized);
        if (fs.existsSync(lunoPath)) return lunoPath;
        const webLunoPath = path.join(webRoot, 'Luno', normalized);
        if (fs.existsSync(webLunoPath)) return webLunoPath;
      }

      if (normalized.startsWith('Library/') || normalized.startsWith('library/')) {
        return path.join(webRoot, 'Library', normalized.replace(/^(?:Library|library)\//, ''));
      }

      if (path.isAbsolute(normalized)) {
        const resolvedAbs = path.resolve(normalized);
        if (resolvedAbs.startsWith(webRoot)) return resolvedAbs;
        throw new Error('[LunoServer Guard] Path boundary violation: "' + normalized + '" is outside workspace root.');
      }

      const segments = normalized.split('/');
      const firstSegment = segments[0];

      // Sibling project rule: Capitalized project names (like Opus, CadPlan) always resolve to top-level sibling directories
      const internalSubfolders = ['app', 'core', 'browser', 'docs', 'test', 'src', 'js', 'css', 'assets', 'content', 'state', 'logs', 'temp'];
      if (!internalSubfolders.includes(firstSegment.toLowerCase()) && /^[A-Z][A-Za-z0-9_-]*$/.test(firstSegment)) {
        return path.join(webRoot, normalized);
      }

      const candidateDir = path.join(webRoot, firstSegment);
      if (fs.existsSync(candidateDir) && fs.statSync(candidateDir).isDirectory()) {
        return path.join(webRoot, normalized);
      }

      return path.resolve(targetDir, normalized);
    }

  static async parseAndSaveFiles(bodyText, projectOverride) {
      let filesToWrite = [];
      let serverScript = "";
      let serverInput = undefined;
      let serverPipeline = null;
      let projectName = projectOverride || "";

      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed === "object") {
          if (Array.isArray(parsed.files)) filesToWrite = parsed.files;
          if (typeof parsed.serverScript === "string") serverScript = parsed.serverScript;
          if (parsed.serverInput !== undefined) serverInput = parsed.serverInput;
          if (parsed.serverPipeline && typeof parsed.serverPipeline === "object") serverPipeline = parsed.serverPipeline;
          if (!projectName && typeof parsed.project === "string") projectName = parsed.project;
        }
      } catch (e) {
        return {
          success: false,
          error: "Invalid JSON payload sent to server.",
          llmFeedback: "❌ SAVE FAILED: Server expected structured JSON payload from browser client."
        };
      }

      const savedFiles = [];
      let modifiedCount = 0;
      const fileDetails = [];
      const baseDir = LunoServer.resolveProjectBaseDir(projectName);

      for (const f of filesToWrite) {
        const filePath = f.filePath || f.relPath;
        if (!filePath) continue;

        const action = (f.action || 'write').toLowerCase();
        let canonicalPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
        if (canonicalPath.startsWith('Luno Workspace/')) canonicalPath = canonicalPath.slice(15).trim();

        if (f.methodSpec || action === 'patch' || action === 'delete') {
          throw new Error(
            '[LunoServer Guard] Unresolved surgical patch received for "' + canonicalPath + '". ' +
            'All AST patching must resolve client-side in the browser before saving.'
          );
        }

        const fullPath = LunoServer.sanitizeAndResolvePath(canonicalPath, baseDir);
        if (fullPath && LunoServer.isWritableWorkspacePath(fullPath)) {
          const newContent = f.content !== undefined ? f.content : "";

          if (fs.existsSync(fullPath)) {
            try {
              const stat = fs.statSync(fullPath);
              const newBytes = Buffer.byteLength(newContent, 'utf8');

              if (stat.size === newBytes) {
                const existingContent = fs.readFileSync(fullPath, 'utf8');
                if (existingContent === newContent) {
                  continue;
                }
              }

              if (canonicalPath.endsWith('luno.json')) {
                try {
                  const stripVolatile = (obj) => {
                    const clone = Object.assign({}, obj);
                    delete clone.processedCountSinceCheckpoint;
                    delete clone.lastCheckpointTime;
                    delete clone.pendingCheckpointDescription;
                    delete clone.changedMethods;
                    return clone;
                  };
                  const existingMeta = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
                  const incomingMeta = JSON.parse(newContent);
                  if (JSON.stringify(stripVolatile(existingMeta)) === JSON.stringify(stripVolatile(incomingMeta))) {
                    continue;
                  }
                } catch(jsonErr) {}
              }
            } catch(checkErr) {}
          }

          fs.mkdirSync(path.dirname(fullPath), { recursive: true });
          fs.writeFileSync(fullPath, newContent, "utf8");
          savedFiles.push(canonicalPath);
          modifiedCount++;
          fileDetails.push("  • " + canonicalPath + " [Updated]");
        }
      }

      let serverExecutionFeedback = "";
      let serverExecutionResult = null;
      let serverError = false;
      if (serverScript && serverScript.trim()) {
        const execResult = await LunoServer.executeServerScript(serverScript, baseDir, serverInput, serverPipeline);
        serverExecutionFeedback = (execResult && execResult.feedback) || "";
        serverExecutionResult = (execResult && execResult.result) || null;
        serverError = Boolean(execResult && execResult.isError);
      }

      LunoServer.ensureGitignoreDefaults();

      let summaryText = "";
      if (savedFiles.length === 0 && !serverScript) {
        summaryText = "✓ All files already match disk. No files modified.";
      } else if (savedFiles.length === 0 && serverScript) {
        summaryText = serverError ? "❌ Server Script Error (0 file write targets)." : "⚡ Server Script Executed (0 file write targets).";
      } else {
        const modWord = modifiedCount === 1 ? "1 file updated" : (modifiedCount + " files updated");
        const targetLabel = projectName ? (" [Target: " + projectName + "]") : "";
        summaryText = "✅ " + modWord + targetLabel + ":\n" + fileDetails.join("\n");
      }

      const combinedFeedback = serverExecutionFeedback
        ? (serverExecutionFeedback.trim() + "\n\n" + summaryText).trim()
        : summaryText;

      return {
        success: true,
        count: savedFiles.length,
        modifiedCount,
        files: savedFiles,
        project: projectName || path.basename(baseDir),
        serverResult: serverExecutionResult,
        serverError,
        llmFeedback: combinedFeedback
      };
    }
  static updateLunoMetadata(savedFiles, modifiedCount, baseDir) {
      // Permanently disabled: volatile timestamps and counters are no longer written to luno.json.
      // Git tracks history natively in .git; keeping luno.json static prevents perpetual git dirty state.
      return;
  }

  static async executeServerScript(rawCode, baseDir, serverInput = undefined, serverPipeline = null) {
      if (!rawCode || !rawCode.trim()) return { feedback: '', result: null, isError: false };

      const targetDir = baseDir || LunoServer.getRootDir();
      const logs = [];
      const customConsole = {
        log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
        error: (...args) => logs.push('[ERROR] ' + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
        warn: (...args) => logs.push('[WARN] ' + args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' '))
      };

      try {
        const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
        const pipe = (serverPipeline && typeof serverPipeline === 'object') ? serverPipeline : {};
        const resolvedPrev = pipe.prev !== undefined ? pipe.prev : serverInput;
        const env = {
          require,
          console: customConsole,
          process,
          Buffer,
          LunoServer,
          path: require('path'),
          fs: require('fs'),
          rootDir: targetDir,
          baseDir: targetDir,
          lunoRootDir: LunoServer.getRootDir(),
          webRootDir: LunoServer.getWebRootDir(),
          input: serverInput !== undefined ? serverInput : resolvedPrev,
          prev: resolvedPrev,
          steps: pipe.steps || {},
          stepId: pipe.stepId || null,
          stepIndex: pipe.stepIndex !== undefined ? pipe.stepIndex : 0
        };

        const fn = new AsyncFunction('require', 'console', 'process', 'Buffer', 'LunoServer', 'env', rawCode);
        let result = await fn(require, customConsole, process, Buffer, LunoServer, env);

        if (typeof result === 'function') {
          result = await result();
        }

        let outputParts = [];
        if (logs.length > 0) {
          outputParts.push('--- Console Logs ---\n' + logs.join('\n'));
        }
        if (result !== undefined && result !== null) {
          const formattedResult = typeof result === 'object' ? JSON.stringify(result, null, 2) : String(result);
          outputParts.push('--- Return Value ---\n' + formattedResult);
        }

        const finalOutput = outputParts.length > 0 ? outputParts.join('\n\n') : 'Server script executed successfully with no output.';
        return {
          feedback: "⚡ SERVER SCRIPT OUTPUT:\n" + finalOutput + "\n\n",
          result: result,
          isError: false
        };
      } catch (err) {
        return {
          feedback: "❌ SERVER SCRIPT ERROR:\n" + (err.stack || err.message) + "\n\n",
          result: null,
          isError: true
        };
      }
    }
  static handleDeploy(req, res, url) {
          const https = require('https');
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', async () => {
            try {
              let commitMsg = 'Automated deployment from Luno Workspace';
              let targetProj = (url && url.searchParams && url.searchParams.get('project')) || '';
              let deployToPages = true;
              let clientToken = '';
              let clientAccount = '';

              try {
                const parsed = JSON.parse(body || '{}');
                if (parsed.commitMsg) commitMsg = parsed.commitMsg;
                if (parsed.project) targetProj = parsed.project;
                if (parsed.deployToPages !== undefined) deployToPages = Boolean(parsed.deployToPages);
                if (parsed.token) clientToken = parsed.token;
                if (parsed.account) clientAccount = parsed.account;
              } catch (e) {}

              const targetDir = LunoServer.resolveProjectBaseDir(targetProj);
              let output = '';

              if (!fs.existsSync(targetDir)) {
                return LunoServer.sendJSON(res, 404, { success: false, error: 'Project directory not found: ' + targetDir });
              }

              const pName = path.basename(targetDir);
              const localCfg = LunoServer.getLocalConfig();

              const noJekyllPath = path.join(targetDir, '.nojekyll');
              if (!fs.existsSync(noJekyllPath)) {
                try { fs.writeFileSync(noJekyllPath, '', 'utf8'); } catch (e) {}
              }

              if (!fs.existsSync(path.join(targetDir, '.git'))) {
                try { execSync('git init -b main', { cwd: targetDir, encoding: 'utf8' }); } catch (e) {}
              }

              const lockFile = path.join(targetDir, '.git', 'index.lock');
              if (fs.existsSync(lockFile)) {
                try { fs.unlinkSync(lockFile); } catch (e) {}
              }

              let currentRemote = '';
              try {
                currentRemote = execSync('git remote get-url origin 2>&1', { cwd: targetDir, encoding: 'utf8' }).trim();
                if (currentRemote.includes('fatal:')) currentRemote = '';
              } catch (e) { currentRemote = ''; }

              let remoteAccount = '';
              let remoteRepo = '';
              const remoteMatch = currentRemote.match(/github\.com[:\/]([^\/]+)\/([^\/.\s]+?)(?:\.git)?$/i);
              if (remoteMatch) {
                remoteAccount = remoteMatch[1];
                remoteRepo = remoteMatch[2];
              }

              let account = remoteAccount || clientAccount || localCfg.githubAccount || '';
              if (!account) {
                try {
                  const lunoJsonPath = path.join(LunoServer.getRootDir(), 'luno.json');
                  if (fs.existsSync(lunoJsonPath)) {
                    const lMeta = JSON.parse(fs.readFileSync(lunoJsonPath, 'utf8'));
                    if (lMeta.githubAccount) account = lMeta.githubAccount;
                  }
                } catch (e) {}
              }
              if (!account) {
                try { account = execSync('git config github.user', { cwd: targetDir, encoding: 'utf8' }).trim(); } catch (e) {}
              }
              if (!account) {
                try { account = execSync('git config user.name', { cwd: targetDir, encoding: 'utf8' }).trim().replace(/\s+/g, ''); } catch (e) {}
              }

              const remoteName = remoteRepo || pName;
              const tokInfo = LunoServer.resolveGithubToken(clientToken);
              const token = tokInfo.token;

              const ghApi = (method, apiPath, bodyObj) => new Promise((resolve) => {
                if (!token) return resolve({ status: 0 });
                const payload = bodyObj ? JSON.stringify(bodyObj) : null;
                const headers = {
                  'User-Agent': 'Luno-Deploy-Engine',
                  'Accept': 'application/vnd.github+json',
                  'Authorization': `Bearer ${token}`
                };
                if (payload) {
                  headers['Content-Type'] = 'application/json';
                  headers['Content-Length'] = Buffer.byteLength(payload);
                }
                const r = https.request({ hostname: 'api.github.com', path: apiPath, method, headers, timeout: 8000 }, (resp) => {
                  let d = '';
                  resp.on('data', c => d += c);
                  resp.on('end', () => {
                    let json = null;
                    try { json = JSON.parse(d); } catch (e) {}
                    resolve({ status: resp.statusCode, json, raw: d });
                  });
                });
                r.on('timeout', () => { r.destroy(); resolve({ status: 0 }); });
                r.on('error', () => resolve({ status: 0 }));
                if (payload) r.write(payload);
                r.end();
              });

              const envOpts = {
                cwd: targetDir,
                encoding: 'utf8',
                timeout: 35000,
                env: Object.assign({}, process.env, {
                  GIT_TERMINAL_PROMPT: '0',
                  GIT_SSH_COMMAND: 'ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=8'
                })
              };

              let currentBranch = 'main';
              try {
                currentBranch = execSync('git branch --show-current', envOpts).trim() || 'main';
              } catch (e) {}

              if (!currentRemote && account) {
                const defaultRemote = token ? `https://github.com/${account}/${remoteName}.git` : `git@github.com:${account}/${remoteName}.git`;
                try {
                  execSync(`git remote add origin ${defaultRemote}`, envOpts);
                  currentRemote = defaultRemote;
                } catch (e) {}
              }

              try {
                const preStatus = execSync('git status --short', envOpts).trim();
                let aheadBefore = 0;
                try {
                  aheadBefore = parseInt(execSync(`git rev-list --count origin/${currentBranch}..HEAD`, { ...envOpts, stdio: ['pipe', 'pipe', 'ignore'] }).trim() || '0', 10) || 0;
                } catch (e) { aheadBefore = 1; }

                if (preStatus) {
                  output += '$ git add -A\n' + preStatus + '\n';
                  execSync('git add -A', envOpts);
                  const safeCommitMsg = commitMsg.replace(/"/g, '\\"');
                  output += `\n$ git commit -m "${safeCommitMsg}"\n`;
                  const commitRes = execSync(`git commit -m "${safeCommitMsg}" 2>&1`, envOpts) || '';
                  output += commitRes.trim() + '\n';
                } else if (aheadBefore === 0) {
                  const safeCommitMsg = commitMsg.replace(/"/g, '\\"');
                  output += `\n$ git commit --allow-empty -m "${safeCommitMsg}"\n`;
                  const commitRes = execSync(`git commit --allow-empty -m "${safeCommitMsg}" 2>&1`, envOpts) || '';
                  output += commitRes.trim() + '\n';
                } else {
                  output += `✓ Working tree clean; ${aheadBefore} existing local commit(s) queued to push.\n`;
                }

                let pushSuccess = !deployToPages;
                let pushErrorMsg = '';

                if (deployToPages) {
                  if (!currentRemote && !account) {
                    return LunoServer.sendJSON(res, 200, {
                      success: false,
                      project: pName,
                      deployToPages,
                      error: 'No Git remote "origin" or GitHub account configured. Set your GitHub account in Projects Hub or configure git remote origin.',
                      output: output.trim()
                    });
                  }

                  if (token && account) {
                    output += `🔑 GitHub API token resolved via [${tokInfo.source}]\n`;
                    const repoCheck = await ghApi('GET', `/repos/${account}/${remoteName}`);
                    if (repoCheck.status === 404) {
                      const created = await ghApi('POST', '/user/repos', { name: remoteName, private: false });
                      if (created.status === 201 || created.status === 200) {
                        output += `✨ Created public GitHub repository: ${account}/${remoteName}\n`;
                      } else {
                        output += `⚠️ Repo creation HTTP ${created.status}: ${(created.raw || '').slice(0, 140)}\n`;
                      }
                    }
                  }

                  const tryPush = (remoteTarget) => {
                    return execSync(`git push -u ${remoteTarget} ${currentBranch} 2>&1`, envOpts) || '';
                  };

                  output += `\n$ git push -u origin ${currentBranch}\n`;
                  try {
                    const pushOut = tryPush('origin');
                    output += (pushOut.trim() || 'Everything up-to-date') + '\n';
                    pushSuccess = true;
                  } catch (pushErr) {
                    let errDetail = ((pushErr.stdout || '') + (pushErr.stderr || pushErr.message || '')).trim();
                    output += errDetail + '\n';
                    pushErrorMsg = errDetail;

                    if (/non-fast-forward|fetch first|rejected|failed to push/i.test(errDetail)) {
                      try {
                        output += `\n↻ Remote ahead — running git pull --rebase --autostash origin ${currentBranch}...\n`;
                        const pullOut = execSync(`git pull --rebase --autostash origin ${currentBranch} 2>&1`, envOpts) || '';
                        output += pullOut.trim() + '\n';
                        const retryPushOut = tryPush('origin');
                        output += (retryPushOut.trim() || 'Push succeeded after rebase') + '\n';
                        pushSuccess = true;
                        pushErrorMsg = '';
                      } catch (rebErr) {
                        errDetail = ((rebErr.stdout || '') + (rebErr.stderr || rebErr.message || '')).trim();
                        output += errDetail + '\n';
                        pushErrorMsg = errDetail;
                      }
                    }

                    if (!pushSuccess && /Permission denied|Could not read|could not read Username|Authentication failed|Repository not found|403/i.test(errDetail)) {
                      if (token && account) {
                        try {
                          output += '🔑 Retrying push via GitHub API token...\n';
                          const tokenUrl = `https://x-access-token:${token}@github.com/${account}/${remoteName}.git`;
                          const tokenOut = tryPush(`"${tokenUrl}"`);
                          output += (tokenOut.replace(token, '***').trim() || 'Push succeeded via token') + '\n';
                          pushSuccess = true;
                          pushErrorMsg = '';
                        } catch (tErr) {
                          const tMsg = ((tErr.stdout || '') + (tErr.stderr || tErr.message || '')).replace(new RegExp(token, 'g'), '***').trim();
                          output += tMsg + '\n';
                          pushErrorMsg = tMsg;
                        }
                      } else if (currentRemote.startsWith('https://github.com/') && account) {
                        try {
                          const sshUrl = `git@github.com:${account}/${remoteName}.git`;
                          output += `🔐 Retrying push via SSH (${sshUrl})...\n`;
                          const sshOut = tryPush(sshUrl);
                          output += (sshOut.trim() || 'Push succeeded via SSH') + '\n';
                          try { execSync(`git remote set-url origin ${sshUrl}`, envOpts); } catch (e) {}
                          currentRemote = sshUrl;
                          pushSuccess = true;
                          pushErrorMsg = '';
                        } catch (sErr) {
                          const sMsg = ((sErr.stdout || '') + (sErr.stderr || sErr.message || '')).trim();
                          output += sMsg + '\n';
                          pushErrorMsg = sMsg;
                        }
                      }
                    }
                  }

                  if (pushSuccess && token && account) {
                    const pagesCheck = await ghApi('GET', `/repos/${account}/${remoteName}/pages`);
                    if (pagesCheck.status === 404) {
                      const pagesEnable = await ghApi('POST', `/repos/${account}/${remoteName}/pages`, { source: { branch: currentBranch, path: '/' } });
                      if (pagesEnable.status === 201 || pagesEnable.status === 200 || pagesEnable.status === 409) {
                        output += `🚀 Enabled GitHub Pages on branch ${currentBranch} / (root)\n`;
                      }
                    }
                  }

                  if (pushSuccess && account) {
                    const liveUrl = `https://${account.toLowerCase()}.github.io/${remoteName}/`;
                    output += `\n🌐 Live Pages URL: ${liveUrl}\n`;
                  }
                }

                return LunoServer.sendJSON(res, 200, {
                  success: pushSuccess,
                  pushSuccess,
                  error: pushSuccess ? undefined : (pushErrorMsg || 'git push failed — inspect output details.'),
                  project: pName,
                  branch: currentBranch,
                  remoteUrl: currentRemote,
                  account,
                  remoteName,
                  deployToPages,
                  hasToken: Boolean(token),
                  tokenSource: tokInfo.source,
                  output: output.trim()
                });
              } catch (gitErr) {
                const errDetail = (gitErr.stdout || '') + '\n' + (gitErr.stderr || gitErr.message);
                return LunoServer.sendJSON(res, 200, { success: false, error: errDetail.trim(), output: (output + '\n' + errDetail).trim() });
              }
            } catch (err) {
              return LunoServer.sendJSON(res, 400, { success: false, error: err.message });
            }
          });
        }
  
  static handleProjectsList(req, res) {
    const activeRoot = LunoServer.getRootDir();
    const parentDir = LunoServer.getWebRootDir();
    const projectList = [];
    const ignoredAssetFolders = ['playlists', 'assets', 'images', 'recursi', 'node_modules', 'dist', 'build', '.git'];

    try {
      if (fs.existsSync(parentDir)) {
        const items = fs.readdirSync(parentDir);
        for (const item of items) {
          if (item.startsWith('.') || item.startsWith('_') || ignoredAssetFolders.includes(item.toLowerCase())) continue;
          const fullPath = path.join(parentDir, item);
          try {
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
              // Sibling folders MUST contain an index.html or luno.json to be valid applications
              const hasIndex = fs.existsSync(path.join(fullPath, 'index.html'));
              const hasLuno = fs.existsSync(path.join(fullPath, 'luno.json'));
              if (!hasIndex && !hasLuno && item !== 'Library') continue;

              const normFull = fullPath.replace(/\\/g, '/');
              const normActive = activeRoot.replace(/\\/g, '/');
              let metadata = { name: item, version: '1.0.0', description: 'Workspace project', type: 'web-app' };
              const lunoJsonPath = path.join(fullPath, 'luno.json');
              const pkgJsonPath = path.join(fullPath, 'package.json');

              if (fs.existsSync(lunoJsonPath)) {
                try { metadata = Object.assign({}, metadata, JSON.parse(fs.readFileSync(lunoJsonPath, 'utf8'))); } catch (e) {}
              } else if (fs.existsSync(pkgJsonPath)) {
                try { metadata = Object.assign({}, metadata, JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'))); } catch (e) {}
              }

              let fileCount = 0;
              let totalBytes = 0;
              let latestTime = stat.mtimeMs;

              try {
                const pFiles = LunoServer.getAllFiles(fullPath);
                fileCount = pFiles.length;
                for (const pf of pFiles) {
                  try {
                    const pfStat = fs.statSync(pf.fullPath);
                    totalBytes += pfStat.size;
                    if (pfStat.mtimeMs > latestTime) latestTime = pfStat.mtimeMs;
                  } catch(e) {}
                }
              } catch (e) {}

              projectList.push({
                name: item,
                path: normFull,
                isActive: normFull === normActive,
                isLibrary: item.toLowerCase() === 'library',
                description: metadata.description || 'Workspace development project',
                version: metadata.version || '1.0.0',
                type: metadata.type || (item.toLowerCase() === 'library' ? 'shared-library' : 'project'),
                fileCount: fileCount,
                totalSizeKb: Math.round(totalBytes / 1024),
                lastModified: new Date(latestTime).toISOString()
              });
            }
          } catch (e) {}
        }
      }
    } catch (e) {}
    return LunoServer.sendJSON(res, 200, {
      success: true,
      parentDir: parentDir,
      activeRootDir: activeRoot.replace(/\\/g, '/'),
      projects: projectList
    });
  }

  static handleFsLs(req, res, url) {
    const reqPath = url.searchParams.get('path') || '';
    const reqProj = url.searchParams.get('project') || '';
    const isRecursive = url.searchParams.get('recursive') === 'true' || url.searchParams.get('recursive') === '1';
    const baseDir = LunoServer.resolveProjectBaseDir(reqProj);
    const targetDir = reqPath ? LunoServer.sanitizeAndResolvePath(reqPath, baseDir) : baseDir;
    if (!targetDir || !fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
      return LunoServer.sendJSON(res, 404, { error: 'Directory not found: ' + reqPath });
    }

    const normTarget = targetDir.replace(/\\/g, '/');
    const parentDir = path.dirname(normTarget).replace(/\\/g, '/');
    const isLibProj = (path.basename(baseDir).toLowerCase() === 'library');

    if (isRecursive) {
      const fileList = LunoServer.getAllFiles(targetDir);
      const items = fileList.map(item => {
        let stat = null;
        try { stat = fs.statSync(item.fullPath); } catch(e) {}
        return {
          name: item.name,
          relativePath: item.relPath,
          fullPath: item.fullPath.replace(/\\/g, '/'),
          isDirectory: false,
          size: stat ? stat.size : 0,
          mtimeMs: stat ? stat.mtimeMs : 0
        };
      });
      return LunoServer.sendJSON(res, 200, {
        success: true,
        currentPath: normTarget,
        parentPath: parentDir,
        items: items
      });
    }

    const items = fs.readdirSync(targetDir).map(name => {
      const fullPath = path.join(targetDir, name);
      let stat = null;
      try { stat = fs.statSync(fullPath); } catch(e) {}
      const relPath = path.relative(targetDir, fullPath).replace(/\\/g, '/');
      return {
        name: name,
        relativePath: relPath,
        fullPath: fullPath.replace(/\\/g, '/'),
        isDirectory: stat ? stat.isDirectory() : false,
        size: stat ? stat.size : 0,
        mtimeMs: stat ? stat.mtimeMs : 0
      };
    }).filter(item => {
      if (item.name.startsWith('.') || item.name === 'node_modules' || item.name.endsWith('.bak')) return false;
      if (!isLibProj && item.isDirectory && item.name.toLowerCase() === 'library') return false;
      return true;
    });

    return LunoServer.sendJSON(res, 200, {
      success: true,
      currentPath: normTarget,
      parentPath: parentDir,
      items: items
    });
  }

  static handleFsRead(req, res, url) {
      const reqPath = url.searchParams.get('path') || '';
      const reqProj = url.searchParams.get('project') || '';
      if (!reqPath) return LunoServer.sendJSON(res, 400, { error: 'Missing path parameter' });

      const baseDir = LunoServer.resolveProjectBaseDir(reqProj);
      const fullPath = LunoServer.sanitizeAndResolvePath(reqPath, baseDir);

      if (!fullPath || !LunoServer.isWritableWorkspacePath(fullPath)) {
        return LunoServer.sendJSON(res, 403, { error: 'Access denied: path boundary violation for ' + reqPath });
      }

      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
        if (reqPath.endsWith('LunoPatchLog.html')) {
          return LunoServer.sendJSON(res, 200, { success: true, relativePath: reqPath, fullPath: '', content: '', lines: 0, size: 0 });
        }
        return LunoServer.sendJSON(res, 404, { error: 'File not found: ' + reqPath });
      }

      const content = fs.readFileSync(fullPath, 'utf8');
      return LunoServer.sendJSON(res, 200, {
        success: true,
        relativePath: reqPath,
        fullPath: fullPath.replace(/\\/g, '/'),
        content: content,
        lines: content.split('\n').length,
        size: content.length
      });
  }
  static handleSetRoot(req, res) {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        if (parsed.rootPath && fs.existsSync(parsed.rootPath)) {
          LunoServer.setRootDir(parsed.rootPath);
          return LunoServer.sendJSON(res, 200, { success: true, rootDir: LunoServer.getRootDir() });
        }
        return LunoServer.sendJSON(res, 400, { success: false, error: 'Directory does not exist' });
      } catch (e) {
        return LunoServer.sendJSON(res, 400, { success: false, error: e.message });
      }
    });
  }

  static handleContextRequest(req, res, url) {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      try {
        const targetProj = url.searchParams.get('project') || '';
        const baseDir = LunoServer.resolveProjectBaseDir(targetProj);
        let reqList = [];

        try {
          const parsed = JSON.parse(body || '{}');
          if (Array.isArray(parsed.requests)) reqList = parsed.requests;
        } catch(e) {
          const parser = require('../app/LunoPayloadParser.js');
          const parsed = parser.parse(body);
          reqList = parsed.requests || [];
        }

        Object.keys(require.cache).forEach(k => {
          if (k.includes('LunoContextExtractor.js')) delete require.cache[k];
        });

        const extractor = require('./LunoContextExtractor.js');
        const result = extractor.processRequestList(reqList, baseDir);
        return LunoServer.sendJSON(res, 200, result);
      } catch (e) {
        return LunoServer.sendJSON(res, 500, { success: false, error: e.message });
      }
    });
  }
  static serveAsset(req, res, relPath) {
      if (res.headersSent) return;
      try {
        const webRoot = LunoServer.getWebRootDir();
        const cleanRel = (relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');

        // Direct vendor mapping for acorn
        if (cleanRel === 'vendor/acorn.js' || cleanRel.endsWith('/vendor/acorn.js') || cleanRel.includes('acorn/dist/acorn.js')) {
          const vendorAcorn = path.join(webRoot, 'Luno', 'vendor', 'acorn.js');
          if (fs.existsSync(vendorAcorn)) {
            return LunoServer._streamFile(res, vendorAcorn);
          }
        }

        const reqUrl = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
        let targetProj = reqUrl.searchParams.get('project') || '';

        if (!targetProj && req.headers && req.headers.referer) {
          try {
            const refUrl = new URL(req.headers.referer);
            targetProj = refUrl.searchParams.get('project') || '';
            if (!targetProj) {
              const refParts = refUrl.pathname.split('/').filter(Boolean);
              if (refParts[0] && refParts[0] !== 'Luno' && refParts[0] !== 'app-preview' && refParts[0] !== 'api') {
                const candDir = path.join(webRoot, refParts[0]);
                if (fs.existsSync(candDir) && fs.statSync(candDir).isDirectory()) {
                  targetProj = refParts[0];
                }
              }
            }
          } catch(e) {}
        }

        const baseDir = LunoServer.resolveProjectBaseDir(targetProj);
        const fullPath = LunoServer.sanitizeAndResolvePath(cleanRel, baseDir);

        if (fullPath && fs.existsSync(fullPath)) {
          const stat = fs.statSync(fullPath);
          if (stat.isFile()) {
            return LunoServer._streamFile(res, fullPath);
          }
        }

        if (cleanRel.endsWith('LunoPatchLog.html')) {
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
          return res.end('');
        }

      } catch (e) {}

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found: " + relPath);
    }
  static _streamFile(res, fullPath) {
    const stat = fs.statSync(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const mimeTypes = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
      '.txt': 'text/plain; charset=utf-8',
      '.md': 'text/plain; charset=utf-8'
    };
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stat.size,
      "Cache-Control": "no-cache, no-store, must-revalidate"
    });
    fs.createReadStream(fullPath).pipe(res);
  }

  static async handle(req, res) {
              try {
                LunoServer.ensurePeerBeaconStarted();
                const url = new URL(req.url, 'http://' + (req.headers.host || '127.0.0.1:8080'));
                const method = req.method.toUpperCase();
                const webRoot = LunoServer.getWebRootDir();

                const origin = req.headers.origin;
                if (origin) {
                  res.setHeader('Access-Control-Allow-Origin', origin);
                  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE, HEAD');
                  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Luno-Client, Authorization, Range');
                  res.setHeader('Access-Control-Allow-Credentials', 'true');
                }

                if (method === 'OPTIONS') {
                  res.writeHead(204);
                  return res.end();
                }

                if (origin) {
                  const isLocal = origin.startsWith('http://localhost') ||
                                  origin.startsWith('http://127.0.0.1') ||
                                  origin.includes('192.168.') ||
                                  origin.includes('10.') ||
                                  origin.includes('.local') ||
                                  origin.endsWith('.github.io') ||
                                  /https?:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\./.test(origin);
                  if (!isLocal) {
                    res.writeHead(403, { 'Content-Type': 'application/json' });
                    return res.end(JSON.stringify({ success: false, error: 'Forbidden: non-LAN cross-origin request rejected' }));
                  }
                }

                if (url.pathname.startsWith('/api/scout/')) {
                  const scoutModPath = require.resolve('./LunoDriveScoutServer.js');
                  delete require.cache[scoutModPath];
                  const LunoDriveScoutServer = require('./LunoDriveScoutServer.js');
                  return await LunoDriveScoutServer.handle(req, res, url, LunoServer);
                }

                if (method === 'GET' && url.pathname === '/api/peer/discover') {
                  return await LunoServer.handlePeerDiscover(req, res);
                }

                if (method === 'POST' && url.pathname === '/api/peer/register') {
                  return LunoServer.handlePeerRegister(req, res);
                }

                if (method === 'GET' && url.pathname === '/api/peer/list') {
                  return LunoServer.handlePeerList(req, res);
                }

                if (method === 'POST' && url.pathname === '/api/peer/relay') {
                  return LunoServer.handlePeerRelay(req, res);
                }

                if (method === 'GET' && url.pathname === '/api/lan-info') {
                  const os = require('os');
                  const nets = os.networkInterfaces();
                  const ipList = [];
                  for (const name of Object.keys(nets)) {
                    for (const net of nets[name]) {
                      if (net.family === 'IPv4' && !net.internal) {
                        ipList.push({ interface: name, address: net.address });
                      }
                    }
                  }
                  const platform = os.platform();
                  const localCfg = LunoServer.getLocalConfig();
                  const suggestedPeer = localCfg.suggestedPeer || '';

                  return LunoServer.sendJSON(res, 200, {
                    hostname: os.hostname(),
                    platform: platform,
                    isMac: platform === 'darwin',
                    isLinux: platform === 'linux',
                    ips: ipList,
                    primaryIp: ipList[0]?.address || '127.0.0.1',
                    port: process.env.PORT || 8080,
                    suggestedPeer: suggestedPeer,
                    peerUrl: suggestedPeer ? `http://${suggestedPeer}:8080` : '',
                    rootDir: LunoServer.getRootDir(),
                    webRootDir: LunoServer.getWebRootDir()
                  });
                }

                if (method === 'GET' && url.pathname === '/api/fleet/manifest') {
                  const items = fs.readdirSync(webRoot);
                  const manifest = {};
                  for (const item of items) {
                    if (item.startsWith('.') || item.startsWith('_') || item === 'node_modules') continue;
                    const pDir = path.join(webRoot, item);
                    try {
                      if (fs.statSync(pDir).isDirectory()) {
                        const files = {};
                        function scan(dir, rel = '') {
                          for (const f of fs.readdirSync(dir)) {
                            if (f.startsWith('.') || f === 'node_modules' || f.endsWith('.bak')) continue;
                            const fPath = path.join(dir, f);
                            const curRel = rel ? (rel + '/' + f) : f;
                            const st = fs.statSync(fPath);
                            if (st.isDirectory()) scan(fPath, curRel);
                            else if (st.isFile()) files[curRel] = { size: st.size, mtime: st.mtimeMs };
                          }
                        }
                        scan(pDir);
                        manifest[item] = { fileCount: Object.keys(files).length, files };
                      }
                    } catch(e) {}
                  }
                  return LunoServer.sendJSON(res, 200, { success: true, host: require('os').hostname(), manifest });
                }

                if (method === 'GET' && (url.pathname === '/setup-linux.sh' || url.pathname === '/api/setup-linux')) {
                  res.writeHead(200, { 'Content-Type': 'text/x-shellscript; charset=utf-8', 'Cache-Control': 'no-cache' });
                  return res.end(LunoServer.getLinuxSetupScript(req));
                }

                if (method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/full' || url.pathname === '/ui/1' || url.pathname === '/ui/full')) {
                  return LunoServer.serveIndex(req, res);
                }

                if (method === 'GET' && (url.pathname === '/app-preview' || url.pathname === '/app-preview/index.html')) {
                  const targetProj = url.searchParams.get('project') || 'Luno';
                  res.writeHead(302, { 'Location': '/' + encodeURIComponent(targetProj) + '/' });
                  return res.end();
                }

                const pathParts = url.pathname.split('/').filter(Boolean);
                const firstSegment = pathParts[0] || '';
                const isSystemRoute = ['api', 'assets', 'app', 'core', 'browser', 'docs', 'test', 'library'].includes(firstSegment.toLowerCase());

                if (!isSystemRoute && firstSegment) {
                  const candidateProjDir = path.join(webRoot, firstSegment);
                  if (fs.existsSync(candidateProjDir) && fs.statSync(candidateProjDir).isDirectory()) {
                    if (url.pathname === '/' + firstSegment) {
                      res.writeHead(301, { 'Location': '/' + firstSegment + '/' + (url.search || '') });
                      return res.end();
                    }

                    if (url.pathname === '/' + firstSegment + '/' || url.pathname === '/' + firstSegment + '/index.html') {
                      const indexFile = path.join(candidateProjDir, 'index.html');
                      if (fs.existsSync(indexFile)) {
                        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
                        return res.end(fs.readFileSync(indexFile));
                      }
                    }

                    const relativeAsset = pathParts.slice(1).join('/');
                    if (relativeAsset) {
                      const directFile = path.join(candidateProjDir, relativeAsset);
                      if (fs.existsSync(directFile) && fs.statSync(directFile).isFile()) {
                        return LunoServer.serveAsset(req, res, path.relative(webRoot, directFile));
                      }
                    }
                  }
                }

                if (method === 'GET' && url.pathname === '/api/ping') {
                  const platform = require('os').platform();
                  const localCfg = LunoServer.getLocalConfig();
                  return LunoServer.sendJSON(res, 200, {
                    status: "online",
                    pid: process.pid,
                    hostname: require('os').hostname(),
                    platform: platform,
                    isMac: platform === 'darwin',
                    isLinux: platform === 'linux',
                    suggestedPeer: localCfg.suggestedPeer || '',
                    rootDir: LunoServer.getRootDir(),
                    version: LunoServer.VERSION
                  });
                }

                if (method === 'GET' && url.pathname === '/api/apps') {
                  return LunoServer.handleAppsList(req, res);
                }

                if (method === 'GET' && url.pathname === '/api/projects/list') {
                  return LunoServer.handleProjectsList(req, res);
                }

                if (method === 'POST' && url.pathname === '/api/projects/fork') {
                  return LunoServer.handleForkProject(req, res);
                }

                if (method === 'GET' && url.pathname === '/api/fs/ls') {
                  return LunoServer.handleFsLs(req, res, url);
                }

                if (method === 'GET' && url.pathname === '/api/fs/read') {
                  return LunoServer.handleFsRead(req, res, url);
                }

                if (method === 'GET' && (url.pathname === '/api/all-code' || url.pathname === '/api/all-code/')) {
                  return LunoServer.handleAllCode(req, res, url);
                }

                if (method === 'GET' && url.pathname === '/api/git/file-diff') {
                  return LunoServer.handleGitFileDiff(req, res, url);
                }

                if (method === 'GET' && url.pathname === '/api/git/log') {
                  return LunoServer.handleGitLog(req, res, url);
                }

                if (method === 'GET' && url.pathname === '/api/git/commit') {
                  return LunoServer.handleGitCommitDetails(req, res, url);
                }

                if (method === 'GET' && url.pathname === '/api/git/conflicts') {
                  return LunoServer.handleGitConflicts(req, res, url);
                }

                if (method === 'POST' && url.pathname === '/api/git/resolve-conflict') {
                  return LunoServer.handleGitResolveConflict(req, res, url);
                }

                if (method === 'POST' && url.pathname === '/api/git/pull') {
                  return LunoServer.handleGitPull(req, res, url);
                }

                if (method === 'POST' && (url.pathname === '/api/git/fleet-sync' || url.pathname === '/api/deploy/all')) {
                  return LunoServer.handleFleetSync(req, res, url);
                }

                if (method === 'POST' && url.pathname === '/api/fs/set-root') {
                  return LunoServer.handleSetRoot(req, res);
                }

                if (method === 'POST' && url.pathname === '/api/context/request') {
                  return LunoServer.handleContextRequest(req, res, url);
                }

                if (method === 'POST' && url.pathname === '/api/deploy') {
                  return LunoServer.handleDeploy(req, res, url);
                }

                if (method === 'POST' && url.pathname === '/api/save') {
                  let b = '';
                  const projectParam = url.searchParams.get('project') || '';
                  req.on('data', c => { b += c; });
                  req.on('end', async () => {
                    try {
                      const r = await LunoServer.parseAndSaveFiles(b, projectParam);
                      LunoServer.sendJSON(res, 200, r);
                    } catch(e) {
                      LunoServer.sendJSON(res, 400, { success: false, error: e.message });
                    }
                  });
                  return;
                }

                if (method === 'GET') {
                  return LunoServer.serveAsset(req, res, url.pathname.slice(1));
                }

                LunoServer.sendJSON(res, 404, { error: 'Route not found' });
              } catch (err) {
                LunoServer.sendJSON(res, 500, { error: err.message });
              }
            }
static serveIndex(req, res) {
    if (res.headersSent) return;
    const indexFile = path.join(LunoServer.getRootDir(), 'index.html');
    const spaFile = path.join(LunoServer.getRootDir(), 'spa.html');
    const fileToServe = fs.existsSync(indexFile) ? indexFile : (fs.existsSync(spaFile) ? spaFile : null);

    if (fileToServe) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
      return res.end(fs.readFileSync(fileToServe, 'utf8'));
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end('<!DOCTYPE html><html><body style="background:#0d1117;color:#c9d1d9;font-family:monospace;padding:2rem;"><h2>🌙 Luno Workspace</h2><p>index.html online.</p></body></html>');
  }

  static handleForkProject(req, res) {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          let stagingDir = null;
          try {
            const parsed = JSON.parse(body || '{}');
            const sourceName = (parsed.sourceProject || '').trim();
            const rawNewName = (parsed.newProjectName || '').trim();

            if (!sourceName || !rawNewName) {
              return LunoServer.sendJSON(res, 400, { success: false, error: 'Both sourceProject and newProjectName are required.' });
            }

            const validNameRegex = /^[a-zA-Z0-9_-]+$/;
            if (!validNameRegex.test(rawNewName)) {
              return LunoServer.sendJSON(res, 400, {
                success: false,
                error: 'Invalid project name "' + rawNewName + '". Names must only contain letters, numbers, hyphens (-), or underscores (_).'
              });
            }

            if (sourceName === rawNewName) {
              return LunoServer.sendJSON(res, 400, { success: false, error: 'New project name must be different from source.' });
            }

            function toPascalCase(str) {
              if (!str) return 'App';
              const clean = str.trim().replace(/[-_]+/g, ' ').replace(/[^\w\s]/g, '');
              const parts = clean.split(/\s+/).filter(Boolean);
              if (parts.length === 0) return 'App';
              return parts.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
            }

            const webRoot = LunoServer.getWebRootDir();
            const sourceDir = LunoServer.resolveProjectBaseDir(sourceName);
            const targetDir = path.join(webRoot, rawNewName);

            if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
              return LunoServer.sendJSON(res, 404, { success: false, error: 'Source project [' + sourceName + '] not found on disk.' });
            }

            if (fs.existsSync(targetDir)) {
              return LunoServer.sendJSON(res, 409, { success: false, error: 'Project [' + rawNewName + '] already exists.' });
            }

            const newIdentifier = toPascalCase(rawNewName);
            let oldIdentifier = toPascalCase(sourceName);

            const sourceLunoJson = path.join(sourceDir, 'luno.json');
            if (fs.existsSync(sourceLunoJson)) {
              try {
                const meta = JSON.parse(fs.readFileSync(sourceLunoJson, 'utf8'));
                if (meta.entrypoint && meta.entrypoint.class) {
                  oldIdentifier = meta.entrypoint.class;
                } else if (meta.mainClass) {
                  oldIdentifier = meta.mainClass;
                }
              } catch(e) {}
            }

            const stagingName = '.fork_staging_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
            stagingDir = path.join(webRoot, stagingName);
            if (fs.existsSync(stagingDir)) {
              fs.rmSync(stagingDir, { recursive: true, force: true });
            }
            fs.mkdirSync(stagingDir, { recursive: true });

            let copiedCount = 0;
            const renamedFilesMap = {};

            function copyRecursive(src, dest, relPath = '') {
              const stat = fs.lstatSync(src);
              if (stat.isSymbolicLink()) return;

              if (stat.isDirectory()) {
                const base = path.basename(src);
                if (base === '.git' || base === 'node_modules' || base === '.checkpoints') return;
                fs.mkdirSync(dest, { recursive: true });
                for (const entry of fs.readdirSync(src)) {
                  if (entry.endsWith('.bak')) continue;
                  const childRel = relPath ? (relPath + '/' + entry) : entry;
                  copyRecursive(path.join(src, entry), path.join(dest, entry), childRel);
                }
              } else if (stat.isFile()) {
                if (src.endsWith('.bak')) return;
                const fileName = path.basename(src);
                const nameParts = fileName.split('.');
                const baseName = nameParts[0];
                const ext = nameParts.slice(1).join('.');

                let destFileName = fileName;
                if (ext && oldIdentifier && newIdentifier && oldIdentifier !== newIdentifier) {
                  if (baseName === oldIdentifier) {
                    destFileName = newIdentifier + '.' + ext;
                  } else if (baseName.startsWith(oldIdentifier) && /^[A-Z]/.test(baseName.slice(oldIdentifier.length))) {
                    destFileName = newIdentifier + baseName.slice(oldIdentifier.length) + '.' + ext;
                  }
                  if (destFileName !== fileName) {
                    renamedFilesMap[relPath] = relPath.replace(new RegExp(fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), destFileName);
                  }
                }

                const destFilePath = path.join(path.dirname(dest), destFileName);
                fs.mkdirSync(path.dirname(destFilePath), { recursive: true });
                fs.copyFileSync(src, destFilePath);
                copiedCount++;
              }
            }

            copyRecursive(sourceDir, stagingDir, '');

            // Scan and update symbol names & HTML <title> in all text files in stagingDir
            function processTextFiles(dir) {
              if (!fs.existsSync(dir)) return;
              for (const item of fs.readdirSync(dir)) {
                const full = path.join(dir, item);
                const stat = fs.statSync(full);
                if (stat.isDirectory()) {
                  processTextFiles(full);
                } else if (stat.isFile() && /\.(js|mjs|json|html|htm|css|md|txt|svg)$/i.test(item)) {
                  try {
                    let content = fs.readFileSync(full, 'utf8');
                    let modified = false;

                    if (oldIdentifier && newIdentifier && oldIdentifier !== newIdentifier) {
                      const classWordRegex = new RegExp('\\b' + oldIdentifier + '\\b', 'g');
                      if (classWordRegex.test(content)) {
                        content = content.replace(classWordRegex, newIdentifier);
                        modified = true;
                      }
                      const companionRegex = new RegExp('\\b' + oldIdentifier + '(?=[A-Z][A-Za-z0-9_$]*)', 'g');
                      if (companionRegex.test(content)) {
                        content = content.replace(companionRegex, newIdentifier);
                        modified = true;
                      }
                    }

                    const oldPrefixRegex = new RegExp('\\b' + sourceName + '/', 'g');
                    if (oldPrefixRegex.test(content)) {
                      content = content.replace(oldPrefixRegex, rawNewName + '/');
                      modified = true;
                    }

                    if (item.toLowerCase() === 'index.html') {
                      const updatedHtml = content.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + rawNewName + '</title>');
                      if (updatedHtml !== content) {
                        content = updatedHtml;
                        modified = true;
                      }
                    }

                    if (modified) {
                      fs.writeFileSync(full, content, 'utf8');
                    }
                  } catch(e) {}
                }
              }
            }

            processTextFiles(stagingDir);

            // Explicitly update manifest metadata in luno.json
            const lunoJsonPath = path.join(stagingDir, 'luno.json');
            if (fs.existsSync(lunoJsonPath)) {
              try {
                const meta = JSON.parse(fs.readFileSync(lunoJsonPath, 'utf8'));
                const remapPath = (p) => {
                  if (typeof p !== 'string') return p;
                  let updated = p.replace(new RegExp('^' + sourceName + '/'), rawNewName + '/');
                  for (const [oldP, newP] of Object.entries(renamedFilesMap)) {
                    if (updated === oldP || updated.endsWith('/' + oldP)) {
                      updated = updated.slice(0, updated.length - oldP.length) + newP;
                    }
                  }
                  return updated;
                };

                meta.name = rawNewName;
                meta.description = sourceName === 'StarterTemplate'
                  ? (rawNewName + ' — Luno web application')
                  : (meta.description ? (meta.description + ' (Forked from ' + sourceName + ')') : ('Forked application from ' + sourceName));

                if (meta.entrypoint && typeof meta.entrypoint === 'object') {
                  meta.entrypoint.class = newIdentifier;
                  if (meta.entrypoint.file) meta.entrypoint.file = remapPath(meta.entrypoint.file);
                }
                if (meta.mainClass) meta.mainClass = newIdentifier;
                if (Array.isArray(meta.main)) meta.main = meta.main.map(remapPath);

                if (meta.visibilitySets && typeof meta.visibilitySets === 'object') {
                  for (const [k, v] of Object.entries(meta.visibilitySets)) {
                    if (Array.isArray(v)) meta.visibilitySets[k] = v.map(remapPath);
                    else if (v && Array.isArray(v.files)) v.files = v.files.map(remapPath);
                  }
                }

                fs.writeFileSync(lunoJsonPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
              } catch (e) {}
            }

            const noJekyll = path.join(stagingDir, '.nojekyll');
            if (!fs.existsSync(noJekyll)) {
              fs.writeFileSync(noJekyll, '', 'utf8');
            }

            fs.renameSync(stagingDir, targetDir);
            stagingDir = null;

            return LunoServer.sendJSON(res, 200, {
              success: true,
              project: rawNewName,
              sourceProject: sourceName,
              entrypointClass: newIdentifier,
              oldEntrypointClass: oldIdentifier,
              path: targetDir.replace(/\\/g, '/'),
              renamedFilesCount: Object.keys(renamedFilesMap).length,
              copiedFilesCount: copiedCount
            });

          } catch (err) {
            if (stagingDir && fs.existsSync(stagingDir)) {
              try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch(e){}
            }
            return LunoServer.sendJSON(res, 500, { success: false, error: 'Fork operation failed: ' + err.message });
          }
        });
      }

  static handleGitFileDiff(req, res, url) {
      const reqPath = url.searchParams.get('path') || '';
      const reqProj = url.searchParams.get('project') || '';
      const baseDir = LunoServer.resolveProjectBaseDir(reqProj);

      let gitCwd = null;
      let curr = baseDir;
      while (curr && curr !== path.parse(curr).root) {
        if (fs.existsSync(path.join(curr, '.git'))) {
          gitCwd = curr;
          break;
        }
        const parent = path.dirname(curr);
        if (parent === curr) break;
        curr = parent;
      }

      if (!gitCwd) {
        return LunoServer.sendJSON(res, 200, {
          success: true, hasGit: false, isModified: false,
          modifiedFiles: [], ahead: 0, behind: 0, branch: '', remoteUrl: ''
        });
      }

      try {
        let branch = 'main';
        try {
          branch = execSync('git branch --show-current', { cwd: gitCwd, encoding: 'utf8' }).trim() || 'main';
        } catch (e) {}

        let remoteUrl = '';
        try {
          remoteUrl = execSync('git remote get-url origin', { cwd: gitCwd, encoding: 'utf8' }).trim();
        } catch (e) {}

        if (reqPath === 'all' || !reqPath) {
          const statusOut = execSync('git status --porcelain', { cwd: gitCwd, encoding: 'utf8' }).replace(/[\r\n]+$/, '');
          const modifiedFiles = [];
          if (statusOut) {
            statusOut.split(/\r?\n/).forEach(function(line) {
              if (!line || line.length < 4) return;
              const code = line.slice(0, 2).trim();
              const rel = line.slice(3).trim().replace(/^"|"$/g, '');
              if (rel) modifiedFiles.push({ path: rel, statusCode: code });
            });
          }

          let ahead = 0;
          let behind = 0;
          const quietGitOpts = { cwd: gitCwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] };
          if (remoteUrl) {
            try {
              const aheadStr = execSync(`git rev-list --count origin/${branch}..HEAD`, quietGitOpts).trim();
              ahead = parseInt(aheadStr || '0', 10) || 0;
            } catch (e) {
              try {
                const upAhead = execSync('git rev-list --count @{u}..HEAD', quietGitOpts).trim();
                ahead = parseInt(upAhead || '0', 10) || 0;
              } catch (e2) {
                try {
                  const totalCommits = execSync('git rev-list --count HEAD', quietGitOpts).trim();
                  ahead = parseInt(totalCommits || '0', 10) || 0;
                } catch (e3) {}
              }
            }
            try {
              const behindStr = execSync(`git rev-list --count HEAD..origin/${branch}`, quietGitOpts).trim();
              behind = parseInt(behindStr || '0', 10) || 0;
            } catch (e) {}
          }

          return LunoServer.sendJSON(res, 200, {
            success: true,
            hasGit: true,
            branch,
            remoteUrl,
            ahead,
            behind,
            hasUnpushed: ahead > 0,
            modifiedFiles,
            isDirtyOrAhead: modifiedFiles.length > 0 || ahead > 0
          });
        }

        const fullPath = LunoServer.sanitizeAndResolvePath(reqPath, baseDir);
        if (!fullPath || !fs.existsSync(fullPath)) {
          return LunoServer.sendJSON(res, 404, { success: false, error: 'File not found on disk: ' + reqPath });
        }

        const relToGit = path.relative(gitCwd, fullPath).replace(/\\/g, '/');
        const fileStatusOut = execSync('git status --porcelain -- "' + relToGit + '"', { cwd: gitCwd, encoding: 'utf8' }).replace(/[\r\n]+$/, '');
        const isModified = fileStatusOut.length > 0;
        let headContent = '';

        if (isModified) {
          try {
            headContent = execSync('git show HEAD:"' + relToGit + '"', { cwd: gitCwd, encoding: 'utf8' });
          } catch (showErr) {
            headContent = '';
          }
        }

        const currentContent = fs.readFileSync(fullPath, 'utf8');

        return LunoServer.sendJSON(res, 200, {
          success: true,
          hasGit: true,
          branch,
          remoteUrl,
          isModified: isModified,
          statusCode: fileStatusOut.slice(0, 2).trim(),
          oldContent: headContent,
          newContent: currentContent
        });
      } catch (gitErr) {
        return LunoServer.sendJSON(res, 200, { success: true, hasGit: true, isModified: false, error: gitErr.message });
      }
    }
  static handleGitLog(req, res, url) {
      const reqProj = url.searchParams.get('project') || '';
      const reqFile = url.searchParams.get('file') || '';
      const maxCount = parseInt(url.searchParams.get('count') || '30', 10);
      const baseDir = LunoServer.resolveProjectBaseDir(reqProj);

      let gitCwd = null;
      let curr = baseDir;
      while (curr && curr !== path.parse(curr).root) {
        if (fs.existsSync(path.join(curr, '.git'))) {
          gitCwd = curr;
          break;
        }
        const parent = path.dirname(curr);
        if (parent === curr) break;
        curr = parent;
      }

      if (!gitCwd) {
        return LunoServer.sendJSON(res, 200, { success: true, hasGit: false, commits: [] });
      }

      try {
        let fileFilter = '';
        if (reqFile) {
          const fullPath = LunoServer.sanitizeAndResolvePath(reqFile, baseDir);
          fileFilter = ' -- "' + path.relative(gitCwd, fullPath).replace(/\\/g, '/') + '"';
        }

        // Delimited log format: hash%x1fsubject%x1fauthor%x1fdate
        const logFormat = '%H%x1f%s%x1f%an%x1f%ai';
        const rawLog = execSync('git log -n ' + maxCount + ' --format="' + logFormat + '"' + fileFilter, { cwd: gitCwd, encoding: 'utf8' }).trim();

        const commits = [];
        if (rawLog) {
          const lines = rawLog.split('\n');
          for (const line of lines) {
            const parts = line.split('\x1f');
            if (parts.length >= 4) {
              commits.push({
                hash: parts[0],
                shortHash: parts[0].slice(0, 7),
                subject: parts[1],
                author: parts[2],
                date: parts[3],
                timestamp: new Date(parts[3]).getTime()
              });
            }
          }
        }

        return LunoServer.sendJSON(res, 200, { success: true, hasGit: true, commits: commits });
      } catch (err) {
        return LunoServer.sendJSON(res, 200, { success: true, hasGit: true, commits: [], error: err.message });
      }
    }

  static handleGitCommitDetails(req, res, url) {
      const hash = url.searchParams.get('hash') || 'HEAD';
      const reqProj = url.searchParams.get('project') || '';
      const reqFile = url.searchParams.get('file') || '';
      const baseDir = LunoServer.resolveProjectBaseDir(reqProj);

      let gitCwd = null;
      let curr = baseDir;
      while (curr && curr !== path.parse(curr).root) {
        if (fs.existsSync(path.join(curr, '.git'))) {
          gitCwd = curr;
          break;
        }
        const parent = path.dirname(curr);
        if (parent === curr) break;
        curr = parent;
      }

      if (!gitCwd) {
        return LunoServer.sendJSON(res, 404, { success: false, error: 'Git not initialized for ' + reqProj });
      }

      try {
        const numstatOut = execSync('git show --numstat --format="" ' + hash, { cwd: gitCwd, encoding: 'utf8' }).trim();
        const files = [];
        if (numstatOut) {
          numstatOut.split('\n').forEach(line => {
            const parts = line.split('\t');
            if (parts.length === 3) {
              files.push({
                linesAdded: parseInt(parts[0], 10) || 0,
                linesRemoved: parseInt(parts[1], 10) || 0,
                filePath: parts[2]
              });
            }
          });
        }

        let fileScope = '';
        if (reqFile) {
          const fullPath = LunoServer.sanitizeAndResolvePath(reqFile, baseDir);
          fileScope = ' -- "' + path.relative(gitCwd, fullPath).replace(/\\/g, '/') + '"';
        }

        const diffText = execSync('git show --format="" ' + hash + fileScope, { cwd: gitCwd, encoding: 'utf8' });

        return LunoServer.sendJSON(res, 200, {
          success: true,
          hash: hash,
          files: files,
          diff: diffText
        });
      } catch (err) {
        return LunoServer.sendJSON(res, 500, { success: false, error: err.message });
      }
    }

  static getLinuxSetupScript(req) {
          const hostHeader = (req && req.headers && req.headers.host) || '127.0.0.1:8080';
          const peerHost = hostHeader.split(':')[0];
          const webRoot = LunoServer.getWebRootDir();
          const repoUrls = [];

          try {
            const items = fs.readdirSync(webRoot);
            for (const item of items) {
              if (item.startsWith('.') || item.startsWith('_') || item === 'node_modules') continue;
              const pDir = path.join(webRoot, item);
              if (fs.statSync(pDir).isDirectory() && fs.existsSync(path.join(pDir, '.git'))) {
                try {
                  const rem = execSync('git remote get-url origin', { cwd: pDir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim();
                  if (rem) repoUrls.push({ name: item, url: rem });
                } catch (e) {}
              }
            }
          } catch (e) {}

          const cloneCommands = repoUrls.length > 0
            ? repoUrls.map(r => `clone_repo "${r.name}" "${r.url}"`).join('\n')
            : 'clone_repo "Luno" "https://github.com/karmatics/Luno.git"\nclone_repo "Library" "https://github.com/karmatics/Library.git"';

          return `#!/usr/bin/env bash
      # ==============================================================================
      # 🌙 LUNO WORKSPACE - AUTOMATED LINUX PROVISIONING SCRIPT
      # Fetched from peer Luno Workspace (${peerHost})
      # ==============================================================================
      set -e

      echo "🌙 Provisioning Linux Machine for Luno Development..."
      sudo apt update
      sudo apt install -y curl git build-essential openssh-server net-tools ufw

      sudo systemctl enable --now ssh
      sudo ufw allow 22/tcp || true
      sudo ufw allow 8080/tcp || true

      if ! command -v node &> /dev/null || [[ "$(node -v)" != v2* ]]; then
        curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
        sudo apt install -y nodejs
      fi

      TARGET_DIR="$HOME/source/LunoProjects"
      mkdir -p "$TARGET_DIR"
      cd "$TARGET_DIR"

      clone_repo() {
        local name="$1"
        local url="$2"
        if [ -d "$name/.git" ]; then
          echo "  🔄 Updating $name..."
          (cd "$name" && git pull || true)
        else
          echo "  ⬇️  Cloning $name..."
          git clone "$url" "$name" || echo "  ⚠️ Skipped $name"
        fi
      }

      ${cloneCommands}

      if [ -d "Luno" ]; then
        (cd Luno && npm install --no-audit --no-fund 2>/dev/null || true)
      fi

      LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}')
      echo "✅ Provisioning complete! Run: cd $TARGET_DIR/Luno && node server.js"
      echo "   Open: http://$LOCAL_IP:8080"
      `;
        }

  static async handleFleetSync(req, res, url) {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', async () => {
        try {
          let parsed = {};
          try { parsed = JSON.parse(body || '{}'); } catch (e) {}

          const action = (parsed.action || (url && url.searchParams && url.searchParams.get('action')) || 'status').toLowerCase();
          const commitMsg = parsed.commitMsg || `[Fleet Sync] ${new Date().toLocaleString()}`;
          const forcedBranch = parsed.branch || '';
          const autocommit = parsed.autocommit !== false;
          const doFetch = parsed.fetch !== false;
          const selectedProjects = Array.isArray(parsed.projects) ? parsed.projects : null;
          const webRoot = LunoServer.getWebRootDir();
          const localCfg = LunoServer.getLocalConfig();
          const account = parsed.account || localCfg.githubAccount || '';

          if (!fs.existsSync(webRoot)) {
            return LunoServer.sendJSON(res, 500, { success: false, error: 'Web root directory not found: ' + webRoot });
          }

          const items = fs.readdirSync(webRoot);
          const ignored = ['node_modules', '.git', 'dist', 'build', '.checkpoints', '_claude_salvage', 'archive', 'temp', 'logs'];
          const validRepos = [];

          for (const item of items) {
            if (item.startsWith('.') || item.startsWith('_') || ignored.includes(item.toLowerCase())) continue;
            if (selectedProjects && !selectedProjects.includes(item)) continue;
            const projDir = path.join(webRoot, item);
            try {
              if (fs.statSync(projDir).isDirectory() && fs.existsSync(path.join(projDir, '.git'))) {
                validRepos.push(item);
              }
            } catch (e) {}
          }

          const { exec } = require('child_process');
          const pExec = (cmd, opts) => new Promise((resolve) => {
            exec(cmd, opts, (err, stdout, stderr) => {
              resolve({ ok: !err, error: err, stdout: stdout || '', stderr: stderr || '' });
            });
          });

          const results = [];

          if (action === 'pull' && !selectedProjects && parsed.cloneMissing !== false) {
            const http = require('http');
            const peerCandidates = [];
            if (parsed.peerHost) peerCandidates.push(String(parsed.peerHost));
            try {
              const peersFile = LunoServer.getPeersFilePath();
              if (fs.existsSync(peersFile)) {
                const pMap = JSON.parse(fs.readFileSync(peersFile, 'utf8'));
                Object.keys(pMap || {}).forEach(ip => {
                  if (ip && !peerCandidates.includes(ip)) peerCandidates.push(ip);
                });
              }
            } catch (e) {}

            for (const rawPeer of peerCandidates) {
              const hostParts = rawPeer.split(':');
              const pHost = hostParts[0];
              const pPort = parseInt(hostParts[1] || '8080', 10) || 8080;
              const peerStatus = await new Promise((resolve) => {
                const payload = JSON.stringify({ action: 'status', fetch: false });
                const pReq = http.request({
                  hostname: pHost, port: pPort, path: '/api/git/fleet-sync', method: 'POST', timeout: 2500,
                  headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
                }, (pRes) => {
                  let b = '';
                  pRes.on('data', c => b += c);
                  pRes.on('end', () => {
                    try { resolve(JSON.parse(b)); } catch (e) { resolve(null); }
                  });
                });
                pReq.on('timeout', () => { pReq.destroy(); resolve(null); });
                pReq.on('error', () => resolve(null));
                pReq.write(payload);
                pReq.end();
              });

              if (peerStatus && Array.isArray(peerStatus.results)) {
                const missingToClone = [];
                for (const pr of peerStatus.results) {
                  if (!pr || !pr.name || !pr.remoteUrl) continue;
                  if (fs.existsSync(path.join(webRoot, pr.name))) continue;
                  const remMatch = pr.remoteUrl.match(/github\.com[:\/]([^\/]+)\/([^\/.\s]+?)(?:\.git)?$/i);
                  if (!remMatch) continue;
                  const owner = remMatch[1];
                  const slug = remMatch[2];
                  if (slug !== pr.name) continue;
                  if (account && owner.toLowerCase() !== account.toLowerCase()) continue;
                  missingToClone.push({ name: pr.name, sshUrl: `git@github.com:${owner}/${slug}.git` });
                }

                const CLONE_BATCH = 6;
                for (let c = 0; c < missingToClone.length; c += CLONE_BATCH) {
                  const chunk = missingToClone.slice(c, c + CLONE_BATCH);
                  const clonedBatch = await Promise.all(chunk.map(async (mc) => {
                    const destDir = path.join(webRoot, mc.name);
                    const cRes = await pExec(`git clone "${mc.sshUrl}" "${destDir}"`, {
                      cwd: webRoot,
                      encoding: 'utf8',
                      timeout: 45000,
                      env: Object.assign({}, process.env, {
                        GIT_TERMINAL_PROMPT: '0',
                        GIT_SSH_COMMAND: 'ssh -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=6'
                      })
                    });
                    return {
                      name: mc.name,
                      action: 'clone',
                      cloned: cRes.ok,
                      success: cRes.ok,
                      hasConflicts: false,
                      conflicts: [],
                      output: (cRes.stdout || cRes.stderr).trim() || (cRes.ok ? 'Cloned new repo from peer manifest' : 'Clone failed')
                    };
                  }));
                  results.push(...clonedBatch);
                }
                break;
              }
            }
          }

          const BATCH_SIZE = 10;

          for (let i = 0; i < validRepos.length; i += BATCH_SIZE) {
            const batch = validRepos.slice(i, i + BATCH_SIZE);
            const batchPromises = batch.map(async (item) => {
              const projDir = path.join(webRoot, item);
              const envOpts = {
                cwd: projDir,
                encoding: 'utf8',
                timeout: 30000,
                env: Object.assign({}, process.env, {
                  GIT_TERMINAL_PROMPT: '0',
                  GIT_SSH_COMMAND: 'ssh -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=6'
                })
              };

              const lockFile = path.join(projDir, '.git', 'index.lock');
              if (fs.existsSync(lockFile)) {
                try { fs.unlinkSync(lockFile); } catch (e) {}
              }

              const remRes = await pExec('git remote get-url origin', envOpts);
              const remoteUrl = remRes.ok ? remRes.stdout.trim() : '';
              const brRes = await pExec('git branch --show-current', envOpts);
              const currentBranch = forcedBranch || brRes.stdout.trim() || 'main';

              const remMatch = remoteUrl.match(/github\.com[:\/]([^\/]+)\/([^\/.\s]+?)(?:\.git)?$/i);
              const repoOwner = remMatch ? remMatch[1] : '';
              const repoName = remMatch ? remMatch[2] : item;
              const isExternalRepo = Boolean(account && repoOwner && repoOwner.toLowerCase() !== account.toLowerCase());

              const stRes = await pExec('git status --short', envOpts);
              const statusRaw = (stRes.stdout || '').replace(/[\r\n]+$/, '');
              const statusText = statusRaw.trim();
              const uncommittedFiles = statusRaw ? statusRaw.split(/\r?\n/).filter(l => l && l.length >= 4).map(l => {
                const code = l.slice(0, 2).trim();
                const file = l.slice(3).trim().replace(/^"|"$/g, '');
                return { code, file };
              }) : [];

              if (action === 'status') {
                let behindCount = 0;
                let aheadCount = 0;

                if (doFetch && remoteUrl && !isExternalRepo) {
                  await pExec(`git fetch -q origin ${currentBranch}`, { ...envOpts, timeout: 8000 });
                }
                if (remoteUrl) {
                  const behindRes = await pExec(`git rev-list --count HEAD..origin/${currentBranch}`, envOpts);
                  const aheadRes = await pExec(`git rev-list --count origin/${currentBranch}..HEAD`, envOpts);
                  behindCount = parseInt(behindRes.stdout.trim() || '0', 10) || 0;
                  aheadCount = parseInt(aheadRes.stdout.trim() || '0', 10) || 0;
                }

                return {
                  name: item,
                  branch: currentBranch,
                  remoteUrl,
                  hasUncommitted: uncommittedFiles.length > 0,
                  uncommittedFiles,
                  uncommittedCount: uncommittedFiles.length,
                  behind: behindCount,
                  ahead: aheadCount,
                  needPull: behindCount > 0,
                  needPush: Boolean(remoteUrl) && (aheadCount > 0 || uncommittedFiles.length > 0),
                  statusText
                };
              } else if (action === 'commit' || action === 'commit-selected') {
                if (uncommittedFiles.length === 0) {
                  return { name: item, success: true, changesCommitted: false, message: 'Already clean' };
                }

                await pExec('git add -A', envOpts);
                const commitRes = await pExec(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`, envOpts);

                return {
                  name: item,
                  action: 'commit',
                  success: commitRes.ok,
                  changesCommitted: commitRes.ok,
                  output: (commitRes.stdout || commitRes.stderr).trim()
                };
              } else if (action === 'pull') {
                if (!remoteUrl) {
                  return { name: item, action: 'pull', success: true, skipped: true, output: 'No origin remote configured' };
                }
                if (isExternalRepo) {
                  return { name: item, action: 'pull', success: true, skipped: true, output: 'External remote (skipped)' };
                }

                let autocommitted = false;
                if (uncommittedFiles.length > 0 && autocommit) {
                  await pExec('git add -A', envOpts);
                  await pExec(`git commit -m "[Auto-Snapshot before Fleet Pull] ${new Date().toLocaleString()}"`, envOpts);
                  autocommitted = true;
                }

                const fetchRes = await pExec(`git fetch -q origin ${currentBranch}`, envOpts);
                let pullRes;
                if (fetchRes.ok) {
                  const behindRes = await pExec(`git rev-list --count HEAD..origin/${currentBranch}`, envOpts);
                  const behindCount = parseInt(behindRes.stdout.trim() || '0', 10) || 0;
                  if (behindCount === 0) {
                    pullRes = { ok: true, stdout: 'Already up to date.', stderr: '' };
                  } else {
                    pullRes = await pExec(`git pull --rebase --autostash origin ${currentBranch}`, envOpts);
                  }
                } else {
                  const combinedErr = (fetchRes.stdout || '') + (fetchRes.stderr || '');
                  if (combinedErr.includes('Repository not found')) {
                    return { name: item, action: 'pull', success: true, skipped: true, missingRemote: true, output: 'No GitHub repo yet (skipped)' };
                  }
                  if (repoOwner) {
                    const httpsPullUrl = `https://github.com/${repoOwner}/${repoName}.git`;
                    pullRes = await pExec(`git pull --rebase --autostash ${httpsPullUrl} ${currentBranch}`, envOpts);
                  } else {
                    pullRes = fetchRes;
                  }
                }

                const unmergedRes = await pExec('git diff --name-only --diff-filter=U', envOpts);
                const conflicts = unmergedRes.stdout.trim() ? unmergedRes.stdout.trim().split('\n').filter(Boolean) : [];

                return {
                  name: item,
                  action: 'pull',
                  success: pullRes.ok && conflicts.length === 0,
                  autocommitted,
                  hasConflicts: conflicts.length > 0,
                  conflicts,
                  output: (pullRes.stdout || pullRes.stderr).trim() || 'Already up to date.'
                };
              } else if (action === 'push') {
                if (!remoteUrl) {
                  return { name: item, action: 'push', success: true, skipped: true, output: 'No origin remote configured' };
                }
                if (isExternalRepo) {
                  return { name: item, action: 'push', success: true, skipped: true, output: 'External remote (skipped)' };
                }

                let changesCommitted = false;
                const nj = path.join(projDir, '.nojekyll');
                if (!fs.existsSync(nj)) {
                  try { fs.writeFileSync(nj, '', 'utf8'); } catch (e) {}
                }

                if (uncommittedFiles.length > 0) {
                  await pExec('git add -A', envOpts);
                  await pExec(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`, envOpts);
                  changesCommitted = true;
                }

                const aheadRes = await pExec(`git rev-list --count origin/${currentBranch}..HEAD`, envOpts);
                const aheadCount = parseInt(aheadRes.stdout.trim() || '0', 10);
                if (!changesCommitted && aheadRes.ok && aheadCount === 0) {
                  return { name: item, action: 'push', success: true, changesCommitted: false, output: 'Everything up-to-date' };
                }

                let pushRes = await pExec(`git push -u origin ${currentBranch}`, envOpts);
                let pushOut = (pushRes.stdout || pushRes.stderr).trim();

                if (!pushRes.ok && /could not read Username|Authentication failed|403/i.test(pushOut) && remoteUrl.startsWith('https://github.com/') && repoOwner) {
                  const sshUrl = `git@github.com:${repoOwner}/${repoName}.git`;
                  const sshPush = await pExec(`git push -u ${sshUrl} ${currentBranch}`, envOpts);
                  if (sshPush.ok) {
                    await pExec(`git remote set-url origin ${sshUrl}`, envOpts);
                    pushRes = sshPush;
                    pushOut = (sshPush.stdout || sshPush.stderr).trim();
                  }
                }

                if (!pushRes.ok && pushOut.includes('Repository not found')) {
                  return { name: item, action: 'push', success: true, skipped: true, missingRemote: true, output: 'No GitHub repo yet (skipped)' };
                }

                return {
                  name: item,
                  action: 'push',
                  success: pushRes.ok,
                  changesCommitted,
                  output: pushOut || 'Everything up-to-date'
                };
              }
            });

            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);
          }

          const conflictCount = results.filter(r => r && r.hasConflicts).length;
          const failedList = results.filter(r => r && r.success === false);
          const dirtyProjects = results.filter(r => r && (r.hasUncommitted || (r.uncommittedCount && r.uncommittedCount > 0) || (r.ahead && r.ahead > 0)));
          const clonedProjects = results.filter(r => r && r.cloned).map(r => r.name);

          return LunoServer.sendJSON(res, 200, {
            success: failedList.length === 0 && conflictCount === 0,
            action,
            timestamp: new Date().toISOString(),
            totalRepos: results.length,
            clonedProjects,
            hasConflicts: conflictCount > 0,
            conflictCount,
            failedCount: failedList.length,
            failedRepos: failedList.map(f => ({ name: f.name, output: f.output })),
            dirtyCount: dirtyProjects.length,
            dirtyProjects,
            results
          });
        } catch (err) {
          return LunoServer.sendJSON(res, 500, { success: false, error: err.message });
        }
      });
    }
  static handleGitPull(req, res, url) {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                let parsed = {};
                try { parsed = JSON.parse(body || '{}'); } catch(e) {}
                const targetProj = parsed.project || (url && url.searchParams && url.searchParams.get('project')) || 'Luno';
                const branch = parsed.branch || 'main';
                const autocommit = parsed.autocommit !== false;
                const baseDir = LunoServer.resolveProjectBaseDir(targetProj);
                const account = (typeof LunoDeployEngine !== 'undefined' && LunoDeployEngine.getGithubAccount) 
                  ? LunoDeployEngine.getGithubAccount() 
                  : 'karmatics';
                const sshUrl = `git@github.com:${account}/${targetProj}.git`;
                const publicHttpsUrl = `https://github.com/${account}/${targetProj}.git`;

                if (!fs.existsSync(baseDir)) {
                  try {
                    const { execSync } = require('child_process');
                    fs.mkdirSync(path.dirname(baseDir), { recursive: true });
                    let cloneOut = '';
                    try {
                      cloneOut = execSync(`git clone ${sshUrl} "${baseDir}"`, {
                        encoding: 'utf8',
                        timeout: 30000,
                        env: Object.assign({}, process.env, {
                          GIT_TERMINAL_PROMPT: '0',
                          GIT_SSH_COMMAND: 'ssh -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=5'
                        })
                      });
                    } catch (sshCloneErr) {
                      cloneOut = execSync(`git clone ${publicHttpsUrl} "${baseDir}"`, { encoding: 'utf8', timeout: 30000 });
                    }
                    return LunoServer.sendJSON(res, 200, {
                      success: true,
                      project: targetProj,
                      autocommitted: false,
                      hasConflicts: false,
                      conflicts: [],
                      output: `Cloned ${targetProj} fresh from GitHub:\n${cloneOut.trim()}`,
                      statusText: ''
                    });
                  } catch(cloneErr) {
                    return LunoServer.sendJSON(res, 404, {
                      success: false,
                      error: `Project directory not found and auto-clone failed: ${cloneErr.message}`
                    });
                  }
                }

                const gitDir = path.join(baseDir, '.git');
                if (!fs.existsSync(gitDir)) {
                  try {
                    const { execSync } = require('child_process');
                    execSync('git init -b main', { cwd: baseDir, encoding: 'utf8' });
                    execSync(`git remote add origin ${sshUrl}`, { cwd: baseDir, encoding: 'utf8' });
                  } catch(e) {}
                }

                const lockFile = path.join(baseDir, '.git', 'index.lock');
                if (fs.existsSync(lockFile)) {
                  try { fs.unlinkSync(lockFile); } catch(e) {}
                }

                const envOpts = {
                  cwd: baseDir,
                  encoding: 'utf8',
                  timeout: 25000,
                  env: Object.assign({}, process.env, {
                    GIT_TERMINAL_PROMPT: '0',
                    GIT_SSH_COMMAND: 'ssh -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=6'
                  })
                };

                const { execSync } = require('child_process');
                let output = '';
                let autocommitted = false;
                let statusText = '';
                try { statusText = execSync('git status --short', envOpts).trim(); } catch(e) {}

                if (statusText && autocommit) {
                  try {
                    execSync('git add -A', envOpts);
                    execSync(`git commit -m "[Auto-Snapshot before Pull] ${new Date().toLocaleString()}"`, envOpts);
                    output += `✓ Saved local snapshot.\n`;
                    autocommitted = true;
                  } catch(cErr) {
                    output += `⚠️ Snapshot notice: ${cErr.message}\n`;
                  }
                }

                output += `$ git pull --rebase origin ${branch}\n`;
                let pullSuccess = false;

                try {
                  const pullRes = execSync(`git pull --rebase --autostash origin ${branch} 2>&1`, envOpts);
                  output += (pullRes.trim() || 'Already up to date.') + '\n';
                  pullSuccess = true;
                } catch(pullErr) {
                  try {
                    output += `⚠️ Retrying pull via public HTTPS without altering SSH origin...\n`;
                    const retryRes = execSync(`git pull --rebase --autostash ${publicHttpsUrl} ${branch} 2>&1`, envOpts);
                    output += (retryRes.trim() || 'Already up to date.') + '\n';
                    pullSuccess = true;
                  } catch(retryErr) {
                    output += ((retryErr.stdout || '') + (retryErr.stderr || retryErr.message || '')).trim() + '\n';
                  }
                }

                let conflicts = [];
                try {
                  const unmerged = execSync('git diff --name-only --diff-filter=U', { ...envOpts, stdio: ['pipe', 'pipe', 'ignore'] }).trim();
                  if (unmerged) conflicts = unmerged.split('\n').filter(Boolean);
                } catch(e) {}

                let postStatus = '';
                try { postStatus = execSync('git status --short', envOpts).trim(); } catch(e) {}

                return LunoServer.sendJSON(res, 200, {
                  success: pullSuccess && conflicts.length === 0,
                  project: targetProj,
                  autocommitted,
                  hasConflicts: conflicts.length > 0,
                  conflicts,
                  output: output.trim(),
                  statusText: postStatus
                });
              } catch(err) {
                return LunoServer.sendJSON(res, 500, { success: false, error: err.message });
              }
            });
        }

  static handleGitConflicts(req, res, url) {
        const targetProj = url.searchParams.get('project') || 'Luno';
        const baseDir = LunoServer.resolveProjectBaseDir(targetProj);
        const envOpts = { cwd: baseDir, encoding: 'utf8', timeout: 10000, stdio: ['pipe', 'pipe', 'ignore'] };

        try {
          const { execSync } = require('child_process');
          const unmerged = execSync('git diff --name-only --diff-filter=U', envOpts).trim();
          const files = unmerged ? unmerged.split('\n').filter(Boolean) : [];
          let diff = '';
          if (files.length > 0) {
            diff = execSync('git diff', envOpts).trim();
          }
          return LunoServer.sendJSON(res, 200, {
            success: true,
            project: targetProj,
            hasConflicts: files.length > 0,
            conflictFiles: files,
            diffText: diff
          });
        } catch (e) {
          return LunoServer.sendJSON(res, 200, { success: false, error: e.message, hasConflicts: false });
        }
      }
  static handleGitResolveConflict(req, res, url) {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', () => {
        try {
          const { execSync } = require('child_process');
          const parsed = JSON.parse(body || '{}');
          const targetProj = parsed.project || (url && url.searchParams && url.searchParams.get('project')) || 'Luno';
          const baseDir = LunoServer.resolveProjectBaseDir(targetProj);
          const envOpts = { cwd: baseDir, encoding: 'utf8', timeout: 15000 };

          execSync('git add -A', envOpts);
          const commitOut = execSync('git commit -m "[AI Resolved Conflict] ' + new Date().toLocaleString() + '" 2>&1', envOpts).trim();

          return LunoServer.sendJSON(res, 200, {
            success: true,
            project: targetProj,
            output: commitOut
          });
        } catch (e) {
          return LunoServer.sendJSON(res, 500, { success: false, error: e.message });
        }
      });
    }

  static resolveGithubToken(clientToken = '') {
        if (clientToken && clientToken.trim()) {
          return { token: clientToken.trim(), source: 'luno-client-ui' };
        }
        if (process.env.GITHUB_TOKEN || process.env.GH_TOKEN) {
          return { token: (process.env.GITHUB_TOKEN || process.env.GH_TOKEN).trim(), source: 'process-env' };
        }

        const home = process.env.HOME || process.env.USERPROFILE || require('os').homedir() || '';
        const extraPath = '/opt/homebrew/bin:/usr/local/bin:' + (process.env.PATH || '');
        const execOpts = {
          encoding: 'utf8',
          timeout: 2500,
          stdio: ['pipe', 'pipe', 'pipe'],
          env: Object.assign({}, process.env, { PATH: extraPath, GIT_TERMINAL_PROMPT: '0' })
        };

        for (const ghBin of ['/opt/homebrew/bin/gh', '/usr/local/bin/gh', 'gh']) {
          try {
            const tok = execSync(`${ghBin} auth token`, execOpts).trim();
            if (tok && tok.length > 10) return { token: tok, source: ghBin };
          } catch (e) {}
        }

        const ghHostsPath = path.join(home, '.config', 'gh', 'hosts.yml');
        if (fs.existsSync(ghHostsPath)) {
          try {
            const m = fs.readFileSync(ghHostsPath, 'utf8').match(/oauth_token:\s*([^\s]+)/);
            if (m && m[1]) return { token: m[1].trim(), source: 'gh-hosts-yml' };
          } catch (e) {}
        }

        const secretDirs = [path.join(home, '.config', 'secrets'), path.join(home, '.config', 'credentials')];
        for (const sDir of secretDirs) {
          if (fs.existsSync(sDir)) {
            try {
              for (const fname of fs.readdirSync(sDir)) {
                const full = path.join(sDir, fname);
                if (fs.statSync(full).isFile()) {
                  const txt = fs.readFileSync(full, 'utf8');
                  const m = txt.match(/(?:GITHUB_TOKEN|GH_TOKEN|GITHUB_PAT)\s*=\s*["']?([^\s"']+)["']?/) ||
                            txt.match(/\b(ghp_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/);
                  if (m && m[1]) return { token: m[1].trim(), source: `file:${fname}` };
                }
              }
            } catch (e) {}
          }
        }

        const gitCredsPath = path.join(home, '.git-credentials');
        if (fs.existsSync(gitCredsPath)) {
          try {
            const txt = fs.readFileSync(gitCredsPath, 'utf8');
            const m = txt.match(/https:\/\/[^:]+:([^@]+)@github\.com/);
            if (m && m[1]) return { token: m[1].trim(), source: 'git-credentials' };
          } catch (e) {}
        }

        try {
          const filled = execSync('git credential fill', Object.assign({}, execOpts, {
            input: 'protocol=https\nhost=github.com\n\n'
          }));
          const pm = filled.match(/password=([^\r\n]+)/);
          if (pm && pm[1]) return { token: pm[1].trim(), source: 'git-credential-fill' };
        } catch (e) {}

        if (process.platform === 'darwin') {
          for (const cmd of [
            '/usr/bin/security find-generic-password -s "gh:github.com" -w',
            '/usr/bin/security find-internet-password -s "github.com" -w'
          ]) {
            try {
              const val = execSync(cmd, execOpts).trim();
              if (val && (val.startsWith('gh') || val.startsWith('github_pat_') || val.length > 20)) {
                return { token: val, source: 'macos-keychain' };
              }
            } catch (e) {}
          }
        }

        return { token: '', source: 'none' };
      }
  static async handlePeerDiscover(req, res) {
          const os = require('os');
          const http = require('http');
          const net = require('net');
          const nets = os.networkInterfaces();
          const ownIps = new Set(['127.0.0.1']);
          const subnets = new Set();

          for (const name of Object.keys(nets)) {
            for (const netIf of nets[name]) {
              if (netIf.family === 'IPv4' && !netIf.internal) {
                ownIps.add(netIf.address);
                const parts = netIf.address.split('.');
                if (parts.length === 4) {
                  subnets.add(parts.slice(0, 3).join('.'));
                }
              }
            }
          }

          const candidates = new Set();
          const localCfg = LunoServer.getLocalConfig();
          if (Array.isArray(localCfg.peers)) {
            localCfg.peers.forEach(p => { if (p) candidates.add(String(p)); });
          }
          if (localCfg.suggestedPeer) candidates.add(String(localCfg.suggestedPeer));
          if (globalThis._lunoRegisteredPeers) {
            Object.keys(globalThis._lunoRegisteredPeers).forEach(ip => candidates.add(ip));
          }

          try {
            const arpOut = execSync('arp -a', { encoding: 'utf8', timeout: 1500 });
            const ipMatches = arpOut.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) || [];
            ipMatches.forEach(ip => {
              if (!ip.endsWith('.255') && !ip.startsWith('224.') && !ip.startsWith('239.')) {
                candidates.add(ip);
              }
            });
          } catch (e) {}

          for (const sub of subnets) {
            for (let i = 1; i <= 254; i++) {
              candidates.add(`${sub}.${i}`);
            }
          }

          const checkPort8080 = (ip, timeoutMs = 1500) => new Promise((resolve) => {
            if (ownIps.has(ip)) return resolve(false);
            const sock = new net.Socket();
            let done = false;
            const finish = (ok) => {
              if (done) return;
              done = true;
              try { sock.destroy(); } catch (e) {}
              resolve(ok);
            };
            sock.setTimeout(timeoutMs);
            sock.on('connect', () => finish(true));
            sock.on('timeout', () => finish(false));
            sock.on('error', () => finish(false));
            sock.connect(8080, ip);
          });

          const pingPeer = (ip) => new Promise((resolve) => {
            const r = http.get({ hostname: ip, port: 8080, path: '/api/ping', timeout: 2000 }, (resp) => {
              let body = '';
              resp.on('data', c => body += c);
              resp.on('end', () => {
                try {
                  const parsed = JSON.parse(body);
                  if (parsed && parsed.status === 'online') {
                    return resolve({ ip, port: 8080, ...parsed });
                  }
                } catch (e) {}
                resolve(null);
              });
            });
            r.on('timeout', () => { r.destroy(); resolve(null); });
            r.on('error', () => resolve(null));
          });

          const list = Array.from(candidates);
          const open8080Ips = [];
          const BATCH = 64;
          for (let i = 0; i < list.length; i += BATCH) {
            const chunk = list.slice(i, i + BATCH);
            const checks = await Promise.all(chunk.map(async (ip) => (await checkPort8080(ip, 1500)) ? ip : null));
            checks.forEach(ip => { if (ip) open8080Ips.push(ip); });
          }

          const peers = (await Promise.all(open8080Ips.map(pingPeer))).filter(Boolean);
          if (!globalThis._lunoRegisteredPeers) globalThis._lunoRegisteredPeers = {};
          peers.forEach(p => {
            globalThis._lunoRegisteredPeers[p.ip] = { ...p, lastSeen: new Date().toISOString(), lastSeenMs: Date.now() };
          });

          try {
            const peersFile = LunoServer.getPeersFilePath();
            fs.writeFileSync(peersFile, JSON.stringify(globalThis._lunoRegisteredPeers, null, 2), 'utf8');
          } catch (e) {}

          return LunoServer.sendJSON(res, 200, {
            success: true,
            self: {
              hostname: os.hostname(),
              platform: os.platform(),
              ips: Array.from(ownIps),
              port: process.env.PORT || 8080
            },
            peers
          });
        }
  static handlePeerRelay(req, res) {
        const http = require('http');
        let raw = '';
        req.on('data', c => { raw += c; });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(raw || '{}');
            const targetHostRaw = String(parsed.targetHost || '').trim();
            const targetPath = String(parsed.path || '/api/ping');
            const reqMethod = String(parsed.method || 'GET').toUpperCase();
            const timeoutMs = Math.min(120000, Math.max(2000, parseInt(parsed.timeoutMs || '35000', 10)));

            if (!targetHostRaw) {
              return LunoServer.sendJSON(res, 400, { success: false, error: 'Missing targetHost' });
            }

            const cleanTarget = targetHostRaw.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            const colonIdx = cleanTarget.lastIndexOf(':');
            const host = colonIdx !== -1 ? cleanTarget.slice(0, colonIdx) : cleanTarget;
            const port = colonIdx !== -1 ? (parseInt(cleanTarget.slice(colonIdx + 1), 10) || 8080) : 8080;

            const isAllowedLanHost = host === 'localhost' ||
              host === '127.0.0.1' ||
              host.startsWith('10.') ||
              host.startsWith('192.168.') ||
              host.endsWith('.local') ||
              host.endsWith('.lan') ||
              host.endsWith('.home') ||
              /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host);

            if (!isAllowedLanHost) {
              return LunoServer.sendJSON(res, 403, { success: false, error: 'Relay restricted to local LAN hosts: ' + host });
            }

            const outBody = parsed.body !== undefined && parsed.body !== null
              ? (typeof parsed.body === 'string' ? parsed.body : JSON.stringify(parsed.body))
              : null;

            const headers = { 'X-Luno-Client': '1' };
            if (outBody !== null) {
              headers['Content-Type'] = 'application/json';
              headers['Content-Length'] = Buffer.byteLength(outBody);
            }

            const peerReq = http.request({
              hostname: host,
              port: port,
              path: targetPath.startsWith('/') ? targetPath : ('/' + targetPath),
              method: reqMethod,
              headers,
              timeout: timeoutMs
            }, (peerRes) => {
              let respText = '';
              peerRes.on('data', chunk => { respText += chunk; });
              peerRes.on('end', () => {
                let data = respText;
                try { data = JSON.parse(respText); } catch (e) {}
                return LunoServer.sendJSON(res, 200, {
                  success: peerRes.statusCode >= 200 && peerRes.statusCode < 300,
                  status: peerRes.statusCode,
                  targetHost: `${host}:${port}`,
                  data
                });
              });
            });

            peerReq.on('timeout', () => {
              peerReq.destroy();
              LunoServer.sendJSON(res, 504, { success: false, error: `Timeout reaching peer ${host}:${port}${targetPath}` });
            });

            peerReq.on('error', (err) => {
              LunoServer.sendJSON(res, 502, { success: false, error: `Cannot reach peer ${host}:${port}: ${err.message}` });
            });

            if (outBody !== null) peerReq.write(outBody);
            peerReq.end();
          } catch (err) {
            return LunoServer.sendJSON(res, 400, { success: false, error: err.message });
          }
        });
      }

  static handlePeerRegister(req, res) {
          let body = '';
          req.on('data', c => { body += c; });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body || '{}');
              const remoteRaw = (req.socket && req.socket.remoteAddress) || '';
              const remoteIp = remoteRaw.replace(/^::ffff:/, '');
              const ip = (parsed.ip || remoteIp || '').trim();
              if (!ip) {
                return LunoServer.sendJSON(res, 400, { success: false, error: 'Could not determine peer IP' });
              }

              if (!globalThis._lunoRegisteredPeers) globalThis._lunoRegisteredPeers = {};
              const entry = {
                ip,
                port: parseInt(parsed.port || '8080', 10) || 8080,
                hostname: parsed.hostname || ip,
                platform: parsed.platform || 'unknown',
                isLinux: Boolean(parsed.isLinux || parsed.platform === 'linux'),
                isMac: Boolean(parsed.isMac || parsed.platform === 'darwin'),
                webRoot: parsed.webRoot || '',
                version: parsed.version || '',
                lastSeen: new Date().toISOString(),
                lastSeenMs: Date.now()
              };
              globalThis._lunoRegisteredPeers[ip] = entry;

              try {
                const peersFile = LunoServer.getPeersFilePath();
                let diskPeers = {};
                if (fs.existsSync(peersFile)) {
                  try { diskPeers = JSON.parse(fs.readFileSync(peersFile, 'utf8')); } catch (e) {}
                }
                diskPeers[ip] = entry;
                fs.writeFileSync(peersFile, JSON.stringify(diskPeers, null, 2), 'utf8');
              } catch (e) {}

              return LunoServer.sendJSON(res, 200, { success: true, registered: entry });
            } catch (err) {
              return LunoServer.sendJSON(res, 400, { success: false, error: err.message });
            }
          });
        }

  static handlePeerList(req, res) {
          if (!globalThis._lunoRegisteredPeers) globalThis._lunoRegisteredPeers = {};
          try {
            const peersFile = LunoServer.getPeersFilePath();
            if (fs.existsSync(peersFile)) {
              const diskPeers = JSON.parse(fs.readFileSync(peersFile, 'utf8'));
              Object.assign(globalThis._lunoRegisteredPeers, diskPeers);
            }
          } catch (e) {}

          return LunoServer.sendJSON(res, 200, {
            success: true,
            peers: Object.values(globalThis._lunoRegisteredPeers)
          });
        }

  static ensurePeerBeaconStarted() {
          if (globalThis._lunoBeaconStarted) return;
          globalThis._lunoBeaconStarted = true;

          const os = require('os');
          const http = require('http');

          const sendBeacon = () => {
            try {
              const platform = os.platform();
              const isMac = platform === 'darwin';
              const isLinux = platform === 'linux';
              const myPort = parseInt(process.env.PORT || '8080', 10) || 8080;

              const nets = os.networkInterfaces();
              let primaryIp = '';
              for (const name of Object.keys(nets)) {
                for (const netIf of nets[name]) {
                  if (netIf.family === 'IPv4' && !netIf.internal) {
                    primaryIp = netIf.address;
                    break;
                  }
                }
                if (primaryIp) break;
              }
              if (!primaryIp) return;

              const targets = new Set();
              const localCfg = LunoServer.getLocalConfig();
              if (Array.isArray(localCfg.peers)) {
                localCfg.peers.forEach(p => { if (p && p !== primaryIp) targets.add(String(p)); });
              }
              if (localCfg.suggestedPeer && localCfg.suggestedPeer !== primaryIp) {
                targets.add(String(localCfg.suggestedPeer));
              }
              if (process.env.LUNO_PEERS) {
                process.env.LUNO_PEERS.split(',').forEach(p => {
                  const clean = p.trim();
                  if (clean && clean !== primaryIp) targets.add(clean);
                });
              }

              try {
                const peersFile = LunoServer.getPeersFilePath();
                if (fs.existsSync(peersFile)) {
                  const diskPeers = JSON.parse(fs.readFileSync(peersFile, 'utf8'));
                  Object.values(diskPeers).forEach(p => {
                    if (p && p.ip && p.ip !== primaryIp) targets.add(p.ip);
                  });
                }
              } catch (e) {}

              if (targets.size === 0) return;

              const payload = JSON.stringify({
                ip: primaryIp,
                port: myPort,
                hostname: os.hostname(),
                platform,
                isMac,
                isLinux,
                webRoot: LunoServer.getWebRootDir(),
                version: LunoServer.VERSION
              });

              targets.forEach(host => {
                const r = http.request({
                  hostname: host,
                  port: 8080,
                  path: '/api/peer/register',
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(payload),
                    'X-Luno-Client': '1'
                  },
                  timeout: 1500
                }, (resp) => { resp.resume(); });
                r.on('timeout', () => { try { r.destroy(); } catch (e) {} });
                r.on('error', () => {});
                r.write(payload);
                r.end();
              });
            } catch (e) {}
          };

          setTimeout(sendBeacon, 1200);
          setInterval(sendBeacon, 60000).unref?.();
        }
  static handleAppsList(req, res) {
      const webRoot = LunoServer.getWebRootDir();
      const apps = [];
      try {
        const entries = fs.readdirSync(webRoot, { withFileTypes: true });
        for (const ent of entries) {
          if (!ent.isDirectory()) continue;
          if (ent.name.startsWith('.') || ent.name.startsWith('_') || ent.name === 'node_modules') continue;
          const lunoPath = path.join(webRoot, ent.name, 'luno.json');
          if (!fs.existsSync(lunoPath)) continue;
          try {
            const meta = JSON.parse(fs.readFileSync(lunoPath, 'utf8'));
            apps.push({
              name: meta.name || ent.name,
              dir: ent.name,
              description: meta.description || '',
              mainClass: meta.mainClass || meta.entrypoint?.class || ent.name,
              entrypoint: meta.entrypoint || null,
              slices: meta.slices || null,
              visibilitySets: meta.visibilitySets || null
            });
          } catch (e) {}
        }
      } catch (err) {
        return LunoServer.sendJSON(res, 500, { success: false, error: err.message });
      }
      return LunoServer.sendJSON(res, 200, { success: true, apps });
    }

  static getPeersFilePath() {
      return path.join(LunoServer.getRootDir(), '.luno-peers.json');
    }

  static getLocalConfig() {
      try {
        const cfgPath = path.join(LunoServer.getRootDir(), '.luno-local.json');
        if (fs.existsSync(cfgPath)) {
          return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
        }
      } catch (e) {}
      return {};
    }
}

globalThis.LunoServer = LunoServer;
if (typeof module !== "undefined" && module.exports) module.exports = LunoServer;