/* П. 1.22 (ч.): в корне архива лежит index.html.
 * Ловим частую ошибку: архив, в котором всё вложено в одну папку. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'index-html-root',
    title: 'index.html лежит в корне проекта',
    plain: 'Главная страница игры — файл index.html — должен лежать в самом корне архива, а не внутри папки. Частая ошибка: заархивировали папку «МояИгра» целиком, а нужно — её содержимое.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.22',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var rootFiles = ctx.files.filter(function (e) { return e.path.indexOf('/') === -1; });
      var hasRootIndex = rootFiles.some(function (e) { return /^index\.html?$/i.test(e.path); });
      if (hasRootIndex) {
        return { status: 'pass', summary: 'index.html найден в корне' };
      }

      // Возможно, index.html есть, но в одной вложенной папке.
      var nested = ctx.files.filter(function (e) { return /^[^/]+\/index\.html?$/i.test(e.path); });
      var firstSegs = ctx.files.map(function (e) { return e.path.split('/')[0]; });
      var allSame = firstSegs.length > 0 && firstSegs.every(function (s) { return s === firstSegs[0]; });
      var totalRootEntries = {};
      firstSegs.forEach(function (s) { totalRootEntries[s] = true; });

      if (nested.length && allSame && Object.keys(totalRootEntries).length === 1) {
        return {
          status: 'fail',
          summary: 'index.html во вложенной папке «' + firstSegs[0] + '/», а не в корне',
          details: (ctx.kind === 'zip'
            ? 'Частая ошибка архивации: заархивировали папку, а не её содержимое. Переархивируй так, чтобы index.html был в корне zip. '
            : 'Выбранная папка содержит вложенную папку проекта — укажи папку, где index.html лежит напрямую. ') +
            'Примечание: для загрузки через Консоль файл должен называться index.html (не Index.HTML и т.п.).'
        };
      }
      if (nested.length) {
        return {
          status: 'fail',
          summary: 'index.html найден только во вложенных папках: ' + nested.map(function (n) { return n.path; }).slice(0, 3).join(', '),
          details: 'Файл должен лежать в корне архива/папки.'
        };
      }
      return {
        status: 'fail',
        summary: 'index.html не найден',
        details: 'Точка входа игры — index.html в корне архива (п. 1.22).'
      };
    }
  });
})();
