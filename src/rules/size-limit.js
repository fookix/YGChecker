/* П. 1.21: размер игры в распакованном виде — не более 100 МБ. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'size-limit',
    title: 'Размер в распакованном виде ≤ 100 МБ',
    plain: 'Распакованная игра должна весить не больше 100 МБ. Если больше — сожми картинки и музыку (или переведи аудио в mp3/ogg), убери из архива исходники и лишние файлы.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.21',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var total = ctx.totalBytes || 0;
      var mb = (total / (1024 * 1024)).toFixed(1);
      if (total > ctx.MAX_BYTES) {
        var excess = (total - ctx.MAX_BYTES) / (1024 * 1024);
        return {
          status: 'fail',
          summary: 'Распакованный размер: ' + mb + ' МБ — превышение на ' + excess.toFixed(1) + ' МБ',
          details: 'Лимит — 100 МБ. Сожмите ассеты (аудио/текстуры), уберите неиспользуемые файлы. Проверь, что в архиве нет лишнего (исходники, макеты).'
        };
      }
      return {
        status: 'pass',
        summary: 'Распакованный размер: ' + mb + ' МБ из 100 МБ'
      };
    }
  });
})();
