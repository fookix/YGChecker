/* П. 1.19.1: SDK инициализируется строго по документации.
 * Проверяем порядок: объявление скрипта sdk.js должно идти ДО YaGames.init().
 * Настоящий рантайм-порядок статически не гарантирован — категория HEURISTIC. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'sdk-init-order',
    title: 'sdk.js объявлен до YaGames.init()',
    plain: 'Порядок как с розеткой и чайником: сначала подключаем библиотеку (sdk.js), потом её вызываем (YaGames.init()). Если наоборот — игра упадёт при загрузке.',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.19.1',
    docUrl: YGChecker.utils.docs.requirement119,
    check: async function (ctx) {
      var htmlList = ctx.scanner.htmlEntries();
      var checked = 0;
      var good = [];
      var bad = [];

      for (var i = 0; i < htmlList.length; i++) {
        var text = await ctx.scanner.readText(htmlList[i]);
        if (!text) continue;
        var scriptIdx = text.search(/<script[^>]+src\s*=\s*["'][^"']*sdk\.js/i);
        var initIdx = text.search(/YaGames\s*\.\s*init\s*\(/);
        if (scriptIdx !== -1 && initIdx !== -1) {
          checked++;
          if (scriptIdx < initIdx) good.push(htmlList[i].path);
          else bad.push(htmlList[i].path + ':' + text.slice(0, initIdx).split('\n').length);
        }
      }

      if (bad.length) {
        return {
          status: 'warn',
          summary: 'В ' + bad.length + ' файле(ах) sdk.js объявлен ПОСЛЕ вызова YaGames.init()',
          details: 'Скрипт SDK должен быть подключён до вызова инициализации. ' +
            'Если загрузка динамическая — вызывай init() в onload обработчике скрипта.',
          matches: bad.map(function (b) {
            var p = b.split(':');
            return { path: p[0], line: parseInt(p[1], 10) || 1, snippet: 'YaGames.init() до подключения sdk.js' };
          })
        };
      }
      if (good.length) {
        return {
          status: 'pass',
          summary: 'Порядок корректен в ' + good.join(', '),
          matches: []
        };
      }
      return {
        status: 'info',
        summary: 'Порядок не удалось определить статически',
        details: 'Обычно это динамическая загрузка SDK из JS-бандла. Проверь инициализацию ' +
          'через debug-панель: добавь к URL игры параметр debug-mode=16 (индикатор IT = OK).',
        docUrl: YGChecker.utils.docs.testing
      };
    }
  });
})();
