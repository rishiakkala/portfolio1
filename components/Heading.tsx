import type { CSSProperties } from "react";

interface Line {
    text: string;
    /** Font widths (%) as the line enters and once it has settled. */
    from: number;
    to: number;
    /** Widest the line may get on phones. */
    cap?: number;
}

interface HeadingProps {
    id: string;
    lines: Line[];
    /** Font size on wide screens. */
    size: string;
    /** Font size on phones. */
    phoneSize: string;
}

export default function Heading({ id, lines, size, phoneSize }: HeadingProps) {
    return (
        <h2 id={id} className="heading" style={{ "--size": size, "--phone-size": phoneSize } as CSSProperties}>
            {lines.map(({ text, from, to, cap = 108 }) => (
                <span
                    key={text}
                    data-widths={`${from},${to}`}
                    data-cap={cap}
                    style={{ "--width": `${to}%`, "--phone-width": `${Math.min(to, cap)}%` } as CSSProperties}
                >
                    {text}
                </span>
            ))}
        </h2>
    );
}
