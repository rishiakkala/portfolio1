import type { Engine, SceneShape, Slot } from "./blocks";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => {
    const c = clamp(v, 0, 1);
    return c * c * (3 - 2 * c);
};

const PROJECT_SECONDS = 3.5;
// The name stands for a while, then turns into the picture of the next field.
const NAME_SECONDS = 6;
const FIELD_SECONDS = 4.5;
const PHONE = 900;
// Draw every other frame on 120 and 144 Hz screens: even pacing, half the work.
const MIN_FRAME_MS = 9;

/** The projects on phones. */
interface Cube {
    el: HTMLElement;
    faces: HTMLElement[];
    slots: Slot[];
    scrolled: number;
    width: number;
    /** The face in front; fractions are between two faces. */
    position: number;
    /** The width the scroll position was last set for. */
    alignedWidth: number;
    /** Seconds at rest. */
    settled: number;
    held: boolean;
    visible: boolean;
    touched: boolean;
}

/** A role. */
interface Card {
    el: HTMLElement;
    slot?: Slot;
    box: DOMRect;
    height: number;
    /** Place in the row, without any transform. */
    left: number;
    width: number;
    transform: string;
    /** How far it leans toward the pointer, from -1 to 1. */
    lean: { x: number; y: number; lift: number };
}

interface Options {
    /** null when WebGL is unavailable: type and nav still move, scenes stay empty. */
    engine: Engine | null;
    projectScenes: string[];
    selected: number;
    /** Called when scrolling or the timer moves on to another project. */
    onSelect: (index: number) => void;
    /** Hold the first animation until begin() is called. */
    waiting: boolean;
}

/** Everything a frame needs to know about the layout, read in one go. */
interface Boxes {
    aboutTop: number;
    heroHeight: number;
    name: DOMRect;
    copy: DOMRect;
    fields: DOMRect;
    letters: DOMRect[];
    contact: DOMRect;
    cardsBox: DOMRect;
    endBox: DOMRect;
    headings: DOMRect[];
    texts: DOMRect[];
    focusRows: DOMRect[];
    grounds: DOMRect[];
}

/**
 * Drives everything that moves on the page: the block scenes, the widths of the
 * name, headings and tool rows, and the nav color. One animation frame loop.
 */
export class PortfolioMotion {
    private engine: Engine | null;
    private projectScenes: string[];
    private selected: number;
    private stageSlot?: Slot;
    private cube: Cube;
    private augment: { input: HTMLInputElement; slot?: Slot; held: boolean };
    private cards: Card[];
    private cardRow!: HTMLElement;
    private onSelect: Options["onSelect"];

    private hero!: HTMLElement;
    private about!: HTMLElement;
    private nav!: HTMLElement;
    private name!: HTMLElement;
    private copy!: HTMLElement;
    private fields!: HTMLElement;
    private contact!: HTMLElement;
    private endBox!: HTMLElement;
    private projectList!: HTMLElement;
    private letters: HTMLElement[];
    private headings: { el: HTMLElement; from: number; to: number; cap: number }[];
    private focusRows: { el: HTMLElement; focus: string }[];
    private texts: { el: HTMLElement; words: number; lit: string }[];
    private grounds: HTMLElement[];

    private heroSlot?: Slot;
    private fieldButtons: HTMLElement[];
    /** The field shown in the hero, -1 for the name, and which one comes next. */
    private field = -1;
    private nextField = 0;
    private fieldTime = 0;
    private fieldHeld = false;
    private endSlot?: Slot;

    private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    private coarse = window.matchMedia("(pointer: coarse)").matches;
    private listeners = new AbortController();
    private pointer = { x: 0, y: 0, active: false };
    private letterWidths: number[];
    private shownWidths = new Map<HTMLElement, number>();
    private boxes = {} as Boxes;
    private ground?: HTMLElement;
    private wait = 0;
    private age = 0;
    private waiting: boolean;
    private clock = 0;
    private last = performance.now();
    private raf = 0;
    private pageMap = "";
    private mapTimer = 0;
    private resizes = new ResizeObserver(() => {
        // Sections resize on every frame while a project opens; wait for the end.
        clearTimeout(this.mapTimer);
        this.mapTimer = window.setTimeout(this.paintPageMap, 200);
    });

