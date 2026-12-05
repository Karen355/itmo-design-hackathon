const STORAGE_KEY = "pogreshnost-arcade-v3";

const phrases = [
  ["СОВЕРШИТЬ", "ошибку"],
  ["ПОПРОБОВАТЬ", "иначе"],
  ["СДЕЛАТЬ", "не так"],
  ["НАЧАТЬ", "криво"]
];

const runnerObstacles = [0, 2, 1, 0, 2, 1];
const giftOptions = [
  { label: "Рамка с семейным фото", points: 0 },
  { label: "Фотоальбом без фотографий", points: 1 },
  { label: "Рамка с фото незнакомца", points: 2 },
  { label: "Гироскутер вместо фоторамки", points: 3 }
];
const dishOptions = [
  { label: "Ягоды", points: 0 }, { label: "Мята", points: 1 },
  { label: "Солёный огурец", points: 2 }, { label: "Горчица", points: 3 },
  { label: "Шоколад", points: 0 }, { label: "Чеснок", points: 3 }
];
const flappyGaps = [50, 42, 60, 48];
const GAME_COUNT = 10;
const freshState = () => ({
  screen: "landing", round: 0, drops: 0, tetrisCells: Array(30).fill(0),
  shapeIndex: 0, shapeScore: 0, mosaicTiles: [], forbiddenPressed: false, numberChoice: null,
  runnerLane: 1, runnerWave: 0, runnerPhase: 0, runnerScore: 0,
  runnerRunning: false, giftChoice: null, dishPicks: [], dishScore: 0,
  parkingX: 50, parkingAngle: 0, parkingMoves: 0,
  birdY: 50, flappyWave: 0, flappyPhase: 0, flappyScore: 0, flappyRunning: false,
  feedback: ""
});

function restoreState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (saved && ["landing", "game", "result"].includes(saved.screen) &&
        Number.isInteger(saved.round) && saved.round >= 0 && saved.round < GAME_COUNT) {
      return { ...freshState(), ...saved, runnerRunning: false, flappyRunning: false };
    }
  } catch (_) { /* Play without storage. */ }
  return freshState();
}

let state = restoreState();
let phraseIndex = 0;
let runnerTimer = null;
let flappyTimer = null;
let pointerStartX = null;
let shapeDrag = null;

function save() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* Play without storage. */ }
}

function shell(content) {
  const exactLayout = state.screen === "landing" || state.screen === "game" && exactRounds.has(state.round);
  return `<div class="site-shell ${exactLayout ? "sketch-shell" : ""} ${state.screen === "landing" ? "home-shell" : state.screen === "game" ? "playing-shell" : ""}">
    <header class="site-header">
      <button class="brand" type="button" data-action="home" aria-label="Погрешность, на главную">Погрешность.</button>
      <button class="top-link" type="button" data-action="about" aria-label="Об игре">?</button>
    </header>
    <div class="site-main">${content}</div>
    ${exactLayout ? "" : `<footer class="site-footer">${state.screen === "game" ? `<button class="home-bottom" type="button" data-action="home" aria-label="Главная">${sketchImage("home")}</button>` : `<span>Позволь себе ошибку.</span><span>Игры · без регистрации</span>`}</footer>`}
    <dialog class="about-dialog" id="about-dialog" aria-labelledby="about-title">
      <button class="text-button" type="button" data-action="close-about">Закрыть ×</button>
      <h2 id="about-title">Играем наоборот.</h2>
      <p>Выбери неподходящую фигуру, испорти поле, врежься в препятствие и попробуй ещё несколько игр наоборот. Здесь привычные ошибки приносят очки. Можно остановиться после любой игры.</p>
      <p>Это игровой прототип, а не психологическая помощь. Регистрация и личные данные не нужны.</p>
    </dialog>
  </div>`;
}

