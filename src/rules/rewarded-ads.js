/* П. 4.1 (ч.): rewarded-видео через SDK — наличие вызова. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'rewarded-ads',
    title: 'Rewarded-видео: showRewardedVideo()',
    plain: 'Реклама «за награду»: посмотри видео — получи монетки/жизнь. Награду выдавай только после полного просмотра (колбэк onRewarded), иначе игроки будут жаловаться.',
    category: 'AUTO',
    section: '4',
    requirementRef: '4.1',
    docUrl: YGChecker.utils.docs.sdkAdv,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(/showRewardedVideo\s*\(/g);
      if (matches.length) {
        return {
          status: 'pass',
          summary: 'Вызовы найдены (' + matches.length + ')',
          details: 'Награду выдавай строго в колбэке onRewarded (и только если он вызван).',
          matches: matches
        };
      }
      return {
        status: 'info',
        summary: 'Не используется',
        details: 'Допустимо, если rewarded-видео не планируется.'
      };
    }
  });
})();