    constructor(private root: HTMLElement, options: Options) {
        this.engine = options.engine;
        this.onSelect = options.onSelect;
        this.waiting = options.waiting;

        this.hero = this.one("[data-hero]");
        this.about = this.one("#about");
        this.nav = this.one("[data-nav]");
        this.name = this.one("[data-name]");
        this.copy = this.one("[data-hero-copy]");
        this.fields = this.one("[data-hero-fields]");
        this.fieldButtons = this.all("[data-field]");
        this.contact = this.one("#contact");
        this.endBox = this.one("[data-end-box]");
        this.projectList = this.one("[data-project-list]");
        this.projectScenes = options.projectScenes;
        this.selected = options.selected;
        this.cube = {
            el: this.one("[data-cube-faces]"),
            faces: this.all("[data-face]"),
            slots: [],
            scrolled: 0,
            width: 0,
            position: NaN,
            alignedWidth: 0,
            settled: 0,
            held: false,
            visible: false,
            touched: false,
        };
        this.augment = { input: this.one("[data-augment]") as HTMLInputElement, held: false };
        this.cardRow = this.one("[data-cards]");
        this.cards = this.all("[data-card]").map((el) => ({
            el,
            box: new DOMRect(),
            height: 0,
            left: 0,
            width: 0,
            transform: "",
            lean: { x: 0, y: 0, lift: 0 },
        }));
        this.letters = this.all("[data-letter]");
        this.focusRows = this.all("[data-focus]").map((el) => ({ el, focus: "" }));
        this.texts = this.all("[data-read]").map((el) => ({ el, words: Number(el.dataset.read), lit: "" }));
        this.grounds = this.all("[data-ground]");
        this.headings = this.all("[data-widths]").map((el) => {
            const [from, to] = el.dataset.widths!.split(",").map(Number);
            return { el, from, to, cap: Number(el.dataset.cap ?? 108) };
        });
        this.letterWidths = this.letters.map(() => 100);

        if (this.engine) this.addScenes(this.engine);
        this.listen();
        this.listenToFields();
        this.resizes.observe(this.root);
        this.raf = requestAnimationFrame(this.loop);
    }

    /** The page is in view: assemble the name. */
    begin() {
        this.waiting = false;
    }

    /** Give the contact cube a push. */
    spinCube() {
        if (this.endSlot && !this.still) this.endSlot.vel = 9;
    }

    select(index: number) {
        if (index === this.selected) return;
        this.selected = index;
        this.wait = 0;
        if (this.engine && this.stageSlot) this.engine.morph(this.stageSlot, this.projectScenes[index], this.still);
    }

    destroy() {
        cancelAnimationFrame(this.raf);
        this.listeners.abort();
        this.resizes.disconnect();
        clearTimeout(this.mapTimer);
        this.engine?.dispose();
    }

    private get still() {
        return this.reduced.matches;
    }

    // Hold the current project while someone points at the list or tabs through it.
    private get readingProjects() {
        return this.projectList.matches(":hover") || this.projectList.querySelector(":focus-visible") !== null;
    }

    private one(selector: string) {
        const el = this.root.querySelector<HTMLElement>(selector);
        if (!el) throw new Error(`PortfolioMotion: missing ${selector}`);
        return el;
    }

    private all(selector: string) {
        return Array.from(this.root.querySelectorAll<HTMLElement>(selector));
    }

    private addScenes(engine: Engine) {
        for (const el of this.all("canvas[data-scene]")) {
            const canvas = el as HTMLCanvasElement;
            const scene = canvas.dataset.scene!;
            const slotBox = () => engine.slots.find((slot) => slot.cv === canvas)!.rect;
            switch (canvas.dataset.role) {
                case "hero":
                    this.heroSlot = engine.add(canvas, scene, (w, h, shape) => this.heroLayout(slotBox(), w, h, shape));
                    this.makeTouchable(canvas, this.heroSlot);
                    // The blocks take over from the plain text name.
                    this.hero.dataset.blocks = "";
                    break;
                case "contact":
                    this.endSlot = engine.add(canvas, scene, (w, h) => this.contactLayout(slotBox(), w, h));
                    this.makeSpinnable(this.endBox, this.endSlot);
                    break;
                case "stage":
                    // A little smaller than usual, to keep clear of the panel's edges.
                    this.stageSlot = engine.add(canvas, this.projectScenes[this.selected], (w, h, shape) => (
                        { view: shape.view * 1.15 * Math.max(1, h / w), x: 0, y: 0 }
                    ));
                    this.makeSpinnable(canvas, this.stageSlot);
                    break;
                default: {
                    const slot = engine.add(canvas, scene);
                    if (this.cube.el.contains(canvas)) this.cube.slots.push(slot);
                    if (scene === "augment") this.augment.slot = slot;
                    const card = this.cards.find(({ el }) => el.contains(canvas));
                    if (!card) break;
                    card.slot = slot;
                    this.makeSpinnable(canvas, slot);
                }
            }
        }
        // A still scene is drawn once, so redraw it when the webfonts move the layout.
        document.fonts?.ready.then(() => engine.slots.forEach((slot) => (slot.sig = "")));
    }

