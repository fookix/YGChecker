/* П. 4.1 (ч.): полноэкранная реклама через SDK — наличие вызова. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'fullscreen-ads',
    title: 'Полноэкранная реклама: showFullscreenAdv()',
    plain: 'Обычная полноэкранная реклама между уровнями или на экранах меню. Если не используешь — это нормально, пункт просто информационный.',
    category: 'AUTO',
    section: '4',
    requirementRef: '4.1',
    docUrl: YGChecker.utils.docs.sdkAdv,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(/showFullscreenAdv\s*\(/g);
      if (matches.length) {
        return {
          status: 'pass',
          summary: 'Вызовы найдены (' + matches.length + ')',
          details: 'Реклама показывается только через SDK — верно. Пауза при показе — см. отдельное правило 4.7.',
          matches: matches
        };
      }
      return {
        status: 'info',
        summary: 'Не используется',
        details: 'Если полноэкранная реклама не планируется — это допустимо (монетизация любым способом или отказ, см. п. 1.12).'
      };
    }
  });
})();
