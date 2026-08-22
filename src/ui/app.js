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

  function onProject(project, opts) {
    if (!project.entries.length) {
      document.getElementById('dropzone-status').textContent = 'Файлы не найдены — проверь выбор';
      return;
    }
    lastProjectKey = projectKeyOf(project);

    var progress = document.getElementById('progress');
    var info = document.getElementById('project-info');
    progress.classList.remove('hidden');
    info.innerHTML = '<strong>' + esc(project.sourceLabel) + '</strong> — файлов: ' + project.entries.length;

    return YG.engine.run(project).then(function (result) {
      lastResult = result;
      progress.classList.add('hidden');
      document.getElementById('results-header').classList.remove('hidden');
      var st = loadManualState(lastProjectKey);
      YG.ui.report.render(result, st);
      renderManualChecklist(lastProjectKey);
      updateCelebrate(result);
      if (result.ctx.engine) {
        info.innerHTML += '<div class="engine-note">Обнаружен движок: <strong>' + esc(result.ctx.engine) +
          '</strong> — точность автопроверки ниже, обязательно прогони черновик с debug-панелью.</div>';
      }
      if (opts && opts.scroll) {
        var head = document.getElementById('results-header');
        if (head && head.scrollIntoView) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, function (err) {
      progress.classList.add('hidden');
      document.getElementById('dropzone-status').textContent = 'Ошибка проверки: ' + (err && err.message || err);
    });
  }

  /* Праздник при готовом к отправке прогоне: критичных проблем нет. Warn — «глянь сам»,
     не блокер, поэтому в подписи честно напоминаем про жёлтые пункты. */
  function updateCelebrate(result) {
    var box = document.getElementById('celebrate');
    if (!box) return;
    var clean = result.counts.fail === 0;
    box.classList.toggle('hidden', !clean);
    var title = box.querySelector('.celebrate-title');
    if (title) {
      title.textContent = result.counts.warn > 0
        ? 'Критичных проблем нет ❄️'
        : 'Всё чисто с первого прогона ❄️';
    }
    var sub = box.querySelector('.celebrate-sub');
    if (sub) {
      sub.textContent = result.counts.warn > 0
        ? 'Критичных проблем нет — можно отправлять. Жёлтых пунктов: ' + result.counts.warn +
          ' — перед отправкой глянь их сам.'
        : 'Технические требования Яндекс.Игр соблюдены. Можно отправлять на модерацию.';
    }
  }

  /* Текст для репоста: короткий, без спама, со ссылкой на чекер (если он открыт по http). */
  function shareText() {
    var c = lastResult ? lastResult.counts : null;
    var url = /^https?:/.test(location.protocol) ? location.href.split('#')[0] : '';
    var link = url ? ' ' + url : '';
    if (c && c.fail === 0 && c.warn === 0) {
      return 'прогнал игру через бесплатный чекер перед модерацией яндекс.игр — всё чисто с первого раза' + link;
    }
    if (c && c.fail === 0) {
      return 'бесплатный чекер перед модерацией яндекс.игр: критичных проблем нет, можно отправлять' + link;
    }
    if (c && c.fail > 0) {
      return 'чекер нашёл ' + c.fail + ' ' + plural(c.fail, 'место', 'места', 'мест') +
        ', за которые яндекс завернёт игру. бесплатно и локально в браузере' + link;
    }
    return 'бесплатный чекер игр перед модерацией яндекс.игр: кидаешь зип — показывает что чинить' + link;
  }

  function plural(n, one, few, many) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  function share() {
    var text = shareText();
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () {});
      return;
    }
    var url = /^https?:/.test(location.protocol) ? location.href.split('#')[0] : '';
    window.open('https://t.me/share/url' + (url ? '?url=' + encodeURIComponent(url) + '&' : '?') +
      'text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  /* Сброс к стартовому экрану — проверить следующую игру без перезагрузки страницы. */
  function resetAll() {
    lastResult = null;
    lastProjectKey = null;
    ['results', 'manual-checklist'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.innerHTML = ''; el.classList.add('hidden'); }
    });
    ['counters', 'export-buttons', 'celebrate', 'progress'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });
    document.getElementById('results-header').classList.add('hidden');
    document.getElementById('project-info').innerHTML = '';
    document.getElementById('dropzone-status').textContent = '';
    var dz = document.getElementById('dropzone');
    if (dz && dz.scrollIntoView) dz.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    YG.ui.dropzone.init(function (project) { onProject(project, { scroll: true }); });
    initExport();
    var el = document.getElementById('verified-at');
    if (el) el.textContent = YG.verifiedAt;
    var cnt = document.getElementById('cnt-rules');
    if (cnt) cnt.textContent = YG.rules.length;

    // Ссылки на канал — из одной точки (src/core/namespace.js → social).
    var soc = YG.social || {};
    ['channel-chip', 'celebrate-channel', 'credit-name'].forEach(function (id) {
      var a = document.getElementById(id);
      if (a && soc.channel) a.href = soc.channel;
    });

    ['btn-share', 'btn-share-clean'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener('click', function () {
        if (!lastResult) return;
        share();
      });
    });
    var rst = document.getElementById('btn-reset');
    if (rst) rst.addEventListener('click', resetAll);
  });

  // Точка входа для тестов/автоматизации: прогнать zip-файл программно.
  YG.runFromZipFile = function (fileLike) { return YG.sources.fromZipFile(fileLike).then(function (p) { return onProject(p); }); };
})();
