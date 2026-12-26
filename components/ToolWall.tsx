import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { portfolioData } from "@/data/portfolio-data";
import { useTurns } from "@/lib/useTurns";

const groups = portfolioData.skills.tools;
const bricks = groups.flatMap(({ category, items }, group) => items.map((name) => ({ name, category, group })));

/**
 * Every tool is a brick in one wall, colored by category. The categories light up
 * in turn until someone picks one, or for as long as the mouse is on one.
 */
export default function ToolWall() {
    const wall = useRef<HTMLDivElement>(null);
    // The first two turns light the whole wall, so it can be seen once it has landed.
    const [turn, pick] = useTurns(wall, groups.length + 2, 2200);
    const picked = turn - 2;
    const [hovered, setHovered] = useState<number | null>(null);
    const lit = hovered ?? picked;
    const [built, setBuilt] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setBuilt(true);
            observer.disconnect();
        }, { threshold: 0.35 });
        observer.observe(wall.current!);
        return () => observer.disconnect();
    }, []);

    const hover = (group: number) => ({
        onPointerEnter: (event: PointerEvent) => {
            if (event.pointerType === "mouse") setHovered(group);
        },
        onPointerLeave: () => setHovered(null),
    });

    return (
        <div className={built ? "wall built" : "wall"} ref={wall}>
            <ul className="wall-bricks">
                {bricks.map(({ name, category, group }, i) => (
                    <li
                        key={name}
                        className={lit < 0 || lit === group ? `brick brick-${group}` : `brick brick-${group} dim`}
                        {...hover(group)}
                        // The bottom row lands first.
                        style={{ "--fall": bricks.length - 1 - i } as CSSProperties}
                    >
                        <span>
                            {name}
                            <span className="visually-hidden">, {category}</span>
                        </span>
                    </li>
                ))}
            </ul>
            <div className="wall-key" role="group" aria-label="Highlight a category">
                {groups.map(({ category }, group) => (
                    <button
                        key={category}
                        type="button"
                        {...hover(group)}
                        aria-pressed={picked === group}
                        onClick={() => pick(picked === group ? 0 : group + 2)}
                    >
                        <span className={lit === group ? `wall-swatch brick-${group} lit` : `wall-swatch brick-${group}`} />
                        {category}
                    </button>
                ))}
            </div>
        </div>
    );
}
