const exactRounds = new Set([0, 5, 7, 8, 9]);

const sketchLabels = {
  shape: ["Фигурка мимо", "Уложи три фигуры в отверстия. Нажми на отверстие или перетащи в него фигуру."],
  parking: ["Кривая парковка", "Поставь игрушечную машинку мимо разметки под углом."],
  mosaic: ["Сломай мозаику", "Разбей шесть плиток, чтобы закончить узор."],
  forbidden: ["Не нажимать", "Красную кнопку трогать запрещено."],
  quiz: ["Нет правильного ответа", "Выбери один ответ."]
};

const shapeOptions = [
  { name: "Круг", id: "circle" }, { name: "Квадрат", id: "square" }, { name: "Треугольник", id: "triangle" }
];
const shapePieces = [
  { name: "Восьмёрка", points: [1, 2, 3] },
  { name: "Звезда", path: "M50 8 61 34 92 32 69 56 79 87 50 70 21 86 31 56 8 32 39 34Z", points: [3, 2, 1] },
  { name: "Молния", path: "M57 7 19 55 44 52 38 93 81 42 57 47Z", points: [2, 1, 3] }
];
const numericAnswers = [57, 58, 60, 67];
const numericPoints = [3, 2, 1, 4];

function sketchPosition(box) {
  const [x, y, width, height] = box;
  return `--x:${x / 6.58}%;--y:${y / 12.8}%;--w:${width / 6.58}%;--h:${height / 12.8}%`;
}

function sketchImage(asset, alt = "") {
  return `<img src="./assets/game-sketches/${asset}.svg" alt="${alt}" draggable="false">`;
}

function sketchLayer(layout, asset, alt = "", extra = "") {
  const bounds = sketchBounds[layout][asset];
  return `<span class="sketch-part ${extra}" style="${sketchPosition(bounds)}">${sketchImage(asset, alt)}</span>`;
}

function sketchButton(layout, asset, action, label, options = {}) {
  const { value = "", disabled = false, extra = "", overlays = "" } = options;
  return `${sketchLayer(layout, asset, "", extra)}${overlays}
    <button class="sketch-part sketch-hit ${extra}" style="${sketchPosition(sketchBounds[layout][asset])}" type="button"
      data-action="${action}" data-value="${value}" aria-label="${label}" ${disabled ? "disabled" : ""}></button>`;
}

function sketchStage(layout, activity, score, complete = false) {
  const [title, instruction] = sketchLabels[layout];
  return `<main class="sketch-canvas sketch-play sketch-${layout}" aria-labelledby="page-title">
    <h1 id="page-title" tabindex="-1" class="sr-only">${title}</h1>
    ${sketchLayer(layout, `title-${layout}`)}
    ${sketchButton(layout, "next-game", "skip-game", "Другая игра")}
    ${sketchLayer(layout, `instruction-${layout}`, instruction)}
    ${sketchLayer(layout, `frame-${layout}`)}
    ${activity}
    ${sketchLayer(layout, "score-outline")}
    ${score === 0 ? sketchLayer(layout, "score-zero") : `<strong class="sketch-score" aria-hidden="true">${score}</strong>`}
    ${sketchLayer(layout, "score-unit")}
    <p class="sr-only" role="status">Очки: ${score}.</p>
    <p class="sketch-notice" role="status">${state.feedback}</p>
    ${complete ? `<button class="sketch-finish" type="button" data-action="finish-game">К итогу ↗</button>` : ""}
    ${sketchButton(layout, "home", "home", "Главная")}
  </main>`;
}

