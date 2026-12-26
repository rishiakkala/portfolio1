import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";

const { hero, contact } = portfolioData;

function Word({ text }: { text: string }) {
    return (
        <span aria-hidden="true">
            {Array.from(text.toUpperCase(), (letter, i) => (
                <span key={i} data-letter>{letter}</span>
            ))}
        </span>
    );
}

export default function Hero() {
    return (
        <header className="hero" data-hero data-ground>
            <Scene
                name="name"
                role="hero"
                className="hero-scene"
                label="The name spelled in blocks that scatter from the pointer and spring back. They also build a picture for each field: a loss landscape, linked agents, a watching eye and turning gears."
            />
            <div className="hero-copy" data-hero-copy>
                <p className="hero-role">{hero.role}</p>
                <p className="hero-tagline">{hero.tagline}</p>
                <div className="hero-actions">
                    <a className="button" href="#projects">See the projects</a>
                    <a className="link hero-resume" href={contact.resume}>Resume</a>
                </div>
            </div>
            {/* Real text for search engines and screen readers, and shown when there is no WebGL. */}
            <h1 className="hero-name" data-name aria-label={`${hero.firstName} ${hero.lastName}`}>
                <Word text={hero.firstName} />
                <Word text={hero.lastName} />
            </h1>
            <ul className="hero-fields" data-hero-fields aria-label="Fields. Each button builds its picture">
                {hero.fields.map((field) => (
                    <li key={field}><button type="button" data-field>{field}</button></li>
                ))}
            </ul>
        </header>
    );
}