function landing() {
  return `<main class="sketch-canvas landing-sketch" aria-labelledby="page-title">
    <img class="landing-layer" src="./assets/landing-sketch/headline-mark.svg" alt="">
    <h1 id="page-title" class="landing-title" tabindex="-1" data-original="true">
      <span class="sr-only">Совершить ошибку</span>
      <img class="landing-layer landing-lettering" src="./assets/landing-sketch/headline-letters.svg" alt="">
      <span class="landing-phrase" aria-hidden="true"><span class="phrase-top">СОВЕРШИТЬ</span><span class="phrase-bottom">ошибку</span></span>
    </h1>
    <div class="landing-start-art" aria-hidden="true">
      <img class="landing-layer" src="./assets/landing-sketch/button-shape.svg" alt="">
      <img class="landing-layer" src="./assets/landing-sketch/button-label.svg" alt="">
    </div>
    <button class="sketch-hit landing-start" type="button" data-action="start" aria-label="Сделать хрень! Начать игры"></button>
    <img class="landing-layer landing-mascot" src="./assets/landing-sketch/mascot.svg" alt="">
  </main>`;
}

function gameHeader(number, backAction = "home") {
  if (state.screen === "game") return `<div class="flow-top"><button class="skip-game" type="button" data-action="skip-game" aria-label="Другая игра">${sketchImage("next-game")}</button></div>`;
  return `<div class="flow-top"><button class="text-button back-odd" type="button" data-action="${backAction}">← Назад</button><span class="arcade-label">ERROR ${String(number).padStart(3, "0")} / ${String(GAME_COUNT).padStart(2, "0")}</span></div>`;
}

function motivation(message) {
  return `<p class="game-feedback" role="status">${message}</p>`;
}

function reverseTetris() {
  return `<main class="game-page reverse-page">${gameHeader(2, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 2 / тетрис наоборот</p><h1 id="page-title" tabindex="-1">Испорти <em>поле.</em></h1><p>Брось четыре кусочка. Здесь дыры и неровности — удачный результат.</p><p class="game-progress">Ходов: ${state.drops} из 4</p>${motivation(state.feedback || "Каждый неровный ход засчитывается.")}</div>
      <div class="tetris-wrap"><div class="tetris-grid" role="img" aria-label="Поле: брошено ${state.drops} из 4 кусочков">${state.tetrisCells.map(value => `<span class="tetris-cell ${value ? `filled filled-${value % 4}` : ""}"></span>`).join("")}</div>
        <div class="drop-controls" aria-label="Выбери столбец для падения">${[0, 1, 2, 3, 4].map(column => `<button class="drop-button" type="button" data-action="drop-block" data-value="${column}" ${state.drops >= 4 ? "disabled" : ""} aria-label="Бросить кусочек в столбец ${column + 1}">↓</button>`).join("")}</div>
        ${state.drops >= 4 ? `<button class="primary-button game-finish" type="button" data-action="finish-game">Поле испорчено ↗</button>` : `<p class="control-hint">Стрелки для броска — внизу.</p>`}
      </div>
    </div>
  </main>`;
}

function runnerGame() {
  const obstacle = runnerObstacles[state.runnerWave] ?? 1;
  return `<main class="game-page runner-page">${gameHeader(3, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 3 / ранер наоборот</p><h1 id="page-title" tabindex="-1">Врежься <em>нарочно.</em></h1><p>Выбери дорожку с препятствием. За столкновение здесь дают очко.</p><p class="game-progress" data-runner-score>Столкновений: ${state.runnerScore} из 6</p>${motivation(state.feedback || "Промах тоже не страшен. Будет следующий шанс.")}</div>
      <div class="runner-wrap"><div class="runner-board" data-runner-board role="img" aria-label="Три дорожки. Игрок на дорожке ${state.runnerLane + 1}, препятствие на дорожке ${obstacle + 1}."><div class="runner-lanes"><i></i><i></i></div>${state.runnerRunning ? `<span class="runner-obstacle" style="left:${(obstacle + .5) * 33.333}%;top:${8 + state.runnerPhase * 22}%" aria-hidden="true">×</span>` : ""}<span class="runner-player" style="left:${(state.runnerLane + .5) * 33.333}%" aria-hidden="true">●</span><span class="runner-track-note">цель: столкнуться</span></div>
        <div class="runner-controls">${state.runnerRunning ? `<button class="secondary-button" type="button" data-action="runner-left" aria-label="Перейти на дорожку слева">← Влево</button><button class="secondary-button" type="button" data-action="runner-right" aria-label="Перейти на дорожку справа">Вправо →</button>` : `<button class="primary-button" type="button" data-action="runner-start">Начать заезд ↗</button>`}</div>
        <p class="control-hint">Можно также свайпать по полю или нажимать ← → на клавиатуре.</p>
      </div>
    </div>
  </main>`;
}

