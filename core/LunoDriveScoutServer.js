const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { exec, execFile, spawn } = require('child_process');

class LunoDriveScoutServer {
  static PHOTO_EXTS = new Set([
    '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.tiff', '.tif',
    '.heic', '.heif', '.svg', '.ico', '.avif', '.raw', '.cr2', '.nef', '.arw', '.dng'
  ]);
  static VIDEO_EXTS = new Set([
    '.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi', '.mts', '.m2ts', '.flv', '.wmv', '.3gp'
  ]);
  static AUDIO_EXTS = new Set([
    '.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.mid', '.midi', '.aiff'
  ]);
  static CODE_EXTS = new Set([
    '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.html', '.htm', '.css', '.scss',
    '.json', '.jsonc', '.py', '.rb', '.go', '.rs', '.java', '.c', '.cpp', '.h',
    '.hpp', '.swift', '.sh', '.bash', '.zsh', '.php', '.sql', '.yml', '.yaml', '.xml', '.glsl'
  ]);
  static DOC_EXTS = new Set([
    '.md', '.txt', '.pdf', '.rtf', '.doc', '.docx', '.csv', '.tsv', '.pages', '.key'
  ]);
  static ARCHIVE_EXTS = new Set([
    '.zip', '.tar', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.rar', '.dmg', '.iso', '.pkg'
  ]);
  static BUNDLE_EXTS = new Set([
    '.app', '.screenflow', '.photolibrary', '.photoslibrary', '.migratedphotolibrary',
    '.fcpbundle', '.imovielibrary', '.xcodeproj', '.xcworkspace', '.band', '.logicx'
  ]);

