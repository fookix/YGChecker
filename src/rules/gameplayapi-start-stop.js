/* П. 1.19.3: методы GameplayAPI.start()/stop() соответствуют разметке геймплея.
 * Автоматически проверяется НАЛИЧИЕ обоих вызовов; корректность моментов
 * вызова — только вручную (или в Фазе 4 через live-прогон). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'gameplayapi-start-stop',
    title: 'GameplayAPI.start() / stop() (разметка геймплея)',
    plain: 'Игра сообщает платформе, когда игрок реально играет, а когда у него меню/пауза/реклама. Яндексу это нужно для статистики и подбора рекламы, а тебе — для метрик. Вызывай stop() при паузе и start() при возврате в игру.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.19.3',
    docUrl: YGChecker.utils.docs.sdkGameEvents,
    check: async function (ctx) {
      var start = await ctx.scanner.scan(/GameplayAPI\s*\??\s*\.\s*start\s*\(/g);
      var stop = await ctx.scanner.scan(/GameplayAPI\s*\??\s*\.\s*stop\s*\(/g);

      if (start.length && stop.length) {
        return {
          status: 'pass',
          summary: 'Найдены оба вызова: start — ' + start.length + ', stop — ' + stop.length,
          details: 'Моменты вызова кодом не проверить. Правило: start() — когда игрок начал/продолжил геймплей; ' +
            'stop() — пауза, меню, реклама, переключение вкладки. После возобновления снова вызывай start().',
          matches: start.concat(stop)
        };
      }
      if (start.length || stop.length) {
        return {
          status: 'warn',
          summary: 'Найден только один из методов (' + (start.length ? 'start' : 'stop') + ')',
          details: 'Методы используются парой: stop() при паузе/рекламе, start() при возобновлении.',
          matches: start.concat(stop)
        };
      }
      return {
        status: 'warn',
        summary: 'Вызовы GameplayAPI не найдены',
        details: 'Пункт условный («если используется GameplayAPI»), но Яндекс ожидает разметку геймплея ' +
          'для статистики и модерации. Проверь вручную, нужен ли он вашей игре.'
      };
    }
  });
})();
