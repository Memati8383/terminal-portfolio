import type { Tr } from "./manual";

export type SnakeDeps = {
  T: Tr;
  addOutput: (html: string) => HTMLDivElement;
  input: HTMLInputElement;
  setBusy: (value: boolean) => void;
  scrollToBottom: () => void;
};

const W = 30;
const H = 14;

let snakeRunning = false;

export const isSnakeRunning = (): boolean => snakeRunning;

export const runSnake = ({ T, addOutput, input, setBusy, scrollToBottom }: SnakeDeps): void => {
  if (snakeRunning) return;
  snakeRunning = true;
  setBusy(true);

  let snake = [
    { x: 12, y: 7 },
    { x: 11, y: 7 },
    { x: 10, y: 7 },
  ];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 20, y: 7 };
  let score = 0;
  let alive = true;

  const block = addOutput(
    `<span class="accent">SNAKE</span> <span class="dim">— ${T("ok tuşları yön · ESC çıkış", "arrow keys to move · ESC to exit")}</span>\n<span class="snake-grid" id="snake-grid"></span>\n<span class="dim">${T("skor", "score")}: <span id="snake-score">0</span></span>`
  );
  const grid = block.querySelector("#snake-grid") as HTMLSpanElement;
  const scoreEl = block.querySelector("#snake-score") as HTMLSpanElement;
  input.disabled = true;
  input.blur();

  const placeFood = () => {
    if (snake.length >= W * H) return;
    let tries = 0;
    do {
      food = { x: Math.floor(Math.random() * W), y: Math.floor(Math.random() * H) };
    } while (snake.some((s) => s.x === food.x && s.y === food.y) && ++tries < 1000);
  };

  const render = () => {
    let out = "";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (snake[0].x === x && snake[0].y === y) out += "@";
        else if (snake.some((s) => s.x === x && s.y === y)) out += "o";
        else if (food.x === x && food.y === y) out += "*";
        else out += "·";
      }
      out += "\n";
    }
    grid.textContent = out;
    scoreEl.textContent = String(score);
    scrollToBottom();
  };

  const onKey = (event: KeyboardEvent) => {
    if (!snakeRunning) return;
    const k = event.key;
    if (k === "Escape") {
      event.preventDefault();
      endSnake("exit");
      return;
    }
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) {
      event.preventDefault();
      if (k === "ArrowUp" && dir.y !== 1) nextDir = { x: 0, y: -1 };
      if (k === "ArrowDown" && dir.y !== -1) nextDir = { x: 0, y: 1 };
      if (k === "ArrowLeft" && dir.x !== 1) nextDir = { x: -1, y: 0 };
      if (k === "ArrowRight" && dir.x !== -1) nextDir = { x: 1, y: 0 };
    }
  };
  window.addEventListener("keydown", onKey, true);

  function endSnake(reason: string) {
    if (!snakeRunning) return;
    snakeRunning = false;
    alive = false;
    clearInterval(timer);
    window.removeEventListener("keydown", onKey, true);
    addOutput(
      `${reason === "exit" ? T("Oyun kapatıldı.", "Game closed.") : T("Oyun bitti!", "Game over!")} ${T("Skor", "Score")}: <span class="accent">${score}</span>`
    );
    input.disabled = false;
    setBusy(false);
    input.focus();
  }

  const timer = setInterval(() => {
    if (!alive) return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (
      head.x < 0 ||
      head.y < 0 ||
      head.x >= W ||
      head.y >= H ||
      snake.some((s) => s.x === head.x && s.y === head.y)
    ) {
      endSnake("over");
      return;
    }
    snake = [head, ...snake];
    if (head.x === food.x && head.y === food.y) {
      score++;
      placeFood();
    } else {
      snake.pop();
    }
    render();
  }, 110);

  render();
};
