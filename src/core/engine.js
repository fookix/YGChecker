/*
 * Движок: готовит контекст (сканер, суммарный размер, определение движка)
 * и прогоняет все зарегистрированные правила.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;
  var MAX_BYTES = 100 * 1024 * 1024; // п. 1.21: не более 100 МБ в распакованном виде

  var ENGINE_SIGS = [
    {
      name: 'Unity WebGL',
      pathRe: /(^|\/)(Build|TemplateData)\/.+\.(data|wasm|framework\.js|loader\.js)$/i,
      textRe: /createUnityInstance|UnityLoader|unityInstance/
    },
    {
      name: 'Construct 3',
      pathRe: /(^|\/)(c3runtime|c2runtime|preview\.js|scripts\/c3runtime\.js)/i,
      textRe: /c3runtime|c2runtime|c2canvas|cr_getC2Runtime/
    },
    {
      name: 'Godot',
      pathRe: /\.pck$/i,
      textRe: null
    },
    {
      name: 'Cocos Creator',
      pathRe: /(cocos2d[-_]js|application\.js$)/i,
      textRe: /cc\.game\s*\.|CC_BUILD/
    },
    {
      name: 'Defold',
      pathRe: null,
      textRe: /dmEngine|defold/i
    }
  ];

  async function detectEngine(ctx) {
    var scanner = ctx.scanner;
    var htmlList = scanner.htmlEntries();
    var htmlTexts = '';
    for (var i = 0; i < Math.min(htmlList.length, 5); i++) {
      htmlTexts += await scanner.readText(htmlList[i]);
    }
    for (var s = 0; s < ENGINE_SIGS.length; s++) {
      var sig = ENGINE_SIGS[s];
      var byPath = sig.pathRe && ctx.files.some(function (e) { return sig.pathRe.test(e.path); });
      var byText = sig.textRe && sig.textRe.test(htmlTexts);
      if (byPath || byText) return sig.name;
    }
    return null;
  }

  async function resolveTotalBytes(ctx) {
    var total = 0;
    for (var i = 0; i < ctx.files.length; i++) {
      var e = ctx.files[i];
      if (e.size == null) {
        try { e.size = (await e.getBytes()).length; } catch (err) { e.size = 0; }
      }
      total += e.size;
    }
    return total;
  }

  function run(project) {
    var scanner = new root.YGChecker.Scanner(project.entries);
    var ctx = {
      files: project.entries,
      scanner: scanner,
      sourceLabel: project.sourceLabel,
      kind: project.kind,
      projectName: project.sourceLabel,
      engine: null,
      totalBytes: 0,
      MAX_BYTES: MAX_BYTES
    };

    var results = [];
    var chain = resolveTotalBytes(ctx)
      .then(function (total) { ctx.totalBytes = total; })
      .then(function () { return detectEngine(ctx); })
      .then(function (engineName) { ctx.engine = engineName; });

    root.YGChecker.rules.forEach(function (rule) {
      chain = chain.then(function () {
        return Promise.resolve().then(function () { return rule.check(ctx); }).then(function (res) {
          results.push({
            rule: rule,
            status: res.status,
            summary: res.summary || '',
            details: res.details || '',
            matches: res.matches || []
          });
        }, function (err) {
          results.push({
            rule: rule,
            status: 'warn',
            summary: 'Ошибка выполнения правила',
            details: String(err && err.message || err),
            matches: []
          });
        });
      });
    });

    return chain.then(function () {
      var counts = { pass: 0, fail: 0, warn: 0, info: 0 };
      results.forEach(function (r) {
        if (counts[r.status] != null) counts[r.status]++;
      });
      return { project: project, ctx: ctx, results: results, counts: counts };
    });
  }

  root.YGChecker.engine = { run: run, MAX_BYTES: MAX_BYTES };
})();
