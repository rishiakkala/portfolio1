import Heading from "@/components/Heading";
import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";

/**
 * Each role is a colored card. Wide screens deal them out side by side,
 * phones stack them up while scrolling.
 */
export default function Experience() {
    return (
        <section id="experience" className="section dark" data-ground aria-labelledby="h-experience">
            <Heading id="h-experience" size="min(9.2vw, 200px)" phoneSize="12.8vw" lines={[{ text: "Experience", from: 50, to: 146 }]} />
            <p className="experience-intro">Roles where I applied AI systems thinking under real-world constraints.</p>
            <div className="roles" data-cards>
                {portfolioData.experience.map(({ organization, role, period, scene, sceneLabel }) => (
                    <article key={organization} className={`role ground-${scene}`} data-card>
                        <Scene name={scene} label={sceneLabel} className="role-scene" />
                        <h3>{organization}</h3>
                        <p className="role-title">{role}</p>
                        <p className="role-period">{period}</p>
                    </article>
                ))}
            </div>
        </section>
    );
}
