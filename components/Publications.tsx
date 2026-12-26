import { useEffect, useRef, useState } from "react";
import Heading from "@/components/Heading";
import Scene from "@/components/Scene";
import { portfolioData, type Publication } from "@/data/portfolio-data";

/** The title with its key phrases wrapped in <mark>, drawn as highlighter strokes. */
function MarkedTitle({ title, highlights }: Pick<Publication, "title" | "highlights">) {
    const parts = title.split(new RegExp(`(${highlights.join("|")})`));
    return (
        <h3>
            {parts.map((part, i) => (highlights.includes(part) ? <mark key={i}>{part}</mark> : part))}
        </h3>
    );
}

function Paper({ title, highlights, contribution, venue, year, link, linkLabel }: Publication) {
    const paper = useRef<HTMLElement>(null);
    const [read, setRead] = useState(false);

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setRead(true);
            observer.disconnect();
        }, { threshold: 0.45 });
        observer.observe(paper.current!);
        return () => observer.disconnect();
    }, []);

    return (
        <article className={read ? "publication read" : "publication"} ref={paper}>
            <MarkedTitle title={title} highlights={highlights} />
            <p className="publication-contribution">{contribution}</p>
            <p className="publication-venue">{venue}, {year}</p>
            <a className="link" href={link}>{linkLabel}</a>
        </article>
    );
}

export default function Publications() {
    return (
        <section id="publications" className="section dark publications" data-ground aria-labelledby="h-publications">
            <Heading id="h-publications" size="min(8.2vw, 180px)" phoneSize="11.6vw" lines={[{ text: "Publications", from: 50, to: 146 }]} />
            <div className="publications-copy">
                {portfolioData.publications.map((publication) => <Paper key={publication.link} {...publication} />)}
            </div>
            <div className="publications-figure">
                <Scene
                    name="augment"
                    label="A few white blocks, the real samples, with synthetic blue blocks growing around them"
                    className="publications-scene"
                />
                {/* PortfolioMotion moves it until someone takes hold of it. */}
                <div className="augment">
                    <input type="range" min="0" max="100" defaultValue="0" aria-label="Amount of synthetic data" data-augment />
                    <div className="augment-ends" aria-hidden="true">
                        <span>Real samples</span>
                        <span>With synthetic data</span>
                    </div>
                </div>
            </div>
        </section>
    );
}
