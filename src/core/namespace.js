/*
 * YGChecker — неофициальный чекер игр перед модерацией Яндекс.Игр.
 * Глобальное пространство имён.
 *
 * Используются классические скрипты (без ES-модулей), чтобы index.html
 * работал при открытии напрямую с диска (file://), где модули заблокированы CORS.
 * Бо́льшая часть кода не зависит от DOM и может исполняться в Node (см. test/).
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;

  root.YGChecker = {
    version: '1.1.0',
    // Дата последней сверки чек-листа с официальной документацией Яндекса.
    verifiedAt: '2026-08-22',

    // Канал автора: обновы чекера, разборы модерации. Подставляется в шапку, футер и отчёт.
    social: {
      channel: 'https://t.me/fookix',
      channelLabel: '@fookix',
      repo: 'https://github.com/fookix/YGChecker'
    },

    rules: [],
    registerRule: function (rule) {
      root.YGChecker.rules.push(rule);
    },

    utils: {
      hashString: function (str) {
        var h = 0x811c9dc5;
        for (var i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 0x01000193) >>> 0;
        }
        return ('0000000' + h.toString(16)).slice(-8);
      },
      escapeHtml: function (s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      },
      fmtBytes: function (n) {
        if (n == null) return '?';
        if (n < 1024) return n + ' Б';
        if (n < 1048576) return (n / 1024).toFixed(1) + ' КБ';
        return (n / 1048576).toFixed(1) + ' МБ';
      },
      /* Числовое сравнение номеров пунктов требований: '1.19.2' < '1.21' < '1.22'.
         Используется для порядка строк отчёта — как в официальных требованиях. */
      refKey: function (ref) {
        var m = /(\d+(?:\.\d+)*)/.exec(String(ref || ''));
        if (!m) return [Infinity]; // без номера (служебные) — в конец
        return m[1].split('.').map(Number);
      },
      refCompare: function (a, b) {
        var ka = root.YGChecker.utils.refKey(a);
        var kb = root.YGChecker.utils.refKey(b);
        for (var i = 0; i < Math.max(ka.length, kb.length); i++) {
          var x = (ka[i] != null) ? ka[i] : -1;
          var y = (kb[i] != null) ? kb[i] : -1;
          if (x !== y) return x - y;
        }
        return 0;
      },
      // Ссылки на официальную документацию (сверено 2026-08-22).
      docs: {
        requirements: 'https://yandex.ru/dev/games/doc/ru/concepts/requirements',
        requirement119: 'https://yandex.ru/dev/games/doc/ru/requirements/1/19',
        sdkAbout: 'https://yandex.ru/dev/games/doc/ru/sdk/sdk-about',
        sdkGameEvents: 'https://yandex.ru/dev/games/doc/ru/sdk/sdk-game-events',
        sdkEvents: 'https://yandex.ru/dev/games/doc/ru/sdk/sdk-events',
        sdkAdv: 'https://yandex.ru/dev/games/doc/ru/sdk/sdk-adv',
        sdkPurchases: 'https://yandex.ru/dev/games/doc/ru/sdk/sdk-purchases',
        moderation: 'https://yandex.ru/dev/games/doc/ru/concepts/moderation',
        testing: 'https://yandex.ru/dev/games/doc/ru/console/test-game'
      }
    }
  };
})();