  static MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.bmp': 'image/bmp',
    '.ico': 'image/x-icon',
    '.avif': 'image/avif',
    '.tiff': 'image/tiff',
    '.tif': 'image/tiff',
    '.heic': 'image/heic',
    '.heif': 'image/heif',
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm',
    '.mkv': 'video/x-matroska',
    '.avi': 'video/x-msvideo',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.ogg': 'audio/ogg',
    '.flac': 'audio/flac',
    '.pdf': 'application/pdf',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json'
  };

  static _getState() {
    if (!globalThis.__lunoDriveScoutState) {
      globalThis.__lunoDriveScoutState = {
        jobs: new Map(),
        activeJobId: null,
        thumbInFlight: 0,
        thumbQueue: [],
        toolCache: null
      };
    }
    return globalThis.__lunoDriveScoutState;
  }

  static getConfigFilePath() {
    return path.join(os.homedir(), '.luno-drive-scout-config.json');
  }

  static getThumbCacheDir() {
    const dir = path.join(os.tmpdir(), 'luno-scout-thumbs');
    if (!fs.existsSync(dir)) {
      try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
    }
    return dir;
  }

  static getDefaultConfig() {
    const home = os.homedir();
    const candidates = [
      { path: path.join(home, 'source'), label: 'Source & Projects', enabled: true },
      { path: path.join(home, 'Pictures'), label: 'Pictures', enabled: true },
      { path: path.join(home, 'Movies'), label: 'Movies', enabled: true },
      { path: path.join(home, 'Desktop'), label: 'Desktop', enabled: true },
      { path: path.join(home, 'Documents'), label: 'Documents', enabled: true },
      { path: path.join(home, 'Downloads'), label: 'Downloads', enabled: true },
      { path: home, label: 'Entire Home (~)', enabled: false }
    ];

    const includeRoots = candidates.filter(c => {
      try { return fs.existsSync(c.path) && fs.statSync(c.path).isDirectory(); } catch (_) { return false; }
    });

    if (fs.existsSync('/Volumes')) {
      try {
        for (const vol of fs.readdirSync('/Volumes', { withFileTypes: true })) {
          if (!vol.isDirectory() || vol.name.startsWith('.')) continue;
          const volPath = path.join('/Volumes', vol.name);
          if (volPath === '/Volumes/Macintosh HD') continue;
          includeRoots.push({ path: volPath, label: `Volume: ${vol.name}`, enabled: false });
        }
      } catch (_) {}
    }

    return {
      version: 1,
      includeRoots,
      excludeDirs: [
        'node_modules', '.git', '.svn', '.hg', '__pycache__', '.venv', 'venv',
        '.next', '.nuxt', 'dist', 'build', 'target', '.cache', '.trash',
        'caches', 'deriveddata', 'coresimulator', 'library', '.checkpoints', '_archive'
      ],
      excludePaths: [
        path.join(home, 'Library', 'Caches'),
        path.join(home, 'Library', 'Developer'),
        path.join(home, 'Library', 'Containers'),
        '/System',
        '/private',
        '/dev'
      ],
      excludeGlobs: ['*.bak', '*.tmp', '*.DS_Store', '*.pyc', '*.o', '*.class', '*.old_*'],
      skipHidden: true,
      followSymlinks: false,
      treatBundlesAsPackages: true,
      maxContentSizeMB: 5,
      maxResults: 1500,
      preferSpotlightForQuick: false
    };
  }

  static loadConfig() {
    const cfgPath = LunoDriveScoutServer.getConfigFilePath();
    const defaults = LunoDriveScoutServer.getDefaultConfig();
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
        return {
          ...defaults,
          ...parsed,
          includeRoots: Array.isArray(parsed.includeRoots) ? parsed.includeRoots : defaults.includeRoots,
          excludeDirs: Array.isArray(parsed.excludeDirs) ? parsed.excludeDirs : defaults.excludeDirs,
          excludePaths: Array.isArray(parsed.excludePaths) ? parsed.excludePaths : defaults.excludePaths,
          excludeGlobs: Array.isArray(parsed.excludeGlobs) ? parsed.excludeGlobs : defaults.excludeGlobs
        };
      }
    } catch (_) {}
    return defaults;
  }

  static saveConfig(incoming) {
    const cur = LunoDriveScoutServer.loadConfig();
    const normList = (arr) => Array.isArray(arr)
      ? Array.from(new Set(arr.map(x => String(x || '').trim()).filter(Boolean)))
      : [];

    const next = {
      ...cur,
      version: 1,
      updatedAt: new Date().toISOString(),
      includeRoots: Array.isArray(incoming.includeRoots)
        ? incoming.includeRoots
            .filter(r => r && r.path && String(r.path).trim())
            .map(r => ({
              path: LunoDriveScoutServer._expandUserPath(String(r.path).trim()),
              label: String(r.label || path.basename(String(r.path).trim()) || r.path).trim(),
              enabled: r.enabled !== false
            }))
        : cur.includeRoots,
      excludeDirs: incoming.excludeDirs !== undefined ? normList(incoming.excludeDirs) : cur.excludeDirs,
      excludePaths: incoming.excludePaths !== undefined
        ? normList(incoming.excludePaths).map(p => LunoDriveScoutServer._expandUserPath(p))
        : cur.excludePaths,
      excludeGlobs: incoming.excludeGlobs !== undefined ? normList(incoming.excludeGlobs) : cur.excludeGlobs,
      skipHidden: incoming.skipHidden !== undefined ? Boolean(incoming.skipHidden) : cur.skipHidden,
      followSymlinks: incoming.followSymlinks !== undefined ? Boolean(incoming.followSymlinks) : cur.followSymlinks,
      treatBundlesAsPackages: incoming.treatBundlesAsPackages !== undefined ? Boolean(incoming.treatBundlesAsPackages) : cur.treatBundlesAsPackages,
      maxContentSizeMB: incoming.maxContentSizeMB !== undefined ? Math.max(0.5, Math.min(50, Number(incoming.maxContentSizeMB) || 5)) : cur.maxContentSizeMB,
      maxResults: incoming.maxResults !== undefined ? Math.max(50, Math.min(5000, parseInt(incoming.maxResults, 10) || 1500)) : cur.maxResults,
      preferSpotlightForQuick: incoming.preferSpotlightForQuick !== undefined ? Boolean(incoming.preferSpotlightForQuick) : cur.preferSpotlightForQuick
    };

    fs.writeFileSync(LunoDriveScoutServer.getConfigFilePath(), JSON.stringify(next, null, 2) + '\n', 'utf8');
    return next;
  }

  static _expandUserPath(p) {
    if (!p) return '';
    if (p === '~') return os.homedir();
    if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(2));
    return path.resolve(p);
  }

  static isSafeExternalPath(rawPath) {
    if (!rawPath || typeof rawPath !== 'string') return null;
    const expanded = LunoDriveScoutServer._expandUserPath(rawPath.trim());
    const resolved = path.resolve(expanded);
    const norm = resolved.replace(/\\/g, '/');

    // Protect private credentials & system shadow files
    const home = os.homedir().replace(/\\/g, '/');
    const forbiddenPrefixes = [
      home + '/.ssh',
      home + '/.gnupg',
      home + '/.aws',
      home + '/.kube',
      '/etc/shadow',
      '/etc/master.passwd',
      '/private/etc/shadow'
    ];
    for (const fp of forbiddenPrefixes) {
      if (norm === fp || norm.startsWith(fp + '/')) return null;
    }
    return resolved;
  }

  static detectCliTools() {
    const st = LunoDriveScoutServer._getState();
    if (st.toolCache) return st.toolCache;
    const findBin = (name, extraPaths = []) => {
      for (const p of extraPaths) {
        if (fs.existsSync(p)) return p;
      }
      try {
        const { execSync } = require('child_process');
        const cmd = os.platform() === 'win32' ? `where ${name}` : `command -v ${name}`;
        const out = execSync(cmd, { encoding: 'utf8', timeout: 1200, stdio: ['pipe', 'pipe', 'ignore'] }).trim();
        return out ? out.split(/\r?\n/)[0].trim() : null;
      } catch (_) {
        return null;
      }
    };
    st.toolCache = {
      platform: os.platform(),
      mdfind: findBin('mdfind', ['/usr/bin/mdfind']),
      sips: findBin('sips', ['/usr/bin/sips']),
      ffmpeg: findBin('ffmpeg', ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg']),
      ffprobe: findBin('ffprobe', ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe', '/usr/bin/ffprobe']),
      rg: findBin('rg', ['/opt/homebrew/bin/rg', '/usr/local/bin/rg'])
    };
    return st.toolCache;
  }

  static classifyExtension(ext) {
    const e = (ext || '').toLowerCase();
    if (LunoDriveScoutServer.PHOTO_EXTS.has(e)) return 'photo';
    if (LunoDriveScoutServer.VIDEO_EXTS.has(e)) return 'video';
    if (LunoDriveScoutServer.AUDIO_EXTS.has(e)) return 'audio';
    if (LunoDriveScoutServer.CODE_EXTS.has(e)) return 'code';
    if (LunoDriveScoutServer.DOC_EXTS.has(e)) return 'doc';
    if (LunoDriveScoutServer.ARCHIVE_EXTS.has(e)) return 'archive';
    return 'other';
  }

  static globToRegex(globStr, caseSensitive = false) {
    const clean = String(globStr || '').trim();
    if (!clean || clean === '*') return /.*/;
    const regMatch = clean.match(/^\/(.+)\/([gimsuy]*)$/);
    if (regMatch) {
      try { return new RegExp(regMatch[1], regMatch[2] || (caseSensitive ? '' : 'i')); } catch (_) {}
    }
    const escaped = clean.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const regexStr = escaped.replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp('^' + regexStr + '$', caseSensitive ? '' : 'i');
  }

  static parseQueryString(rawQuery, extraOpts = {}) {
    const opts = {
      raw: String(rawQuery || '').trim(),
      includeTerms: [],
      excludeTerms: [],
      exts: new Set(),
      types: new Set(),
      minBytes: extraOpts.minSizeMB ? Number(extraOpts.minSizeMB) * 1024 * 1024 : 0,
      maxBytes: extraOpts.maxSizeMB ? Number(extraOpts.maxSizeMB) * 1024 * 1024 : Infinity,
      afterMs: extraOpts.afterMs || 0,
      beforeMs: extraOpts.beforeMs || Infinity,
      regex: null,
      caseSensitive: Boolean(extraOpts.caseSensitive)
    };

    if (extraOpts.extensions) {
      String(extraOpts.extensions).split(/[\s,]+/).forEach(x => {
        const clean = x.trim().toLowerCase();
        if (clean) opts.exts.add(clean.startsWith('.') ? clean : ('.' + clean));
      });
    }

    const raw = opts.raw;
    if (!raw) return opts;

    const regexOnly = raw.match(/^\/(.+)\/([gimsuy]*)$/);
    if (regexOnly) {
      try {
        opts.regex = new RegExp(regexOnly[1], regexOnly[2] || (opts.caseSensitive ? '' : 'i'));
        return opts;
      } catch (_) {}
    }

    const tokenRe = /"([^"]+)"|(\S+)/g;
    let m;
    while ((m = tokenRe.exec(raw)) !== null) {
      const tok = m[1] !== undefined ? m[1] : m[2];
      const quoted = m[1] !== undefined;
      if (!tok) continue;

      if (!quoted) {
        const low = tok.toLowerCase();
        if (low.startsWith('ext:')) {
          low.slice(4).split(',').forEach(x => {
            const c = x.trim();
            if (c) opts.exts.add(c.startsWith('.') ? c : ('.' + c));
          });
          continue;
        }
        if (low.startsWith('type:')) {
          low.slice(5).split(',').forEach(t => { if (t.trim()) opts.types.add(t.trim()); });
          continue;
        }
        if (low.startsWith('size:')) {
          const sm = low.slice(5).match(/^(>=|<=|>|<)?\s*(\d+(?:\.\d+)?)\s*(b|kb|k|mb|m|gb|g)?$/i);
          if (sm) {
            const op = sm[1] || '>';
            const num = parseFloat(sm[2]);
            const unit = (sm[3] || 'mb').toLowerCase();
            const mult = unit.startsWith('g') ? 1024 * 1024 * 1024
              : (unit.startsWith('m') ? 1024 * 1024
              : (unit.startsWith('k') ? 1024 : 1));
            const bytes = num * mult;
            if (op === '>' || op === '>=') opts.minBytes = Math.max(opts.minBytes, bytes);
            else opts.maxBytes = Math.min(opts.maxBytes, bytes);
            continue;
          }
        }
        if (low.startsWith('modified:')) {
          const mm = low.slice(9).match(/^(<|>)?(\d+)(d|h|w|m|y)$/);
          if (mm) {
            const op = mm[1] || '<';
            const val = parseInt(mm[2], 10);
            const unit = mm[3];
            const msUnit = unit === 'h' ? 3600e3
              : (unit === 'd' ? 86400e3
              : (unit === 'w' ? 7 * 86400e3
              : (unit === 'm' ? 30 * 86400e3 : 365 * 86400e3)));
            const cutoff = Date.now() - val * msUnit;
            if (op === '<') opts.afterMs = Math.max(opts.afterMs, cutoff);
            else opts.beforeMs = Math.min(opts.beforeMs, cutoff);
            continue;
          }
          const dm = low.slice(9).match(/^(>=|<=|>|<)?(\d{4}-\d{2}-\d{2})$/);
          if (dm) {
            const op = dm[1] || '>';
            const ts = new Date(dm[2]).getTime();
            if (!isNaN(ts)) {
              if (op === '>' || op === '>=') opts.afterMs = Math.max(opts.afterMs, ts);
              else opts.beforeMs = Math.min(opts.beforeMs, ts);
              continue;
            }
          }
        }
        if (tok.startsWith('-') && tok.length > 1) {
          opts.excludeTerms.push(tok.slice(1));
          continue;
        }
      }

      if (tok.includes('*') || tok.includes('?')) {
        opts.includeTerms.push({ type: 'glob', raw: tok, regex: LunoDriveScoutServer.globToRegex(tok, opts.caseSensitive) });
      } else {
        opts.includeTerms.push({ type: 'sub', raw: tok, cmp: opts.caseSensitive ? tok : tok.toLowerCase() });
      }
    }
    return opts;
  }

  static matchesParsedQuery(fileName, fullPath, stats, mode, parsedQuery) {
    const ext = path.extname(fileName).toLowerCase();
    const kind = LunoDriveScoutServer.classifyExtension(ext);

    if (mode === 'photos' && kind !== 'photo') return false;
    if (mode === 'videos' && kind !== 'video') return false;
    if (parsedQuery.types.size > 0 && !parsedQuery.types.has(kind)) return false;
    if (parsedQuery.exts.size > 0 && !parsedQuery.exts.has(ext)) return false;

    if (stats.size < parsedQuery.minBytes || stats.size > parsedQuery.maxBytes) return false;
    const mtimeMs = stats.mtimeMs || 0;
    if (mtimeMs < parsedQuery.afterMs || mtimeMs > parsedQuery.beforeMs) return false;

    const hayName = parsedQuery.caseSensitive ? fileName : fileName.toLowerCase();
    const hayPath = parsedQuery.caseSensitive ? fullPath : fullPath.toLowerCase();

    for (const ex of parsedQuery.excludeTerms) {
      const exCmp = parsedQuery.caseSensitive ? ex : ex.toLowerCase();
      if (hayPath.includes(exCmp)) return false;
    }

    if (mode === 'content') {
      if (parsedQuery.includeTerms.some(t => t.type === 'glob')) {
        return parsedQuery.includeTerms.filter(t => t.type === 'glob').every(t => t.regex.test(fileName));
      }
      return true;
    }

    if (parsedQuery.regex) {
      return parsedQuery.regex.test(fileName) || parsedQuery.regex.test(fullPath);
    }

    for (const term of parsedQuery.includeTerms) {
      if (term.type === 'glob') {
        if (!term.regex.test(fileName)) return false;
      } else {
        if (!hayPath.includes(term.cmp)) return false;
      }
    }
    return true;
  }

  static startSearchJob(params = {}) {
    const st = LunoDriveScoutServer._getState();
    const config = LunoDriveScoutServer.loadConfig();

    // Abort previous running job so user doesn't pile up background crawls
    if (st.activeJobId && st.jobs.has(st.activeJobId)) {
      const prev = st.jobs.get(st.activeJobId);
      if (prev.status === 'running') prev.abortRequested = true;
    }

    const mode = String(params.mode || 'files').toLowerCase();
    const maxResults = Math.min(5000, Math.max(20, parseInt(params.maxResults || config.maxResults || 1000, 10)));
    const parsedQuery = LunoDriveScoutServer.parseQueryString(params.query || params.namePattern || '', {
      minSizeMB: params.minSizeMB !== undefined ? params.minSizeMB : (mode === 'big' ? 25 : 0),
      maxSizeMB: params.maxSizeMB,
      extensions: params.extensions,
      caseSensitive: params.caseSensitive,
      afterMs: params.afterMs || (mode === 'recent' ? Date.now() - 7 * 86400e3 : 0)
    });

    let roots = [];
    if (Array.isArray(params.roots) && params.roots.length > 0) {
      roots = params.roots.map(r => LunoDriveScoutServer._expandUserPath(r)).filter(Boolean);
    } else if (params.directory && String(params.directory).trim()) {
      roots = [LunoDriveScoutServer._expandUserPath(params.directory)];
    } else {
      roots = (config.includeRoots || []).filter(r => r.enabled).map(r => LunoDriveScoutServer._expandUserPath(r.path));
    }

    roots = Array.from(new Set(roots)).filter(r => {
      const safe = LunoDriveScoutServer.isSafeExternalPath(r);
      return safe && fs.existsSync(safe);
    });

    const excludeDirSet = new Set((config.excludeDirs || []).map(d => d.toLowerCase()));
    const excludePathPrefixes = (config.excludePaths || []).map(p => LunoDriveScoutServer._expandUserPath(p).replace(/\\/g, '/').toLowerCase());
    const excludeGlobRegexes = (config.excludeGlobs || []).map(g => LunoDriveScoutServer.globToRegex(g, false));

    const jobId = 'job_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const job = {
      id: jobId,
      mode,
      query: params.query || '',
      contentQuery: String(params.contentQuery || (mode === 'content' ? (params.query || '') : '')).trim(),
      caseSensitive: Boolean(params.caseSensitive),
      roots,
      status: 'running',
      progress: roots.length ? `Starting ${mode} search...` : 'No enabled search roots found.',
      startedAt: Date.now(),
      finishedAt: null,
      scannedCount: 0,
      dirsScanned: 0,
      skippedCount: 0,
      results: [],
      abortRequested: false,
      truncated: false,
      queue: roots.slice(),
      maxResults,
      configSnapshot: {
        skipHidden: params.skipHidden !== undefined ? Boolean(params.skipHidden) : config.skipHidden,
        followSymlinks: config.followSymlinks,
        treatBundlesAsPackages: config.treatBundlesAsPackages,
        maxContentBytes: (config.maxContentSizeMB || 5) * 1024 * 1024,
        excludeDirSet,
        excludePathPrefixes,
        excludeGlobRegexes
      },
      parsedQuery
    };

    st.jobs.set(jobId, job);
    st.activeJobId = jobId;
    if (st.jobs.size > 15) {
      const oldestKey = st.jobs.keys().next().value;
      if (oldestKey && oldestKey !== jobId) st.jobs.delete(oldestKey);
    }

    if (roots.length === 0) {
      job.status = 'complete';
      job.finishedAt = Date.now();
      return job;
    }

    if (mode === 'spotlight') {
      LunoDriveScoutServer._runSpotlightJob(job);
    } else {
      setImmediate(() => LunoDriveScoutServer._stepSearchJob(job));
    }

    return job;
  }

  static _isExcludedPath(fullPath, baseName, isDir, job) {
    const cfg = job.configSnapshot;
    if (cfg.skipHidden && baseName.startsWith('.')) return true;
    const normLow = fullPath.replace(/\\/g, '/').toLowerCase();
    for (const pref of cfg.excludePathPrefixes) {
      if (normLow === pref || normLow.startsWith(pref + '/')) return true;
    }
    if (isDir) {
      if (cfg.excludeDirSet.has(baseName.toLowerCase())) return true;
    } else {
      for (const rx of cfg.excludeGlobRegexes) {
        if (rx.test(baseName)) return true;
      }
    }
    return false;
  }

  static _measureDirSizeFast(dirPath, maxItems = 2500) {
    let total = 0;
    let count = 0;
    const stack = [dirPath];
    while (stack.length > 0 && count < maxItems) {
      const cur = stack.pop();
      let entries = [];
      try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch (_) { continue; }
      for (const ent of entries) {
        count++;
        const full = path.join(cur, ent.name);
        try {
          if (ent.isDirectory()) stack.push(full);
          else if (ent.isFile()) total += fs.statSync(full).size;
        } catch (_) {}
      }
    }
    return { size: total, approx: count >= maxItems };
  }

  static _pushJobResult(job, fullPath, stats, extra = {}) {
    if (job.results.length >= job.maxResults) {
      job.truncated = true;
      return;
    }
    const name = path.basename(fullPath);
    const ext = extra.isBundle ? path.extname(name).toLowerCase() : path.extname(name).toLowerCase();
    const kind = extra.isBundle ? 'bundle' : LunoDriveScoutServer.classifyExtension(ext);
    job.results.push({
      path: fullPath,
      dir: path.dirname(fullPath),
      name,
      ext,
      kind,
      sizeBytes: stats.size || 0,
      sizeMB: ((stats.size || 0) / (1024 * 1024)).toFixed(2),
      mtimeMs: stats.mtimeMs || 0,
      modified: new Date(stats.mtimeMs || Date.now()).toISOString(),
      matchType: extra.matchType || 'Match',
      snippet: extra.snippet || '',
      line: extra.line || null,
      isBundle: Boolean(extra.isBundle)
    });
  }

  static _stepSearchJob(job) {
    if (job.abortRequested || job.queue.length === 0 || job.results.length >= job.maxResults) {
      job.status = job.abortRequested ? 'stopped' : 'complete';
      job.finishedAt = Date.now();
      job.progress = job.abortRequested
        ? `Stopped (${job.results.length} matches)`
        : `Done: ${job.results.length} match(es) across ${job.scannedCount.toLocaleString()} files`;
      if (job.mode === 'big' || job.mode === 'recent') {
        job.results.sort((a, b) => job.mode === 'big' ? (b.sizeBytes - a.sizeBytes) : (b.mtimeMs - a.mtimeMs));
      }
      return;
    }

    let processed = 0;
    const tStart = Date.now();

    while (job.queue.length > 0 && processed < 160 && (Date.now() - tStart) < 28) {
      if (job.abortRequested || job.results.length >= job.maxResults) break;
      const curPath = job.queue.shift();
      processed++;

      if (!LunoDriveScoutServer.isSafeExternalPath(curPath)) {
        job.skippedCount++;
        continue;
      }

      let stats;
      try {
        stats = job.configSnapshot.followSymlinks ? fs.statSync(curPath) : fs.lstatSync(curPath);
      } catch (_) {
        job.skippedCount++;
        continue;
      }

      if (stats.isSymbolicLink() && !job.configSnapshot.followSymlinks) {
        continue;
      }

      const baseName = path.basename(curPath);

      if (stats.isDirectory()) {
        if (!job.roots.includes(curPath) && LunoDriveScoutServer._isExcludedPath(curPath, baseName, true, job)) {
          job.skippedCount++;
          continue;
        }
        job.dirsScanned++;

        const dirExt = path.extname(baseName).toLowerCase();
        if (job.configSnapshot.treatBundlesAsPackages && LunoDriveScoutServer.BUNDLE_EXTS.has(dirExt) && (job.mode === 'big' || job.mode === 'files')) {
          const measured = LunoDriveScoutServer._measureDirSizeFast(curPath);
          const fakeStats = { size: measured.size, mtimeMs: stats.mtimeMs };
          if (LunoDriveScoutServer.matchesParsedQuery(baseName, curPath, fakeStats, job.mode, job.parsedQuery)) {
            LunoDriveScoutServer._pushJobResult(job, curPath, fakeStats, { isBundle: true, matchType: 'Package Bundle' });
          }
          continue;
        }

        let entries = [];
        try {
          entries = fs.readdirSync(curPath, { withFileTypes: true });
        } catch (_) {
          job.skippedCount++;
          continue;
        }
        for (let i = 0; i < entries.length; i++) {
          const ent = entries[i];
          const childFull = path.join(curPath, ent.name);
          if (ent.isDirectory()) {
            if (!LunoDriveScoutServer._isExcludedPath(childFull, ent.name, true, job)) {
              job.queue.push(childFull);
            } else {
              job.skippedCount++;
            }
          } else if (ent.isFile()) {
            job.queue.push(childFull);
          }
        }
      } else if (stats.isFile()) {
        if (LunoDriveScoutServer._isExcludedPath(curPath, baseName, false, job)) {
          job.skippedCount++;
          continue;
        }

        job.scannedCount++;
        if ((job.scannedCount % 80) === 1) {
          job.progress = `Scanning (${job.scannedCount.toLocaleString()}): ${curPath}`;
        }

        if (job.mode === 'content') {
          const needle = job.contentQuery;
          if (!needle) continue;
          if (!LunoDriveScoutServer.matchesParsedQuery(baseName, curPath, stats, 'files', { ...job.parsedQuery, includeTerms: job.parsedQuery.includeTerms.filter(t => t.type === 'glob'), regex: null })) {
            continue;
          }
          if (stats.size > job.configSnapshot.maxContentBytes || stats.size === 0) continue;
          const kind = LunoDriveScoutServer.classifyExtension(path.extname(baseName));
          if (kind === 'photo' || kind === 'video' || kind === 'audio' || kind === 'archive') continue;

          try {
            const buf = fs.readFileSync(curPath);
            if (buf.subarray(0, Math.min(buf.length, 4096)).includes(0)) continue;
            const text = buf.toString('utf8');
            let hitIdx = -1;
            let hitLen = needle.length;
            if (needle.startsWith('/') && needle.lastIndexOf('/') > 0) {
              const lastS = needle.lastIndexOf('/');
              const rx = new RegExp(needle.slice(1, lastS), needle.slice(lastS + 1) || (job.caseSensitive ? '' : 'i'));
              const rm = rx.exec(text);
              if (rm) { hitIdx = rm.index; hitLen = rm[0].length; }
            } else if (job.caseSensitive) {
              hitIdx = text.indexOf(needle);
            } else {
              hitIdx = text.toLowerCase().indexOf(needle.toLowerCase());
            }

            if (hitIdx !== -1) {
              const upToHit = text.slice(0, hitIdx);
              const lineNum = upToHit.split('\n').length;
              const lineStart = text.lastIndexOf('\n', hitIdx - 1) + 1;
              let lineEnd = text.indexOf('\n', hitIdx);
              if (lineEnd === -1) lineEnd = text.length;
              const snippet = text.slice(Math.max(lineStart, hitIdx - 50), Math.min(lineEnd, hitIdx + hitLen + 90)).trim();
              LunoDriveScoutServer._pushJobResult(job, curPath, stats, {
                matchType: `Line ${lineNum}`,
                line: lineNum,
                snippet
              });
            }
          } catch (_) {}
        } else {
          if (LunoDriveScoutServer.matchesParsedQuery(baseName, curPath, stats, job.mode, job.parsedQuery)) {
            LunoDriveScoutServer._pushJobResult(job, curPath, stats, {
              matchType: job.mode === 'big' ? `${((stats.size) / (1024 * 1024)).toFixed(1)} MB` : 'Match'
            });
          }
        }
      }
    }

    setImmediate(() => LunoDriveScoutServer._stepSearchJob(job));
  }

  static _runSpotlightJob(job) {
    const tools = LunoDriveScoutServer.detectCliTools();
    if (!tools.mdfind) {
      job.mode = 'files';
      setImmediate(() => LunoDriveScoutServer._stepSearchJob(job));
      return;
    }

    const qText = (job.parsedQuery.includeTerms || []).map(t => t.raw).join(' ').trim() || job.query || '*';
    const args = [];
    for (const r of job.roots) {
      args.push('-onlyin', r);
    }
    const safeQ = qText.replace(/["\\]/g, ' ');
    if (job.mode === 'photos') {
      args.push(`kMDItemContentTypeTree == 'public.image'${safeQ && safeQ !== '*' ? ` && kMDItemFSName == '*${safeQ}*'cd` : ''}`);
    } else if (job.mode === 'videos') {
      args.push(`kMDItemContentTypeTree == 'public.movie'${safeQ && safeQ !== '*' ? ` && kMDItemFSName == '*${safeQ}*'cd` : ''}`);
    } else {
      args.push('-name', safeQ === '*' ? '' : safeQ);
      if (safeQ === '*') {
        args.pop(); args.pop();
        args.push("kMDItemFSName == '*'");
      }
    }

    job.progress = `Running Spotlight (mdfind) across ${job.roots.length} root(s)...`;
    execFile(tools.mdfind, args, { maxBuffer: 12 * 1024 * 1024, timeout: 15000 }, (err, stdout) => {
      if (job.abortRequested) {
        job.status = 'stopped';
        job.finishedAt = Date.now();
        return;
      }
      if (err) {
        job.mode = 'files';
        setImmediate(() => LunoDriveScoutServer._stepSearchJob(job));
        return;
      }
      const lines = String(stdout || '').split(/\r?\n/).filter(Boolean);
      job.scannedCount = lines.length;
      for (const fullPath of lines) {
        if (job.results.length >= job.maxResults) { job.truncated = true; break; }
        if (!LunoDriveScoutServer.isSafeExternalPath(fullPath)) continue;
        const base = path.basename(fullPath);
        if (LunoDriveScoutServer._isExcludedPath(fullPath, base, false, job)) {
          job.skippedCount++;
          continue;
        }
        try {
          const st = fs.statSync(fullPath);
          if (!st.isFile()) continue;
          if (LunoDriveScoutServer.matchesParsedQuery(base, fullPath, st, job.mode, job.parsedQuery)) {
            LunoDriveScoutServer._pushJobResult(job, fullPath, st, { matchType: 'Spotlight' });
          }
        } catch (_) {}
      }
      job.status = 'complete';
      job.finishedAt = Date.now();
      job.progress = `Spotlight: ${job.results.length} match(es) from ${lines.length.toLocaleString()} hits`;
    });
  }

  static _enqueueThumbTask(fn) {
    const st = LunoDriveScoutServer._getState();
    return new Promise((resolve) => {
      st.thumbQueue.push(async () => {
        try { resolve(await fn()); } catch (e) { resolve(null); }
      });
      LunoDriveScoutServer._pumpThumbQueue();
    });
  }

  static _pumpThumbQueue() {
    const st = LunoDriveScoutServer._getState();
    while (st.thumbInFlight < 3 && st.thumbQueue.length > 0) {
      const task = st.thumbQueue.shift();
      st.thumbInFlight++;
      Promise.resolve().then(task).finally(() => {
        st.thumbInFlight--;
        LunoDriveScoutServer._pumpThumbQueue();
      });
    }
  }

  static async serveThumbnail(req, res, url) {
    const rawPath = url.searchParams.get('path') || '';
    const size = Math.min(800, Math.max(80, parseInt(url.searchParams.get('size') || '320', 10)));
    const safePath = LunoDriveScoutServer.isSafeExternalPath(rawPath);
    if (!safePath || !fs.existsSync(safePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }

    let stat;
    try { stat = fs.statSync(safePath); } catch (e) {
      res.writeHead(404); return res.end('Stat error');
    }
    if (!stat.isFile()) {
      res.writeHead(400); return res.end('Not a file');
    }

    const ext = path.extname(safePath).toLowerCase();
    const kind = LunoDriveScoutServer.classifyExtension(ext);
    const tools = LunoDriveScoutServer.detectCliTools();

    // Direct stream for tiny native web images or SVG
    if (ext === '.svg' || ((ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp' || ext === '.gif') && stat.size < 180 * 1024)) {
      return LunoDriveScoutServer.serveExternalFile(req, res, safePath);
    }

    const cacheKey = crypto.createHash('sha1').update(`${safePath}:${stat.mtimeMs}:${size}`).digest('hex');
    const cacheFile = path.join(LunoDriveScoutServer.getThumbCacheDir(), `${cacheKey}.jpg`);

    if (fs.existsSync(cacheFile)) {
      return LunoDriveScoutServer.serveExternalFile(req, res, cacheFile);
    }

    const generated = await LunoDriveScoutServer._enqueueThumbTask(() => new Promise((resolve) => {
      if (fs.existsSync(cacheFile)) return resolve(cacheFile);

      if (kind === 'photo' && tools.sips) {
        execFile(tools.sips, ['-Z', String(size), '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', safePath, '--out', cacheFile], { timeout: 10000 }, (err) => {
          resolve(!err && fs.existsSync(cacheFile) ? cacheFile : null);
        });
      } else if (kind === 'video' && tools.ffmpeg) {
        execFile(tools.ffmpeg, ['-y', '-ss', '00:00:01', '-i', safePath, '-vframes', '1', '-vf', `scale=${size}:-2`, '-q:v', '5', cacheFile], { timeout: 12000 }, (err) => {
          if (!err && fs.existsSync(cacheFile)) return resolve(cacheFile);
          execFile(tools.ffmpeg, ['-y', '-i', safePath, '-vframes', '1', '-vf', `scale=${size}:-2`, '-q:v', '5', cacheFile], { timeout: 12000 }, (err2) => {
            resolve(!err2 && fs.existsSync(cacheFile) ? cacheFile : null);
          });
        });
      } else {
        resolve(null);
      }
    }));

    if (generated && fs.existsSync(generated)) {
      return LunoDriveScoutServer.serveExternalFile(req, res, generated);
    }
    if (kind === 'photo') {
      return LunoDriveScoutServer.serveExternalFile(req, res, safePath);
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Thumbnail unavailable');
  }

  static async serveExternalFile(req, res, filePath, opts = {}) {
    const safePath = LunoDriveScoutServer.isSafeExternalPath(filePath);
    if (!safePath || !fs.existsSync(safePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('File not found');
    }

    let stat;
    try {
      stat = fs.statSync(safePath);
      if (!stat.isFile()) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Target is not a file');
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(err.message);
    }

    const ext = path.extname(safePath).toLowerCase();
    const tools = LunoDriveScoutServer.detectCliTools();

    // Optional browser-compatibility transcode for HEIC/HEIF/TIFF photos
    if (opts.compat && (ext === '.heic' || ext === '.heif' || ext === '.tiff' || ext === '.tif') && tools.sips) {
      const cacheKey = crypto.createHash('sha1').update(`${safePath}:${stat.mtimeMs}:compat`).digest('hex');
      const cacheFile = path.join(LunoDriveScoutServer.getThumbCacheDir(), `${cacheKey}.jpg`);
      if (!fs.existsSync(cacheFile)) {
        await LunoDriveScoutServer._enqueueThumbTask(() => new Promise((resolve) => {
          execFile(tools.sips, ['-s', 'format', 'jpeg', '-s', 'formatOptions', '90', safePath, '--out', cacheFile], { timeout: 15000 }, () => resolve());
        }));
      }
      if (fs.existsSync(cacheFile)) {
        return LunoDriveScoutServer.serveExternalFile(req, res, cacheFile);
      }
    }

    const contentType = LunoDriveScoutServer.MIME_TYPES[ext] || 'application/octet-stream';
    const totalSize = stat.size;
    const rangeHeader = req.headers.range;

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const parts = rangeHeader.substring(6).split('-');
      let start = parseInt(parts[0], 10);
      let end = parts[1] ? parseInt(parts[1], 10) : (totalSize - 1);
      if (isNaN(start)) {
        start = Math.max(0, totalSize - end);
        end = totalSize - 1;
      } else if (isNaN(end)) {
        end = totalSize - 1;
      }
      if (start < 0 || end >= totalSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${totalSize}`, 'Cache-Control': 'no-store' });
        return res.end();
      }
      const chunkSize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(safePath, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': totalSize,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(safePath).pipe(res);
  }

  static _readJsonBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 4 * 1024 * 1024) {
          reject(new Error('Payload too large'));
          req.destroy();
        }
      });
      req.on('end', () => {
        try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); }
      });
      req.on('error', reject);
    });
  }

  static async handle(req, res, url, LunoServerRef) {
    const send = (status, data) => LunoServerRef.sendJSON(res, status, data);
    const method = req.method.toUpperCase();
    const pathname = url.pathname;

    try {
      if (pathname === '/api/scout/ping') {
        return send(200, {
          ok: true,
          platform: os.platform(),
          homeDir: os.homedir(),
          tools: LunoDriveScoutServer.detectCliTools()
        });
      }

      if (pathname === '/api/scout/config') {
        if (method === 'GET') {
          return send(200, {
            ok: true,
            configPath: LunoDriveScoutServer.getConfigFilePath(),
            config: LunoDriveScoutServer.loadConfig(),
            tools: LunoDriveScoutServer.detectCliTools()
          });
        }
        if (method === 'POST') {
          const body = await LunoDriveScoutServer._readJsonBody(req);
          if (body.reset === true) {
            const def = LunoDriveScoutServer.getDefaultConfig();
            fs.writeFileSync(LunoDriveScoutServer.getConfigFilePath(), JSON.stringify(def, null, 2) + '\n', 'utf8');
            return send(200, { ok: true, config: def });
          }
          const saved = LunoDriveScoutServer.saveConfig(body);
          return send(200, { ok: true, config: saved });
        }
      }

      if (pathname === '/api/scout/browse' && method === 'GET') {
        const rawDir = url.searchParams.get('path') || os.homedir();
        const safeDir = LunoDriveScoutServer.isSafeExternalPath(rawDir);
        if (!safeDir || !fs.existsSync(safeDir)) {
          return send(404, { ok: false, error: 'Directory not found: ' + rawDir });
        }
        const stat = fs.statSync(safeDir);
        if (!stat.isDirectory()) return send(400, { ok: false, error: 'Not a directory' });

        const config = LunoDriveScoutServer.loadConfig();
        const excludeDirs = new Set((config.excludeDirs || []).map(d => d.toLowerCase()));
        const showHidden = url.searchParams.get('hidden') === 'true';
        const entries = fs.readdirSync(safeDir, { withFileTypes: true });
        const dirs = [];
        const files = [];

        for (const ent of entries) {
          if (!showHidden && ent.name.startsWith('.')) continue;
          const full = path.join(safeDir, ent.name);
          try {
            const st = fs.statSync(full);
            if (ent.isDirectory()) {
              dirs.push({
                name: ent.name,
                path: full,
                mtimeMs: st.mtimeMs,
                isExcluded: excludeDirs.has(ent.name.toLowerCase()),
                isBundle: LunoDriveScoutServer.BUNDLE_EXTS.has(path.extname(ent.name).toLowerCase())
              });
            } else if (ent.isFile()) {
              const ext = path.extname(ent.name).toLowerCase();
              files.push({
                name: ent.name,
                path: full,
                dir: safeDir,
                ext,
                kind: LunoDriveScoutServer.classifyExtension(ext),
                sizeBytes: st.size,
                sizeMB: (st.size / (1024 * 1024)).toFixed(2),
                mtimeMs: st.mtimeMs,
                modified: new Date(st.mtimeMs).toISOString()
              });
            }
          } catch (_) {}
        }

        dirs.sort((a, b) => a.name.localeCompare(b.name));
        files.sort((a, b) => b.mtimeMs - a.mtimeMs);

        return send(200, {
          ok: true,
          path: safeDir,
          parent: path.dirname(safeDir) !== safeDir ? path.dirname(safeDir) : null,
          dirs,
          files
        });
      }

      if (pathname === '/api/scout/search/start' && method === 'POST') {
        const body = await LunoDriveScoutServer._readJsonBody(req);
        const job = LunoDriveScoutServer.startSearchJob(body);
        return send(200, {
          ok: true,
          jobId: job.id,
          status: job.status,
          roots: job.roots,
          progress: job.progress
        });
      }

      if (pathname === '/api/scout/search/status' && method === 'GET') {
        const st = LunoDriveScoutServer._getState();
        const jobId = url.searchParams.get('jobId') || st.activeJobId;
        const job = jobId ? st.jobs.get(jobId) : null;
        if (!job) {
          return send(200, { ok: true, status: 'idle', results: [], scannedCount: 0, dirsScanned: 0 });
        }
        return send(200, {
          ok: true,
          jobId: job.id,
          mode: job.mode,
          status: job.status,
          progress: job.progress,
          scannedCount: job.scannedCount,
          dirsScanned: job.dirsScanned,
          skippedCount: job.skippedCount,
          truncated: job.truncated,
          elapsedMs: (job.finishedAt || Date.now()) - job.startedAt,
          results: job.results
        });
      }

      if (pathname === '/api/scout/search/stop' && method === 'POST') {
        const body = await LunoDriveScoutServer._readJsonBody(req);
        const st = LunoDriveScoutServer._getState();
        const jobId = body.jobId || st.activeJobId;
        const job = jobId ? st.jobs.get(jobId) : null;
        if (job) job.abortRequested = true;
        return send(200, { ok: true, status: job ? 'stopping' : 'none' });
      }

      if (pathname === '/api/scout/media' && (method === 'GET' || method === 'HEAD')) {
        const filePath = url.searchParams.get('path') || '';
        const compat = url.searchParams.get('compat') === '1';
        return await LunoDriveScoutServer.serveExternalFile(req, res, filePath, { compat });
      }

      if (pathname === '/api/scout/thumb' && (method === 'GET' || method === 'HEAD')) {
        return await LunoDriveScoutServer.serveThumbnail(req, res, url);
      }

      if (pathname === '/api/scout/read' && method === 'GET') {
        const safePath = LunoDriveScoutServer.isSafeExternalPath(url.searchParams.get('path') || '');
        if (!safePath || !fs.existsSync(safePath)) return send(404, { ok: false, error: 'File not found' });
        const stat = fs.statSync(safePath);
        if (!stat.isFile()) return send(400, { ok: false, error: 'Not a file' });
        const maxBytes = Math.min(2 * 1024 * 1024, parseInt(url.searchParams.get('maxBytes') || '512000', 10));
        const fd = fs.openSync(safePath, 'r');
        const readLen = Math.min(stat.size, maxBytes);
        const buf = Buffer.alloc(readLen);
        fs.readSync(fd, buf, 0, readLen, 0);
        fs.closeSync(fd);
        const isBinary = buf.subarray(0, Math.min(buf.length, 4096)).includes(0);
        return send(200, {
          ok: true,
          path: safePath,
          sizeBytes: stat.size,
          truncated: stat.size > maxBytes,
          isBinary,
          content: isBinary ? null : buf.toString('utf8')
        });
      }

      if (pathname === '/api/scout/info' && method === 'GET') {
        const safePath = LunoDriveScoutServer.isSafeExternalPath(url.searchParams.get('path') || '');
        if (!safePath || !fs.existsSync(safePath)) return send(404, { ok: false, error: 'File not found' });
        const stat = fs.statSync(safePath);
        const ext = path.extname(safePath).toLowerCase();
        const kind = LunoDriveScoutServer.classifyExtension(ext);
        const tools = LunoDriveScoutServer.detectCliTools();
        const meta = {
          ok: true,
          path: safePath,
          name: path.basename(safePath),
          dir: path.dirname(safePath),
          ext,
          kind,
          sizeBytes: stat.size,
          mtimeMs: stat.mtimeMs,
          birthtimeMs: stat.birthtimeMs
        };

        if (kind === 'photo' && tools.sips) {
          await new Promise((resolve) => {
            execFile(tools.sips, ['-g', 'pixelWidth', '-g', 'pixelHeight', '-g', 'format', safePath], { timeout: 3000 }, (err, out) => {
              if (!err && out) {
                const wm = out.match(/pixelWidth:\s*(\d+)/);
                const hm = out.match(/pixelHeight:\s*(\d+)/);
                if (wm) meta.width = parseInt(wm[1], 10);
                if (hm) meta.height = parseInt(hm[1], 10);
              }
              resolve();
            });
          });
        } else if (kind === 'video' && tools.ffprobe) {
          await new Promise((resolve) => {
            execFile(tools.ffprobe, ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', safePath], { timeout: 4000 }, (err, out) => {
              if (!err && out) {
                try {
                  const parsed = JSON.parse(out);
                  const vs = (parsed.streams || []).find(s => s.codec_type === 'video');
                  if (vs) {
                    meta.width = vs.width;
                    meta.height = vs.height;
                    meta.codec = vs.codec_name;
                  }
                  if (parsed.format && parsed.format.duration) {
                    meta.durationSec = parseFloat(parsed.format.duration);
                  }
                } catch (_) {}
              }
              resolve();
            });
          });
        }
        return send(200, meta);
      }

      if (pathname === '/api/scout/reveal' && method === 'POST') {
        const body = await LunoDriveScoutServer._readJsonBody(req);
        const safePath = LunoDriveScoutServer.isSafeExternalPath(body.path || body.filePath || '');
        if (!safePath || !fs.existsSync(safePath)) return send(404, { ok: false, error: 'Target not found' });
        const platform = os.platform();
        if (platform === 'darwin') {
          execFile('open', ['-R', safePath]);
        } else if (platform === 'win32') {
          exec(`explorer.exe /select,"${safePath.replace(/"/g, '\\"')}"`);
        } else {
          execFile('xdg-open', [path.dirname(safePath)]);
        }
        return send(200, { ok: true, revealed: safePath });
      }

      if (pathname === '/api/scout/open' && method === 'POST') {
        const body = await LunoDriveScoutServer._readJsonBody(req);
        const safePath = LunoDriveScoutServer.isSafeExternalPath(body.path || body.filePath || '');
        if (!safePath || !fs.existsSync(safePath)) return send(404, { ok: false, error: 'Target not found' });
        const platform = os.platform();
        if (platform === 'darwin') execFile('open', [safePath]);
        else if (platform === 'win32') exec(`start "" "${safePath.replace(/"/g, '\\"')}"`);
        else execFile('xdg-open', [safePath]);
        return send(200, { ok: true, opened: safePath });
      }

      if (pathname === '/api/scout/action' && method === 'POST') {
        const body = await LunoDriveScoutServer._readJsonBody(req);
        const op = String(body.op || '').toLowerCase();
        const safeSrc = LunoDriveScoutServer.isSafeExternalPath(body.path || '');
        if (!safeSrc || !fs.existsSync(safeSrc)) return send(404, { ok: false, error: 'Source file not found' });

        if (op === 'trash') {
          const trashDir = path.join(os.homedir(), '.Trash');
          if (os.platform() === 'darwin' && fs.existsSync(trashDir)) {
            let dest = path.join(trashDir, path.basename(safeSrc));
            if (fs.existsSync(dest)) {
              const ext = path.extname(safeSrc);
              const base = path.basename(safeSrc, ext);
              dest = path.join(trashDir, `${base}_${Date.now()}${ext}`);
            }
            fs.renameSync(safeSrc, dest);
            return send(200, { ok: true, op: 'trash', from: safeSrc, to: dest });
          }
          fs.rmSync(safeSrc, { recursive: true, force: true });
          return send(200, { ok: true, op: 'delete', path: safeSrc });
        }

        if (op === 'delete') {
          fs.rmSync(safeSrc, { recursive: true, force: true });
          return send(200, { ok: true, op: 'delete', path: safeSrc });
        }

        if (op === 'rename' || op === 'move') {
          const rawDest = op === 'rename'
            ? path.join(path.dirname(safeSrc), path.basename(String(body.newName || '')))
            : String(body.destDir ? path.join(LunoDriveScoutServer._expandUserPath(body.destDir), path.basename(safeSrc)) : (body.destPath || ''));
          const safeDest = LunoDriveScoutServer.isSafeExternalPath(rawDest);
          if (!safeDest) return send(400, { ok: false, error: 'Invalid destination path' });
          fs.mkdirSync(path.dirname(safeDest), { recursive: true });
          try {
            fs.renameSync(safeSrc, safeDest);
          } catch (mvErr) {
            if (mvErr.code === 'EXDEV') {
              fs.copyFileSync(safeSrc, safeDest);
              fs.unlinkSync(safeSrc);
            } else {
              throw mvErr;
            }
          }
          return send(200, { ok: true, op, from: safeSrc, to: safeDest });
        }

        return send(400, { ok: false, error: 'Unknown action: ' + op });
      }

      return send(404, { ok: false, error: 'Unknown DriveScout route: ' + pathname });
    } catch (err) {
      return send(500, { ok: false, error: err.message });
    }
  }
}

globalThis.LunoDriveScoutServer = LunoDriveScoutServer;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoDriveScoutServer;