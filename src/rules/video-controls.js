/* П. 1.6.1.6 / 1.6.2.5: взаимодействие с игрой не запускает системный
 * видеоплеер — ищем <video> с атрибутом controls. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'video-controls',
    title: 'Нет системного видеоплеера (<video controls>)',
    plain: 'Видео нельзя отдавать «системному» плееру браузера (с его полосой перемотки и кнопками) — оно должно выглядеть частью игры. Если используешь <video> — убери атрибут controls и сделай свою кнопку воспроизведения.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.6.1.6',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var videos = await ctx.scanner.scan(
        /<video\b[^>]*>/gi,
        { exts: ['html', 'htm', 'js'], maxPerFile: 6, maxTotal: 30 }
      );
      if (!videos.length) {
        return { status: 'pass', summary: 'Тег <video> не используется' };
      }
      var bad = videos.filter(function (m) { return /\bcontrols\b/i.test(m.snippet); });
      if (bad.length) {
        return {
          status: 'fail',
          summary: 'Найден <video> с атрибутом controls (' + bad.length + ')',
          details: 'Системный плеер запускаться не должен. Убери атрибут controls и управляй воспроизведением из кода (свой интерфейс).',
          matches: bad
        };
      }
      return {
        status: 'pass',
        summary: '<video> используется без controls (' + videos.length + ')',
        details: 'Проверь, что видео не запускает системный плеер на мобильных.',
        matches: videos.slice(0, 6)
      };
    }
  });
})();
