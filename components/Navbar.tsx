import { useState } from "react";
import BlockWord, { rollFrom } from "@/components/BlockWord";

const LINKS = ["About", "Experience", "Projects", "Skills", "Publications", "Education", "Contact"];

export default function Navbar() {
    const [open, setOpen] = useState(false);

    return (
        <nav className="nav" data-nav aria-label="Main">
            <div className="nav-bar">
                <a className="nav-logo" href="#top" aria-label="Rishi Akkala, back to top" onPointerEnter={rollFrom} onPointerLeave={rollFrom}>
                    <BlockWord text="AR" />
                </a>
                <div id="nav-links" className={open ? "nav-links open" : "nav-links"}>
                    {LINKS.map((label) => (
                        <a
                            key={label}
                            href={`#${label.toLowerCase()}`}
                            aria-label={label}
                            onClick={() => setOpen(false)}
                            onPointerEnter={rollFrom}
                            onPointerLeave={rollFrom}
                        >
                            <BlockWord text={label} />
                        </a>
                    ))}
                </div>
                <button type="button" className="nav-menu" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="nav-links">
                    Menu
                </button>
            </div>
        </nav>
    );
}
