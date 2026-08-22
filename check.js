/*
 * CLI-прогон YGChecker: node check.js <путь к .zip или папке билда>
 * Фаза 3 (lite) мастер-плана: те же правила, что и в браузере, без DOM.
 * Выходной код 1 — если есть проваленные (fail) проверки.
 */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = global;
const ROOT = __dirname;
global.JSZip = require(path.join(ROOT, 'vendor', 'jszip.min.js'));
[
  'src/core/namespace.js',
  'src/core/file-source.js',
  'src/core/scanner.js',
  'src/core/engine.js',
  'src/core/manual-checklist.js'
].forEach(f => require(path.join(ROOT, f)));
fs.readdirSync(path.join(ROOT, 'src', 'rules')).sort()
  .filter(f => f.endsWith('.js'))
  .forEach(f => require(path.join(ROOT, 'src', 'rules', f)));

const target = process.argv[2];
if (!target) {
  console.error('Использование: node check.js <путь к .zip архиву или папке билда>');
  process.exit(2);
}
const abs = path.resolve(target);
if (!fs.existsSync(abs)) {
  console.error('Не найдено: ' + abs);
  process.exit(2);
}

function entriesFromZip(p) {
  return fs.promises.readFile(p)
    .then(buf => JSZip.loadAsync(buf))
    .then(zip => {
      const entries = [];
      zip.forEach((rel, e) => {
        if (e.dir) return;
        const mp = rel.replace(/^\//, '');
        if (!mp || mp.endsWith('/')) return;
        const meta = e._data;
        const size = (meta && typeof meta.uncompressedSize === 'number') ? meta.uncompressedSize : null;
        let cached = null;
        entries.push({
          path: mp,
          size,
          getBytes() { cached = cached || e.async('uint8array'); return cached; },
          getText() { return this.getBytes().then(b => new TextDecoder('utf-8').decode(b)); }
        });
      });
      return { entries, sourceLabel: path.basename(p), kind: 'zip' };
    });
}

function entriesFromFolder(p) {
  const out = [];
  (function walk(dir, base) {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = base ? base + '/' + name : name;
      const st = fs.statSync(full);
      if (st.isDirectory()) walk(full, rel);
      else {
        let cached = null;
        out.push({
          path: rel.split(path.sep).join('/'),
          size: st.size,
          getBytes() { cached = cached || fs.promises.readFile(full).then(b => new Uint8Array(b)); return cached; },
          getText() { return this.getBytes().then(b => new TextDecoder('utf-8').decode(b)); }
        });
      }
    }
  })(p, '');
  return Promise.resolve({ entries: out, sourceLabel: path.basename(p), kind: 'folder' });
}

const ICONS = { pass: '✅', fail: '❌', warn: '🟡', info: 'ℹ️' };
const SECTION_TITLES = {
  meta: 'Служебная информация',
  '1': 'Раздел 1. Технические требования',
  '2': 'Раздел 2. Локализация и язык',
  '4': 'Раздел 4. Реклама'
};

const load = /\.zip$/i.test(abs) ? entriesFromZip(abs) : entriesFromFolder(abs);

load.then(project => {
  if (!project.entries.length) {
    console.error('В проекте нет файлов.');
    process.exit(2);
  }
  process.stderr.write('Проверяю: ' + project.entries.length + ' файлов…\n');
  return YGChecker.engine.run(project);
}).then(result => {
  console.log('\nYGChecker — ' + result.project.sourceLabel +
    ' | файлов: ' + result.project.entries.length +
    ' | распакованно: ' + YGChecker.utils.fmtBytes(result.ctx.totalBytes) +
    (result.ctx.engine ? ' | движок: ' + result.ctx.engine : ''));
  console.log('='.repeat(72));

  const groups = {};
  result.results.forEach(r => {
    const s = r.rule.section || '1';
    (groups[s] = groups[s] || []).push(r);
  });
  Object.keys(groups).sort().forEach(s => {
    console.log('\n' + (SECTION_TITLES[s] || 'Раздел ' + s));
    // Внутри раздела — по номеру пункта, как в официальных требованиях.
    groups[s].sort((a, b) => {
      const c = YGChecker.utils.refCompare(a.rule.requirementRef, b.rule.requirementRef);
      return c !== 0 ? c : (a.rule.id < b.rule.id ? -1 : 1);
    });
    groups[s].forEach(r => {
      const ref = r.rule.requirementRef !== '—' ? ' (п. ' + r.rule.requirementRef + ')' : '';
      console.log(ICONS[r.status] + ' ' + r.rule.title + ref);
      if (r.summary) console.log('    ' + r.summary);
      if (r.matches && r.matches.length) {
        r.matches.slice(0, 5).forEach(m => {
          console.log('      ' + m.path + (m.line ? ':' + m.line : '') + (m.snippet ? '  —  ' + m.snippet.slice(0, 100) : ''));
        });
        if (r.matches.length > 5) console.log('      …и ещё ' + (r.matches.length - 5));
      }
    });
  });

  console.log('\n' + '='.repeat(72));
  console.log(('Проверено: ' + result.results.length +
    ' | ✅ Готово: ' + result.counts.pass +
    ' | ❌ Чинить: ' + result.counts.fail +
    ' | 🟡 Проверить: ' + result.counts.warn +
    ' | ⚪ Вручную: ' + YGChecker.manualChecklist.length).trim());
  console.log('\nРучная проверка (не автоматизируется):');
  YGChecker.manualChecklist.forEach(m => console.log('  ⚪ [' + m.ref + '] ' + m.title));
  console.log('\nМодерация: 3–5 раб. дней; кулдаун после отклонения ×2 (до 16 дней);' +
    '\nспор — кнопка в карточке черновика в Консоли разработчика.');
  console.log('Неофициальный инструмент, сверен с требованиями от ' + YGChecker.verifiedAt +
    '. Финальное решение принимает модерация.');

  process.exit(result.counts.fail > 0 ? 1 : 0);
}).catch(e => { console.error(e); process.exit(2); });
