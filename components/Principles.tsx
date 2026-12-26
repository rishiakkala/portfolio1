import { useRef } from "react";
import Scene from "@/components/Scene";
import { portfolioData } from "@/data/portfolio-data";
import { useTurns } from "@/lib/useTurns";

const { principles } = portfolioData;

/**
 * Wide screens show the principles side by side. Phones show three strips where
 * one is open at a time; they take turns until someone picks one.
 */
export default function Principles() {
    const list = useRef<HTMLUListElement>(null);
    const [open, pick] = useTurns(list, principles.length, 3500, "(max-width: 900px)");

    return (
        <ul className="principles" ref={list}>
            {principles.map(({ text, scene, sceneLabel }, i) => (
                <li key={scene} className={i === open ? `principle ${scene} open` : `principle ${scene}`}>
                    <Scene name={scene} label={sceneLabel} className="principle-scene" />
                    <p className="principle-text">{text}</p>
                    <button type="button" className="principle-tab" onClick={() => pick(i)}>
                        <span>{text}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}