    // Fit the name between the gutters: below the copy on phones, beside it on wide
    // screens, where the first name leaves room for it.
    private heroLayout(box: DOMRect, w: number, h: number, { wide = 1, tall = 1 }: SceneShape) {
        const { copy, fields } = this.boxes;
        const phone = w <= PHONE;
        const top = phone ? copy.bottom - box.top + 16 : 92;
        const foot = fields.top - box.top - (phone ? 10 : 20);
        const gutter = copy.left - box.left + (phone ? 20 : 0);
        const unit = Math.max(0.5, Math.min((foot - top) / tall, ((w - gutter * 2) * 0.985) / wide));
        const middle = phone ? (top + foot) / 2 : foot - (tall * unit) / 2;
        return { view: h / unit, x: 0, y: (h / 2 - middle) / unit };
    }

    // The name scatters from a finger as it does from the mouse, and bursts when tapped.
    private makeTouchable(el: HTMLElement, slot: Slot) {
        const { signal } = this.listeners;
        el.addEventListener("pointerdown", (e) => {
            slot.tap = { x: e.clientX, y: e.clientY };
            if (e.pointerType === "touch") slot.finger = slot.tap;
        }, { signal });
        el.addEventListener("pointermove", (e) => {
            if (slot.finger) slot.finger = { x: e.clientX, y: e.clientY };
        }, { signal });
        for (const event of ["pointerup", "pointercancel", "pointerleave"]) {
            el.addEventListener(event, () => {
                slot.finger = null;
            }, { signal });
        }
    }

    private listenToFields() {
        const { signal } = this.listeners;
        this.fieldButtons.forEach((el, i) => {
            el.addEventListener("pointerenter", (e) => {
                if (e.pointerType !== "mouse") return;
                this.showField(i);
                this.fieldHeld = true;
            }, { signal });
            el.addEventListener("pointerleave", (e) => {
                if (e.pointerType !== "mouse") return;
                this.fieldHeld = false;
                this.showField(-1);
            }, { signal });
            el.addEventListener("click", () => this.showField(i), { signal });
        });
    }

    private showField(index: number) {
        this.fieldTime = 0;
        if (index === this.field) return;
        this.field = index;
        if (index >= 0) this.nextField = (index + 1) % this.fieldButtons.length;
        if (this.heroSlot) this.heroSlot.show = index;
        this.fieldButtons.forEach((el, i) => el.toggleAttribute("data-on", i === index));
    }

    private turnFields(still: boolean, elapsed: number) {
        // Wait for the name to land first, and leave it whole while scrolling away.
        if (!this.heroSlot || this.fieldHeld || this.age < 2 || this.heroSlot.scatter > 0.05) return;
        this.fieldTime += elapsed;
        if (this.field >= 0 && this.fieldTime > FIELD_SECONDS) this.showField(-1);
        else if (this.field < 0 && !still && this.fieldTime > NAME_SECONDS) this.showField(this.nextField);
    }

    private contactLayout(box: DOMRect, w: number, h: number) {
        const slot = this.boxes.endBox;
        const cell = Math.min(slot.height / 108, (slot.width * 0.96) / 94);
        return {
            view: h / cell,
            x: ((slot.left + slot.right) / 2 - box.left - w / 2) / cell,
            y: (h / 2 - ((slot.top + slot.bottom) / 2 - box.top)) / cell,
        };
    }

