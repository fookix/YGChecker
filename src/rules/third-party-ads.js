/* П. 4.1: реклама ТОЛЬКО через SDK Яндекс.Игр — признаки сторонних
 * рекламных систем являются нарушением. Сторонние библиотеки исключаются. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'third-party-ads',
    title: 'Нет сторонних рекламных SDK (AdSense, Unity Ads, AdMob и т.п.)',
    plain: 'Чужая реклама (Google, Unity Ads и подобные) в играх Яндекса запрещена — только их собственная через SDK. Если нашёл такое у себя — убери, иначе гарантированный отказ.',
    category: 'AUTO',
    section: '4',
    requirementRef: '4.1',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(
        /(adsbygoogle|googlesyndication|doubleclick|admob|unityads|applovin|ironsource|adcolony|vungle|chartboost|criteo|taboola|outbrain)/gi,
        // Без .map: sourcemap несёт исходники сторонних библиотек — ложные срабатывания.
        { excludeVendor: true, maxPerFile: 4, maxTotal: 30, exts: ['js', 'mjs', 'cjs', 'html', 'htm', 'json'] }
      );
      if (matches.length) {
        return {
          status: 'fail',
          summary: 'Найдены признаки сторонней рекламы (' + matches.length + ')',
          details: 'Вся реклама — только через SDK Яндекс.Игр (п. 4.1). Сторонние рекламные системы запрещены.',
          matches: matches
        };
      }
      return {
        status: 'pass',
        summary: 'Признаков сторонних рекламных SDK не найдено'
      };
    }
  });
})();
