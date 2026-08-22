/* Отрисовка отчёта и экспорт в Markdown. */
(function () {
  'use strict';
  var YG = window.YGChecker;
  var esc = YG.utils.escapeHtml;

  var ICONS = { pass: '✅', fail: '❌', warn: '🟡', info: 'ℹ️', manual: '⚪' };
  var SECTION_TITLES = {
    'meta': 'Служебная информация',
    '1': 'Раздел 1. Технические требования',
    '2': 'Раздел 2. Локализация и язык',
    '4': 'Раздел 4. Реклама'
  };

  /* Подсветка главного в сводке: числа — «маркером», имена в кавычках — кодом.
     Работает по esc()-строке, поэтому кавычка там — &quot;. */
  function highlightSummary(safe) {
    return safe
      .replace(/&quot;([^&]{1,80})&quot;/g, '<code>$1</code>')
      .replace(/\d+(?:[.,]\d+)*/g, '<span class="hl-num">$&</span>');
  }

  function ruleRow(r) {
    var details = [];
    // Сначала — результат (что нашлось), объяснения ниже.
    if (r.summary) details.push('<p class="r-summary">' + highlightSummary(esc(r.summary)) + '</p>');
    if (r.rule.plain) {
      details.push('<p class="r-plain"><span class="lvl-tag lvl-plain">простыми словами</span>' + esc(r.rule.plain) + '</p>');
    }
    if (r.details) details.push('<p class="r-details"><span class="lvl-tag lvl-tech">технически</span>' + esc(r.details) + '</p>');
    if (r.matches && r.matches.length) {
      var items = r.matches.slice(0, 10).map(function (m) {
        var where = m.path + (m.line ? ':' + m.line : '');
        return '<div class="match"><code>' + esc(where) + '</code>' +
          (m.snippet ? '<span class="snippet">' + esc(m.snippet) + '</span>' : '') + '</div>';
      }).join('');
      var more = r.matches.length > 10 ? '<p class="more">…и ещё ' + (r.matches.length - 10) + '</p>' : '';
      details.push('<div class="matches">' + items + more + '</div>');
    }
    var ref = r.rule.requirementRef;
    var refHtml = ref && ref !== '—'
      ? ' <a class="ref" href="' + esc(r.rule.docUrl || YG.utils.docs.requirements) + '" target="_blank" rel="noopener">п. ' + esc(ref) + ' ↗</a>'
      : '';
    return '<details class="rule ' + r.status + '" data-rule="' + esc(r.rule.id) + '">' +
      '<summary><span class="icon">' + ICONS[r.status] + '</span>' +
      '<span class="title">' + esc(r.rule.title) + '</span>' + refHtml +
      '<span class="cat">' + esc(r.rule.category) + '</span></summary>' +
      '<div class="body">' + details.join('') + '</div></details>';
  }

  function render(result, manualState) {
    var out = document.getElementById('results');
    var groups = {};
    result.results.forEach(function (r) {
      var s = r.rule.section || '1';
      (groups[s] = groups[s] || []).push(r);
    });
    var html = '';
    Object.keys(groups).sort().forEach(function (s) {
      // Внутри раздела — по номеру пункта, как в официальных требованиях.
      groups[s].sort(function (a, b) {
        var c = YG.utils.refCompare(a.rule.requirementRef, b.rule.requirementRef);
        return c !== 0 ? c : (a.rule.id < b.rule.id ? -1 : 1);
      });
      html += '<section class="group"><h3>' + esc(SECTION_TITLES[s] || ('Раздел ' + s)) + '</h3>';
      html += groups[s].map(ruleRow).join('');
      html += '</section>';
    });
    out.innerHTML = html;

    // Счётчики
    var manualDone = 0;
    var manualTotal = (YG.manualChecklist || []).length;
    Object.keys(manualState || {}).forEach(function (k) { if (manualState[k]) manualDone++; });
    document.getElementById('cnt-total').textContent = result.results.length;
    document.getElementById('cnt-pass').textContent = result.counts.pass;
    document.getElementById('cnt-fail').textContent = result.counts.fail;
    document.getElementById('cnt-warn').textContent = result.counts.warn;
    document.getElementById('cnt-manual').textContent = manualDone + '/' + manualTotal;
    document.getElementById('counters').classList.remove('hidden');
    document.getElementById('export-buttons').classList.remove('hidden');
  }

  function buildMarkdown(result, manualState) {
    var lines = [];
    var d = new Date();
    lines.push('# Отчёт YGChecker');
    lines.push('');
    lines.push('Проект: **' + result.project.sourceLabel + '**');
    lines.push('Дата: ' + d.toLocaleString('ru-RU'));
    lines.push('Файлов: ' + result.project.entries.length + '; распакованный размер: ' +
      YG.utils.fmtBytes(result.ctx.totalBytes));
    if (result.ctx.engine) lines.push('Движок: ' + result.ctx.engine + ' (точность автопроверки ниже)');
    lines.push('');
    lines.push('## Автоматические проверки');
    result.results.forEach(function (r) {
      var mark = { pass: '✅ PASS', fail: '❌ FAIL', warn: '🟡 WARN', info: 'ℹ️ INFO' }[r.status] || r.status;
      lines.push('- **' + mark + '** — ' + r.rule.title +
        (r.rule.requirementRef !== '—' ? ' (п. ' + r.rule.requirementRef + ')' : '') +
        (r.summary ? ': ' + r.summary : ''));
      if (r.rule.plain) lines.push('  - Простыми словами: ' + r.rule.plain);
      if (r.matches && r.matches.length) {
        r.matches.slice(0, 5).forEach(function (m) {
          lines.push('  - `' + m.path + (m.line ? ':' + m.line : '') + '`' + (m.snippet ? ' — ' + m.snippet : ''));
        });
      }
    });
    lines.push('');
    lines.push('## Ручная проверка');
    (YG.manualChecklist || []).forEach(function (item) {
      var done = manualState && manualState[item.id];
      lines.push('- [' + (done ? 'x' : ' ') + '] ' + item.title + ' (п. ' + item.ref + ')');
    });
    lines.push('');
    lines.push('## Про модерацию');
    lines.push('- Проверка занимает 3–5 рабочих дней (контентная — 1–2 дня).');
    lines.push('- Кулдаун после отклонения удваивается каждый раз: 1 день → 2 → 4 → 8 → максимум 16 дней.');
    lines.push('- Не согласны с решением — кнопка обращения в карточке черновика игры в Консоли разработчика.');
    lines.push('');
    lines.push('---');
    lines.push('Отчёт сгенерирован неофициальным инструментом YGChecker (сверка требований: ' +
      YG.verifiedAt + '). Финальное решение принимает модерация Яндекс.Игр.');
    var soc = YG.social || {};
    if (soc.repo || soc.channel) {
      lines.push('');
      var tail = ['Инструмент бесплатный и работает локально в браузере.'];
      if (soc.repo) tail.push('Открытый код: ' + soc.repo);
      if (soc.channel) tail.push('Обновления и разборы модерации: ' + soc.channel);
      lines.push(tail.join(' · '));
    }
    return lines.join('\n');
  }

  function downloadReport(md, name) {
    var blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (name || 'report') + '-ygchecker.md';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  YG.ui = YG.ui || {};
  YG.ui.report = { render: render, buildMarkdown: buildMarkdown, downloadReport: downloadReport };
})();
