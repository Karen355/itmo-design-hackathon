const STORAGE_KEY = "pogreshnost-demo-v1";

const freshState = () => ({
  screen: "landing",
  step: 0,
  answers: ["", "", "", ""],
  risk: "",
  boundaries: "",
  taskIndex: 0,
  errorVariant: 0,
  errorMade: false,
  transformation: "",
  reflection: "",
  tried: false,
  validation: ""
});

function restoreState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (saved && Array.isArray(saved.answers) && saved.answers.length === 4) {
      return { ...freshState(), ...saved, validation: "" };
    }
  } catch (_) { /* Session storage may be unavailable. */ }
  return freshState();
}

let state = restoreState();

function save() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* Continue without storage. */ }
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function short(value, max = 72) {
  const text = String(value || "").trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

function domain() {
  const text = `${state.answers[0]} ${state.answers[1]}`.toLowerCase();
  if (/рис|живопис|скетч|наброс|иллюстр|арт/.test(text)) return "drawing";
  if (/текст|пис|рассказ|стих|дневник|сценар/.test(text)) return "writing";
  if (/музык|песн|звук|мелод|гитар/.test(text)) return "music";
  if (/кулин|готов|еда|рецепт|блюд/.test(text)) return "cooking";
  if (/код|программ|сайт|проект|дизайн|макет/.test(text)) return "project";
  return "general";
}

function isHighStakes() {
  const text = state.answers.join(" ").toLowerCase();
  return state.risk !== "private" || /хирург|пациент|лечен|лекарств|операци|пожар|электр|оруж|финанс|договор|парол|чужие данн|производств/.test(text);
}

const taskSets = {
  drawing: [
    { title: "След вместо первого мазка", simulation: "Сначала посмотри, как неровная линия может стать началом рисунка.", real: "На отдельном листе сделай один след непривычным для себя инструментом. Посмотри, на что он похож, и добавь к нему одну деталь.", boundary: "Используй только свои материалы и отдельный лист. Готовую работу не меняй." },
    { title: "Одна линия не по плану", simulation: "Нарушим форму и попробуем увидеть в ней новый образ.", real: "На черновом листе проведи одну линию без подготовки. Не стирай её: преврати в начало маленького рисунка.", boundary: "Это личный черновик. Его не нужно никому показывать." }
  ],
  writing: [
    { title: "Предложение с поворотом", simulation: "Одна неровная форма может подсказать неожиданное продолжение.", real: "Напиши в личном черновике первую фразу. Замени в ней одно ожидаемое слово неожиданным и допиши ещё две строки.", boundary: "Оставь текст в личном черновике; публикация не требуется." },
    { title: "Неидеальное начало", simulation: "Начать можно и с того, что выглядит не так, как ожидалось.", real: "В личном черновике напиши три строки без редактирования. Выбери одну странную мысль и продолжи её ещё на строку.", boundary: "Ничего не нужно отправлять или публиковать." }
  ],
  music: [
    { title: "Неожиданный ритм", simulation: "Небольшое отклонение может стать новой точкой входа.", real: "Наедине попробуй простучать короткий ритм. Сдвинь один удар и повтори новый вариант два раза.", boundary: "Не меняй чужую запись или выступление; это личная проба без оценки." },
    { title: "Лишняя пауза", simulation: "Сделаем место для случайного поворота.", real: "В личном наброске мелодии оставь паузу там, где обычно продолжаешь сразу. Послушай, меняет ли это ощущение фразы.", boundary: "Проба остаётся у тебя, без записи и публикации." }
  ],
  cooking: [
    { title: "Подача по-другому", simulation: "Сначала попробуй увидеть возможность в неровной форме.", real: "На отдельной уже готовой порции попробуй иначе расположить еду на тарелке. Сам рецепт и способ приготовления не меняй.", boundary: "Не меняй ингредиенты, температуру или правила приготовления. Если еда предназначена другим, используй только свою порцию." },
    { title: "Эскиз блюда", simulation: "Поиграем с формой до действия вне экрана.", real: "Нарисуй на бумаге два разных варианта подачи знакомого блюда. Один пусть начинается со случайной линии.", boundary: "Это только эскиз: продукты и приготовление не затрагиваются." }
  ],
  project: [
    { title: "Черновик без выравнивания", simulation: "Небольшое отклонение может подсказать новую композицию.", real: "В личном черновике набросай один вариант своего дела за три минуты. Оставь один элемент неровным и посмотри, можно ли развить его в идею.", boundary: "Не публикуй и не меняй рабочие файлы, чужие данные или действующий продукт." },
    { title: "Непривычный порядок", simulation: "Сначала увидим, что бывает, когда форма выходит из строя.", real: "В личном черновике начни с той части, которую обычно оставляешь напоследок. Сделай только маленький набросок.", boundary: "Проба не затрагивает общий проект и не требует публикации." }
  ],
  general: [
    { title: "Поворот в черновике", simulation: "Посмотри, как ошибка в форме может стать новым началом.", real: "На отдельном листе или в личной заметке набросай идею для «${subject}». Добавь один неожиданный элемент и посмотри, что из него можно продолжить.", boundary: "Оставь пробу в личном черновике. Не меняй вещи, которые затрагивают других." },
    { title: "Два неровных варианта", simulation: "Попробуем увидеть в случайности другой ход.", real: "Сделай два быстрых черновых варианта для «${subject}». Во втором намеренно поменяй один привычный шаг.", boundary: "Это только личный черновик, без обязательства показывать результат." }
  ]
};

function currentTask() {
  const tasks = taskSets[domain()];
  const task = tasks[state.taskIndex % tasks.length];
  return {
    ...task,
    real: task.real.replaceAll("${subject}", short(state.answers[1], 48))
  };
}

function heroFigure() {
  return `<svg class="hero-figure" viewBox="0 0 540 500" aria-hidden="true" focusable="false">
    <path d="M77 147c74-63 250-72 359-15M103 378c91 54 268 53 341-29" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 12"/>
    <path d="M172 94c-20 12-36 62-27 94 13 46 59 43 47 76-5 14-7 54 2 76 17 42 73 60 124 48 52-13 65-42 69-87 5-49-25-66-14-101 10-32-3-93-41-112-39-21-115-14-160 6Z" fill="#fffdf6" stroke="#242321" stroke-width="6" stroke-linejoin="round"/>
    <path d="M170 100c-11 38-20 57-10 91M331 89c31 14 42 52 40 77M195 349c42 36 96 48 142 30" fill="none" stroke="#242321" stroke-width="2" stroke-linecap="round" opacity=".55"/>
    <path d="M183 279c-41 7-64 32-87 69M364 271c30-1 48 16 70 42M220 384l-27 58m128-51 26 54" fill="none" stroke="#242321" stroke-width="6" stroke-linecap="round"/>
    <path d="M210 186c9-21 35-21 43 1 4 14-4 31-19 31-14 0-28-14-24-32Zm89 5c1-21 26-30 37-11 9 15 3 35-12 37-14 1-25-10-25-26Z" fill="#fffdf6" stroke="#242321" stroke-width="5"/>
    <circle cx="239" cy="196" r="5" fill="#242321"/><circle cx="313" cy="194" r="5" fill="#242321"/>
    <path d="M274 215c-8 7-10 17 3 18m-33 25c15 8 44 14 66-4" fill="none" stroke="#242321" stroke-width="5" stroke-linecap="round"/>
    <path d="M106 334c-17 1-30-14-34-27m25 31-35 5m27 6-24 23M430 307l17-18m-10 35 33 2m-30 12 22 17" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="M386 219c15-7 28-14 37-23l31 47-42 22-26-46Z" fill="#eb4b3e" stroke="#242321" stroke-width="5" stroke-linejoin="round" transform="rotate(7 420 230)"/>
    <path d="m414 223 18 15m-4-20-10 24" stroke="#fffdf6" stroke-width="4" stroke-linecap="round"/>
    <path class="scribble" d="M85 105c-24-20-13-34 2-17 8 9 17 16 6-8-8-18 17-28 25-4 8 26-13 37 21 24m281 300c33 8 40-7 16-11-27-5-27-27 2-19 23 7 28 31 48 12" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="M127 58c-12-8-23-8-32-4m371 80c15-5 25-2 32 4" fill="none" stroke="#eb4b3e" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}

function sceneFigure() {
  return `<svg class="hero-figure scene-figure" viewBox="0 0 540 500" aria-hidden="true" focusable="false">
    <path d="M65 70c71-16 206-24 331-4m-313 18c83-8 177-12 256-4" fill="none" stroke="#242321" stroke-width="2" stroke-linecap="round" opacity=".35"/>
    <path d="M68 346c115-15 250-4 414 14" fill="none" stroke="#242321" stroke-width="5" stroke-linecap="round"/>
    <path d="M90 350c-4 46-8 89-11 110m390-100c-1 35 4 72 8 103" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="M95 339c-15-34-10-93 8-119 9-13 25-16 38-9l41 19c15 8 26 26 31 44 6 22 2 44-7 67" fill="#c7df82" stroke="#242321" stroke-width="5" stroke-linejoin="round"/>
    <path d="M100 217c-18-26-19-48-7-60 12-10 23 10 29 30m29 37c-3-29 5-49 20-47 15 3 8 26 2 46" fill="#c7df82" stroke="#242321" stroke-width="5" stroke-linecap="round"/>
    <path d="M114 254c14-23 32-19 35 0 2 19-17 30-29 22-10-6-10-15-6-22Zm45 15c9-11 27-9 31 6 3 12-12 22-24 17-11-4-16-14-7-23Z" fill="#fffdf6" stroke="#242321" stroke-width="4"/>
    <path d="m135 262 2 1m37 16 2-1m-47 27c22-5 41-4 58 7m-59-5 9 10m8-12 9 10m8-12 10 10m-38 28-13 23m78-23 11 22" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="M345 341c-2-34-12-75-18-104-5-25 1-47 20-55 19-9 57-2 68 19 13 25 7 62 3 88-2 18 2 38 7 59" fill="#fffdf6" stroke="#242321" stroke-width="5" stroke-linejoin="round"/>
    <path d="M338 194c-14-20-9-53 9-66 16-11 44-10 60 5 15 13 14 42 5 60" fill="#fffdf6" stroke="#242321" stroke-width="5"/>
    <path d="M335 153c9-30 65-42 80-7m-76-5 13 9m2-18 9 10m6-14 8 10m11-9 5 10m12-5-1 10" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="M353 173c5-7 15-6 18 1m19 0c6-7 15-4 18 2m-30 11 2 8m-14 11c11 9 25 8 36 2" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round"/>
    <path d="M340 249c-24 11-43 31-58 43m3-4 19 9m-19-9 8-18m122-29 29 19" fill="none" stroke="#242321" stroke-width="5" stroke-linecap="round"/>
    <path d="M121 350c-3 19-4 35-2 49 15 7 29 8 43 2l4-45m43 2c-2 21-1 35 4 49 13 2 26 0 39-5l-3-43m66 5c-1 18 0 33 4 47 15 4 29 3 42-1l-4-46" fill="#fffdf6" stroke="#242321" stroke-width="4" stroke-linejoin="round"/>
    <path d="M215 378c12 7 23 9 35 10m-35 9c10 5 20 8 31 8m-25-47c6 7 13 9 21 9" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round"/>
    <path d="M191 353c17-17 51-17 70 2 17 17 6 52-12 62-22 12-48 5-60-13-12-19-10-36 2-51Z" fill="none" stroke="#eb4b3e" stroke-width="4" stroke-linecap="round"/>
    <path d="m286 432-18 17m35-15 2 22m20-26 16 16M74 196l-15-11m30-13-5-19m120 28 17-11" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round"/>
    <path class="scribble" d="M437 110c18-14 14-29-2-17-12 9-5-24 8-19 20 8 1 36 22 28m-369 30c-9-12-21-9-17 5 6 16-17 7-14-6" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round"/>
    <text x="255" y="472" fill="#eb4b3e" font-family="Caveat, cursive" font-size="29" transform="rotate(-8 255 472)">вот она ↗</text>
  </svg>`;
}

function asideDoodle() {
  return `<svg class="aside-doodle" viewBox="0 0 250 220" aria-hidden="true" focusable="false">
    <path d="M31 80c24-68 160-60 179 12 11 44-25 91-91 95-71 4-118-40-88-107Z" fill="#c7df82" stroke="#242321" stroke-width="4"/>
    <path d="M77 94c8-20 30-10 27 9-4 20-30 16-27-9Zm69 6c1-17 24-19 28-4 4 19-25 24-28 4Z" fill="#fffdf6" stroke="#242321" stroke-width="3"/>
    <path d="M94 104h1m63-3h1m-47 27c14 10 29 10 45-3" fill="none" stroke="#242321" stroke-width="4" stroke-linecap="round"/>
    <path d="m54 178-13 28m114-24 17 27M23 52 9 31m22 13-1-26m180 51 24-14m-18 31 27-1" fill="none" stroke="#242321" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

function doneMark() {
  return `<svg class="done-mark" viewBox="0 0 130 90" aria-hidden="true"><path d="M15 54c20-48 54-46 61-19 6 22 13 30 39-2M16 59c23-51 58-43 65-18 5 19 13 26 34-4" fill="none" stroke="#eb4b3e" stroke-width="7" stroke-linecap="round"/><path d="m92 12 4-8m19 21 10-2m-13 37 8 8" stroke="#242321" stroke-width="4" stroke-linecap="round"/></svg>`;
}

function shell(content) {
  return `<div class="site-shell">
    <header class="site-header">
      <button class="brand" type="button" data-action="home" aria-label="Погрешность, на главную"><span class="brand-mark">×</span><span>погрешность.</span></button>
      <button class="top-link" type="button" data-action="about">Что это такое? ↗</button>
    </header>
    <div class="site-main">${content}</div>
    <footer class="site-footer"><span><strong>Погрешность</strong> · личная творческая проба</span><span>Без оценки. Без регистрации.</span></footer>
    <dialog class="about-dialog" id="about-dialog" aria-labelledby="about-title">
      <button class="text-button" type="button" data-action="close-about">Закрыть ×</button>
      <h2 id="about-title">Можно не идеально.</h2>
      <p>Пять коротких вопросов помогут заметить привычное правило, из-за которого трудно начать. Затем ты попробуешь превратить небольшую ошибку в новую идею и, если захочешь, сделаешь похожий шаг в личном черновике.</p>
      <p>Это экспериментальный прототип, а не психологическая помощь. Ответы остаются только в этой вкладке и не отправляются на сервер.</p>
    </dialog>
  </div>`;
}

function landing() {
  return `<main class="landing">
    <section class="hero" aria-labelledby="landing-title">
      <div class="hero-copy">
        <p class="eyebrow">Позволь себе ошибку / мастерская № 001</p>
        <span class="strike-note"><s>сделать идеально</s></span>
        <h1 id="landing-title" tabindex="-1"><span>Здесь можно</span><span class="heading-accent">ошибиться.</span></h1>
        <p class="hero-lead"><strong>Креатив начинается с ошибки.</strong> Найди своё «надо», слегка нарушь его и посмотри, что может получиться.</p>
      </div>
      <div class="hero-art" aria-hidden="true"><span class="hero-stamp">здесь ошибка ↓</span>${sceneFigure()}</div>
      <div class="hero-actions"><button class="big-button" type="button" data-action="start">Совершить ошибку <span class="arrow" aria-hidden="true">↗</span></button><p class="microcopy">Около 5 минут<br>Можно начать без регистрации</p></div>
    </section>
    <section class="intro-strip" aria-label="Как это работает">
      <div class="intro-step"><span class="intro-num">01.</span><div><strong>Назови своё правило</strong><p>Что обычно мешает начать по-другому?</p></div></div>
      <div class="intro-step"><span class="intro-num">02.</span><div><strong>Испорти форму</strong><p>Небольшая ошибка станет началом новой идеи.</p></div></div>
      <div class="intro-step"><span class="intro-num">03.</span><div><strong>Попробуй в жизни</strong><p>Только в личном черновике и в своём темпе.</p></div></div>
    </section>
  </main>`;
}

function flowFrame(inner, progress = 0, backLabel = "На главную", backAction = "home") {
  return `<main class="flow-page">
    <div class="flow-top"><button class="text-button" type="button" data-action="${backAction}">← ${backLabel}</button>${progress ? `<div class="progress-wrap" aria-label="Вопрос ${progress} из 5"><span>${progress} / 5</span><span class="progress-line" aria-hidden="true"><span class="progress-fill" style="display:block;width:${progress * 20}%"></span></span></div>` : `<span class="subtle-text">личная проба / без оценок</span>`}</div>
    <div class="flow-grid"><aside class="flow-aside"><p class="side-label">Проводник</p>${asideDoodle()}<p class="aside-note">Не нужно отвечать «правильно».</p></aside><section class="question-panel">${inner}</section></div>
  </main>`;
}

function questionData() {
  const examplesByDomain = {
    drawing: ["Начать набросок", "Выбрать материал", "Оставить первую линию"],
    writing: ["Начать текст", "Оставить первый вариант", "Придумать заголовок"],
    music: ["Найти начало мелодии", "Попробовать ритм", "Записать набросок"],
    cooking: ["Подать блюдо по-своему", "Придумать вариант подачи", "Начать эскиз рецепта"],
    project: ["Начать черновик", "Собрать первый экран", "Выбрать направление"],
    general: ["Начать с первой версии", "Выбрать один шаг", "Попробовать по-своему"]
  };
  const rulesByDomain = {
    drawing: ["Сначала нужен идеальный набросок", "Всегда рисую только кистью"],
    writing: ["Первую фразу нельзя оставлять сырой", "Сначала нужно придумать всё целиком"],
    music: ["Сначала нужно сыграть без ошибки", "Ритм должен быть ровным"],
    cooking: ["Подача должна быть как на картинке", "Нельзя отойти от привычного оформления"],
    project: ["Сначала нужна идеальная структура", "Нельзя показывать черновик"],
    general: ["Сначала нужно всё продумать", "Первый вариант должен быть хорошим"]
  };
  return [
    { title: "В какой теме будем ошибаться?", intro: "Первый шаг уже сделан. Можно начать с того, что тебе интересно.", label: "Твоя тема", placeholder: "Например: рисование, музыка, личный проект", examples: ["Рисование", "Текст", "Музыка", "Кулинария", "Личный проект"] },
    { title: "Что именно ты хочешь попробовать?", intro: "Вспомни одно дело или один недавний случай.", label: "Конкретное дело", placeholder: "Что хочется начать или сделать иначе?", examples: examplesByDomain[domain()] },
    { title: "Какое правило тебя держит?", intro: "Попробуй закончить фразу «Я всегда…» или «Сначала нужно…».", label: "Привычное правило", placeholder: "Я всегда…", examples: rulesByDomain[domain()] },
    { title: "Где ты застреваешь?", intro: "Подойдёт то, что ты чаще откладываешь или переделываешь.", label: "Место остановки", placeholder: "Например: не могу сделать первый шаг", examples: ["Откладываю начало", "Бесконечно переделываю", "Боюсь оставить черновик"] }
  ];
}

function question() {
  const q = questionData()[state.step];
  const content = state.step === 4 ? `<h1 id="page-title" tabindex="-1">Какая цена у ошибки?</h1>
    <p class="panel-intro">Отметь, кого или чего коснётся результат. Для первой пробы подойдёт только личный черновик.</p>
    <form id="flow-form" novalidate>
      <fieldset class="field-group"><legend>Границы пробы</legend><div class="radio-stack">
        <label class="radio-option"><input type="radio" name="risk" value="private" ${state.risk === "private" ? "checked" : ""}> Только моя вещь или личный черновик</label>
        <label class="radio-option"><input type="radio" name="risk" value="others" ${state.risk === "others" ? "checked" : ""}> Могут пострадать люди, деньги, работа или данные</label>
        <label class="radio-option"><input type="radio" name="risk" value="unknown" ${state.risk === "unknown" ? "checked" : ""}> Пока не уверен(а)</label>
      </div></fieldset>
      <label class="field-label" for="answer">Что ещё важно учесть? <span class="subtle-text">Можно пропустить</span></label>
      <textarea class="answer-field short" id="answer" maxlength="180" placeholder="Например: не хочу показывать результат другим">${esc(state.boundaries)}</textarea>
      ${state.validation ? `<p class="error-message" role="alert">${esc(state.validation)}</p>` : ""}
      <div class="panel-actions"><button class="primary-button" type="submit">Дальше ↗</button><span class="subtle-text">Ничего не публикуется.</span></div>
    </form>` : `<h1 id="page-title" tabindex="-1">${q.title}</h1><p class="panel-intro">${q.intro}</p>
    <form id="flow-form" novalidate>
      <label class="field-label" for="answer">${q.label}</label>
      <textarea class="answer-field" id="answer" maxlength="180" placeholder="${q.placeholder}">${esc(state.answers[state.step])}</textarea>
      <span class="field-hint">Не указывай имена, контакты и личные данные.</span>
      <div class="examples" aria-label="Примеры ответа">${q.examples.map(example => `<button class="example-button" type="button" data-action="example" data-value="${esc(example)}">${esc(example)}</button>`).join("")}</div>
      ${state.validation ? `<p class="error-message" role="alert">${esc(state.validation)}</p>` : ""}
      <div class="panel-actions"><button class="primary-button" type="submit">Дальше ↗</button><span class="subtle-text">Можно ответить своими словами.</span></div>
    </form>`;
  return flowFrame(content, state.step + 1, state.step ? "Назад" : "На главную", state.step ? "back-step" : "home");
}

function summary() {
  const rows = [
    ["Тема", state.answers[0]], ["Ситуация", state.answers[1]],
    ["Твоё правило", state.answers[2]], ["Где застреваешь", state.answers[3]],
    ["Границы", state.risk === "private" ? "Личный черновик" : state.risk === "others" ? "Может затронуть других" : "Пока неясны"]
  ];
  const blocked = isHighStakes();
  const content = `<p class="eyebrow">Твоя ситуация / без оценки</p><h1 id="page-title" tabindex="-1">Вот что я понял.</h1><p class="panel-intro">Проверь, всё ли верно. Ответы можно поправить.</p>
    <dl class="summary-list">${rows.map(([label, value]) => `<div class="summary-row"><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
    ${blocked ? `<div class="notice"><strong>Здесь цена ошибки может быть высокой.</strong> В первой пробе мы не предлагаем менять действия, которые затрагивают других людей, здоровье, деньги, работу или данные. Выбери другую тему для личного черновика.</div>
      <div class="panel-actions"><button class="primary-button" type="button" data-action="restart-flow">Выбрать другую тему ↗</button><button class="text-button" type="button" data-action="edit-answers">Поправить ответы</button></div>` : `<div class="panel-actions"><button class="primary-button red" type="button" data-action="get-task">Получить маленькое задание ↗</button><button class="text-button" type="button" data-action="edit-answers">Поправить ответы</button></div>`}`;
  return flowFrame(content, 0, "К вопросам", "back-step");
}

function taskView() {
  const task = currentTask();
  const content = `<p class="eyebrow">Личная проба / 3 минуты</p><span class="task-rule">твоё правило: ${esc(short(state.answers[2], 54))}</span>
    <h1 id="page-title" tabindex="-1">${esc(task.title)}</h1>
    <p class="panel-intro">Начнём с экранной ошибки. Потом ты решишь, делать ли похожий шаг вне приложения.</p>
    <p class="task-instruction">${esc(task.simulation)}</p>
    <p class="task-boundary"><strong>Граница:</strong> ${esc(task.boundary)}</p>
    <div class="panel-actions"><button class="primary-button red" type="button" data-action="simulate">Попробовать на экране ↗</button><button class="secondary-button" type="button" data-action="other-task">Другое задание</button><button class="text-button" type="button" data-action="skip-sim">Сразу к пробе</button></div>`;
  return flowFrame(content, 0, "К ответам", "to-summary");
}

function errorSvg() {
  const clean = "M222 70 C317 58 391 116 388 204 C383 295 318 354 225 353 C132 353 71 295 72 207 C73 124 134 74 222 70Z";
  const errors = [
    "M223 70 C305 44 392 119 390 199 C393 245 355 263 356 291 C354 327 284 363 228 351 C144 372 78 292 69 210 C57 138 139 59 223 70Z",
    "M224 67 C314 75 372 96 382 184 C402 208 408 231 371 252 C372 326 296 361 226 352 C132 361 70 301 75 199 C77 109 137 83 224 67Z",
    "M222 70 C314 52 397 119 386 210 C426 246 361 283 349 303 C319 358 273 350 214 354 C120 347 69 287 72 204 C75 120 135 77 222 70Z"
  ];
  const path = state.errorMade ? errors[state.errorVariant] : clean;
  const overlay = state.transformation === "character" ? `<circle cx="187" cy="177" r="8" fill="#242321"/><circle cx="275" cy="167" r="8" fill="#242321"/><path d="M198 248c23 22 61 24 83-1M154 340l-35 40m164-30 34 37" fill="none" stroke="#242321" stroke-width="6" stroke-linecap="round"/>` : state.transformation === "vase" ? `<path d="M365 148c89-24 81 97 15 95M189 115c-24-26-19-40-4-53m37 31c-5-24 1-38 17-53" fill="none" stroke="#242321" stroke-width="6" stroke-linecap="round"/>` : state.transformation === "planet" ? `<path d="M72 264C-7 233 47 162 122 149M360 284c70-5 122-61 56-94" fill="none" stroke="#242321" stroke-width="6" stroke-linecap="round"/><path d="m87 76 5-21m-16 11-19-9m323 269 20 8" fill="none" stroke="#eb4b3e" stroke-width="5" stroke-linecap="round"/>` : "";
  const description = !state.errorMade ? "Ровная форма, которую можно изменить" : state.transformation ? "Неровная форма превратилась в новый образ" : "Неровная форма ждёт твоего решения";
  return `<svg class="error-canvas ${state.errorMade ? "is-imperfect" : ""}" viewBox="0 0 460 430" role="img" aria-label="${description}">
    <path d="M39 394c96 17 280 9 390-1" fill="none" stroke="#c8c0b1" stroke-width="2" stroke-dasharray="6 10"/>
    <path class="error-shape" d="${path}" fill="${state.errorMade ? "#c7df82" : "#f5f1e7"}" stroke="#242321" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    ${state.errorMade ? `<path d="m88 97-25-24m15 50-31-5m347 33 28-16m-17 42 36 4" fill="none" stroke="#eb4b3e" stroke-width="5" stroke-linecap="round"/>` : ""}
    ${overlay}
  </svg>`;
}

function simulation() {
  const reveal = state.errorMade;
  return `<main class="experience-page">
    <div class="flow-top"><button class="text-button" type="button" data-action="to-task">← К заданию</button><span class="subtle-text">экранная проба / 01</span></div>
    <div class="experience-grid">
      <section class="experience-copy"><p class="eyebrow">Симуляция ошибки</p><h1 id="page-title" tabindex="-1">${reveal ? "Ой. Получилось иначе." : "Почти идеальная форма."}</h1>
        <p class="experience-intro">${reveal ? "Ошибку можно исправить. А можно посмотреть, чем она станет. Выбери один вариант — здесь нет правильного ответа." : "Нажми кнопку: форма чуть сломается. Ничего страшного, она никуда не исчезнет."}</p>
        ${reveal ? `<div class="choice-list" aria-label="Во что превратить форму"><button class="choice-button" type="button" data-action="transform" data-value="character" aria-pressed="${state.transformation === "character"}">Персонаж</button><button class="choice-button" type="button" data-action="transform" data-value="vase" aria-pressed="${state.transformation === "vase"}">Ваза</button><button class="choice-button" type="button" data-action="transform" data-value="planet" aria-pressed="${state.transformation === "planet"}">Планета</button></div>` : ""}
        <div class="panel-actions">${reveal ? `<button class="primary-button" type="button" data-action="to-real">${state.transformation ? "Продолжить в жизни ↗" : "Продолжить ↗"}</button><button class="secondary-button" type="button" data-action="reroll">Другая ошибка</button>` : `<button class="primary-button red" type="button" data-action="make-error">Добавить ошибку ↗</button>`}<button class="text-button" type="button" data-action="to-real">Пропустить</button></div>
      </section>
      <div class="canvas-paper" aria-live="polite"><div class="paper-caption"><span>лист № 01</span><span>${reveal ? "так даже интереснее ↗" : "пока всё ровно"}</span></div>${errorSvg()}<p class="canvas-note">${reveal ? state.transformation ? "Из отклонения получилась новая идея." : "На что похожа эта неровная форма?" : "Это только экран. Можно начать заново."}</p></div>
    </div>
  </main>`;
}

function realTask() {
  const task = currentTask();
  return flowFrame(`<p class="eyebrow">За пределами экрана / по желанию</p><h1 id="page-title" tabindex="-1">Теперь твой ход.</h1>
    <p class="panel-intro">Экранная ошибка уже стала началом. Попробуй небольшое отклонение от своего правила в личном черновике.</p>
    <div class="real-task">${esc(task.real)}</div><p class="task-boundary"><strong>Граница:</strong> ${esc(task.boundary)}</p>
    <div class="panel-actions"><button class="primary-button red" type="button" data-action="tried">Получилось попробовать ↗</button><button class="text-button" type="button" data-action="finish-without">Закончить без пробы</button></div>`, 0, "К симуляции", "to-sim");
}

function reflection() {
  return flowFrame(`<p class="eyebrow">Последний шаг / без оценки</p><h1 id="page-title" tabindex="-1">Что заметил(а)?</h1>
    <p class="panel-intro">Возможно, результат вышел неожиданным. Можно записать одну мысль или закончить без заметки.</p>
    <label class="field-label" for="reflection">Личная заметка</label><textarea class="answer-field reflection-field" id="reflection" maxlength="360" placeholder="Что получилось? Что удивило?">${esc(state.reflection)}</textarea>
    <span class="field-hint">Заметка остаётся в этой вкладке. Мы её не отправляем на сервер.</span>
    <div class="panel-actions"><button class="primary-button" type="button" data-action="finish">Готово ↗</button><button class="text-button" type="button" data-action="finish">Без заметки</button></div>`, 0, "К пробе", "to-real");
}

function done() {
  return flowFrame(`${doneMark()}<p class="eyebrow">Маленький эксперимент завершён</p><h1 id="page-title" tabindex="-1">Уже не с нуля.</h1>
    <p class="panel-intro">Ты попробовал(а) другой ход. Не обязательно решать, хорошо ли вышло: иногда достаточно увидеть возможность.</p>
    ${state.reflection ? `<div class="notice"><strong>Твоя заметка:</strong><br>${esc(state.reflection)}</div>` : ""}
    <div class="panel-actions"><button class="primary-button red" type="button" data-action="restart-flow">Ещё одна ошибка ↗</button><button class="text-button" type="button" data-action="home">На главную</button></div>`, 0, "На главную", "home");
}

function render(shouldFocus = false) {
  const views = { landing, flow: question, summary, task: taskView, sim: simulation, real: realTask, reflection, done };
  document.getElementById("app").innerHTML = shell((views[state.screen] || landing)());
  save();
  if (shouldFocus) {
    window.scrollTo({ top: 0, behavior: "auto" });
    requestAnimationFrame(() => document.getElementById("page-title")?.focus());
  }
}

function move(screen) {
  state.screen = screen;
  state.validation = "";
  render(true);
}

function nextQuestion() {
  if (state.step === 4) {
    const selected = document.querySelector('input[name="risk"]:checked');
    if (!selected) { state.validation = "Выбери один вариант, чтобы мы учли границы пробы."; render(); return; }
    state.risk = selected.value;
    state.boundaries = document.getElementById("answer").value.trim();
    move("summary");
    return;
  }
  const answer = document.getElementById("answer").value.trim();
  if (answer.length < 2) { state.validation = "Напиши хотя бы пару слов или выбери пример."; render(); return; }
  state.answers[state.step] = answer;
  state.step += 1;
  state.validation = "";
  render(true);
}

document.addEventListener("submit", event => {
  if (event.target.id !== "flow-form") return;
  event.preventDefault();
  nextQuestion();
});

document.addEventListener("input", event => {
  if (event.target.id === "answer") {
    if (state.step === 4) state.boundaries = event.target.value;
    else state.answers[state.step] = event.target.value;
    state.validation = "";
    save();
  }
  if (event.target.id === "reflection") { state.reflection = event.target.value; save(); }
});

document.addEventListener("change", event => {
  if (event.target.name === "risk") { state.risk = event.target.value; save(); }
});

document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "about") { document.getElementById("about-dialog").showModal(); return; }
  if (action === "close-about") { document.getElementById("about-dialog").close(); return; }
  if (action === "home") { move("landing"); return; }
  if (action === "start") { state.step = 0; move("flow"); return; }
  if (action === "example") {
    const answer = document.getElementById("answer");
    answer.value = button.dataset.value;
    state.answers[state.step] = answer.value;
    state.validation = "";
    answer.focus();
    save();
    return;
  }
  if (action === "back-step") {
    if (state.screen === "summary") { state.step = 4; move("flow"); }
    else { state.step = Math.max(0, state.step - 1); move("flow"); }
    return;
  }
  if (action === "edit-answers") { state.step = 0; move("flow"); return; }
  if (action === "restart-flow") { state = freshState(); state.screen = "flow"; move("flow"); return; }
  if (action === "get-task") { if (!isHighStakes()) move("task"); return; }
  if (action === "to-summary") { move("summary"); return; }
  if (action === "other-task") { state.taskIndex += 1; render(true); return; }
  if (action === "simulate") { state.errorMade = false; state.transformation = ""; move("sim"); return; }
  if (action === "skip-sim" || action === "to-real") { move("real"); return; }
  if (action === "to-task") { move("task"); return; }
  if (action === "to-sim") { move("sim"); return; }
  if (action === "make-error" || action === "reroll") {
    state.errorVariant = (state.errorVariant + 1 + Math.floor(Math.random() * 2)) % 3;
    state.errorMade = true;
    state.transformation = "";
    render();
    return;
  }
  if (action === "transform") { state.transformation = button.dataset.value; render(); return; }
  if (action === "tried") { state.tried = true; move("reflection"); return; }
  if (action === "finish-without") { state.tried = false; move("done"); return; }
  if (action === "finish") { state.reflection = document.getElementById("reflection")?.value.trim() || ""; move("done"); }
});

render();
