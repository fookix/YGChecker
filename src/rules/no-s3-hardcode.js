/* П. 1.7: нет абсолютных ссылок на файлы на серверах Яндекса (S3 и облако).
 * Подключение самого SDK (sdk.games.s3.yandex.net/sdk.js) — разрешённое исключение.
 * Исключение проверяется по окну исходного текста вокруг точного индекса
 * совпадения — сниппет отчёта сжимает пробелы и может обрезать URL. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'no-s3-hardcode',
    title: 'Нет абсолютных URL на серверы Яндекса (S3 / Yandex Cloud)',
    plain: 'Пути к файлам игры должны быть относительными («img/bg.png»), а не полными адресами («https://…s3.yandex.net/…»). После загрузки в Консоль файлы переезжают на другие адреса — и все полные ссылки ломаются, картинки пропадают.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.7',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var matches = await ctx.scanner.scan(
        /https?:\/\/[^\s"'`]*?(s3\.yandex\.net|storage\.yandexcloud\.net|yastatic\.net)[^\s"'`]*/gi,
        { maxPerFile: 6, maxTotal: 40 }
      );
      if (!matches.length) {
        return { status: 'pass', summary: 'Абсолютных ссылок на серверы Яндекса не найдено' };
      }

      var texts = {};
      var offenders = [];
      for (var i = 0; i < matches.length; i++) {
        var m = matches[i];
        var text = texts[m.path];
        if (text === undefined) {
          text = await ctx.scanner.textByPath(m.path);
          texts[m.path] = text;
        }
        var url = m.snippet;
        if (typeof m.index === 'number' && text != null) {
          // Точный URL из исходника: от начала совпадения до ближайшего не-URL символа.
          var raw = text.slice(m.index, Math.min(text.length, m.index + 300));
          var cut = /^https?:\/\/[^\s"'`)]+/.exec(raw);
          if (cut) url = cut[0];
        }
        if (!/sdk\.games\.s3\.yandex\.net\/sdk\.js/i.test(url)) {
          offenders.push({ path: m.path, line: m.line, snippet: url.slice(0, 140) });
        }
      }

      if (offenders.length) {
        return {
          status: 'fail',
          summary: 'Найдены захардкоженные абсолютные URL (' + offenders.length + ')',
          details: 'После загрузки игры файлы живут по другим адресам — абсолютные ссылки на S3/облако Яндекса сломаются. Используй относительные пути.',
          matches: offenders
        };
      }
      return {
        status: 'pass',
        summary: 'Найдены только ссылки на SDK (' + matches.length + ') — это разрешено',
        matches: matches.slice(0, 5)
      };
    }
  });
})();