function giftGame() {
  const choice = state.giftChoice;
  const picked = choice === null ? null : giftOptions[choice];
  return `<main class="game-page gift-page">${gameHeader(4, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 4 / подарок мимо</p><h1 id="page-title" tabindex="-1">Не тот <em>подарок.</em></h1><p>Бабушка попросила рамку с семейным фото. Что подарить максимально мимо её просьбы?</p>${motivation(picked ? `+${picked.points} за несовпадение. ${picked.points === 3 ? "Попал мимо как надо." : "Можно ошибиться ещё сильнее."}` : "Здесь нет оценки твоих настоящих подарков.")}</div>
      <div class="game-board gift-board"><div class="gift-stamp" aria-hidden="true">🎁</div><div class="gift-options">${giftOptions.map((option, index) => `<button class="gift-option ${choice === index ? "selected" : ""}" type="button" data-action="gift-choice" data-value="${index}" ${picked ? "disabled" : ""}><span class="arcade-label">0${index + 1}</span><strong>${option.label}</strong></button>`).join("")}</div>
        <div class="game-controls">${picked ? `<button class="primary-button" type="button" data-action="finish-game">Посмотреть результат ↗</button>` : `<span class="control-hint">Выбери один подарок.</span>`}</div></div></div>
  </main>`;
}

function dishGame() {
  const full = state.dishPicks.length >= 3;
  const chosen = state.dishPicks.map(index => dishOptions[index].label);
  return `<main class="game-page dish-page">${gameHeader(5, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 5 / только на экране</p><h1 id="page-title" tabindex="-1">Собери <em>не то.</em></h1><p>Есть виртуальный ванильный десерт. Выбери три добавки, которые хуже всего к нему подходят. Готовить ничего не нужно.</p><p class="game-progress">Добавок: ${state.dishPicks.length} из 3 · ${state.dishScore} очков</p>${motivation(state.feedback || "Чем неожиданнее сочетание, тем больше очков.")}</div>
      <div class="dish-wrap"><div class="dish-plate" aria-label="Виртуальное блюдо: ${chosen.length ? chosen.join(", ") : "пока без добавок"}"><span class="dish-base">десерт</span>${chosen.map((item, index) => `<span class="dish-ingredient ingredient-${index}">${item}</span>`).join("")}</div><div class="dish-options">${dishOptions.map((option, index) => `<button class="dish-option" type="button" data-action="dish-pick" data-value="${index}" ${full || state.dishPicks.includes(index) ? "disabled" : ""}>${option.label}</button>`).join("")}</div>
        ${full ? `<button class="primary-button game-finish" type="button" data-action="finish-game">Блюдо готово ↗</button>` : `<p class="control-hint">Добавки выбираются под тарелкой.</p>`}</div></div>
  </main>`;
}

function flappyGame() {
  const center = flappyGaps[state.flappyWave] ?? 50;
  const top = center - 15;
  const bottom = center + 15;
  return `<main class="game-page flappy-page">${gameHeader(7, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 7 / птичка наоборот</p><h1 id="page-title" tabindex="-1">Не в <em>дырку.</em></h1><p>Нажимай «Взмах», чтобы менять высоту птички. Здесь очко дают за касание трубы.</p><p class="game-progress" data-flappy-score>Столкновений: ${state.flappyScore} из 4</p>${motivation(state.feedback || "Если пролетишь чисто, будет ещё попытка.")}</div>
      <div class="flappy-wrap"><div class="flappy-board" role="img" aria-label="Птичка на высоте ${state.birdY} процентов, трубы движутся навстречу"><span class="flappy-bird" style="top:${state.birdY}%" aria-hidden="true">●›</span>${state.flappyRunning ? `<span class="flappy-pipe pipe-top" style="left:${100 - state.flappyPhase * 9}%;height:${top}%"></span><span class="flappy-pipe pipe-bottom" style="left:${100 - state.flappyPhase * 9}%;height:${100 - bottom}%"></span>` : ""}<span class="flappy-note">не попадай в зазор</span></div>
        <div class="flappy-controls">${state.flappyRunning ? `<button class="primary-button" type="button" data-action="flap">Взмах ↑</button>` : `<button class="primary-button" type="button" data-action="flappy-start">Начать полёт ↗</button>`}</div><p class="control-hint">Можно также нажимать пробел или касаться поля.</p></div></div>
  </main>`;
}

