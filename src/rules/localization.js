/* П. 2.10 / 2.14 (эвристика): локализация и автоопределение языка. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'localization',
    title: 'Локализация и язык интерфейса (i18n SDK / файлы локалей)',
    plain: 'Если игра на нескольких языках — язык должен определяться сам, по настройкам игрока (Яндекс подсказывает его через SDK). Одноязычная игра — тоже нормально, просто укажи язык в Консоли.',
    category: 'HEURISTIC',
    section: '2',
    requirementRef: '2.10',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var i18nApi = await ctx.scanner.scan(
        /environment\s*\.\s*i18n\s*\.\s*lang|i18n\s*\.\s*lang|\.getLang\s*\(|ysdk\.environment\.i18n/g,
        { maxPerFile: 3, maxTotal: 12 }
      );
      var localeFiles = ctx.files.filter(function (e) {
        return /(^|\/)(locales?|lang(s|uages)?)\//i.test(e.path) || /(^|\/)(ru|en|tr|de|es|fr)\.(json|js)$/i.test(e.path);
      }).map(function (e) { return { path: e.path, line: 0, snippet: 'файл локализации' }; });

      if (i18nApi.length) {
        return {
          status: 'pass',
          summary: 'Используется определение языка SDK (i18n)',
          details: 'Проверь вручную: язык определяется автоматически, переключение работает (п. 2.10, 2.14).',
          matches: i18nApi
        };
      }
      if (localeFiles.length) {
        return {
          status: 'warn',
          summary: 'Файлы локализации есть (' + localeFiles.length + '), но автоопределение языка через SDK не найдено',
          details: 'Язык рекомендуется определять через ysdk.environment.i18n.lang.',
          matches: localeFiles.slice(0, 8)
        };
      }
      return {
        status: 'warn',
        summary: 'Признаков локализации не найдено',
        details: 'Если игра одноязычная — это допустимо (укажи язык в Консоли). Иначе используй ysdk.environment.i18n.lang.'
      };
    }
  });
})();
