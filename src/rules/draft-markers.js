/* П. 1.15 (эвристика): игра завершена — ищем маркеры черновика
 * (TODO, coming soon, заглушки…). Сторонние библиотеки исключаются.
 * Находки — повод проверить вручную, НЕ вердикт «игра не готова». */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'draft-markers',
    title: 'Нет маркеров черновика (TODO / coming soon / заглушки)',
    plain: 'Поиск следов незавершённой работы: заметки TODO, «скоро будет», «заглушка», пустые экраны. Найденное — не приговор (TODO бывает и в готовых играх), но проверь эти места руками: недоделанные игры модерация не пропускает.',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.15',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(
        /\b(TODO|FIXME|HACK|WIP)\b|coming\s+soon|placeholder|lorem\s+ipsum|not\s+implemented|заглушк|тестов[а-я]*\s+верси|скоро\s+будет|недоступно\s+в\s+демо/gi,
        // .map (sourcemap) исключён: его sourcesContent содержит исходники
        // сторонних библиотек и даёт ложные TODO/FIXME из чужого кода.
        { excludeVendor: true, maxPerFile: 3, maxTotal: 25, exts: ['js', 'mjs', 'cjs', 'html', 'htm', 'css', 'json', 'txt', 'xml', 'svg'] }
      );
      if (matches.length) {
        return {
          status: 'warn',
          summary: 'Подозрительные строки найдены (' + matches.length + ') — проверь вручную',
          details: 'Это не приговор: TODO бывает и в легитимном коде. Но модерация не пропустит незавершённую игру (п. 1.15).',
          matches: matches
        };
      }
      return { status: 'pass', summary: 'Маркеры черновика не найдены' };
    }
  });
})();
