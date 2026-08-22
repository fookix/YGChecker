/* П. 4.7: при полноэкранной рекламе звук и геймплей ставятся на паузу.
 * Эвристика: в окне ПОСЛЕ вызова showFullscreenAdv/showRewardedVideo ищем
 * признаки обработки (onClose / GameplayAPI.stop / pause / mute).
 * Окно берётся по точному индексу совпадения в исходном тексте файла —
 * сниппет из отчёта сжимает пробелы и непригоден для поиска позиции. */
(function () {
  'use strict';
  var NEAR_WINDOW = 200; // символов после вызова

  YGChecker.registerRule({
    id: 'ad-pause-callbacks',
    title: 'Пауза + звук при показе рекламы (onOpen → пауза, onClose → восстановление)',
    plain: 'Пока идёт полноэкранная реклама, игра обязана замолчать и встать на паузу, а после закрытия — продолжиться. Иначе за кадром играет музыка и тикает таймер уровня, игрок теряет ход и злится.',
    category: 'HEURISTIC',
    section: '4',
    requirementRef: '4.7',
    docUrl: YGChecker.utils.docs.sdkAdv,
    check: async function (ctx) {
      var calls = await ctx.scanner.scan(
        /(showFullscreenAdv|showRewardedVideo)\s*\(/g,
        { maxPerFile: 10, maxTotal: 60 }
      );
      if (!calls.length) {
        return {
          status: 'info',
          summary: 'Полноэкранная реклама не используется — проверка неприменима'
        };
      }

      var texts = {};
      var list = ctx.scanner.textEntries({ exts: ['js', 'mjs', 'html'] });
      for (var i = 0; i < list.length; i++) {
        texts[list[i].path] = await ctx.scanner.readText(list[i]);
      }

      var good = [];
      var suspicious = [];
      for (var c = 0; c < calls.length; c++) {
        var call = calls[c];
        var text = texts[call.path];
        if (typeof call.index !== 'number' || text == null) {
          suspicious.push(call);
          continue;
        }
        // Окно обрезается началом СЛЕДУЮЩЕГО вызова в том же файле — иначе в
        // минифицированном коде колбэки соседнего вызова «прикрывают» голый.
        var end = call.index + NEAR_WINDOW;
        for (var n = 0; n < calls.length; n++) {
          var other = calls[n];
          if (other !== call && other.path === call.path &&
              typeof other.index === 'number' && other.index > call.index && other.index < end) {
            end = other.index;
          }
        }
        var around = text.slice(call.index, Math.min(text.length, end));
        if (/(onClose|onOpen|GameplayAPI\s*\??\s*\.\s*stop|\.pause\s*\(|mute)/i.test(around)) {
          good.push(call);
        } else {
          suspicious.push(call);
        }
      }

      if (!suspicious.length) {
        return {
          status: 'pass',
          summary: 'Рядом со всеми вызовами (' + good.length + ') найдены колбэки/пауза',
          details: 'Эвристика по тексту рядом с вызовом: onClose/onOpen, GameplayAPI.stop(), pause/mute.',
          matches: good.slice(0, 10)
        };
      }
      return {
        status: 'warn',
        summary: suspicious.length + ' вызов(ов) без видимой обработки паузы рядом',
        details: 'При показе полноэкранной рекламы (interstitial и rewarded) звук и геймплей ОБЯЗАНЫ ' +
          'ставиться на паузу: onOpen → пауза+mute, onClose → восстановление. Проверь вручную.',
        matches: suspicious.slice(0, 10)
      };
    }
  });
})();
