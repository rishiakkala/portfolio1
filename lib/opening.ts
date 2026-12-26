const INK = "#14202b";
const FACES = ["#ef6f2e", "#a9d6f2", "#ffffff", "#2c6f9e", "#f7b733", INK];
const LETTERS = [
    ".##..###.",
    "#..#.#..#",
    "####.###.",
    "#..#.#.#.",
    "#..#.#..#",
];

// Seconds.
const APPEAR = 0.35;
const MOVE = 0.21;
const MOVES = 4;
const FLIP_AT = APPEAR + MOVE * MOVES;
const FLIP = 0.5;
const HOLD = 0.3;
const CLEAR = 0.95;
/** Open anyway if the 3D scenes take this long. */
const GIVE_UP = 5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const easeOut = (v: number) => 1 - (1 - v) ** 3;
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const wrap = (v: number, size: number) => ((v % size) + size) % size;

interface Grid {
    cell: number;
    cols: number;
    rows: number;
    left: number;
    top: number;
    /** Colors by row, then column: as shown now, and once solved. */
    tiles: string[][];
    solved: string[][];
}

function makeGrid(width: number, height: number): Grid {
    // Upright screens fit the letters once, wide ones at double size.
    const scale = height > width ? 1 : 2;
    const cell = Math.ceil(scale === 1 ? width / 11 : Math.min(width / 22, height / 12));
    // Keep the spare columns and rows even, so the letters sit in the middle.
    const fit = (space: number, letters: number) => {
        const count = Math.ceil(space / cell);
        return count + ((count - letters) % 2 ? 1 : 0);
    };
    const wide = LETTERS[0].length * scale;
    const high = LETTERS.length * scale;
    const cols = fit(width, wide);
    const rows = fit(height, high);
    const firstCol = (cols - wide) / 2;
    const firstRow = (rows - high) / 2;

    const each = (color: (row: number, col: number) => string) =>
        Array.from({ length: rows }, (_, row) => Array.from({ length: cols }, (_, col) => color(row, col)));
    return {
        cell,
        cols,
        rows,
        left: (width - cols * cell) / 2,
        top: (height - rows * cell) / 2,
        tiles: each(() => pick(FACES)),
        solved: each((row, col) => {
            const x = Math.floor((col - firstCol) / scale);
            const lit = LETTERS[Math.floor((row - firstRow) / scale)]?.[x] === "#";
            return lit ? (x < 4 ? FACES[0] : FACES[1]) : INK;
        }),
    };
}

/** A block seen from the front, drawn once per color. */
function makeBlock(color: string, size: number) {
    const block = document.createElement("canvas");
    block.width = block.height = size;
    const cx = block.getContext("2d")!;
    const edge = size * 0.09;
    const shape = (fill: string, points: number[][]) => {
        cx.fillStyle = fill;
        cx.beginPath();
        points.forEach(([x, y]) => cx.lineTo(x * size, y * size));
        cx.fill();
    };
    cx.fillStyle = color;
    cx.fillRect(0, 0, size, size);
    const e = edge / size;
    shape("rgba(255,255,255,.3)", [[0, 0], [1, 0], [1 - e, e], [e, e], [e, 1 - e], [0, 1]]);
    shape("rgba(8,16,24,.34)", [[1, 1], [0, 1], [e, 1 - e], [1 - e, 1 - e], [1 - e, e], [1, 0]]);
    cx.strokeStyle = "rgba(8,16,24,.55)";
    cx.lineWidth = Math.max(1, size * 0.02);
    cx.strokeRect(0, 0, size, size);
    return block;
}

/** Some rows or columns that slide together, like turning layers of a cube. */
interface Move {
    alongRow: boolean;
    shifts: number[];
}

function makeMove(grid: Grid, index: number): Move {
    const alongRow = index % 2 === 0;
    const lines = alongRow ? grid.rows : grid.cols;
    return {
        alongRow,
        shifts: Array.from({ length: lines }, (_, line) => ((line + index) % 3 === 0 ? 0 : (line % 2 ? 1 : -1) * pick([2, 3, 4]))),
    };
}

function applyMove(grid: Grid, { alongRow, shifts }: Move) {
    const { cols, rows, tiles } = grid;
    grid.tiles = tiles.map((line, row) => line.map((_, col) => (
        alongRow ? tiles[row][wrap(col - shifts[row], cols)] : tiles[wrap(row - shifts[col], rows)][col]
    )));
}

interface Hooks {
    isReady: () => boolean;
    onReveal: () => void;
    onDone: () => void;
}

