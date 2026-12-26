import Heading from "@/components/Heading";
import ToolWall from "@/components/ToolWall";
import { portfolioData } from "@/data/portfolio-data";

const { skills } = portfolioData;

export default function Skills() {
    return (
        <section id="skills" className="section light skills" data-ground aria-labelledby="h-skills">
            <Heading
                id="h-skills"
                size="min(8.4vw, 184px)"
                phoneSize="14vw"
                lines={[
                    { text: "How I Build", from: 50, to: 132 },
                    { text: "Systems", from: 140, to: 78 },
                ]}
            />
            <p className="skills-motto">“{skills.motto}”</p>
            <h3 className="label">I design</h3>
            <ul className="skills-design">
                {skills.design.map((item) => {
                    const split = item.indexOf(" for ");
                    return (
                        <li key={item} data-focus>
                            <span className="design-what">{item.slice(0, split)}</span>
                            <span className="design-why">{item.slice(split)}</span>
                        </li>
                    );
                })}
            </ul>
            <h3 className="label">I use</h3>
            <ToolWall />
        </section>
    );
}
