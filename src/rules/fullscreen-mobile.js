/* П. 1.6.1.1: полноэкранный режим на мобильных устройствах. Эвристика. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'fullscreen-mobile',
    title: 'Полноэкранный режим на мобильных',
    plain: 'На телефоне игра должна занимать весь экран — без адресной строки и рамок. Обычно вход происходит по тапу на кнопку «Играть» (браузер разрешает полноэкран только по действию игрока).',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.6.1.1',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var api = await ctx.scanner.scan(
        /(requestFullscreen|webkitRequestFullscreen|fullscreenElement)/g,
        { maxPerFile: 3, maxTotal: 12 }
      );
      var viewport = await ctx.scanner.scan(
        /user-scalable\s*=\s*["']?no/i,
        { exts: ['html', 'htm'], maxPerFile: 2, maxTotal: 6 }
      );

      if (api.length) {
        return {
          status: 'pass',
          summary: 'Используется Fullscreen API',
          details: 'Убедись, что вход в полноэкранный режим происходит по действию пользователя (тап по кнопке), а не автоматически.',
          matches: api
        };
      }
      if (viewport.length) {
        return {
          status: 'warn',
          summary: 'Fullscreen API не найден, но viewport блокирует масштабирование',
          details: 'Проверь на реальном мобильном устройстве, что игра занимает весь экран и не скроллится.',
          matches: viewport
        };
      }
      return {
        status: 'warn',
        summary: 'Признаков полноэкранного режима не найдено',
        details: 'На мобильных игра должна разворачиваться на весь экран по тапу пользователя. Проверь вручную.'
      };
    }
  });
})();
