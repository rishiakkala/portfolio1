import { useEffect, useRef } from "react";
import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";

const { projects } = portfolioData;

/**
 * Phones: every project is a face of a cube that turns as you swipe.
 * The empty slot at each end lets it keep turning: PortfolioMotion carries the
 * face from the other end into it.
 */
export default function ProjectCube({ selected }: { selected: number }) {
    const faces = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Start on the first project, past the empty slot.
        faces.current!.scrollLeft = faces.current!.firstElementChild!.clientWidth;
    }, []);

    const turnTo = (index: number) => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const width = faces.current!.firstElementChild!.clientWidth;
        faces.current!.scrollTo({ left: (index + 1) * width, behavior: reduced ? "auto" : "smooth" });
    };

    return (
        <div className="cube" data-cube>
            <div className="cube-faces" ref={faces} data-cube-faces role="region" aria-label="Projects, swipe sideways" tabIndex={0}>
                <div className="face-slot" aria-hidden="true" />
                {projects.map((project) => (
                    // The outer element stays flat: turning it would move the point it snaps to.
                    <div key={project.scene} className="face-slot">
                        <article className={`face ground-${project.scene}`} data-face>
                            <Scene name={project.scene} label={project.sceneLabel} className="face-scene" />
                            <h3>{project.title}</h3>
                            <p className="face-thesis">{project.thesis}</p>
                            <p>{project.description}</p>
                            <p>{project.insight}</p>
                            <p className="face-tech">{project.technologies.join(", ")}</p>
                            <a className="link" href={project.github}>{project.linkLabel}</a>
                        </article>
                    </div>
                ))}
                <div className="face-slot" aria-hidden="true" />
            </div>
            <div className="cube-steps">
                {projects.map(({ scene, title }, i) => (
                    <button
                        key={scene}
                        type="button"
                        onClick={() => turnTo(i)}
                        aria-label={title}
                        aria-current={i === selected ? "true" : undefined}
                    />
                ))}
            </div>
        </div>
    );
}
