/* П. 1.6.1.8 / 1.6.2.7: лонгтап и выделение текста не срабатывают.
 * Ищем user-select: none / -webkit-touch-callout: none / файл-фикс вроде
 * FixLongTap.css (так делает референсный инструмент). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'longtap-fix',
    title: 'Лонгтап и выделение текста не срабатывают (user-select: none)',
    plain: 'Долгое нажатие пальцем по экрану не должно выделять текст и открывать системное меню «Копировать/Поделиться». Лечится CSS: html, body { user-select: none; -webkit-touch-callout: none; }',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.6.1.8',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var userSelect = await ctx.scanner.scan(
        /[-a-z]*user-select\s*:\s*none/gi,
        { exts: ['css', 'html', 'htm'], maxPerFile: 4, maxTotal: 20 }
      );
      var callout = await ctx.scanner.scan(
        /-webkit-touch-callout\s*:\s*none/gi,
        { exts: ['css', 'html', 'htm'], maxPerFile: 3, maxTotal: 12 }
      );
      var fixFile = ctx.files.filter(function (e) { return /fixlongtap/i.test(e.path); })
        .map(function (e) { return { path: e.path, line: 0, snippet: 'файл-фикс лонгтапа' }; });

      var found = userSelect.length + callout.length + fixFile.length;
      if (found) {
        var parts = [];
        if (userSelect.length) parts.push('user-select: none (' + userSelect.length + ')');
        if (callout.length) parts.push('-webkit-touch-callout: none (' + callout.length + ')');
        if (fixFile.length) parts.push('FixLongTap-файл');
        return {
          status: 'pass',
          summary: 'Защита найдена: ' + parts.join(', '),
          matches: userSelect.concat(callout, fixFile).slice(0, 10)
        };
      }
      return {
        status: 'warn',
        summary: 'CSS-защита от лонгтапа/выделения не найдена',
        details: 'Проверь на мобильном: долгое нажатие не должно выделять текст/вызывать системное меню. ' +
          'Фикс: html, body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }'
      };
    }
  });
})();