function game() {
  return [shapeGame, reverseTetris, runnerGame, giftGame, dishGame, sketchParkingGame, flappyGame, mosaicGame, forbiddenGame, numberGame][state.round]();
}

function result() {
  const copy = [
    { title: "Фигурки мимо", line: `Три фигуры, три промаха и ${state.shapeScore} из 9 очков.`, note: "Первую ошибку уже можно зачесть." },
    { title: "Поле испорчено.", line: "Четыре неровных хода — именно то, что требовалось. Не каждый пробел нужно заполнять.", note: "Сделал не по правилам — игра продолжается." },
    { title: "Заезд окончен.", line: `Столкновений: ${state.runnerScore} из 6. Здесь за них дают очки, а не отнимают.`, note: "Ошибаться можно ещё." },
    { title: "Подарок не тот.", line: `Ты набрал ${state.giftChoice === null ? 0 : giftOptions[state.giftChoice].points} из 3 очков за несовпадение с просьбой. Это был только шуточный выбор на экране.`, note: "Промахнулся с идеей? Можно придумать следующую." },
    { title: "Блюдо странное.", line: `Сочетание принесло ${state.dishScore} очков. На экране можно смешать всё, что угодно.`, note: "Нелепая комбинация тоже может рассмешить." },
    { title: "Стоит криво", line: `Машинка ушла с разметки и набрала ${parkingScore()} из 9 очков.`, note: "Иногда под углом интереснее." },
    { title: "Полёт окончен", line: `Касаний трубы: ${state.flappyScore} из 4. Здесь за это дают очки.`, note: "Ещё один полёт — ещё один шанс." },
    { title: "Узор готов", line: "Шесть плиток разбиты. Посмотри, какой узор из них получился.", note: "Убрать лишнее тоже бывает удачным ходом." },
    { title: "Кнопка нажата", line: "Ты нарушил игровое правило и получил очко.", note: "Нажал — и ничего страшного." },
    { title: "Ответ мимо", line: `Твой ответ: ${numericAnswers[state.numberChoice]}. Чем дальше от √3487, тем больше очков.`, note: "Иногда приятно промахнуться нарочно." }
  ][state.round];
  return `<main class="game-page result-page">${gameHeader(state.round + 1, "home")}
    <div class="result-layout"><img class="result-art" src="./assets/handdrawn-icon.png" alt="" aria-hidden="true"><div class="result-copy"><p class="eyebrow">Игра ${state.round + 1} из ${GAME_COUNT} · пройдена</p><h1 id="page-title" tabindex="-1">${copy.title}</h1><p>${copy.line}</p><p class="result-note">${copy.note}</p><div class="result-actions"><button class="primary-button" type="button" data-action="next-game">${state.round === GAME_COUNT - 1 ? "Начать круг заново" : "Следующая игра"} ↗</button><button class="secondary-button" type="button" data-action="replay">Повторить игру</button><button class="text-button" type="button" data-action="home">На главную</button></div></div></div>
  </main>`;
}

function fitHeroTitle() {
  const top = document.querySelector(".landing-phrase .phrase-top");
  const phrase = top?.parentElement;
  if (!phrase || phrase.offsetWidth === 0) return;
  top.style.setProperty("--fit", phrase.clientWidth / top.offsetWidth);
}

function render(focus = false) {
  const view = state.screen === "landing" ? landing() : state.screen === "game" ? game() : result();
  document.getElementById("app").innerHTML = shell(view);
  save();
  if (focus) {
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => document.getElementById("page-title")?.focus({ preventScroll: true }));
  }
}

function stopRunner() {
  if (runnerTimer) clearInterval(runnerTimer);
  runnerTimer = null;
  state.runnerRunning = false;
}

