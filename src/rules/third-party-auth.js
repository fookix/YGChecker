/* П. 1.2 (частично): нет сторонней авторизации. Полная проверка ручная;
 * здесь — эвристические сигналы: свои формы логина/пароля и внешние auth-SDK. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'third-party-auth',
    title: 'Нет сторонней авторизации (формы логина, внешние auth-SDK)',
    plain: 'Заходить в игру можно двумя способами: сразу гостем (по умолчанию) или по кнопке «Войти через Яндекс». Свои формы логина/пароля, вход через Google/VK и подобные — запрещены.',
    category: 'HEURISTIC',
    section: '1',
    requirementRef: '1.2',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var forms = await ctx.scanner.scan(
        /<input[^>]+type\s*=\s*["']?password|<form[^>]+(login|signin|register)/gi,
        { exts: ['html', 'htm'], maxPerFile: 3, maxTotal: 15 }
      );
      var authSdk = await ctx.scanner.scan(
        /(firebase\s*\.?\s*auth|firebasejs|auth0|supabase\s*\.\s*auth|accounts\.google\.com|oauth\.vk\.com)/gi,
        // Без .map: sourcemap несёт исходники сторонних библиотек — ложные срабатывания.
        { excludeVendor: true, maxPerFile: 3, maxTotal: 15, exts: ['js', 'mjs', 'cjs', 'html', 'htm', 'json'] }
      );
      var yandexAuth = await ctx.scanner.scan(
        /(openAuthDialog|getPlayer\s*\()/g,
        { maxPerFile: 3, maxTotal: 10 }
      );

      var bad = forms.concat(authSdk);
      if (bad.length) {
        return {
          status: 'warn',
          summary: 'Найдены возможные признаки сторонней авторизации (' + bad.length + ')',
          details: 'Сторонняя авторизация запрещена (п. 1.2): гостевой вход — всегда, вход через Яндекс — по кнопке (ysdk.auth.openAuthDialog). ' +
            'Найденное может быть и легитимной формой (не авторизацией) — проверь вручную.',
          matches: bad
        };
      }
      return {
        status: yandexAuth.length ? 'pass' : 'info',
        summary: yandexAuth.length
          ? 'Сигналы авторизации через SDK найдены (getPlayer/openAuthDialog)'
          : 'Признаков сторонней авторизации не найдено',
        details: yandexAuth.length
          ? 'Проверь вручную: гостевой режим работает без входа, вход через Яндекс — только по кнопке.'
          : 'Наличие/корректность авторизации проверяется вручную: гостевой вход обязателен.',
        matches: yandexAuth.slice(0, 6)
      };
    }
  });
})();