/** Plays the opening on a full-screen canvas. Returns a function that stops it. */
export function playOpening(canvas: HTMLCanvasElement, { isReady, onReveal, onDone }: Hooks) {
    const cx = canvas.getContext("2d")!;
    const listeners = new AbortController();
    const blocks = new Map<string, HTMLCanvasElement>();
    let grid: Grid;
    let move: Move;
    let moved = 0;
    let time = 0;
    let clearing = -1;
    let skipped = false;
    let last = performance.now();
    let raf = 0;

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const { clientWidth: width, clientHeight: height } = canvas;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        grid = makeGrid(width, height);
        move = makeMove(grid, moved);
        blocks.clear();
        FACES.forEach((color) => blocks.set(color, makeBlock(color, Math.ceil(grid.cell * dpr))));
    };

    const draw = (color: string, col: number, row: number, scaleX = 1, scaleY = 1, angle = 0) => {
        const { cell, left, top } = grid;
        const x = left + (col + 0.5) * cell;
        const y = top + (row + 0.5) * cell;
        if (scaleX === 1 && scaleY === 1 && !angle) {
            cx.drawImage(blocks.get(color)!, x - cell / 2, y - cell / 2, cell, cell);
            return;
        }
        cx.save();
        cx.translate(x, y);
        cx.rotate(angle);
        cx.scale(scaleX, scaleY);
        cx.drawImage(blocks.get(color)!, -cell / 2, -cell / 2, cell, cell);
        cx.restore();
    };

    /** 0 in the middle of the screen, 1 in its corners. */
    const distance = (row: number, col: number) => (
        Math.hypot(col - (grid.cols - 1) / 2, row - (grid.rows - 1) / 2) / Math.hypot(grid.cols / 2, grid.rows / 2)
    );

    const eachTile = (visit: (row: number, col: number) => void) => {
        for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) visit(row, col);
    };

    const drawSliding = () => {
        const at = clamp((time - APPEAR) / MOVE - moved);
        const slid = ease(at);
        eachTile((row, col) => {
            const color = grid.tiles[row][col];
            const size = move.alongRow ? grid.cols : grid.rows;
            const place = wrap((move.alongRow ? col : row) + move.shifts[move.alongRow ? row : col] * slid, size);
            const put = (p: number) => (move.alongRow ? draw(color, p, row) : draw(color, col, p));
            put(place);
            // Leaving one side while it enters the other.
            if (place > size - 1) put(place - size);
        });
        if (at === 1) {
            applyMove(grid, move);
            moved++;
            move = makeMove(grid, moved);
        }
    };

    const drawFlip = () => eachTile((row, col) => {
        const turned = clamp((time - FLIP_AT - distance(row, col) * FLIP * 0.55) / (FLIP * 0.45));
        const color = turned < 0.5 ? grid.tiles[row][col] : grid.solved[row][col];
        draw(color, col, row, Math.max(0.02, Math.abs(Math.cos(Math.PI * turned))));
    });

    // Out from the middle: each block tumbles away and the page shows behind it.
    const drawClear = (since: number) => eachTile((row, col) => {
        const from = distance(row, col);
        const gone = clamp((since - from * CLEAR * 0.5) / (CLEAR * 0.5));
        if (gone === 1) return;
        const out = easeOut(gone);
        const dx = col - (grid.cols - 1) / 2;
        const dy = row - (grid.rows - 1) / 2;
        const push = (out * 2.6) / (Math.hypot(dx, dy) || 1);
        const color = skipped && time < FLIP_AT + FLIP ? grid.tiles[row][col] : grid.solved[row][col];
        const size = 1 - ease(gone);
        draw(color, col + dx * push, row + dy * push, size, size, out * ((row * 7 + col * 13) % 5 - 2) * 0.9);
    });

    const frame = (now: number) => {
        // Loading the 3D scenes can hold up a frame; carry on from there instead of jumping.
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        time += dt;
        cx.clearRect(0, 0, canvas.width, canvas.height);

        const solvedAt = FLIP_AT + FLIP + HOLD;
        if (clearing < 0 && (isReady() || time > GIVE_UP) && (skipped || time > solvedAt)) {
            clearing = time;
            canvas.classList.add("clearing");
            onReveal();
        }
        if (clearing >= 0) {
            drawClear(time - clearing);
            if (time - clearing > CLEAR) {
                stop();
                onDone();
                return;
            }
        } else if (time < APPEAR) {
            eachTile((row, col) => {
                const size = easeOut(clamp((time - distance(row, col) * APPEAR * 0.6) / (APPEAR * 0.4)));
                if (size) draw(grid.tiles[row][col], col, row, size, size);
            });
        } else if (moved < MOVES) {
            drawSliding();
        } else {
            drawFlip();
        }
        raf = requestAnimationFrame(frame);
    };

    const stop = () => {
        cancelAnimationFrame(raf);
        listeners.abort();
    };

    resize();
    window.addEventListener("resize", resize, { signal: listeners.signal });
    // Never make anyone wait for it.
    for (const event of ["pointerdown", "wheel", "touchmove", "keydown"]) {
        window.addEventListener(event, () => {
            skipped = true;
        }, { passive: true, signal: listeners.signal });
    }
    raf = requestAnimationFrame(frame);
    return stop;
}