function stopFlappy() {
  if (flappyTimer) clearInterval(flappyTimer);
  flappyTimer = null;
  state.flappyRunning = false;
}

function move(screen) {
  if (state.round === 2 && state.screen === "game" && screen !== "game") stopRunner();
  if (state.round === 6 && state.screen === "game" && screen !== "game") stopFlappy();
  state.screen = screen;
  render(true);
}

function resetRound(round) {
  stopRunner();
  stopFlappy();
  state.round = round;
  state.feedback = "";
  if (round === 0) { state.shapeIndex = 0; state.shapeScore = 0; }
  if (round === 1) { state.drops = 0; state.tetrisCells = Array(30).fill(0); }
  if (round === 2) { state.runnerLane = 1; state.runnerWave = 0; state.runnerPhase = 0; state.runnerScore = 0; }
  if (round === 3) state.giftChoice = null;
  if (round === 4) { state.dishPicks = []; state.dishScore = 0; }
  if (round === 5) { state.parkingX = 50; state.parkingAngle = 0; state.parkingMoves = 0; }
  if (round === 6) { state.birdY = 50; state.flappyWave = 0; state.flappyPhase = 0; state.flappyScore = 0; }
  if (round === 7) state.mosaicTiles = [];
  if (round === 8) state.forbiddenPressed = false;
  if (round === 9) state.numberChoice = null;
  move("game");
}

function updateRunnerUI() {
  const obstacle = runnerObstacles[state.runnerWave] ?? 1;
  const board = document.querySelector(".runner-board");
  const obstacleEl = document.querySelector(".runner-obstacle");
  const player = document.querySelector(".runner-player");
  if (obstacleEl) {
    obstacleEl.style.left = `${(obstacle + .5) * 33.333}%`;
    obstacleEl.style.top = `${8 + state.runnerPhase * 22}%`;
  }
  if (player) player.style.left = `${(state.runnerLane + .5) * 33.333}%`;
  if (board) board.setAttribute("aria-label", `Три дорожки. Игрок на дорожке ${state.runnerLane + 1}, препятствие на дорожке ${obstacle + 1}.`);
  const score = document.querySelector("[data-runner-score]");
  if (score) score.textContent = `Столкновений: ${state.runnerScore} из 6`;
  const feedback = document.querySelector(".game-feedback");
  if (feedback) feedback.textContent = state.feedback;
}

function startRunner() {
  if (runnerTimer) return;
  state.runnerRunning = true;
  render();
  runnerTimer = window.setInterval(() => {
    if (state.screen !== "game" || state.round !== 2) { stopRunner(); return; }
    state.runnerPhase += 1;
    if (state.runnerPhase >= 4) {
      const hit = state.runnerLane === runnerObstacles[state.runnerWave];
      if (hit) state.runnerScore += 1;
      state.feedback = hit ? "Столкновение! +1 очко. Отличный неправильный ход." : "Не попал. Ничего страшного, дальше ещё будет шанс.";
      state.runnerWave += 1;
      state.runnerPhase = 0;
      if (state.runnerWave >= runnerObstacles.length) { stopRunner(); move("result"); return; }
    }
    updateRunnerUI();
    save();
  }, 620);
}

function shiftRunner(direction) {
  if (!state.runnerRunning) return;
  state.runnerLane = Math.max(0, Math.min(2, state.runnerLane + direction));
  updateRunnerUI();
  save();
}

function updateFlappyUI() {
  const center = flappyGaps[state.flappyWave] ?? 50;
  const x = `${100 - state.flappyPhase * 9}%`;
  const bird = document.querySelector(".flappy-bird");
  const upper = document.querySelector(".pipe-top");
  const lower = document.querySelector(".pipe-bottom");
  if (bird) bird.style.top = `${state.birdY}%`;
  if (upper) { upper.style.left = x; upper.style.height = `${center - 15}%`; }
  if (lower) { lower.style.left = x; lower.style.height = `${85 - center}%`; }
  const board = document.querySelector(".flappy-board");
  if (board) board.setAttribute("aria-label", `Птичка на высоте ${state.birdY} процентов, трубы движутся навстречу`);
  const score = document.querySelector("[data-flappy-score]");
  if (score) score.textContent = `Столкновений: ${state.flappyScore} из 4`;
  const feedback = document.querySelector(".game-feedback");
  if (feedback) feedback.textContent = state.feedback;
}

