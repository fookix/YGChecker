/* П. 1.1 (детально): вызывается YaGames.init().
 * Глобальный объект YaGames не переименовывается минификаторами
 * (проверено на terser/esbuild). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'yagames-init',
    title: 'Вызывается YaGames.init()',
    plain: 'Библиотеку мало подключить — её нужно «включить» командой YaGames.init(). Обычно это одна строчка в начале игры. Без неё кнопки рекламы и сохранения просто не появятся.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.1',
    docUrl: YGChecker.utils.docs.sdkAbout,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(/YaGames\s*\.\s*init\s*\(/g);
      if (matches.length) {
        return {
          status: 'pass',
          summary: 'Инициализация SDK найдена (' + matches.length + ' вызов(ов))',
          matches: matches
        };
      }
      return {
        status: 'fail',
        summary: 'Вызов YaGames.init() не найден',
        details: 'Без инициализации SDK игра не пройдёт модерацию. Пример: const ysdk = await YaGames.init();'
      };
    }
  });
})();
