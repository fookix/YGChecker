/* П. 1.12: подключена монетизация (реклама или инапы) — либо прописан отказ.
 * Отсутствие вызовов НЕ ошибка: отказ от монетизации указывается в черновике. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'monetization',
    title: 'Подключена монетизация (реклама или инап-покупки)',
    plain: 'У игры должен быть способ зарабатывать — реклама или покупки — либо официально оформленный отказ (комментарий в черновике Консоли). Если ни того ни другого — модерация вернёт игру.',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.12',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var adv = await ctx.scanner.scan(
        /(showFullscreenAdv|showRewardedVideo|getBannerAdvStatus|showBannerAdv|hideBannerAdv)\s*\(/g,
        { maxPerFile: 3, maxTotal: 10 }
      );
      var pay = await ctx.scanner.scan(/(getPayments\s*\(|\.payments\s*\.)/g, { maxPerFile: 3, maxTotal: 10 });

      if (adv.length || pay.length) {
        return {
          status: 'pass',
          summary: 'Монетизация найдена: ' + (adv.length ? 'реклама ' : '') + (pay.length ? 'покупки' : ''),
          matches: adv.concat(pay)
        };
      }
      return {
        status: 'warn',
        summary: 'Вызовов монетизации не найдено',
        details: 'Если вы сознательно отказались от монетизации — отказ должен быть прописан в черновике игры ' +
          'в Консоли разработчика (комментарий для модерации). Иначе модерация вернёт игру.'
      };
    }
  });
})();
