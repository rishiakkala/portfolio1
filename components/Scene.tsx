interface SceneProps {
    /** Scene name from lib/blocks.js */
    name: string;
    label: string;
    className: string;
    role?: "hero" | "contact" | "stage";
}

/** A canvas that PortfolioMotion fills with one of the block scenes. */
export default function Scene({ name, label, className, role }: SceneProps) {
    return <canvas className={className} data-scene={name} data-role={role} role="img" aria-label={label} />;
}
