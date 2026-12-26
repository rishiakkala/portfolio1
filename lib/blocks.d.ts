export interface Slot {
    name: string;
    cv: HTMLCanvasElement;
    rect: DOMRect;
    vis?: boolean;
    seen?: boolean;
    held: boolean;
    scatter: number;
    spin: number;
    vel: number;
    sig: string;
    /** For the name: the field whose picture it builds instead, or -1. */
    show?: number;
    /** For the name: where a finger rests, and where the last tap landed, in client coordinates. */
    finger?: { x: number; y: number } | null;
    tap?: { x: number; y: number } | null;
    /** For the "augment" scene: how much has grown, from 0 to 1. Unset, it grows over time. */
    grow?: number;
}

export interface SceneShape {
    view: number;
    /** Size of the name. */
    wide?: number;
    tall?: number;
}

export interface SceneLayout {
    view: number;
    x: number;
    y: number;
}

export interface Engine {
    t: number;
    mx: number;
    my: number;
    hasPointer: boolean;
    slots: Slot[];
    add(canvas: HTMLCanvasElement, scene: string, layout?: ((w: number, h: number, shape: SceneShape) => SceneLayout) | null): Slot;
    morph(slot: Slot, scene: string, instant: boolean): void;
    burst(slot: Slot): void;
    /** Reads every canvas position. Call before writing styles, then tick. */
    measure(): void;
    tick(dt: number, still: boolean): void;
    dispose(): void;
}

/** Throws when WebGL is unavailable. */
export function createEngine(): Engine;
