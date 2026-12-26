import Heading from "@/components/Heading";
import Principles from "@/components/Principles";
import ReadAlong from "@/components/ReadAlong";
import { portfolioData } from "@/data/portfolio-data";

const { about } = portfolioData;

export default function About() {
    return (
        <section id="about" className="section light about" data-ground aria-labelledby="h-about">
            <Heading
                id="h-about"
                size="min(7.6vw, 168px)"
                phoneSize="10.2vw"
                lines={[
                    { text: "Engineering with", from: 118, to: 72, cap: 86 },
                    { text: "Human Intent", from: 50, to: 140 },
                ]}
            />
            <div className="about-copy">
                <ReadAlong className="about-lead" text={about.lead} />
                <ReadAlong className="about-body" text={about.body} />
            </div>
            <h3 className="label">How I think</h3>
            <Principles />
        </section>
    );
}