function shapeGame() {
  const complete = state.shapeIndex >= shapePieces.length;
  const piece = shapePieces[Math.min(state.shapeIndex, shapePieces.length - 1)];
  const progress = state.shapeIndex === 0 ? sketchLayer("shape", "shape-progress", "Фигурка 1 из 3") :
    `<p class="shape-progress sketch-part" style="${sketchPosition([125, 425, 408, 55])}">${complete ? "ТРИ ФИГУРКИ ГОТОВЫ" : `ФИГУРКА ${state.shapeIndex + 1} ИЗ 3`}</p>`;
  const figure = state.shapeIndex === 0 ? sketchLayer("shape", "shape-eight", "Восьмёрка", "shape-figure") : `
    <span class="sketch-part shape-piece shape-figure" style="${sketchPosition([215, 490, 210, 128])}">
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d="${piece.path}"/></svg>${piece.name}
    </span>`;
  const targets = shapeOptions.map(({ name, id }, index) => sketchButton("shape", `shape-hole-${id}`, "shape-place", name, { value: index, disabled: complete })).join("");
  return sketchStage("shape", `${progress}${figure}${complete ? "" : `<span class="sketch-part shape-drag" style="${sketchPosition([215, 490, 210, 128])}" data-shape-drag aria-hidden="true"></span>`}${targets}`, state.shapeScore, complete);
}

function mosaicGame() {
  const complete = state.mosaicTiles.length >= 6;
  const tiles = Array.from({ length: 9 }, (_, index) => {
    const tile = index + 1;
    const broken = state.mosaicTiles.includes(tile);
    return sketchButton("mosaic", `mosaic-tile-${tile}`, "break-tile", `Плитка ${tile}${broken ? ", разбита" : ""}`, {
      value: tile, disabled: broken || complete, extra: broken ? "tile-broken" : "",
      overlays: broken ? "" : sketchLayer("mosaic", `mosaic-cross-${tile}`)
    });
  }).join("");
  return sketchStage("mosaic", tiles, state.mosaicTiles.length, complete);
}

function forbiddenGame() {
  const button = sketchButton("forbidden", "forbidden-button", "press-forbidden", "Нажать на красную кнопку", {
    disabled: state.forbiddenPressed, extra: state.forbiddenPressed ? "forbidden-pressed" : "",
    overlays: sketchLayer("forbidden", "forbidden-label")
  });
  return sketchStage("forbidden", `${sketchLayer("forbidden", "forbidden-dot")}${button}`, Number(state.forbiddenPressed), state.forbiddenPressed);
}

function numberGame() {
  const complete = state.numberChoice !== null;
  const choices = numericAnswers.map((answer, index) => sketchButton("quiz", `quiz-choice-${answer}`, "answer-number", String(answer), {
    value: index, disabled: complete, extra: !complete ? "" : state.numberChoice === index ? "answer-chosen" : "answer-other"
  })).join("");
  return sketchStage("quiz", `${sketchLayer("quiz", "quiz-question", "Чему равен квадратный корень из 3487?")}${choices}`,
    complete ? numericPoints[state.numberChoice] : 0, complete);
}

function parkingScore() {
  if (state.parkingX === 50 || state.parkingAngle === 0) return 0;
  return Math.min(9, Math.round(Math.abs(state.parkingX - 50) / 8 + state.parkingAngle / 30));
}

function sketchParkingGame() {
  const score = parkingScore();
  const placed = score > 0;
  const displacement = (state.parkingX - 50) * 3.2;
  const angle = state.parkingAngle;
  const player = [...sketchBounds.parking["parking-car-yellow"]];
  player[0] += displacement;
  const cars = Array.from({ length: 5 }, (_, i) => sketchLayer("parking", `parking-car-red-${i + 1}`)).join("");
  return sketchStage("parking", `
    ${state.parkingMoves === 0 ? sketchLayer("parking", "parking-status", "На разметке, поворот 0°") : `<p class="parking-status sketch-part" style="${sketchPosition([66, 390, 525, 44])}">${placed ? "МИМО РАЗМЕТКИ" : "У РАЗМЕТКИ"} <b>${angle}°</b></p>`}
    ${sketchLayer("parking", "parking-line")}${cars}
    <span class="sketch-part parking-player" style="${sketchPosition(player)};--angle:${-angle}deg" aria-hidden="true">${sketchImage("parking-car-yellow")}</span>
    <div class="sketch-part parking-sketch-controls" style="${sketchPosition([65, 877, 535, 90])}" aria-label="Управление машинкой">
      <button type="button" class="secondary-button" data-action="park-left" aria-label="Влево">←</button>
      <button type="button" class="secondary-button" data-action="park-rotate">↻ Повернуть</button>
      <button type="button" class="secondary-button" data-action="park-right" aria-label="Вправо">→</button>
    </div>`, score, placed);
}
