import { useEffect, useRef, useState, type CSSProperties } from "react";
import Heading from "@/components/Heading";
import { portfolioData } from "@/data/portfolio-data";
import { useTurns } from "@/lib/useTurns";

const { education } = portfolioData; // newest first
const firstYear = Math.min(...education.map(({ from }) => from));
const lastYear = Math.max(...education.map(({ to }) => to));
const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
/** Which school a year belongs to. A year of changing schools counts for the new one. */
const schoolIn = (year: number) => education.findIndex(({ from }) => from <= year);
const top = years.length - 1;
/** Extra turns spent at the top before starting over. */
const REST = 4;

/** A staircase of years with a block that climbs it, or hops to the year under the mouse. */
export default function Education() {
    const stairs = useRef<HTMLDivElement>(null);
    const [turn, pick] = useTurns(stairs, years.length + REST, 850);
    const [hovered, setHovered] = useState<number | null>(null);
    const step = hovered ?? Math.min(turn, top);
    const current = schoolIn(years[step]);

    useEffect(() => {
        // Without motion, show the finished climb.
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) pick(top);
        // Only when the page loads.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <section id="education" className="section light education" data-ground aria-labelledby="h-education">
            <Heading id="h-education" size="min(7.2vw, 158px)" phoneSize="14.8vw" lines={[{ text: "Education", from: 50, to: 140 }]} />
            <div
                className="stairs"
                ref={stairs}
                onPointerLeave={() => setHovered(null)}
                style={{ "--steps": years.length, "--step": step } as CSSProperties}
            >
                {years.map((year, i) => (
                    <button
                        key={year}
                        type="button"
                        className={i <= step ? `stair school-${schoolIn(year)} climbed` : "stair"}
                        style={{ "--i": i } as CSSProperties}
                        onClick={() => pick(i)}
                        onPointerEnter={(event) => {
                            if (event.pointerType === "mouse") setHovered(i);
                        }}
                        aria-label={`${year}, ${education[schoolIn(year)].institution}`}
                    >
                        {year}
                    </button>
                ))}
                <span className={step === top ? "climber done" : "climber"} aria-hidden="true">
                    <span className="climber-block" />
                    <span className="climber-cap" />
                </span>
            </div>
            <div className="schools">
                {education.map(({ degree, institution, from, to, summary }, i) => (
                    <article key={degree} className={i === current ? `school school-${i} current` : `school school-${i}`}>
                        <p className="school-years" aria-hidden="true">{from} – {to}</p>
                        <h3>{degree}</h3>
                        <p className="school-name">{institution}<span className="school-period">. {from} – {to}</span></p>
                        <p className="school-summary">{summary}</p>
                    </article>
                ))}
            </div>
        </section>
    );
}
