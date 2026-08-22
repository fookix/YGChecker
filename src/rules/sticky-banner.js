/* П. 4.1 (ч.): стики-баннер через SDK. Точные имена методов сверены
 * с документацией 2026-08-22: getBannerAdvStatus, showBannerAdv, hideBannerAdv. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'sticky-banner',
    title: 'Стики-баннер: getBannerAdvStatus() / showBannerAdv() / hideBannerAdv()',
    plain: 'Небольшая полоска рекламы внизу экрана. Показывается автоматически, а методами SDK её можно прятать (например, во время кат-сцены) и возвращать. Если методами не пользуешься — не ошибка.',
    category: 'AUTO',
    section: '4',
    requirementRef: '4.1',
    docUrl: YGChecker.utils.docs.sdkAdv,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(/(getBannerAdvStatus|showBannerAdv|hideBannerAdv)\s*\(/g);
      if (matches.length) {
        return {
          status: 'pass',
          summary: 'Вызовы найдены (' + matches.length + ')',
          details: 'Для управления баннером через API должна быть включена опция в Консоли разработчика (вкладка «Реклама»).',
          matches: matches
        };
      }
      return {
        status: 'info',
        summary: 'Не используется',
        details: 'Стики-баннер показывается по умолчанию; методами SDK его можно скрывать/показывать. Отсутствие вызовов — не ошибка.'
      };
    }
  });
})();
