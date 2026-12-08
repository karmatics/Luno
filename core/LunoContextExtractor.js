const fs = require('fs');
const path = require('path');

class LunoContextExtractor {
  constructor() {}

  static sanitizePath(relPath, rootDir) {
    if (!relPath || typeof relPath !== 'string') return null;
    let normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
    if (normalized.startsWith('Luno Workspace/')) normalized = normalized.slice(15).trim();
    else if (normalized.startsWith('./')) normalized = normalized.slice(2).trim();

    const root = rootDir || (typeof LunoServer !== 'undefined' ? LunoServer.getRootDir() : process.cwd());
    const webRoot = (typeof LunoServer !== 'undefined' ? LunoServer.getWebRootDir() : path.dirname(root));

    const checkCandidate = (candPath) => {
      const resolved = path.resolve(candPath);
      if (!resolved.startsWith(webRoot) && !resolved.startsWith(root)) return null;
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return {
          fullPath: resolved,
          relPath: path.relative(webRoot, resolved).replace(/\\/g, '/')
        };
      }
      return null;
    };

    const webHit = checkCandidate(path.join(webRoot, normalized));
    if (webHit) return webHit;

    const rootHit = checkCandidate(path.join(root, normalized));
    if (rootHit) return rootHit;

    if (normalized.startsWith('Library/') || normalized.startsWith('library/')) {
      const libHit = checkCandidate(path.join(webRoot, 'Library', normalized.replace(/^(?:Library|library)\//i, '')));
      if (libHit) return libHit;
    }

    return null;
  }

  static wrapContainer(relPath, content, extraAttrs = '') {
    const ext = path.extname(relPath || '').toLowerCase();
    const scr = 'scr' + 'ipt';
    let openTag = `<${scr} data-file="${relPath}"${extraAttrs}>`;
    let closeTag = `</${scr}>`;
    if (ext === '.css') {
      openTag = `<style data-file="${relPath}"${extraAttrs}>`;
      closeTag = '</style>';
    } else if (ext === '.html' || ext === '.htm') {
      openTag = `<template data-file="${relPath}"${extraAttrs}>`;
      closeTag = '</template>';
    } else if (ext === '.json') {
      openTag = `<${scr} type="application/json" data-file="${relPath}"${extraAttrs}>`;
      closeTag = `</${scr}>`;
    }
    return `${openTag}\n${content}\n${closeTag}`;
  }

  static parseExcludeSet(excludeSpec) {
    const set = new Set();
    if (!excludeSpec) return set;
    const list = Array.isArray(excludeSpec) ? excludeSpec : String(excludeSpec).split(/[\s,]+/);
    list.forEach(item => {
      const clean = String(item || '').trim().replace(/\(\)$/, '');
      if (!clean) return;
      set.add(clean);
      if (clean.includes('.')) set.add(clean.split('.').pop());
    });
    return set;
  }

  static parseLineRange(req) {
    let startLine = req && req.startLine ? parseInt(req.startLine, 10) : null;
    let endLine = req && req.endLine ? parseInt(req.endLine, 10) : null;
    if ((!startLine || !endLine) && req && req.lines) {
      const m = String(req.lines).match(/L?(\d+)\s*[-:]\s*L?(\d+)/i);
      if (m) {
        startLine = parseInt(m[1], 10);
        endLine = parseInt(m[2], 10);
      }
    }
    return { startLine, endLine };
  }

  static extractFileContext(relPath, rootDir) {
    const resolved = LunoContextExtractor.sanitizePath(relPath, rootDir);
    if (!resolved) {
      return { success: false, kind: 'FILE', filePath: relPath, error: `File not found on disk: ${relPath}` };
    }
    try {
      const content = fs.readFileSync(resolved.fullPath, 'utf8');
      return {
        success: true,
        kind: 'FILE',
        filePath: resolved.relPath,
        lines: content.split('\n').length,
        formattedText: LunoContextExtractor.wrapContainer(resolved.relPath, content)
      };
    } catch (err) {
      return { success: false, kind: 'FILE', filePath: relPath, error: err.message };
    }
  }

  static extractMethodContext(relPath, targetSpec, rootDir, excludeSpec = '') {
    const resolved = LunoContextExtractor.sanitizePath(relPath, rootDir);
    if (!resolved) {
      return { success: false, kind: 'METHOD', filePath: relPath, error: `File not found on disk: ${relPath}` };
    }
    try {
      const content = fs.readFileSync(resolved.fullPath, 'utf8');
      const LunoClassPatcher = require('./LunoClassPatcher.js');
      const excludeSet = LunoContextExtractor.parseExcludeSet(excludeSpec);
      const specs = String(targetSpec || '').split(',').map(s => s.trim()).filter(Boolean);

      if (specs.length === 0) {
        return { success: false, kind: 'METHOD', filePath: resolved.relPath, error: 'No method name specified.' };
      }

      let fallbackClasses = null;
      const findFallbackBounds = (specStr) => {
        if (!fallbackClasses) fallbackClasses = LunoContextExtractor.scanClassesFallback(content);
        const cleanSpec = String(specStr || '').replace(/^(?:static|async|get|set)\s+/gi, '').replace(/\(\)$/, '').trim();
        const parts = cleanSpec.split('.');
        const targetCls = parts.length > 1 ? parts[0].trim() : null;
        const targetMem = parts[parts.length - 1].trim();
        for (const cls of fallbackClasses) {
          if (targetCls && cls.name !== targetCls) continue;
          const hit = cls.members.find(m => m.keyName === targetMem);
          if (hit && hit.endIdx > hit.startIdx) {
            return { startIdx: hit.startIdx, endIdx: hit.endIdx };
          }
        }
        return null;
      };

      const extracted = [];
      const missing = [];
      const foundNames = [];

      for (const spec of specs) {
        const shortName = spec.includes('.') ? spec.split('.').pop().trim() : spec;
        if (excludeSet.has(spec) || excludeSet.has(shortName)) continue;

        let bounds = null;
        try {
          bounds = LunoClassPatcher.findMethodBounds(content, spec);
        } catch (astErr) {
          bounds = null;
        }
        if (!bounds) {
          bounds = findFallbackBounds(spec);
        }
        if (!bounds) {
          missing.push(spec);
          continue;
        }
        foundNames.push(spec);
        extracted.push(content.slice(bounds.startIdx, bounds.endIdx));
      }

      if (extracted.length === 0) {
        return {
          success: false,
          kind: 'METHOD',
          filePath: resolved.relPath,
          error: `Method(s) not found in ${resolved.relPath}: ${missing.join(', ')}`
        };
      }

      const headerNote = `// [LUNO-EXTRACT: ${foundNames.join(', ')}${missing.length ? (' | not found: ' + missing.join(', ')) : ''}]`;
      const body = `${headerNote}\n${extracted.join('\n\n')}`;
      return {
        success: true,
        kind: 'METHOD',
        filePath: resolved.relPath,
        targetSpec: foundNames.join(', '),
        missing: missing,
        lines: body.split('\n').length,
        formattedText: LunoContextExtractor.wrapContainer(resolved.relPath, body, ` data-method="${foundNames.join(', ')}" data-kind="METHOD"`)
      };
    } catch (err) {
      return { success: false, kind: 'METHOD', filePath: relPath, error: err.message };
    }
  }
  static extractMemberSubset(relPath, mode, rootDir, options = {}) {
    const resolved = LunoContextExtractor.sanitizePath(relPath, rootDir);
    if (!resolved) {
      return { success: false, kind: mode, filePath: relPath, error: `File not found on disk: ${relPath}` };
    }
    try {
      const content = fs.readFileSync(resolved.fullPath, 'utf8');
      const LunoClassPatcher = require('./LunoClassPatcher.js');
      const targetClass = options.targetClass || options.targetSpec || null;
      const excludeSet = LunoContextExtractor.parseExcludeSet(options.exclude);

      let normalizedClasses = [];
      try {
        const ast = LunoClassPatcher.parseAST(content);
        const classNodes = LunoClassPatcher.findClassNodes(ast, targetClass);
        normalizedClasses = classNodes.map(cls => {
          const clsName = cls.name || Array.from(cls.names || [])[0] || 'AnonymousClass';
          const bodyList = (cls.bodyNode && Array.isArray(cls.bodyNode.body)) ? cls.bodyNode.body : [];
          const members = [];
          for (const member of bodyList) {
            if (!member || !member.key) continue;
            let keyName = null;
            if (member.key.type === 'Identifier') keyName = member.key.name;
            else if (member.key.type === 'PrivateIdentifier') keyName = '#' + member.key.name;
            else if (member.key.type === 'Literal') keyName = String(member.key.value);
            if (!keyName) continue;
            let params = '';
            if (member.value && Array.isArray(member.value.params)) {
              params = member.value.params.map(p => {
                if (p.type === 'Identifier') return p.name;
                if (p.type === 'AssignmentPattern' && p.left && p.left.name) return p.left.name + ' = ...';
                if (p.type === 'RestElement' && p.argument && p.argument.name) return '...' + p.argument.name;
                return 'arg';
              }).join(', ');
            }
            members.push({
              keyName,
              isStatic: Boolean(member.static),
              isAsync: Boolean(member.value && member.value.async),
              kind: member.kind || 'method',
              params,
              isProp: member.type === 'PropertyDefinition' || member.type === 'ClassProperty',
              startIdx: member.range ? member.range[0] : 0,
              endIdx: member.range ? member.range[1] : 0
            });
          }
          return { name: clsName, members };
        });
      } catch (astErr) {
        const fallbackClasses = LunoContextExtractor.scanClassesFallback(content);
        normalizedClasses = targetClass
          ? fallbackClasses.filter(c => c.name === targetClass)
          : fallbackClasses;
      }

      if (normalizedClasses.length === 0) {
        return LunoContextExtractor.extractFileContext(relPath, rootDir);
      }

      const blocks = [];
      const keptNames = [];
      const omittedNames = [];

      for (const cls of normalizedClasses) {
        const memberChunks = [];
        for (const member of cls.members) {
          const keyName = member.keyName;
          const isInternal = keyName.startsWith('_') || keyName.startsWith('#');
          const fullName = `${cls.name}.${keyName}`;
          const isExcluded = excludeSet.has(keyName) || excludeSet.has(fullName);

          if (mode === 'SKELETON') {
            if (isExcluded) {
              omittedNames.push(keyName);
              continue;
            }
            const prefix = (member.isStatic ? 'static ' : '') +
              (member.isAsync ? 'async ' : '') +
              (member.kind === 'get' ? 'get ' : (member.kind === 'set' ? 'set ' : ''));
            memberChunks.push(member.isProp ? `  ${prefix}${keyName};` : `  ${prefix}${keyName}(${member.params}) { /* omitted */ }`);
            keptNames.push(keyName);
          } else {
            const wantThis = !isExcluded && ((mode === 'PUBLIC' && !isInternal) || (mode === 'INTERNAL' && isInternal));
            if (wantThis && member.endIdx > member.startIdx) {
              memberChunks.push('  ' + content.slice(member.startIdx, member.endIdx).trim());
              keptNames.push(keyName);
            } else {
              omittedNames.push(keyName);
            }
          }
        }

        const omittedLine = omittedNames.length > 0
          ? `  // ... [omitted (${omittedNames.length}): ${omittedNames.slice(0, 24).join(', ')}${omittedNames.length > 24 ? ', ...' : ''} — pull via luno-request]`
          : '';
        const inner = [omittedLine, ...memberChunks].filter(Boolean).join('\n\n');
        blocks.push(`class ${cls.name} {\n${inner}\n}`);
      }

      const modeTag = mode.toLowerCase();
      const topBanner = `// [LUNO-PARTIAL: ${modeTag} (${keptNames.length} shown, ${omittedNames.length} omitted) — pull remaining via application/luno-request]`;
      const finalBody = `${topBanner}\n${blocks.join('\n\n')}`;

      return {
        success: true,
        kind: mode,
        filePath: resolved.relPath,
        keptCount: keptNames.length,
        omittedCount: omittedNames.length,
        lines: finalBody.split('\n').length,
        formattedText: LunoContextExtractor.wrapContainer(resolved.relPath, finalBody, ` data-kind="${mode}"`)
      };
    } catch (err) {
      return { success: false, kind: mode, filePath: relPath, error: err.message };
    }
  }
  static extractClassSkeleton(relPath, targetClassName, rootDir, excludeSpec = '') {
    return LunoContextExtractor.extractMemberSubset(relPath, 'SKELETON', rootDir, {
      targetClass: targetClassName,
      exclude: excludeSpec
    });
  }

  static extractLineRangeContext(relPath, startLine, endLine, rootDir) {
    const resolved = LunoContextExtractor.sanitizePath(relPath, rootDir);
    if (!resolved) {
      return { success: false, kind: 'LINES', filePath: relPath, error: `File not found on disk: ${relPath}` };
    }
    try {
      const content = fs.readFileSync(resolved.fullPath, 'utf8');
      const allLines = content.split('\n');
      const s = Math.max(1, startLine || 1);
      const e = Math.min(allLines.length, endLine || allLines.length);
      const sliced = allLines.slice(s - 1, e).join('\n');
      const body = `// [LUNO-PARTIAL: lines ${s}-${e} of ${allLines.length} — pull more via luno-request]\n${sliced}`;
      return {
        success: true,
        kind: 'LINES',
        filePath: resolved.relPath,
        range: `L${s}-L${e}`,
        lines: (e - s + 1),
        formattedText: LunoContextExtractor.wrapContainer(resolved.relPath, body, ` data-lines="${s}-${e}" data-kind="LINES"`)
      };
    } catch (err) {
      return { success: false, kind: 'LINES', filePath: relPath, error: err.message };
    }
  }

  static processRequestList(requests = [], rootDir = null) {
    const fulfilled = [];
    const failed = [];
    const textParts = [];
    const filesMeta = [];

    for (const req of (requests || [])) {
      if (!req) continue;
      const kind = String(req.kind || (req.methodSpec || req.targetSpec ? 'METHOD' : (req.lines || req.startLine ? 'LINES' : 'FILE'))).toUpperCase();
      const targetPath = req.filePath || req.path || req.file || '';
      const methodSpec = req.methodSpec || req.targetSpec || '';
      const excludeSpec = req.exclude || '';
      const targetClass = req.targetClass || '';
      let result = null;

      if (!targetPath) {
        result = { success: false, kind, filePath: '', error: 'Missing data-file in luno-request' };
      } else if (kind === 'METHOD' && methodSpec) {
        result = LunoContextExtractor.extractMethodContext(targetPath, methodSpec, rootDir, excludeSpec);
      } else if (kind === 'PUBLIC' || kind === 'INTERNAL') {
        result = LunoContextExtractor.extractMemberSubset(targetPath, kind, rootDir, { targetClass, targetSpec: methodSpec, exclude: excludeSpec });
      } else if (kind === 'SKELETON') {
        result = LunoContextExtractor.extractClassSkeleton(targetPath, targetClass || methodSpec, rootDir, excludeSpec);
      } else if (kind === 'LINES') {
        const range = LunoContextExtractor.parseLineRange(req);
        result = LunoContextExtractor.extractLineRangeContext(targetPath, range.startLine, range.endLine, rootDir);
      } else {
        result = LunoContextExtractor.extractFileContext(targetPath, rootDir);
      }

      if (result && result.success) {
        textParts.push(result.formattedText);
        filesMeta.push({
          filePath: result.filePath,
          kind: result.kind,
          lines: result.lines || 0,
          size: result.formattedText ? result.formattedText.length : 0
        });
        fulfilled.push(result);
      } else {
        failed.push(result || { success: false, kind, filePath: targetPath, error: 'Extraction failed' });
      }
    }

    const bundledText = textParts.length > 0 ? ('```html\n' + textParts.join('\n\n') + '\n```') : '';
    return {
      success: fulfilled.length > 0,
      fulfilled,
      failed,
      files: filesMeta,
      bundledText,
      estTokens: Math.ceil(bundledText.length / 4)
    };
  }

  static scanClassesFallback(content) {
    const classes = [];
    if (!content || typeof content !== 'string') return classes;
    const len = content.length;

    const isRegexPrefix = (prevChar, prevWord) => {
      if (!prevChar) return true;
      if ('(,=:[!&|;{?+-*%^~<>'.indexOf(prevChar) !== -1) return true;
      return ['return', 'case', 'typeof', 'void', 'delete', 'throw', 'yield', 'await', 'in', 'instanceof', 'of', 'new'].indexOf(prevWord) !== -1;
    };

    const skipWsAndComments = (idx) => {
      while (idx < len) {
        const ch = content[idx];
        const nx = content[idx + 1] || '';
        if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') { idx++; continue; }
        if (ch === '/' && nx === '/') {
          const nl = content.indexOf('\n', idx + 2);
          idx = nl === -1 ? len : nl + 1;
          continue;
        }
        if (ch === '/' && nx === '*') {
          const end = content.indexOf('*/', idx + 2);
          idx = end === -1 ? len : end + 2;
          continue;
        }
        break;
      }
      return idx;
    };

    const findMatchingBrace = (openIdx) => {
      let depth = 0;
      let inStr = '';
      let inLine = false;
      let inBlock = false;
      let inRegex = false;
      let inRegexClass = false;
      let lastNonWs = '';
      let lastWord = '';

      for (let i = openIdx; i < len; i++) {
        const ch = content[i];
        const nx = content[i + 1] || '';
        if (inLine) { if (ch === '\n' || ch === '\r') inLine = false; continue; }
        if (inBlock) { if (ch === '*' && nx === '/') { inBlock = false; i++; } continue; }
        if (inStr) {
          if (ch === '\\') { i++; continue; }
          if (ch === inStr) { inStr = ''; lastNonWs = ch; lastWord = ''; }
          continue;
        }
        if (inRegex) {
          if (ch === '\\') { i++; continue; }
          if (ch === '[') inRegexClass = true;
          else if (ch === ']') inRegexClass = false;
          else if (ch === '/' && !inRegexClass) { inRegex = false; lastNonWs = '/'; lastWord = ''; }
          else if (ch === '\n' || ch === '\r') { inRegex = false; inRegexClass = false; }
          continue;
        }

        if (ch === '/' && nx === '/') { inLine = true; i++; continue; }
        if (ch === '/' && nx === '*') { inBlock = true; i++; continue; }
        if (ch === '/' && isRegexPrefix(lastNonWs, lastWord)) { inRegex = true; inRegexClass = false; continue; }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }

        if (ch === '{') { depth++; lastNonWs = '{'; lastWord = ''; continue; }
        if (ch === '}') {
          depth--;
          lastNonWs = '}';
          lastWord = '';
          if (depth === 0) return i;
          continue;
        }

        if (ch !== ' ' && ch !== '\t' && ch !== '\r' && ch !== '\n') {
          lastNonWs = ch;
          if (/[a-zA-Z0-9_$]/.test(ch)) lastWord += ch;
          else lastWord = '';
        } else {
          lastWord = '';
        }
      }
      return -1;
    };

    const clsRe = /\bclass\s+([A-Za-z0-9_$]+)(?:\s+extends\s+[^{]+)?\s*\{/g;
    let m;
    while ((m = clsRe.exec(content)) !== null) {
      const className = m[1];
      const bodyOpen = m.index + m[0].length - 1;
      const bodyClose = findMatchingBrace(bodyOpen);
      if (bodyClose === -1) continue;

      const members = [];
      let pos = bodyOpen + 1;
      while (pos < bodyClose) {
        pos = skipWsAndComments(pos);
        if (pos >= bodyClose) break;
        if (content[pos] === ';') { pos++; continue; }

        const slice = content.slice(pos, Math.min(bodyClose, pos + 260));
        const mHead = slice.match(/^(static\s+)?(async\s+)?(get\s+|set\s+)?(\*\s*)?([A-Za-z0-9_$#]+)\s*\(([^)]*)\)\s*\{/);
        if (mHead) {
          const keyName = mHead[5];
          const bracePos = pos + mHead[0].length - 1;
          const endBrace = findMatchingBrace(bracePos);
          if (endBrace === -1 || endBrace > bodyClose) break;
          members.push({
            keyName,
            isStatic: Boolean(mHead[1]),
            isAsync: Boolean(mHead[2]),
            kind: mHead[3] ? mHead[3].trim() : (keyName === 'constructor' ? 'constructor' : 'method'),
            params: (mHead[6] || '').trim(),
            isProp: false,
            startIdx: pos,
            endIdx: endBrace + 1
          });
          pos = endBrace + 1;
          continue;
        }

        const pHead = slice.match(/^(static\s+)?([A-Za-z0-9_$#]+)\s*=/);
        let scan = pos;
        let d = 0;
        let sChar = '';
        while (scan < bodyClose) {
          const c = content[scan];
          if (sChar) {
            if (c === '\\') { scan += 2; continue; }
            if (c === sChar) sChar = '';
          } else {
            if (c === '"' || c === "'" || c === '`') sChar = c;
            else if (c === '{' || c === '[' || c === '(') d++;
            else if (c === '}' || c === ']' || c === ')') d = Math.max(0, d - 1);
            else if (d === 0 && (c === ';' || c === '\n')) { scan++; break; }
          }
          scan++;
        }
        if (pHead) {
          members.push({
            keyName: pHead[2],
            isStatic: Boolean(pHead[1]),
            isAsync: false,
            kind: 'property',
            params: '',
            isProp: true,
            startIdx: pos,
            endIdx: scan
          });
        }
        pos = Math.max(scan, pos + 1);
      }

      classes.push({ name: className, bodyOpen, bodyClose, members });
      clsRe.lastIndex = bodyClose + 1;
    }

    return classes;
  }
}

globalThis.LunoContextExtractor = LunoContextExtractor;
if (typeof window !== 'undefined') window.LunoContextExtractor = LunoContextExtractor;
if (typeof module !== 'undefined' && module.exports) module.exports = LunoContextExtractor;