    // Drag to spin; the shape keeps some of its speed when let go.
    private makeSpinnable(el: HTMLElement, slot: Slot) {
        const { signal } = this.listeners;
        let x = 0;
        let at = 0;
        el.addEventListener("pointerdown", (e) => {
            slot.held = true;
            slot.vel = 0;
            x = e.clientX;
            at = e.timeStamp;
            el.setPointerCapture(e.pointerId);
            el.style.cursor = "grabbing";
        }, { signal });
        el.addEventListener("pointermove", (e) => {
            if (!slot.held) return;
            const turn = (e.clientX - x) * 0.009;
            const dt = Math.max(8, e.timeStamp - at) / 1000;
            slot.spin += turn;
            slot.vel = slot.vel * 0.6 + clamp(turn / dt, -7, 7) * 0.4;
            x = e.clientX;
            at = e.timeStamp;
        }, { signal });
        const drop = () => {
            slot.held = false;
            el.style.cursor = "";
        };
        el.addEventListener("pointerup", drop, { signal });
        el.addEventListener("pointercancel", drop, { signal });
    }

    private listen() {
        const { signal } = this.listeners;
        window.addEventListener("pointermove", (e) => {
            this.pointer = { x: e.clientX, y: e.clientY, active: e.pointerType !== "touch" };
        }, { passive: true, signal });
        for (const event of ["touchstart", "touchend", "touchcancel"]) {
            this.cube.el.addEventListener(event, (e) => {
                this.cube.held = (e as TouchEvent).touches.length > 0;
            }, { passive: true, signal });
        }
        this.augment.input.addEventListener("input", () => {
            this.augment.held = true;
        }, { signal });
        const cube = this.cube.el.parentElement!;
        for (const event of ["pointerdown", "focusin"]) {
            cube.addEventListener(event, () => {
                this.cube.touched = true;
            }, { signal });
        }
        document.documentElement.addEventListener("pointerleave", () => {
            this.pointer.active = false;
        }, { signal });
    }

    private loop = (now: number) => {
        this.raf = requestAnimationFrame(this.loop);
        if (now - this.last < MIN_FRAME_MS) return;
        const elapsed = clamp((now - this.last) / 1000, 0, 0.3);
        this.last = now;
        this.frame(Math.min(0.06, elapsed), elapsed);
    };

    private frame(dt: number, elapsed: number) {
        const still = this.still;
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        if (!this.waiting) this.age += elapsed;
        if (!still) this.clock += dt;

        // Read first, write after: mixing them makes the browser lay the page out
        // several times in one frame.
        this.boxes = this.measure();
        const { aboutTop } = this.boxes;
        if (this.heroSlot) {
            this.heroSlot.seen = aboutTop > 0;
            this.engine?.morph(this.heroSlot, vw <= PHONE ? "namePhone" : "name", true);
        }
        this.engine?.measure();

        this.scatterCubes(still, vh);
        if (aboutTop > 0 && !this.heroSlot) this.moveName(dt, still, vw);
        this.turnFields(still, elapsed);
        this.stretchType(still, vh, vw);
        this.lightText(still, vh, vw);
        this.focusOnRows(still, vh, vw);
        this.colorNav();
        this.moveCards(dt, vh, vw);
        this.growSamples(still);

        this.turnCube(still, elapsed);

        if (!still && !this.coarse && this.stageSlot?.vis && !this.readingProjects) {
            this.wait += elapsed;
            if (this.wait > PROJECT_SECONDS) {
                this.wait = 0;
                this.onSelect((this.selected + 1) % this.projectScenes.length);
            }
        }

        if (this.engine) {
            this.engine.mx = this.pointer.x;
            this.engine.my = this.pointer.y;
            this.engine.hasPointer = this.pointer.active;
            this.engine.tick(dt, still);
        }
    }

