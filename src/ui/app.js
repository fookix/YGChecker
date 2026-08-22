/* Оркестрация: загрузка проекта → прогон правил → отчёт + ручной чек-лист. */
(function () {
  'use strict';
  var YG = window.YGChecker;
  var esc = YG.utils.escapeHtml;

  var lastResult = null;
  var lastProjectKey = null;

  function projectKeyOf(project) {
    var parts = project.entries.map(function (e) { return e.path + ':' + (e.size || 0); });
    return YG.utils.hashString(parts.join('|'));
  }

  function loadManualState(key) {
    try {
      return JSON.parse(localStorage.getItem('ygchecker-manual:' + key) || '{}') || {};
    } catch (e) { return {}; }
  }

  function saveManualState(key, state) {
    try { localStorage.setItem('ygchecker-manual:' + key, JSON.stringify(state)); } catch (e) {}
  }

  function renderManualChecklist(key) {
    var box = document.getElementById('manual-checklist');
    var state = loadManualState(key);
    var html = (YG.manualChecklist || []).map(function (item) {
      return '<label class="manual-item"><input type="checkbox" data-id="' + esc(item.id) + '"' +
        (state[item.id] ? ' checked' : '') + '> <span class="icon">⚪</span>' +
        '<span class="txt"><span class="t">' + esc(item.title) + '</span>' +
        (item.hint ? '<span class="h">' + esc(item.hint) + '</span>' : '') +
        ' <a class="ref" href="' + esc(item.docUrl) + '" target="_blank" rel="noopener">п. ' + esc(item.ref) + ' ↗</a></span></label>';
    }).join('');
    box.innerHTML = html;
    box.classList.remove('hidden');

    box.querySelectorAll('input[type="checkbox"]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var st = loadManualState(key);
        st[cb.getAttribute('data-id')] = cb.checked;
        saveManualState(key, st);
        updateManualCounter(st);
        if (lastResult) YG.ui.report.render(lastResult, st);
      });
    });
    updateManualCounter(state);
  }

  function updateManualCounter(state) {
    var done = 0;
    var total = (YG.manualChecklist || []).length;
    Object.keys(state || {}).forEach(function (k) { if (state[k]) done++; });
    var el = document.getElementById('cnt-manual');
    if (el) el.textContent = done + '/' + total;
  }

  function onProject(project) {
    if (!project.entries.length) {
      document.getElementById('dropzone-status').textContent = 'Файлы не найдены — проверь выбор';
      return;
    }
    lastProjectKey = projectKeyOf(project);

    var progress = document.getElementById('progress');
    var info = document.getElementById('project-info');
    progress.classList.remove('hidden');
    info.innerHTML = '<strong>' + esc(project.sourceLabel) + '</strong> — файлов: ' + project.entries.length;

    YG.engine.run(project).then(function (result) {
      lastResult = result;
      progress.classList.add('hidden');
      document.getElementById('results-header').classList.remove('hidden');
      var st = loadManualState(lastProjectKey);
      YG.ui.report.render(result, st);
      renderManualChecklist(lastProjectKey);
      if (result.ctx.engine) {
        info.innerHTML += '<div class="engine-note">Обнаружен движок: <strong>' + esc(result.ctx.engine) +
          '</strong> — точность автопроверки ниже, обязательно прогони черновик с debug-панелью.</div>';
      }
    }, function (err) {
      progress.classList.add('hidden');
      document.getElementById('dropzone-status').textContent = 'Ошибка проверки: ' + (err && err.message || err);
    });
  }

  function initExport() {
    document.getElementById('btn-export').addEventListener('click', function () {
      if (!lastResult) return;
      var md = YG.ui.report.buildMarkdown(lastResult, loadManualState(lastProjectKey));
      YG.ui.report.downloadReport(md, (lastResult.project.sourceLabel || 'game').replace(/\.(zip|html?)$/i, ''));
    });
    document.getElementById('btn-copy').addEventListener('click', function () {
      if (!lastResult) return;
      var md = YG.ui.report.buildMarkdown(lastResult, loadManualState(lastProjectKey));
      var done = function () {
        var b = document.getElementById('btn-copy');
        b.textContent = 'Скопировано ✓';
        setTimeout(function () { b.textContent = 'Скопировать отчёт'; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(md).then(done, function () { fallbackCopy(md, done); });
      } else fallbackCopy(md, done);
    });
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    done();
  }

  document.addEventListener('DOMContentLoaded', function () {
    YG.ui.dropzone.init(onProject);
    initExport();
    var el = document.getElementById('verified-at');
    if (el) el.textContent = YG.verifiedAt;
    var cnt = document.getElementById('cnt-rules');
    if (cnt) cnt.textContent = YG.rules.length;
  });

  // Точка входа для тестов/автоматизации: прогнать zip-файл программно.
  YG.runFromZipFile = function (fileLike) { return YG.sources.fromZipFile(fileLike).then(onProject); };
})();
