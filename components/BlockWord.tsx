import type { PointerEvent } from "react";

/** Starts the wave at the letter nearest the pointer. Goes on the link around a BlockWord. */
export function rollFrom(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const letters = event.currentTarget.querySelectorAll<HTMLElement>("[data-roll]");
    const count = letters.length / 2;
    const first = ((event.clientX - left) / width) * count - 0.5;
    letters.forEach((letter, i) => letter.style.setProperty("--away", Math.abs((i % count) - first).toFixed(2)));
}

/** A word whose letters roll over into a row of blocks when its link is pointed at. */
export default function BlockWord({ text }: { text: string }) {
    const letters = Array.from(text, (letter, i) => (
        <span key={i} data-roll style={{ "--away": i } as React.CSSProperties}>{letter}</span>
    ));
    return (
        <span className="roll" aria-hidden="true">
            <span className="roll-text">{letters}</span>
            <span className="roll-blocks">{letters}</span>
        </span>
    );
}