    private measure(): Boxes {
        const box = (el: HTMLElement) => el.getBoundingClientRect();
        const cubeBox = box(this.cube.el);
        this.cube.visible = cubeBox.width > 0 && cubeBox.top < window.innerHeight * 0.6 && cubeBox.bottom > window.innerHeight * 0.4;
        this.cube.scrolled = this.cube.el.scrollLeft;
        this.cube.width = this.cube.faces[0].offsetWidth;
        for (const card of this.cards) {
            card.box = box(card.el);
            card.height = card.el.offsetHeight;
            card.left = card.el.offsetLeft - this.cardRow.offsetLeft;
            card.width = card.el.offsetWidth;
        }
        return {
            aboutTop: box(this.about).top,
            heroHeight: this.hero.offsetHeight,
            name: box(this.name),
            copy: box(this.copy),
            fields: box(this.fields),
            letters: this.pointer.active && !this.heroSlot ? this.letters.map(box) : [],
            contact: box(this.contact),
            cardsBox: box(this.cardRow),
            endBox: box(this.endBox),
            headings: this.headings.map(({ el }) => box(el)),
            focusRows: this.focusRows.map(({ el }) => box(el)),
            texts: this.texts.map(({ el }) => box(el)),
            grounds: this.grounds.map(box),
        };
    }

    // Half a percent is under a pixel of change, and lets the browser reuse the
    // letter shapes it has already built.
    private setWidth(el: HTMLElement, width: number) {
        const rounded = Math.round(width * 2) / 2;
        if (this.shownWidths.get(el) === rounded) return;
        this.shownWidths.set(el, rounded);
        el.style.fontStretch = `${rounded}%`;
    }

    // The name assembles on load and flies apart as the page slides over it;
    // the contact cube is put back together on the way in.
    private scatterCubes(still: boolean, vh: number) {
        const { aboutTop, heroHeight, contact: box } = this.boxes;
        const gone = clamp(1 - aboutTop / heroHeight, 0, 1);
        const intro = still ? 0 : 1 - smooth(this.age / 2.3);
        const scatter = Math.max(intro, clamp((gone - 0.06) / 0.8, 0, 1));
        if (this.heroSlot) this.heroSlot.scatter = scatter;
        // The words step aside while blocks are flying behind them.
        const opacity = this.heroSlot && !still ? (1 - smooth(scatter * 3.2)).toFixed(3) : "1";
        this.copy.style.opacity = opacity;
        this.fields.style.opacity = opacity;

        if (this.endSlot) {
            const shown = (vh - box.top) / Math.min(vh, box.height);
            this.endSlot.scatter = 1 - smooth(shown * 1.15 - 0.15);
        }
    }

    // Without WebGL the name is text: its letters trade width with each other around the pointer.
    private moveName(dt: number, still: boolean, vw: number) {
        const { name: box, letters: letterBoxes } = this.boxes;
        const { x, y, active } = this.pointer;
        const near = active && !still && y > box.top - 220 && y < box.bottom + 60;
        const want = this.letters.map((_, i) => {
            if (still) return 100;
            if (near) {
                const r = letterBoxes[i];
                const d = Math.abs(x - (r.left + r.right) / 2) / (vw * 0.13);
                return 74 + 76 * Math.exp(-d * d);
            }
            return 100 + 24 * Math.sin(this.clock * 0.9 - i * 0.62);
        });
        // Keep each line's total width constant. On phones the two words stack.
        const split = this.name.firstElementChild!.childElementCount;
        const lines = vw <= PHONE ? [[0, split], [split, want.length]] : [[0, want.length]];
        for (const [a, b] of lines) {
            const mean = want.slice(a, b).reduce((sum, w) => sum + w, 0) / (b - a);
            for (let i = a; i < b; i++) want[i] = clamp((want[i] * 98) / mean, 50, 150);
        }
        const grow = 0.5 + 0.5 * smooth((this.age - 0.3) / 1.6);
        const follow = 1 - Math.exp(-dt * 7);
        this.letters.forEach((el, i) => {
            this.letterWidths[i] += (want[i] - this.letterWidths[i]) * follow;
            this.setWidth(el, still ? 100 : this.letterWidths[i] * grow);
        });
    }

    // Headings change width as they cross the screen.
    private stretchType(still: boolean, vh: number, vw: number) {
        const phone = vw <= PHONE;
        for (const [i, { el, from, to, cap }] of this.headings.entries()) {
            const limit = phone ? cap : 150;
            const a = Math.min(from, limit);
            const b = Math.min(to, limit);
            let progress = 1;
            if (!still) {
                const r = this.boxes.headings[i];
                if (r.top > vh * 1.3 || r.bottom < -200) continue;
                progress = smooth((vh * 1.02 - r.top) / (vh * 0.62));
            }
            this.setWidth(el, a + (b - a) * progress);
        }
    }

