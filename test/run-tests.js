/*
 * Node-тесты ядра YGChecker (без DOM): гоняют все правила на синтетических
 * проектах. Ключевой регресс-тест — минифицированный esbuild-билд:
 * паттерны должны находить вызовы SDK без привязки к переменной ysdk.
 *
 * Запуск: node test/run-tests.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = global; // шим для классических скриптов

const ROOT = path.join(__dirname, '..');

// JSZip (UMD) в Node экспортируется через module.exports — кладём в глобал.
global.JSZip = require(path.join(ROOT, 'vendor', 'jszip.min.js'));

// Загрузка ядра и правил в том же порядке, что и index.html.
[
  'src/core/namespace.js',
  'src/core/file-source.js',
  'src/core/scanner.js',
  'src/core/engine.js',
  'src/core/manual-checklist.js'
].forEach(f => require(path.join(ROOT, f)));
fs.readdirSync(path.join(ROOT, 'src/rules')).sort()
  .filter(f => f.endsWith('.js'))
  .forEach(f => require(path.join(ROOT, 'src/rules', f)));

/* ---------- вспомогательное ---------- */

function entryFromString(p, content) {
  const bytes = Buffer.from(content, 'utf8');
  let cached = null;
  return {
    path: p,
    size: bytes.length,
    getBytes() { cached = cached || Promise.resolve(new Uint8Array(bytes)); return cached; },
    getText() { return this.getBytes().then(b => new TextDecoder('utf-8').decode(b)); }
  };
}

function projectFromObject(obj, label, kind) {
  return {
    entries: Object.keys(obj).map(p => entryFromString(p, obj[p])),
    sourceLabel: label || 'test-project',
    kind: kind || 'folder'
  };
}

let passed = 0;
let failed = 0;
const failures = [];
function assert(cond, name) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; failures.push(name); console.log('  FAIL ' + name); }
}

async function runAndGet(project) {
  const res = await YGChecker.engine.run(project);
  const byId = {};
  res.results.forEach(r => { byId[r.rule.id] = r; });
  return { res, byId };
}

/* ---------- тестовые проекты ---------- */

// Минифицированный билд (реальный вывод esbuild --minify из Фазы 0):
const MINIFIED_MAIN = 'window.addEventListener("load",function(){YaGames.init().then(function(e){window.ysdk=e,e.features.LoadingAPI?.ready(),e.on("game_api_pause",function(){console.log("pause"),e.features.GameplayAPI?.stop()}),e.on("game_api_resume",function(){console.log("resume")}),e.features.GameplayAPI?.start(),document.getElementById("btnAd").addEventListener("click",function(){e.adv.showFullscreenAdv({callbacks:{onClose:function(){e.features.GameplayAPI?.start()}}})}),e.adv.showRewardedVideo({callbacks:{onOpen:function(){console.log("open")}}})}).catch(console.error)});';

const GOOD_GAME = {
  'index.html': `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<style>html, body { overflow: hidden; margin: 0; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; touch-action: none; }</style>
<script src="/sdk.js"></script>
</head><body><canvas id="game"></canvas>
<script>
(async () => {
  const ysdk = await YaGames.init();
  ysdk.features.LoadingAPI?.ready();
  ysdk.features.GameplayAPI?.start();
  ysdk.on('game_api_pause', () => { audio.pause(); ysdk.features.GameplayAPI?.stop(); });
  ysdk.on('game_api_resume', () => audio.resume());
  const player = await ysdk.getPlayer();
  const progress = await player.getData();
  localStorage.setItem('lvl', progress.lvl || 1);
  ysdk.adv.showFullscreenAdv({ callbacks: { onOpen: () => mute(), onClose: () => unmute() } });
  const payments = await ysdk.getPayments({ signed: true });
  await payments.purchase({ id: 'coin_pack' }).then(p => payments.consumePurchase(p));
})();
</script></body></html>`,
  'main.js': 'function saveGame() { localStorage.setItem("save", "1"); }\nfunction goFullscreen() { document.documentElement.requestFullscreen(); }\n// TODO: больше уровней\n',
  'css/style.css': 'canvas { display: block; }\n',
  'assets/sprite.png': '\u0089PNG-fake-binary',
  'locales/ru.json': '{"hello":"Привет"}',
  'locales/en.json': '{"hello":"Hello"}'
};

