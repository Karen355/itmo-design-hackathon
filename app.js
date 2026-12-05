const STORAGE_KEY = "pogreshnost-arcade-v3";

const phrases = [
  ["СОВЕРШИТЬ", "ошибку"],
  ["ПОПРОБОВАТЬ", "иначе"],
  ["СДЕЛАТЬ", "не так"],
  ["НАЧАТЬ", "криво"]
];

const quiz = [
  { prompt: "Круглый проём. Что хуже всего подойдёт?", gate: "M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76", options: [
    { label: "Круг", path: "M50 18a32 32 0 1 1 0 64a32 32 0 1 1 0-64", points: 0 },
    { label: "Овал", path: "M50 14c22 0 30 16 30 36S72 86 50 86 20 70 20 50 28 14 50 14Z", points: 1 },
    { label: "Квадрат", path: "M19 19h62v62H19Z", points: 2 },
    { label: "Звезда", path: "M50 5 61 36 94 35 68 55 78 88 50 69 22 88 32 55 6 35 39 36Z", points: 3 }
  ] },
  { prompt: "Квадратный проём. Что будет совсем мимо?", gate: "M16 16h68v68H16Z", options: [
    { label: "Каракуля", path: "M12 63c20-52 11 34 31-21s4 48 22-18 9 44 24-19", points: 3 },
    { label: "Квадрат", path: "M19 19h62v62H19Z", points: 0 },
    { label: "Прямоугольник", path: "M12 29h76v42H12Z", points: 1 },
    { label: "Треугольник", path: "M50 9 91 84H9Z", points: 2 }
  ] },
  { prompt: "Треугольный проём. Что не встанет никак?", gate: "M50 9 91 84H9Z", options: [
    { label: "Круг", path: "M50 18a32 32 0 1 1 0 64a32 32 0 1 1 0-64", points: 2 },
    { label: "Узкий треугольник", path: "M50 8 74 84H26Z", points: 1 },
    { label: "Каракуля", path: "M12 63c20-52 11 34 31-21s4 48 22-18 9 44 24-19", points: 3 },
    { label: "Треугольник", path: "M50 11 89 82H11Z", points: 0 }
  ] }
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
const GAME_COUNT = 7;
const freshState = () => ({
  screen: "landing", round: 0, quizIndex: 0, quizScore: 0,
  quizSelection: null, drops: 0, tetrisCells: Array(30).fill(0),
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

function save() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* Play without storage. */ }
}

function shell(content) {
  return `<div class="site-shell ${state.screen === "landing" ? "home-shell" : state.screen === "game" ? "playing-shell" : ""}">
    <header class="site-header">
      <button class="brand" type="button" data-action="home" aria-label="Погрешность, на главную">Погрешность.</button>
      <button class="top-link" type="button" data-action="about" aria-label="Об игре">?</button>
    </header>
    <div class="site-main">${content}</div>
    <footer class="site-footer">${state.screen === "game" ? `<button class="home-bottom" type="button" data-action="home">ГЛАВНАЯ</button>` : `<span>Позволь себе ошибку.</span><span>Игры · без регистрации</span>`}</footer>
    <dialog class="about-dialog" id="about-dialog" aria-labelledby="about-title">
      <button class="text-button" type="button" data-action="close-about">Закрыть ×</button>
      <h2 id="about-title">Играем наоборот.</h2>
      <p>Выбери неподходящую фигуру, испорти поле, врежься в препятствие и попробуй ещё несколько игр наоборот. Здесь привычные ошибки приносят очки. Можно остановиться после любой игры.</p>
      <p>Это игровой прототип, а не психологическая помощь. Регистрация и личные данные не нужны.</p>
    </dialog>
  </div>`;
}

function landing() {
  return `<main class="landing">
    <section class="hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <h1 id="page-title" tabindex="-1"><span class="hero-phrase"><span class="phrase-top ink-enter">СОВЕРШИТЬ</span><span class="phrase-bottom">ошибку</span></span></h1>
        <span class="hero-arrow" aria-hidden="true">↘</span>
      </div>
      <div class="hero-actions"><button class="big-button" type="button" data-action="start" aria-label="Начать игры"><span>СДЕЛАТЬ<br>ХРЕНЬ!</span><span class="arrow" aria-hidden="true">↗</span></button></div>
      <div class="hero-art" aria-hidden="true"><img class="hero-mascot" src="./assets/handdrawn-icon.png" alt=""></div>
    </section>
    <section class="game-list" aria-label="Игры">
      <p><b>01</b> Не та фигура.</p><p><b>02</b> Тетрис наоборот.</p><p><b>03</b> Врежься нарочно.</p>
      <p><b>04</b> Неправильный подарок.</p><p><b>05</b> Нелепое блюдо.</p><p><b>06</b> Кривая парковка.</p><p><b>07</b> Птичка наоборот.</p>
    </section>
  </main>`;
}

function gameHeader(number, backAction = "home") {
  if (state.screen === "game") return `<div class="flow-top"><button class="skip-game" type="button" data-action="skip-game">ДРУГАЯ ИГРА</button></div>`;
  return `<div class="flow-top"><button class="text-button back-odd" type="button" data-action="${backAction}">← Назад</button><span class="arcade-label">ERROR 00${number} / 07</span></div>`;
}

function motivation(message) {
  return `<p class="game-feedback" role="status">${message}</p>`;
}

function wrongAnswerGame() {
  const question = quiz[state.quizIndex];
  const selection = state.quizSelection;
  const result = selection === null ? null : question.options[selection];
  const feedback = !result ? "Выбирай смело. Даже подходящая фигура здесь не провал." :
    result.points === 3 ? "Максимально мимо. +3 очка. Так держать." :
    result.points === 2 ? "Далеко от ответа. +2 очка." :
    result.points === 1 ? "Немного ошибся. +1 очко." :
    "Фигура подошла. Ничего страшного — можно ещё раз.";
  return `<main class="game-page quiz-page">${gameHeader(1)}
    <div class="game-layout">
      <div class="game-copy"><p class="eyebrow">Игра 1 / самая неправильная</p><h1 id="page-title" tabindex="-1">Фигура <em>не та.</em></h1><p>Выбери фигуру, которая хуже всего подходит к проёму. Чем сильнее несовпадение — тем больше очков.</p><p class="game-progress">Проём ${state.quizIndex + 1} из ${quiz.length} · ${state.quizScore} очков</p></div>
      <div class="game-board quiz-board"><div class="quiz-question"><span>НАЙДИ ХУДШЕЕ СОВПАДЕНИЕ</span><strong>${question.prompt}</strong><svg class="gate-shape" viewBox="0 0 100 100" aria-hidden="true"><path d="${question.gate}"/></svg></div>
        <div class="game-options" aria-label="Варианты ответа">${question.options.map((option, index) => `<button class="game-option ${selection === index ? "selected" : ""}" type="button" data-action="quiz-choice" data-value="${index}" ${result ? "disabled" : ""}><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${option.path}"/></svg><span>${option.label}</span></button>`).join("")}</div>
        <div class="game-controls">${motivation(feedback)}${result ? `<button class="primary-button" type="button" data-action="quiz-next">${state.quizIndex === quiz.length - 1 ? "К результату" : "Дальше"} ↗</button>` : ""}</div>
      </div>
    </div>
  </main>`;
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

function parkingGame() {
  return `<main class="game-page parking-page">${gameHeader(6, "previous-result")}
    <div class="game-layout"><div class="game-copy"><p class="eyebrow">Игра 6 / игрушечная парковка</p><h1 id="page-title" tabindex="-1">Поставь <em>криво.</em></h1><p>Передвигай и поворачивай машинку. Цель — оставить её вне ровной разметки. Только на экране.</p><p class="game-progress">Ходов: ${state.parkingMoves}</p>${motivation(state.feedback || "Разметка здесь нарисована, а машина игрушечная.")}</div>
      <div class="parking-wrap"><div class="parking-board" role="img" aria-label="Игрушечная машина у парковочного места, положение ${state.parkingX} процентов, поворот ${state.parkingAngle} градусов"><span class="parking-bay">МЕСТО</span><span class="parking-car" style="left:${state.parkingX}%;transform:translate(-50%, -50%) rotate(${state.parkingAngle}deg)" aria-hidden="true">▰</span></div>
        <div class="parking-controls"><button class="secondary-button" type="button" data-action="park-left">← Влево</button><button class="secondary-button" type="button" data-action="park-rotate">↻ Повернуть</button><button class="secondary-button" type="button" data-action="park-right">Вправо →</button></div><button class="primary-button game-finish" type="button" data-action="finish-game">Оставить как есть ↗</button></div></div>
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
  return [wrongAnswerGame, reverseTetris, runnerGame, giftGame, dishGame, parkingGame, flappyGame][state.round]();
}

function result() {
  const copy = [
    { title: "Фигуры не встали.", line: `Ты набрал ${state.quizScore} из 9 очков за неподходящие фигуры. Можно попробовать ещё дальше от нужной формы.`, note: "Первую ошибку уже можно зачесть." },
    { title: "Поле испорчено.", line: "Четыре неровных хода — именно то, что требовалось. Не каждый пробел нужно заполнять.", note: "Сделал не по правилам — игра продолжается." },
    { title: "Заезд окончен.", line: `Столкновений: ${state.runnerScore} из 6. Здесь за них дают очки, а не отнимают.`, note: "Ошибаться можно ещё." },
    { title: "Подарок не тот.", line: `Ты набрал ${state.giftChoice === null ? 0 : giftOptions[state.giftChoice].points} из 3 очков за несовпадение с просьбой. Это был только шуточный выбор на экране.`, note: "Промахнулся с идеей? Можно придумать следующую." },
    { title: "Блюдо странное.", line: `Сочетание принесло ${state.dishScore} очков. На экране можно смешать всё, что угодно.`, note: "Нелепая комбинация тоже может рассмешить." },
    { title: "Стоит криво.", line: `Игрушечная машина сделала ${state.parkingMoves} ходов. В этой игре ровная разметка не цель.`, note: "На настоящей дороге правила остаются правилами." },
    { title: "Птичка врезалась.", line: `Касаний трубы: ${state.flappyScore} из 4. Здесь за это дают очки.`, note: "Ещё один полёт — ещё один шанс." }
  ][state.round];
  return `<main class="game-page result-page">${gameHeader(state.round + 1, "home")}
    <div class="result-layout"><img class="result-art" src="./assets/handdrawn-icon.png" alt="" aria-hidden="true"><div class="result-copy"><p class="eyebrow">Игра ${state.round + 1} из ${GAME_COUNT} · пройдена</p><h1 id="page-title" tabindex="-1">${copy.title}</h1><p>${copy.line}</p><p class="result-note">${copy.note}</p><div class="result-actions"><button class="primary-button" type="button" data-action="next-game">${state.round === GAME_COUNT - 1 ? "Начать круг заново" : "Следующая игра"} ↗</button><button class="secondary-button" type="button" data-action="replay">Повторить игру</button><button class="text-button" type="button" data-action="home">На главную</button></div></div></div>
  </main>`;
}

function fitHeroTitle() {
  const top = document.querySelector(".phrase-top");
  const copy = document.querySelector(".hero-copy");
  if (!top || !copy) return;
  top.style.fontSize = "100px";
  const width = top.scrollWidth;
  const available = copy.clientWidth * .9;
  top.style.fontSize = `${Math.max(28, Math.min(115, 100 * available / width))}px`;
}

function render(focus = false) {
  const view = state.screen === "landing" ? landing() : state.screen === "game" ? game() : result();
  document.getElementById("app").innerHTML = shell(view);
  save();
  if (state.screen === "landing") {
    requestAnimationFrame(fitHeroTitle);
    window.setTimeout(() => document.querySelector(".phrase-top")?.classList.remove("ink-enter"), 650);
  }
  if (focus) {
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => document.getElementById("page-title")?.focus());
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
  if (round === 0) { state.quizIndex = 0; state.quizScore = 0; state.quizSelection = null; }
  if (round === 1) { state.drops = 0; state.tetrisCells = Array(30).fill(0); }
  if (round === 2) { state.runnerLane = 1; state.runnerWave = 0; state.runnerPhase = 0; state.runnerScore = 0; }
  if (round === 3) state.giftChoice = null;
  if (round === 4) { state.dishPicks = []; state.dishScore = 0; }
  if (round === 5) { state.parkingX = 50; state.parkingAngle = 0; state.parkingMoves = 0; }
  if (round === 6) { state.birdY = 50; state.flappyWave = 0; state.flappyPhase = 0; state.flappyScore = 0; }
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

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "about") { document.getElementById("about-dialog").showModal(); return; }
  if (action === "close-about") { document.getElementById("about-dialog").close(); return; }
  if (action === "home") { move("landing"); return; }
  if (action === "start") { resetRound(0); return; }
  if (action === "quiz-choice") {
    if (state.quizSelection !== null) return;
    state.quizSelection = Number(button.dataset.value);
    state.quizScore += quiz[state.quizIndex].options[state.quizSelection].points;
    render();
    return;
  }
  if (action === "quiz-next") {
    if (state.quizSelection === null) return;
    if (state.quizIndex === quiz.length - 1) move("result");
    else { state.quizIndex += 1; state.quizSelection = null; render(true); }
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
    state.feedback = "Машинка стоит всё менее ровно. Это только игра.";
    render();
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
  if (event.target.closest("[data-runner-board]")) pointerStartX = event.clientX;
});
document.addEventListener("pointerup", event => {
  if (pointerStartX === null || state.screen !== "game" || state.round !== 2) return;
  const delta = event.clientX - pointerStartX;
  pointerStartX = null;
  if (Math.abs(delta) > 25) shiftRunner(delta > 0 ? 1 : -1);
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
  top.textContent = first;
  bottom.textContent = second;
  fitHeroTitle();
  top.classList.remove("ink-enter");
  void top.offsetWidth;
  top.classList.add("ink-enter");
  window.setTimeout(() => top.classList.remove("ink-enter"), 650);
}, 2900);

render();
