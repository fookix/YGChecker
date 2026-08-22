/* П. 1.10.2: нет системного скролла страницы.
 * Ищем overflow:hidden у селекторов html/body (CSS + инлайн-стили в HTML). */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'no-scroll',
    title: 'Нет системного скролла страницы (overflow: hidden у html/body)',
    plain: 'Страница с игрой не должна «пружинить» и прокручиваться вверх-вниз — вся прокрутка принадлежит самой игре. Лечится одной CSS-строкой: html, body { overflow: hidden; }',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.10.2',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var list = ctx.scanner.textEntries({ exts: ['css', 'html', 'htm'] });
      var good = [];
      var touchAction = [];
      var anyOverflow = [];

      for (var i = 0; i < list.length; i++) {
        var text = await ctx.scanner.readText(list[i]);
        if (!text) continue;
        // Блоки правил. Привязка (^|[{}]) ловит и правила внутри @media-блоков,
        // и первые правила после <style> — там селектору предшествует «{» или текст тега.
        var blockRe = /(^|[{}])([^{}]*)\{([^{}]*)\}/g;
        var m;
        while ((m = blockRe.exec(text)) !== null) {
          var sel = m[2] || '';
          var body = m[3] || '';
          // Граница (начало/комбинатор/запятая) отбрасывает классы вида .mybody,
          // но принимает html, body / .wrap html и т.п.
          if (/(?:^|[>,~+\s,])(?:html|body)\b/i.test(sel) && /overflow\s*:\s*hidden/i.test(body)) {
            good.push({ path: list[i].path, line: text.slice(0, m.index).split('\n').length, snippet: sel.trim() + ' { ' + body.trim().slice(0, 80) + ' }' });
          }
          if (/touch-action\s*:\s*none/i.test(body)) {
            touchAction.push({ path: list[i].path, line: text.slice(0, m.index).split('\n').length, snippet: sel.trim() + ' { touch-action: none }' });
          }
        }
        if (/overflow\s*:\s*hidden/i.test(text) && !good.length) anyOverflow.push(list[i].path);
      }

      if (good.length) {
        return {
          status: 'pass',
          summary: 'overflow: hidden у html/body найден',
          matches: good.slice(0, 6)
        };
      }
      if (touchAction.length) {
        return {
          status: 'warn',
          summary: 'Найден только touch-action: none, overflow: hidden у html/body не найден',
          details: 'На десктопе скролл страницы блокируется именно overflow: hidden у html/body.',
          matches: touchAction.slice(0, 6)
        };
      }
      return {
        status: 'warn',
        summary: 'Блокировка скролла страницы не найдена',
        details: 'Добавь CSS: html, body { overflow: hidden; } (и touch-action: none для тач-устройств), либо проверь, что скролл действительно не появляется.',
        matches: []
      };
    }
  });
})();
