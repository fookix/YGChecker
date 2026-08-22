/* П. 1.19.2: вызывается ysdk.features.LoadingAPI.ready() — сигнал «игра загружена».
 * Имя свойства LoadingAPI.ready не минифицируется (внешний SDK). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'loadingapi-ready',
    title: 'LoadingAPI.ready() (сигнал «игра загружена»)',
    plain: 'Игра должна сообщить платформе «я загрузилась, можно показывать игроку». Пока этого не сделано, игрок видит пустой экран, а Яндекс считает игру сломанной. Вызывается один раз, когда пропал экран загрузки.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.19.2',
    docUrl: YGChecker.utils.docs.sdkGameEvents,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(/LoadingAPI\s*\??\s*\.\s*ready\s*\(/g);
      if (matches.length) {
        return {
          status: 'pass',
          summary: 'Вызов найден (' + matches.length + ')',
          details: 'Убедись, что ready() вызывается когда игра ДЕЙСТВИТЕЛЬНО готова: ' +
            'нет экранов загрузки, все элементы доступны игроку (см. п. 1.19.2).',
          matches: matches
        };
      }
      return {
        status: 'fail',
        summary: 'Вызов LoadingAPI.ready() не найден',
        details: 'Обязательный метод. Пример: ysdk.features.LoadingAPI?.ready(); — вызвать, ' +
          'когда загружены все ресурсы и убран экран загрузки.'
      };
    }
  });
})();
