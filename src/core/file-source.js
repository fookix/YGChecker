/*
 * Унифицированный доступ к файлам проекта: .zip (JSZip) или папка
 * (File System Access API / <input webkitdirectory> / drag-and-drop).
 *
 * Все источники приводятся к единому виду:
 *   { path: string, size: number|null, getText(): Promise<string>,
 *     getBytes(): Promise<Uint8Array> }
 * чтение ленивое и мемоизированное — файлы не читаются, пока правило не запросит.
 */
(function () {
  'use strict';
  var MAX_TEXT_BYTES = 25 * 1024 * 1024;

  function makeEntry(path, size, readBytes) {
    var bytesPromise = null;
    var textPromise = null;
    function getBytes() {
      if (!bytesPromise) bytesPromise = Promise.resolve().then(readBytes);
      return bytesPromise;
    }
    function getText() {
      if (!textPromise) {
        textPromise = getBytes().then(function (bytes) {
          if (bytes && bytes.length > MAX_TEXT_BYTES) return '';
          return new TextDecoder('utf-8').decode(bytes);
        }).catch(function () { return ''; });
      }
      return textPromise;
    }
    return { path: path, size: size, getBytes: getBytes, getText: getText };
  }

  /* ---------- .zip ---------- */

  function fromZipFile(fileLike) {
    var JSZipLib = (typeof JSZip !== 'undefined') ? JSZip : root.JSZip;
    return fileLike.arrayBuffer().then(function (buf) {
      return JSZipLib.loadAsync(buf);
    }).then(function (zip) {
      var entries = [];
      zip.forEach(function (relativePath, zipEntry) {
        if (zipEntry.dir) return;
        var path = relativePath.replace(/^\//, '');
        if (!path || path.charAt(path.length - 1) === '/') return;
        // uncompressedSize — приватное поле JSZip, публичного аналога нет;
        // при отсутствии размер достаётся лениво через getBytes().
        var meta = zipEntry._data;
        var size = (meta && typeof meta.uncompressedSize === 'number') ? meta.uncompressedSize : null;
        entries.push(makeEntry(path, size, function () { return zipEntry.async('uint8array'); }));
      });
      // Для zip НЕ нормализуем корень: вложенная папка — реальная ошибка архивации,
      // её ловит правило index-html-root.
      return { entries: entries, sourceLabel: fileLike.name || 'archive.zip', kind: 'zip' };
    });
  }

  /* ---------- папка: File System Access API ---------- */

  async function walkDirectoryHandle(dirHandle, prefix, out) {
    for await (var handle of dirHandle.values()) {
      if (handle.kind === 'file') {
        out.push(handle);
      } else if (handle.kind === 'directory') {
        await walkDirectoryHandle(handle, prefix + handle.name + '/', out);
      }
    }
  }

  function fromDirectoryPicker(dirHandle) {
    var handles = [];
    return walkDirectoryHandle(dirHandle, '', handles).then(async function () {
      var entries = [];
      for (var h of handles) {
        var file = await h.getFile();
        entries.push(makeEntry(dirHandle.name + '/' + h.name, file.size, function () {
          return file.arrayBuffer().then(function (b) { return new Uint8Array(b); });
        }));
      }
      return { entries: normalizeFolderRoot(entries), sourceLabel: dirHandle.name, kind: 'folder' };
    });
  }

  /* ---------- папка: <input webkitdirectory> и drag-and-drop файлов ---------- */

  function fromFileList(fileList, label) {
    var entries = [];
    for (var i = 0; i < fileList.length; i++) {
      var f = fileList[i];
      var rel = f.webkitRelativePath || f.name;
      entries.push(makeEntry(rel, f.size, function (file) {
        return function () {
          return file.arrayBuffer().then(function (b) { return new Uint8Array(b); });
        };
      }(f)));
    }
    return Promise.resolve({
      entries: normalizeFolderRoot(entries),
      sourceLabel: label || (fileList[0] && fileList[0].webkitRelativePath || 'папка проекта'),
      kind: 'folder'
    });
  }

  /* ---------- drag-and-drop: обход DataTransferItem как директорий ---------- */

  function readAllEntries(reader) {
    return new Promise(function (resolve) {
      var all = [];
      (function next() {
        reader.readEntries(function (batch) {
          if (!batch.length) return resolve(all);
          all = all.concat(batch);
          next();
        }, function () { resolve(all); });
      })();
    });
  }

  function walkFileEntry(entry, path, out) {
    return new Promise(function (resolve) {
      if (entry.isFile) {
        entry.file(function (file) {
          out.push({ path: path + entry.name, file: file });
          resolve();
        }, resolve);
      } else if (entry.isDirectory) {
        var reader = entry.createReader();
        readAllEntries(reader).then(function (children) {
          var proms = children.map(function (child) {
            return walkFileEntry(child, path + entry.name + '/', out);
          });
          Promise.all(proms).then(resolve, resolve);
        });
      } else resolve();
    });
  }

  function fromDataTransfer(dataTransfer) {
    var items = dataTransfer.items || [];
    var dirEntries = [];
    var plainFiles = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var fsEntry = (it.webkitGetAsEntry && it.kind === 'file') ? it.webkitGetAsEntry() : null;
      if (fsEntry && fsEntry.isDirectory) dirEntries.push(fsEntry);
    }
    for (var j = 0; j < dataTransfer.files.length; j++) plainFiles.push(dataTransfer.files[j]);

    if (dirEntries.length) {
      var out = [];
      var proms = dirEntries.map(function (e) { return walkFileEntry(e, '', out); });
      return Promise.all(proms).then(function () {
        var entries = out.map(function (e) {
          var file = e.file;
          return makeEntry(e.path, file.size, function () {
            return file.arrayBuffer().then(function (b) { return new Uint8Array(b); });
          });
        });
        return {
          entries: normalizeFolderRoot(entries),
          sourceLabel: dirEntries[0].name || 'папка проекта',
          kind: 'folder'
        };
      });
    }
    if (plainFiles.length === 1 && /\.zip$/i.test(plainFiles[0].name)) {
      return fromZipFile(plainFiles[0]);
    }
    return fromFileList(plainFiles, plainFiles.length ? plainFiles[0].name : 'файлы');
  }

  /*
   * При выборе папки браузер всегда добавляет корневую папку в пути
   * («MyGame/index.html»). Это артефакт выбора, а не ошибка архивации —
   * убираем общий корень, если на верхнем уровне нет файлов.
   */
  function normalizeFolderRoot(entries) {
    if (!entries.length) return entries;
    var rootFiles = entries.filter(function (e) { return e.path.indexOf('/') === -1; });
    if (rootFiles.length) return entries;
    var firstSeg = entries[0].path.split('/')[0];
    var allSame = entries.every(function (e) { return e.path.split('/')[0] === firstSeg; });
    if (!allSame || !firstSeg) return entries;
    return entries.map(function (e) {
      var stripped = e.path.slice(firstSeg.length + 1);
      var copy = Object.create(e);
      copy.path = stripped || e.path;
      return copy;
    });
  }

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.YGChecker.sources = {
    fromZipFile: fromZipFile,
    fromDirectoryPicker: fromDirectoryPicker,
    fromFileList: fromFileList,
    fromDataTransfer: fromDataTransfer,
    supportsDirectoryPicker: function () {
      return typeof root.showDirectoryPicker === 'function';
    }
  };
})();
