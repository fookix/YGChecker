/* П. 1.1: SDK Яндекс.Игр встроен.
 * Ищем подключение sdk.js: <script src> в HTML, динамическую загрузку в JS,
 * абсолютный URL (для своего домена). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'sdk-connected',
    title: 'SDK Яндекс.Игр подключён (sdk.js)',
    plain: 'Игра должна «уметь общаться» с платформой Яндекса через их библиотеку sdk.js — без неё не работают ни реклама, ни сохранения, и модерация игру не пропустит. Если красное: открой index.html и добавь в начало <head> строку <script src="/sdk.js"></script> (в Construct/Unity/Godot это делает официальный плагин движка — проверь, что он включён).',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.1',
    docUrl: YGChecker.utils.docs.sdkAbout,
    check: async function (ctx) {
      var matches = [];

      var scriptTag = await ctx.scanner.scan(
        /<script[^>]+src\s*=\s*["'][^"']*sdk\.js[^"']*["']/gi,
        { exts: ['html', 'htm', 'xhtml'] }
      );
      scriptTag.forEach(function (m) {
        matches.push({ path: m.path, line: m.line, snippet: m.snippet });
      });

      var dynamic = await ctx.scanner.scan(
        /["'`]([^"'`]*\/)?sdk\.js(\?[^"'`]*)?["'`]/g,
        { exts: ['js', 'mjs', 'cjs', 'html'] }
      );
      dynamic.forEach(function (m) {
        if (!matches.some(function (x) { return x.path === m.path; })) {
          matches.push({ path: m.path, line: m.line, snippet: m.snippet });
        }
      });

      if (matches.length) {
        var hasRelative = matches.some(function (m) { return /src\s*=\s*["']\/?sdk\.js/.test(m.snippet) || /["']\/sdk\.js/.test(m.snippet); });
        return {
          status: 'pass',
          summary: 'Подключение sdk.js найдено в ' + matches.length + ' файле(ах)',
          details: hasRelative
            ? 'Рекомендуемый вариант — относительный путь /sdk.js при загрузке через Консоль разработчика.'
            : 'Найдено подключение. Для загрузки через Консоль разработчика рекомендуется относительный путь /sdk.js; абсолютный URL — только для интеграции на своём домене.',
          matches: matches
        };
      }
      return {
        status: 'fail',
        summary: 'Подключение sdk.js не найдено',
        details: 'Ищи тег <script src="/sdk.js"></script> в index.html или динамическую загрузку. ' +
          'Скрипт должен быть подключён ДО вызова YaGames.init().',
        matches: []
      };
    }
  });
})();
