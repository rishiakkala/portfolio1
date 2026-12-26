import Composer from "@/components/Composer";
import Heading from "@/components/Heading";
import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";

const { contact } = portfolioData;

export default function Contact({ onPick }: { onPick: () => void }) {
    return (
        <section id="contact" className="section sky contact" data-ground aria-labelledby="h-contact">
            <Scene name="cube" role="contact" label="The cube again, put back together" className="contact-scene" />
            <Heading id="h-contact" size="min(8.6vw, 188px)" phoneSize="11.7vw" lines={[{ text: "Get In Touch", from: 50, to: 146 }]} />
            <div className="contact-columns">
                <div className="contact-copy">
                    <p className="contact-lead">Open to research collaborations and system-level engineering conversations.</p>
                    <Composer onPick={onPick} />
                    <div className="contact-links">
                        {contact.links.map(({ label, href }) => <a key={label} className="link" href={href}>{label}</a>)}
                        <a className="link" href={contact.resume}>Resume</a>
                    </div>
                </div>
                <div className="contact-cube" data-end-box />
            </div>
        </section>
    );
}
