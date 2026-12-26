import type { CSSProperties } from "react";

/** Text whose words light up one after another on phones, as PortfolioMotion raises --lit. */
export default function ReadAlong({ text, className }: { text: string; className: string }) {
    const words = text.split(" ");
    return (
        <p className={className} data-read={words.length}>
            {words.map((word, i) => (
                <span key={i} className="word" style={{ "--word": i } as CSSProperties}>
                    {word}{i < words.length - 1 && " "}
                </span>
            ))}
        </p>
    );
}