    private moveCards(dt: number, vh: number, vw: number) {
        if (vw <= PHONE) this.stackCards();
        else this.dealCards(dt, vh);
    }

    // Phones: a card shrinks and tilts back as the next one slides over it.
    private stackCards() {
        this.cards.forEach((card, i) => {
            const next = this.cards[i + 1];
            const covered = next ? clamp(1 - (next.box.top - card.box.top) / card.height, 0, 1) : 0;
            // Nothing to draw once the picture is hidden.
            if (card.slot) card.slot.seen = covered < 0.9;
            const tilt = i % 2 ? 2.5 : -2.5;
            this.setTransform(card, covered && !this.still
                ? `scale(${(1 - covered * 0.08).toFixed(4)}) rotate(${(covered * tilt).toFixed(3)}deg)`
                : "");
        });
    }

    // Wide screens: the cards are dealt out from one stack as the section scrolls
    // in, then lean toward the pointer.
    private dealCards(dt: number, vh: number) {
        const { x, y, active } = this.pointer;
        const { cardsBox } = this.boxes;
        const dealt = this.still ? 1 : smooth((vh - cardsBox.top) / (vh * 0.4));
        const follow = 1 - Math.exp(-dt * 9);
        this.cards.forEach((card, i) => {
            const { box, lean } = card;
            if (card.slot) card.slot.seen = true;
            const over = active && !this.still && dealt === 1
                && x > box.left && x < box.right && y > box.top && y < box.bottom;
            const wantX = over ? ((x - box.left) / box.width - 0.5) * 2 : 0;
            const wantY = over ? ((y - box.top) / box.height - 0.5) * 2 : 0;
            lean.x += (wantX - lean.x) * follow;
            lean.y += (wantY - lean.y) * follow;
            lean.lift += ((over ? 1 : 0) - lean.lift) * follow;

            if (dealt < 1) {
                const stacked = 1 - dealt;
                const toMiddle = cardsBox.width / 2 - (card.left + card.width / 2);
                const fan = (i - (this.cards.length - 1) / 2) * 7;
                this.setTransform(card, `translate(${(toMiddle * stacked).toFixed(1)}px, ${(60 * stacked).toFixed(1)}px) rotate(${(fan * stacked).toFixed(2)}deg)`);
            } else if (lean.lift > 0.004) {
                this.setTransform(card, `perspective(1100px) translateY(${(-10 * lean.lift).toFixed(2)}px) rotateX(${(-5 * lean.y).toFixed(2)}deg) rotateY(${(7 * lean.x).toFixed(2)}deg)`);
            } else {
                this.setTransform(card, "");
            }
        });
    }

    // Phones: words light up in reading order as the text moves up the screen.
    private lightText(still: boolean, vh: number, vw: number) {
        this.texts.forEach((text, i) => {
            const { top, height } = this.boxes.texts[i];
            const read = clamp((vh * 0.86 - top) / (height + vh * 0.22), 0, 1);
            // Empty falls back to the stylesheet, where every word is lit.
            const lit = still || vw > PHONE ? "" : (read * (text.words + 4)).toFixed(1);
            if (lit === text.lit) return;
            text.lit = lit;
            text.el.style.setProperty("--lit", lit);
        });
    }

    // Phones: the row passing the middle of the screen stands out.
    private focusOnRows(still: boolean, vh: number, vw: number) {
        this.focusRows.forEach((row, i) => {
            const { top, bottom } = this.boxes.focusRows[i];
            const off = ((top + bottom) / 2 - vh * 0.5) / (vh * 0.17);
            const focus = still || vw > PHONE ? "" : (Math.round(Math.exp(-off * off) * 40) / 40).toString();
            if (focus === row.focus) return;
            row.focus = focus;
            row.el.style.setProperty("--focus", focus);
        });
    }

    // The slider decides how many synthetic samples there are. It slides
    // back and forth by itself until someone moves it.
    private growSamples(still: boolean) {
        const { input, slot, held } = this.augment;
        if (!slot) return;
        if (!held) {
            if (!slot.vis) return;
            const swing = still ? 1 : smooth(0.5 - 0.62 * Math.cos(this.clock * 0.9));
            input.value = String(Math.round(swing * 100));
        }
        slot.grow = Number(input.value) / 100;
    }