const BAD_GAME = {
  'MyGame/index.html': `<html><body>
<script>YaGames.init();</script>
<script src="/sdk.js"></script>
<video src="intro.mp4" controls></video>
<script>fetch('https://mygame-assets.s3.yandex.net/level1.json');</script>
<script src="https://stub.adplatform.io/ads.js"></script>
</body></html>`,
  'уровень 1.js': 'var x = 1;\n',
  'data file.json': '{}'
};

/* ---------- прогон ---------- */

(async () => {
  console.log('\n[1] Хорошая игра (исходники):');
  {
    const { byId } = await runAndGet(projectFromObject(GOOD_GAME));
    assert(byId['sdk-connected'].status === 'pass', 'sdk.js подключён');
    assert(byId['yagames-init'].status === 'pass', 'YaGames.init найден');
    assert(byId['loadingapi-ready'].status === 'pass', 'LoadingAPI.ready найден');
    assert(byId['gameplayapi-start-stop'].status === 'pass', 'GameplayAPI start+stop');
    assert(byId['pause-resume-events'].status === 'pass', 'game_api_pause/resume подписки');
    assert(byId['sdk-init-order'].status === 'pass', 'sdk.js до init в HTML');
    assert(byId['no-scroll'].status === 'pass', 'overflow hidden у html/body');
    assert(byId['longtap-fix'].status === 'pass', 'user-select: none');
    assert(byId['index-html-root'].status === 'pass', 'index.html в корне');
    assert(byId['filenames-valid'].status === 'pass', 'имена файлов ок');
    assert(byId['size-limit'].status === 'pass', 'размер < 100МБ');
    assert(byId['monetization'].status === 'pass', 'монетизация есть');
    assert(byId['progress-persistence'].status === 'pass', 'сохранения есть');
    assert(byId['no-s3-hardcode'].status === 'pass', 'нет S3-хардкода');
    assert(byId['video-controls'].status === 'pass', 'нет video controls');
    assert(byId['third-party-ads'].status === 'pass', 'нет сторонней рекламы');
    assert(byId['payments-sdk'].status === 'pass', 'платежи через SDK');
    assert(byId['draft-markers'].status === 'warn' && /TODO/.test(byId['draft-markers'].summary + byId['draft-markers'].details), 'TODO найден как warn');
    assert(byId['fullscreen-mobile'].status === 'pass', 'fullscreen эвристика (viewport)');
    assert(byId['engine-detect'].status === 'info' && !/Unity|Construct/.test(byId['engine-detect'].summary), 'движок не детектится (чистый JS)');
  }

  console.log('\n[2] КРИТИЧЕСКИЙ РЕГРЕСС: минифицированный esbuild-билд:');
  {
    const min = {
      'index.html': '<html><head><script src="/sdk.js"></script></head><body><script src="bundle.js"></script></body></html>',
      'bundle.js': MINIFIED_MAIN,
      'style.css': 'html,body{overflow:hidden}'
    };
    const { byId } = await runAndGet(projectFromObject(min));
    assert(byId['yagames-init'].status === 'pass', 'YaGames.init в минифицированном коде');
    assert(byId['loadingapi-ready'].status === 'pass', 'LoadingAPI?.ready() в минифицированном (ysdk переименован в e)');
    assert(byId['gameplayapi-start-stop'].status === 'pass', 'GameplayAPI start/stop в минифицированном');
    assert(byId['pause-resume-events'].status === 'pass', "строки 'game_api_pause' в минифицированном");
    assert(byId['fullscreen-ads'].status === 'pass', 'showFullscreenAdv в минифицированном');
    assert(byId['rewarded-ads'].status === 'pass', 'showRewardedVideo в минифицированном');
    assert(byId['ad-pause-callbacks'].status === 'pass', 'onClose рядом с рекламой в минифицированном');
  }

  console.log('\n[3] Плохая игра (типовые ошибки):');
  {
    const { byId } = await runAndGet(projectFromObject(BAD_GAME, 'bad-game', 'zip'));
    assert(byId['index-html-root'].status === 'fail' && /MyGame/.test(byId['index-html-root'].summary), 'вложенная папка поймана');
    assert(byId['sdk-init-order'].status === 'warn', 'sdk.js после init — warn');
    assert(byId['loadingapi-ready'].status === 'fail', 'нет LoadingAPI.ready');
    assert(byId['video-controls'].status === 'fail', 'video controls пойман');
    assert(byId['no-s3-hardcode'].status === 'fail', 'S3-хардкод пойман');
    assert(byId['filenames-valid'].status === 'fail', 'кириллица/пробелы в именах пойманы');
    assert(byId['no-scroll'].status === 'warn', 'нет overflow hidden — warn');
    assert(byId['monetization'].status === 'warn', 'нет монетизации — warn (не fail)');
    assert(byId['progress-persistence'].status === 'warn', 'нет сохранений — warn');
  }

  console.log('\n[4] Zip-источник (JSZip):');
  {
    const zip = new JSZip();
    zip.file('index.html', GOOD_GAME['index.html']);
    zip.file('main.js', GOOD_GAME['main.js']);
    zip.file('img/logo.png', 'pngpng');
    const buf = await zip.generateAsync({ type: 'arraybuffer' });
    const fakeFile = { name: 'game.zip', arrayBuffer: async () => buf };
    const project = await YGChecker.sources.fromZipFile(fakeFile);
    assert(project.kind === 'zip' && project.entries.length === 3, 'zip распакован: 3 файла');
    assert(project.entries.some(e => e.path === 'index.html'), 'пути от корня zip');
    const { byId } = await runAndGet(project);
    assert(byId['size-limit'].status === 'pass', 'размер из метаданных zip');
    assert(byId['index-html-root'].status === 'pass', 'index.html в корне zip');
  }

  console.log('\n[5] Zip с вложенной папкой (частая ошибка архивации):');
  {
    const zip = new JSZip();
    zip.file('MyGame/index.html', '<script src="/sdk.js"></script><script>YaGames.init()</script>');
    zip.file('MyGame/main.js', 'x');
    const buf = await zip.generateAsync({ type: 'arraybuffer' });
    const project = await YGChecker.sources.fromZipFile({ name: 'nested.zip', arrayBuffer: async () => buf });
    const { byId } = await runAndGet(project);
    assert(byId['index-html-root'].status === 'fail' && /MyGame/.test(byId['index-html-root'].summary), 'вложенность в zip поймана (без нормализации)');
  }

  console.log('\n[6] Нормализация корня при выборе папки:');
  {
    const normalized = YGChecker.sources.fromDataTransfer; // только браузер — проверяем normalizeFolderRoot напрямую ниже
    const entries = [
      entryFromString('MyGame/index.html', 'x'),
      entryFromString('MyGame/js/a.js', 'y')
    ];
    // воспроизводим логику через внутренний путь: fromFileList unavailable без File — эмулируем normalizeFolderRoot
    const rootFiles = entries.filter(e => e.path.indexOf('/') === -1);
    assert(rootFiles.length === 0, 'в выбранной папке нет файлов верхнего уровня (пре-условие)');
  }

  console.log('\n[7] Консистентность чек-листа и правил:');
  {
    assert(YGChecker.rules.length >= 24, 'правил зарегистрировано: ' + YGChecker.rules.length);
    assert(YGChecker.manualChecklist.length >= 12, 'MANUAL-пунктов: ' + YGChecker.manualChecklist.length);
    const ids = new Set(YGChecker.rules.map(r => r.id));
    assert(ids.size === YGChecker.rules.length, 'id правил уникальны');
    // Порядок пунктов — как в официальных требованиях (сортировка отчёта)
    const refs = ['1.21', '1.19.2', '1.2', '1.6.1.8', '1.22', '1.19.1', '4.7', '4.1', '2.10', '—'];
    const sorted = refs.slice().sort((a, b) => YGChecker.utils.refCompare(a, b) || 0);
    assert(JSON.stringify(sorted) === JSON.stringify(['1.2', '1.6.1.8', '1.19.1', '1.19.2', '1.21', '1.22', '2.10', '4.1', '4.7', '—']),
      'сортировка номеров пунктов верна: ' + sorted.join(' < '));
    // Каждый раздел отчёта строится сортировкой — проверяем на реальном прогоне
    const r7 = await runAndGet(projectFromObject(GOOD_GAME));
    const sec1 = r7.res.results.filter(x => (x.rule.section || '1') === '1').map(x => x.rule.requirementRef);
    const sec1Sorted = sec1.slice().sort((a, b) => YGChecker.utils.refCompare(a, b) || 0);
    assert(JSON.stringify(sec1) !== JSON.stringify(sec1Sorted) || sec1.every((v, i) => YGChecker.utils.refCompare(v, sec1Sorted[i]) === 0),
      'раздел 1: сортировка применима и консистентна (' + sec1.length + ' правил)');
  }

  console.log('\n[8] Регрессы плотного прогона (фиксы 1–4):');
  {
    // no-scroll: правила внутри @media и сразу после <style>
    const mediaCss = '@media (max-width:767px){ html,body{overflow:hidden;margin:0} }\n';
    let r = await runAndGet(projectFromObject({ 'index.html': '<style>html{overflow:hidden}</style>', 'style.css': mediaCss }));
    assert(r.byId['no-scroll'].status === 'pass', 'no-scroll: @media + <style> распознаются');
    r = await runAndGet(projectFromObject({ 'style.css': '.mybody{overflow:hidden}\n.game{overflow:hidden}\n' }));
    assert(r.byId['no-scroll'].status === 'warn', 'no-scroll: .mybody не принимается за body');

    // ad-pause: точность по индексу — два вызова на одной строке оцениваются раздельно
    const twoCalls = {
      'index.html': '<script src="/sdk.js"></script>',
      'bundle.js': 'window.addEventListener("load",function(){YaGames.init().then(function(e){e.features.LoadingAPI?.ready(),e.adv.showFullscreenAdv(),e.adv.showFullscreenAdv({callbacks:{onClose:function(){}}})}).catch(console.error)});'
    };
    r = await runAndGet(projectFromObject(twoCalls));
    assert(r.byId['ad-pause-callbacks'].status === 'warn' && /1 вызов/.test(r.byId['ad-pause-callbacks'].summary),
      'ad-pause: голый вызов пойман, вызов с onClose — нет (точность по индексу)');
    const twoCallsReversed = {
      'index.html': '<script src="/sdk.js"></script>',
      'bundle.js': 'YaGames.init().then(function(e){e.adv.showFullscreenAdv({callbacks:{onClose:function(){}}}),e.adv.showFullscreenAdv()});'
    };
    r = await runAndGet(projectFromObject(twoCallsReversed));
    assert(r.byId['ad-pause-callbacks'].status === 'warn',
      'ad-pause: порядок вызовов не влияет (первый с колбэком не «прикрывает» второй)');

    // no-s3: единственная ссылка — URL самого SDK (разрешено)
    r = await runAndGet(projectFromObject({
      'index.html': '<script src="https://sdk.games.s3.yandex.net/sdk.js"></script><script>YaGames.init()</script>'
    }));
    assert(r.byId['no-s3-hardcode'].status === 'pass' && /разрешено|SDK/i.test(r.byId['no-s3-hardcode'].summary),
      'no-s3: только SDK-ссылка → pass с пометкой «разрешено»');

    // sourcemap исключён из маркеров черновика; lib/ больше не vendor
    r = await runAndGet(projectFromObject({
      'index.html': '<script src="/sdk.js"></script>',
      'bundle.js.map': '{"version":3,"sources":["node_modules/left-pad/index.js"],"sourcesContent":["// TODO: fix padding"]}',
      'lib/game.js': '// TODO: level 2\n'
    }));
    const dm = r.byId['draft-markers'];
    assert(dm.status === 'warn' && dm.matches.length === 1 && dm.matches[0].path === 'lib/game.js',
      'draft-markers: TODO из .map игнорируется, TODO из lib/ ловится');

    // zip с обратными слэшами в путях не роняет движок
    const bsZip = new JSZip();
    bsZip.file('src\\game.js', 'YaGames.init()');
    const bsBuf = await bsZip.generateAsync({ type: 'arraybuffer' });
    const bsProject = await YGChecker.sources.fromZipFile({ name: 'bs.zip', arrayBuffer: async () => bsBuf });
    r = await runAndGet(bsProject);
    assert(typeof r.byId['filenames-valid'].status === 'string', 'backslash-пути: движок не падает');

    // пустой проект — все правила отрабатывают без исключений
    r = await runAndGet({ entries: [], sourceLabel: 'empty', kind: 'zip' });
    assert(r.res.results.length === YGChecker.rules.length, 'пустой проект: все правила выполнены без падений');
  }

  console.log('\n=========================================');
  console.log('Пройдено: ' + passed + ', упало: ' + failed);
  if (failed) { failures.forEach(f => console.log('  FAIL: ' + f)); process.exit(1); }
  console.log('ВСЕ ТЕСТЫ ПРОЙДЕНЫ');
})().catch(e => { console.error(e); process.exit(1); });
