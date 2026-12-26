import { useState } from "react";
import Heading from "@/components/Heading";
import ProjectCube from "@/components/ProjectCube";
import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";

const { projects } = portfolioData;

interface ProjectsProps {
    selected: number;
    onSelect: (index: number) => void;
}

/** Wide screens show the list, phones the cube. The stylesheet hides the other one. */
export default function Projects({ selected, onSelect }: ProjectsProps) {
    // The faces of the cube behind the stage: the one turning away and the one arriving.
    const [turn, setTurn] = useState({ from: selected, to: selected });
    if (turn.to !== selected) setTurn({ from: turn.to, to: selected });
    const still = turn.from === turn.to;

    return (
        <section id="projects" className="section orange" data-ground aria-labelledby="h-projects">
            <Heading id="h-projects" size="min(12.2vw, 260px)" phoneSize="16.6vw" lines={[{ text: "Projects", from: 50, to: 146 }]} />
            <ProjectCube selected={selected} />
            <div className="projects">
                <div className="project-stage">
                    {!still && (
                        <div key={`from-${turn.from}-${turn.to}`} className={`stage-face leaving ground-${projects[turn.from].scene}`} />
                    )}
                    <div key={`to-${turn.from}-${turn.to}`} className={`stage-face ${still ? "" : "arriving"} ground-${projects[turn.to].scene}`} />
                    <Scene name={projects[0].scene} role="stage" label={projects[selected].sceneLabel} className="stage-scene" />
                </div>
                <div className="project-list" data-project-list>
                    {projects.map((project, i) => (
                        <article key={project.scene} className={i === selected ? "project open" : "project"}>
                            <h3>
                                <button type="button" onClick={() => onSelect(i)} aria-expanded={i === selected} aria-controls={`project-${project.scene}`}>
                                    <span className="project-title">{project.title}</span>
                                </button>
                            </h3>
                            <div id={`project-${project.scene}`} className="project-body">
                                <div>
                                    <p className="project-thesis">{project.thesis}</p>
                                    <p>{project.description}</p>
                                    <p>{project.insight}</p>
                                    <p className="project-tech">{project.technologies.join(", ")}</p>
                                    <a className="link" href={project.github}>{project.linkLabel}</a>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