    private setTransform(card: Card, transform: string) {
        if (card.transform === transform) return;
        card.transform = transform;
        card.el.style.transform = transform;
    }

    // On phones each project is a face of a cube. Swiping scrolls the faces
    // sideways, and this folds them around the edge they share. An empty slot at
    // each end lets the first face follow the last, and the other way round.
    private turnCube(still: boolean, elapsed: number) {
        const { cube } = this;
        const { el, slots, width } = cube;
        const count = cube.faces.length;
        if (width !== cube.alignedWidth) {
            cube.alignedWidth = width;
            this.showFace(this.selected, still);
            return;
        }
        if (!width) return;

        const position = cube.scrolled / width - 1;
        if (position !== cube.position) {
            cube.position = position;
            cube.settled = 0;
            this.foldCube(position, still);
            const facing = (Math.round(position) + count) % count;
            if (facing !== this.selected) {
                const slot = slots[facing];
                if (slot && !still) this.engine?.burst(slot);
                this.onSelect(facing);
            }
        } else if (!cube.held && (position <= -0.99 || position >= count - 0.01)) {
            // At rest on a carried face: go back to its own place, which looks the same.
            cube.settled += elapsed;
            if (cube.settled > 0.06) this.showFace(this.selected, still);
        }

        // Turn by itself until someone touches it.
        if (still || !cube.visible || cube.touched) return;
        this.wait += elapsed;
        if (this.wait > PROJECT_SECONDS) {
            this.wait = 0;
            el.scrollTo({ left: (Math.round(position) + 2) * width, behavior: "smooth" });
        }
    }

    // Scroll and fold together, or the face would be missing for a frame.
    private showFace(index: number, still: boolean) {
        this.cube.el.scrollLeft = (index + 1) * this.cube.width;
        this.cube.position = index;
        this.foldCube(index, still);
    }

    private foldCube(position: number, still: boolean) {
        const { faces, width } = this.cube;
        const count = faces.length;
        faces.forEach((face, i) => {
            // Carry the face at the other end across when its turn comes.
            const laps = i === 0 && position > count - 1 ? 1 : i === count - 1 && position < 0 ? -1 : 0;
            const offset = clamp(i + laps * count - position, -1, 1);
            const carry = laps ? `translateX(${laps * count * width}px) ` : "";
            const turn = offset && !still ? `perspective(900px) rotateY(${(offset * 90).toFixed(2)}deg)` : "";
            face.style.transformOrigin = offset > 0 ? "0 50%" : "100% 50%";
            face.style.transform = carry + turn;
            face.style.setProperty("--shade", still ? "0" : (Math.abs(offset) * 0.55).toFixed(3));
        });
    }

    // Give the scrollbar track each section's color, at that section's place.
    private paintPageMap = () => {
        const page = this.root.getBoundingClientRect();
        const starts = this.grounds.map((el) =>
            // The hero is sticky, so its own position moves with the page.
            el === this.hero ? 0 : (el.getBoundingClientRect().top - page.top) / page.height);
        const bands = this.grounds.map((el, i) => {
            const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
            return `${getComputedStyle(el).backgroundColor} ${percent(starts[i])} ${percent(starts[i + 1] ?? 1)}`;
        });
        const map = `linear-gradient(${bands.join(", ")})`;
        if (map === this.pageMap) return;
        this.pageMap = map;
        const { style } = document.documentElement;
        style.setProperty("--page-map", map);
        // Chrome does not repaint a scrollbar when its colors change. Switching the
        // color scheme makes it, and it is restored before anything is drawn.
        style.colorScheme = "dark";
        this.flushStyles();
        style.colorScheme = "";
    };

    private flushStyles() {
        return document.documentElement.offsetHeight;
    }

    // The bar takes the color of whatever is under it.
    private colorNav() {
        let under = this.hero;
        for (const [i, el] of this.grounds.entries()) {
            if (el === this.hero) continue;
            const r = this.boxes.grounds[i];
            if (r.top <= 40 && r.bottom > 40) under = el;
        }
        if (under === this.ground) return;
        this.ground = under;
        const { backgroundColor, color } = getComputedStyle(under);
        this.nav.style.backgroundColor = backgroundColor;
        this.nav.style.color = color;
        this.nav.style.setProperty("--nav-ink", color);
        this.nav.dataset.over = under.id;
    }
}
