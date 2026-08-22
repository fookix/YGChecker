/* П. 1.19.4 + 1.3: события game_api_pause / game_api_resume и пауза
 * звука/геймплея при потере фокуса. Строковые литералы событий
 * не минифицируются. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'pause-resume-events',
    title: 'Обработка game_api_pause / game_api_resume (пауза при потере фокуса)',
    plain: 'Если игрок свернул вкладку или переключился на другое окно — звук и игра должны замолчать и замирать, а при возврате продолжаться. Звук, играющий в закрытой вкладке, — одна из частых причин отказа.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.19.4',
    docUrl: YGChecker.utils.docs.sdkEvents,
    check: async function (ctx) {
      var pause = await ctx.scanner.scan(/['"]game_api_pause['"]/g);
      var resume = await ctx.scanner.scan(/['"]game_api_resume['"]/g);
      var onCalls = await ctx.scanner.scan(/\.on\s*\(\s*['"]game_api_(pause|resume)['"]/g);
      var fallbackSignals = await ctx.scanner.scan(
        /(visibilitychange|window\.onblur|document\.hidden)/g, { maxPerFile: 2, maxTotal: 6 }
      );

      if (pause.length && resume.length && onCalls.length) {
        return {
          status: 'pass',
          summary: 'Подписки на оба события найдены',
          details: 'В обработчике pause останавливай звук и геймплей, в resume — восстанавливай. ' +
            'Учти: если перед этим вызван GameplayAPI.stop(), событие game_api_resume НЕ вызовет start() автоматически.',
          matches: onCalls
        };
      }
      if (pause.length || resume.length) {
        return {
          status: 'warn',
          summary: 'Найдено не всё: pause — ' + pause.length + ', resume — ' + resume.length + ', подписки ysdk.on() — ' + onCalls.length,
          details: 'События должны обрабатываться парой через ysdk.on() / ysdk.off().',
          matches: pause.concat(resume)
        };
      }
      return {
        status: 'warn',
        summary: 'События паузы SDK не найдены',
        details: (fallbackSignals.length
          ? 'Найдены альтернативные сигналы (visibilitychange/blur), но Яндекс ожидает обработку game_api_pause/game_api_resume. '
          : 'Звук и геймплей должны останавливаться при потере фокуса вкладки (п. 1.3). ') +
          'Подпишись: ysdk.on(\'game_api_pause\', cb).',
        matches: fallbackSignals
      };
    }
  });
})();
