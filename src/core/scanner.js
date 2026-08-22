/*
 * Сканер: ленивое чтение текстовых файлов и поиск паттернов по всему проекту.
 *
 * Ключевой принцип (проверено тестами на terser/esbuild 2026-08-22):
 * минификаторы НЕ переименовывают глобальный объект YaGames, имена свойств
 * и методов внешнего SDK (features.LoadingAPI.ready, showFullscreenAdv, ...)
 * и строковые литералы ('game_api_pause'), но ЛОКАЛЬНУЮ переменную ysdk
 * переименовывают. Поэтому все паттерны ищутся БЕЗ привязки к ресиверу `ysdk.`.
 */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;

  var TEXT_EXTS = ('js mjs cjs html htm xhtml css json txt xml svg md glsl frag vert obj mtl csv tsv webmanifest map').split(' ');
  var BINARY_HINT = /\.(png|jpe?g|gif|webp|avif|bmp|ico|cur|mp3|ogg|oga|wav|flac|m4a|mp4|webm|mov|woff2?|ttf|otf|eot|bin|dat|data|wasm|unityweb|pck|res|zip|7z|gz|rar|pdf|db|sqlite|asar|dext)$/i;
  // Только однозначные признаки стороннего кода. Отдельные сегменты вида
  // lib/ или sdk/ НЕ считаются vendor — там часто лежит собственный код игры.
  var VENDOR_DIR = /(^|\/)(node_modules|vendor|vendors|third[-_]?party|external)\//i;
  var VENDOR_FILE = /^(jquery|angular|react|vue|phaser|pixi|three|howler|jszip|gsap|matter|p2|babylon|cannon|playcanvas|tone|lottie|framer|crypto-js|socket\.io)[.\-]/i;

  function ext(path) {
    var m = /\.([a-z0-9]+)$/i.exec(path);
    return m ? m[1].toLowerCase() : '';
  }

  function Scanner(entries) {
    this.entries = entries || [];
    this._text = {}; // path -> Promise<string>
  }

  Scanner.prototype.isTextFile = function (entry) {
    if (!entry || BINARY_HINT.test(entry.path)) return false;
    if (TEXT_EXTS.indexOf(ext(entry.path)) === -1) return false;
    return true;
  };

  Scanner.prototype.looksVendor = function (path) {
    if (VENDOR_DIR.test(path + '/')) return true;
    var name = path.split('/').pop() || '';
    return VENDOR_FILE.test(name);
  };

  Scanner.prototype.readText = function (entry) {
    if (!this._text[entry.path]) this._text[entry.path] = entry.getText();
    return this._text[entry.path];
  };

  // Отдаёт текстовые записи под опции фильтрации.
  Scanner.prototype.textEntries = function (opts) {
    opts = opts || {};
    var self = this;
    var wantExts = opts.exts || null;
    return this.entries.filter(function (e) {
      if (opts.excludeVendor && self.looksVendor(e.path)) return false;
      if (wantExts && wantExts.indexOf(ext(e.path)) === -1) return false;
      if (!wantExts && !self.isTextFile(e)) return false;
      return true;
    });
  };

  /*
   * Поиск по регэкспу. Возвращает [{ path, line, snippet, index }].
   * regex можно передать без флага g — добавится автоматически (копия).
   */
  Scanner.prototype.scan = function (regex, opts) {
    opts = opts || {};
    var self = this;
    var re = regex.global ? regex : new RegExp(regex.source, regex.flags.replace('g', '') + 'g');
    var maxPerFile = opts.maxPerFile || 8;
    var maxTotal = opts.maxTotal || 80;
    var list = this.textEntries(opts);
    var results = [];
    var chain = Promise.resolve();
    list.forEach(function (entry) {
      chain = chain.then(function () {
        if (results.length >= maxTotal) return;
        return self.readText(entry).then(function (text) {
          if (!text) return;
          re.lastIndex = 0;
          var m;
          var count = 0;
          while ((m = re.exec(text)) !== null) {
            if (count >= maxPerFile || results.length >= maxTotal) break;
            var line = text.slice(0, m.index).split('\n').length;
            var from = Math.max(0, m.index - 60);
            var to = Math.min(text.length, m.index + m[0].length + 60);
            results.push({
              path: entry.path,
              line: line,
              index: m.index,
              snippet: text.slice(from, to).replace(/\s+/g, ' ').trim()
            });
            count++;
            if (m.index === re.lastIndex) re.lastIndex++;
          }
        });
      });
    });
    return chain.then(function () { return results; });
  };

  Scanner.prototype.hasMatch = function (regex, opts) {
    return this.scan(regex, Object.assign({ maxPerFile: 1, maxTotal: 1 }, opts || {}))
      .then(function (r) { return r.length > 0; });
  };

  // Текст файла целиком по пути (null, если путь не найден).
  Scanner.prototype.textByPath = function (path) {
    var entry = this.entries.filter(function (e) { return e.path === path; })[0];
    return entry ? this.readText(entry) : Promise.resolve(null);
  };

  Scanner.prototype.htmlEntries = function () {
    var self = this;
    return this.entries.filter(function (e) {
      return /\.(html?|xhtml)$/i.test(e.path) && !self.looksVendor(e.path);
    });
  };

  root.YGChecker.Scanner = Scanner;
})();
