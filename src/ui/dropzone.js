/* Dropzone: кнопки выбора .zip / папки + drag-and-drop обоих видов. */
(function () {
  'use strict';
  var YG = window.YGChecker;

  function init(onProject) {
    var zone = document.getElementById('dropzone');
    var btnZip = document.getElementById('btn-pick-zip');
    var btnFolder = document.getElementById('btn-pick-folder');
    var inputZip = document.getElementById('input-zip');
    var inputFolder = document.getElementById('input-folder');
    var statusEl = document.getElementById('dropzone-status');

    if (!YG.sources.supportsDirectoryPicker()) {
      btnFolder.title = 'File System Access API недоступен — используется выбор папки через вебкит-инпут';
    }

    function setStatus(text, busy) {
      statusEl.textContent = text || '';
      statusEl.classList.toggle('busy', !!busy);
      zone.classList.toggle('busy', !!busy);
    }

    function handlePromise(p) {
      setStatus('Читаю файлы…', true);
      p.then(function (project) {
        setStatus('');
        onProject(project);
      }, function (err) {
        setStatus('Не удалось прочитать: ' + (err && err.message || err), false);
      });
    }

    btnZip.addEventListener('click', function () { inputZip.click(); });
    btnFolder.addEventListener('click', function () {
      if (YG.sources.supportsDirectoryPicker()) {
        window.showDirectoryPicker({ mode: 'read' }).then(function (dh) {
          handlePromise(YG.sources.fromDirectoryPicker(dh));
        }, function () {});
      } else {
        inputFolder.click();
      }
    });

    inputZip.addEventListener('change', function () {
      var f = inputZip.files && inputZip.files[0];
      if (!f) return;
      if (!/\.zip$/i.test(f.name)) { setStatus('Нужен .zip архив'); return; }
      handlePromise(YG.sources.fromZipFile(f));
      inputZip.value = '';
    });

    inputFolder.addEventListener('change', function () {
      if (!inputFolder.files || !inputFolder.files.length) return;
      handlePromise(YG.sources.fromFileList(inputFolder.files));
      inputFolder.value = '';
    });

    ['dragenter', 'dragover'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('drag'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('drag'); });
    });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      if (!e.dataTransfer) return;
      handlePromise(YG.sources.fromDataTransfer(e.dataTransfer));
    });

    return { setStatus: setStatus };
  }

  YG.ui = YG.ui || {};
  YG.ui.dropzone = { init: init };
})();
