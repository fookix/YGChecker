/* П. 1.22 (ч.): имена файлов и папок без пробелов, кириллицы
 * и специальных символов. */
(function () {
  'use strict';
  YGChecker.registerRule({
    id: 'filenames-valid',
    title: 'Имена файлов без пробелов, кириллицы и спецсимволов',
    plain: 'Имена файлов и папок — только латинские буквы, цифры, дефис и подчёркивание. Пробелы, русские буквы и символы вроде #, % ломают загрузку в Консоль и пути к ресурсам.',
    category: 'AUTO',
    section: '1',
    requirementRef: '1.22',
    docUrl: YGChecker.utils.docs.requirements,
    check: async function (ctx) {
      var bad = [];
      for (var i = 0; i < ctx.files.length; i++) {
        var p = ctx.files[i].path;
        var problems = [];
        if (/\s/.test(p)) problems.push('пробел');
        var nonAscii = p.match(/[^\x21-\x7E]/g);
        if (nonAscii) problems.push('не-ASCII символы («' + nonAscii.slice(0, 3).join('') + '»)');
        var special = p.match(/[#%&{}\\<>\*\?\$!'":@\+`=\^~\|]/g);
        if (special) problems.push('спецсимволы («' + special.slice(0, 3).join('') + '»)');
        if (problems.length) bad.push({ path: p, line: 0, snippet: problems.join(', ') });
        if (bad.length >= 25) break;
      }
      if (bad.length) {
        return {
          status: 'fail',
          summary: 'Проблемные имена: ' + bad.length + (bad.length >= 25 ? '+' : ''),
          details: 'Переименуй файлы/папки: только латиница, цифры, дефис и подчёркивание. Кириллица и спецсимволы ломают загрузку и путя ресурсов.',
          matches: bad
        };
      }
      return { status: 'pass', summary: 'Все имена файлов корректны' };
    }
  });
})();