function startFlappy() {
  if (flappyTimer) return;
  state.flappyRunning = true;
  render();
  flappyTimer = window.setInterval(() => {
    if (state.screen !== "game" || state.round !== 6) { stopFlappy(); return; }
    state.birdY = Math.min(87, state.birdY + 4);
    state.flappyPhase += 1;
    if (state.flappyPhase >= 9) {
      const gap = flappyGaps[state.flappyWave];
      const hit = state.birdY < gap - 15 || state.birdY > gap + 15;
      if (hit) state.flappyScore += 1;
      state.feedback = hit ? "Труба задета. +1 очко за неправильный полёт." : "Пролетел в зазор. Ничего, следующая труба близко.";
      state.flappyWave += 1;
      state.flappyPhase = 0;
      if (state.flappyWave >= flappyGaps.length) { stopFlappy(); move("result"); return; }
    }
    updateFlappyUI();
    save();
  }, 360);
}

function flap() {
  if (!state.flappyRunning) return;
  state.birdY = Math.max(10, state.birdY - 13);
  updateFlappyUI();
  save();
}

function renderSketchAction(focusTarget) {
  render();
  const target = document.querySelector(focusTarget) || document.querySelector("[data-action='finish-game']");
  target?.focus({ preventScroll: true });
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "about") { document.getElementById("about-dialog").showModal(); return; }
  if (action === "close-about") { document.getElementById("about-dialog").close(); return; }
  if (action === "home") { move("landing"); return; }
  if (action === "start") { resetRound(0); return; }
  if (action === "shape-place") {
    const piece = shapePieces[state.shapeIndex];
    if (!piece) return;
    const score = piece.points[Number(button.dataset.value)];
    state.shapeIndex += 1;
    state.shapeScore += score;
    state.feedback = score === 3 ? "+3. Совсем мимо!" : `+${score}. Фигурка нашла неожиданное место.`;
    renderSketchAction("[data-action='shape-place']:enabled");
    return;
  }
  if (action === "break-tile") {
    const tile = Number(button.dataset.value);
    if (state.mosaicTiles.length >= 6 || state.mosaicTiles.includes(tile)) return;
    state.mosaicTiles.push(tile);
    state.feedback = `${state.mosaicTiles.length} из 6. Узор меняется.`;
    renderSketchAction("[data-action='break-tile']:enabled");
    return;
  }
  if (action === "press-forbidden" && !state.forbiddenPressed) {
    state.forbiddenPressed = true;
    state.feedback = "Нажал — и ничего страшного.";
    renderSketchAction("[data-action='finish-game']");
    return;
  }
  if (action === "answer-number" && state.numberChoice === null) {
    state.numberChoice = Number(button.dataset.value);
    const score = numericPoints[state.numberChoice];
    state.feedback = score === 4 ? "+4. Самый дальний промах!" : `+${score}. Точного ответа среди вариантов нет.`;
    renderSketchAction("[data-action='finish-game']");
    return;
  }
  if (action === "drop-block") {
    if (state.drops >= 4) return;
    const column = Number(button.dataset.value);
    const cells = state.tetrisCells;
    const color = state.drops + 1;
    const place = (col, startRow) => {
      for (let row = startRow; row >= 0; row--) {
        const index = row * 5 + col;
        if (!cells[index]) { cells[index] = color; return; }
      }
    };
    place(column, 5);
    place(column, 4);
    place((column + 1 + state.drops) % 5, 4);
    state.drops += 1;
    state.feedback = ["Первый неровный ход. Так и надо.", "Ещё кусочек не на месте — отлично.", "Поле всё менее идеальное. Игра идёт как надо.", "Четыре неправильных хода засчитаны."][state.drops - 1];
    render();
    return;
  }
  if (action === "finish-game") { move("result"); return; }
  if (action === "runner-start") { startRunner(); return; }
  if (action === "runner-left") { shiftRunner(-1); return; }
  if (action === "runner-right") { shiftRunner(1); return; }
  if (action === "gift-choice") { if (state.giftChoice === null) { state.giftChoice = Number(button.dataset.value); render(); } return; }
  if (action === "dish-pick") {
    const index = Number(button.dataset.value);
    if (state.dishPicks.length >= 3 || state.dishPicks.includes(index)) return;
    state.dishPicks.push(index);
    state.dishScore += dishOptions[index].points;
    state.feedback = ["Первая добавка в деле.", "Сочетание становится всё неожиданнее.", "Три добавки — блюдо уже совсем не обычное."][state.dishPicks.length - 1];
    render();
    return;
  }
  if (action === "park-left" || action === "park-right" || action === "park-rotate") {
    if (action === "park-rotate") state.parkingAngle = (state.parkingAngle + 25) % 180;
    else state.parkingX = Math.max(18, Math.min(82, state.parkingX + (action === "park-left" ? -12 : 12)));
    state.parkingMoves += 1;
    state.feedback = parkingScore() ? "Машинка стоит под углом. Получилось!" : "Сдвинь и поверни машинку.";
    renderSketchAction(`[data-action='${action}']`);
    return;
  }
  if (action === "flappy-start") { startFlappy(); return; }
  if (action === "flap") { flap(); return; }
  if (action === "previous-result") { stopRunner(); stopFlappy(); state.round -= 1; move("result"); return; }
  if (action === "next-game") { resetRound((state.round + 1) % GAME_COUNT); return; }
  if (action === "skip-game") { resetRound((state.round + 1) % GAME_COUNT); return; }
  if (action === "replay") { resetRound(state.round); }
});

