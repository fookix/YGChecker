/* П. 1.9: прогресс сохраняется и переживает перезагрузку/поворот экрана.
 * Эвристика: любые механизмы сохранения. Сохранение на внешнем сервере
 * статически не детектируется — честно оговариваем. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'progress-persistence',
    title: 'Сохранение прогресса (localStorage / player.setData / IndexedDB)',
    plain: 'Прогресс игрока должен переживать перезагрузку страницы и поворот экрана: игрок зашёл снова — а уровень и монетки на месте. Обычные игры сохраняют в браузере или в «облако» Яндекса (тогда прогресс не теряется даже при смене устройства).',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.9',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var storage = await ctx.scanner.scan(
        /(localStorage|sessionStorage|indexedDB)/g,
        { maxPerFile: 2, maxTotal: 10 }
      );
      var playerData = await ctx.scanner.scan(
        /\.setData\s*\(|\.getData\s*\(/g,
        { maxPerFile: 3, maxTotal: 12 }
      );

      if (storage.length || playerData.length) {
        var via = [];
        if (playerData.length) via.push('player.setData/getData (облачные сохранения SDK)');
        if (storage.length) via.push('браузерные хранилища');
        return {
          status: 'pass',
          summary: 'Механизмы сохранения найдены: ' + via.join(' + '),
          details: 'Проверь вручную: прогресс переживает перезагрузку страницы и поворот экрана. ' +
            'Для облачных сохранений включи опцию в черновике (п. 1.11).',
          matches: storage.concat(playerData)
        };
      }
      return {
        status: 'warn',
        summary: 'Механизмов сохранения не найдено',
        details: 'Либо игра реально не сохраняет прогресс (нарушение п. 1.9), либо сохранение идёт на внешнем сервере — ' +
          'это разрешено, но статически не проверяется. Проверь вручную.'
      };
    }
  });
})();