document.addEventListener("pointerdown", event => {
  const handle = event.target.closest("[data-shape-drag]");
  if (handle && event.isPrimary && event.button === 0) {
    shapeDrag = { id: event.pointerId, x: event.clientX, y: event.clientY, figure: document.querySelector(".shape-figure") };
    handle.setPointerCapture(event.pointerId);
  }
  if (event.target.closest("[data-runner-board]")) pointerStartX = event.clientX;
});
document.addEventListener("pointermove", event => {
  if (shapeDrag?.id !== event.pointerId) return;
  shapeDrag.figure.style.transform = `translate(${event.clientX - shapeDrag.x}px, ${event.clientY - shapeDrag.y}px)`;
});
document.addEventListener("pointerup", event => {
  if (shapeDrag?.id === event.pointerId) {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-action='shape-place']");
    shapeDrag.figure.style.transform = "";
    shapeDrag = null;
    target?.click();
    return;
  }
  if (pointerStartX === null || state.screen !== "game" || state.round !== 2) return;
  const delta = event.clientX - pointerStartX;
  pointerStartX = null;
  if (Math.abs(delta) > 25) shiftRunner(delta > 0 ? 1 : -1);
});
document.addEventListener("pointercancel", event => {
  if (shapeDrag?.id === event.pointerId) {
    shapeDrag.figure.style.transform = "";
    shapeDrag = null;
  }
  pointerStartX = null;
});
document.addEventListener("pointerdown", event => {
  if (event.target.closest(".flappy-board")) flap();
});
document.addEventListener("keydown", event => {
  if (state.screen === "game" && state.round === 6 && state.flappyRunning && event.code === "Space") {
    event.preventDefault();
    flap();
    return;
  }
  if (state.screen !== "game" || state.round !== 2 || !state.runnerRunning) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    shiftRunner(event.key === "ArrowLeft" ? -1 : 1);
  }
});

window.addEventListener("resize", fitHeroTitle);
document.fonts?.ready.then(fitHeroTitle);
window.setInterval(() => {
  if (state.screen !== "landing" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  phraseIndex = (phraseIndex + 1) % phrases.length;
  const [first, second] = phrases[phraseIndex];
  const top = document.querySelector(".phrase-top");
  const bottom = document.querySelector(".phrase-bottom");
  if (!top || !bottom) return;
  document.querySelector(".landing-title").dataset.original = String(phraseIndex === 0);
  top.textContent = first;
  bottom.textContent = second;
  fitHeroTitle();
  top.parentElement.animate([{ clipPath: "inset(-10% 100% -12% -3%)" }, { clipPath: "inset(-10% -3% -12% -3%)" }], { duration: 420, easing: "steps(15, end)" });
}, 2900);

render();
