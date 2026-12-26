import { useEffect, useState, type RefObject } from "react";

/**
 * Steps through `count` items while the element is in view, until someone picks
 * one. Stays on the first item when motion is reduced, or when `media` does not match.
 */
export function useTurns(element: RefObject<HTMLElement | null>, count: number, everyMs: number, media = "all") {
    const [current, setCurrent] = useState(0);
    const [picked, setPicked] = useState(false);

    useEffect(() => {
        const allowed = window.matchMedia(media);
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
        if (picked || reduced.matches) return;

        let timer = 0;
        const observer = new IntersectionObserver(([entry]) => {
            clearInterval(timer);
            if (!entry.isIntersecting || !allowed.matches) return;
            timer = window.setInterval(() => setCurrent((index) => (index + 1) % count), everyMs);
        }, { threshold: 0.6 });
        observer.observe(element.current!);
        return () => {
            clearInterval(timer);
            observer.disconnect();
        };
    }, [element, count, everyMs, media, picked]);

    const pick = (index: number) => {
        setPicked(true);
        setCurrent(index);
    };

    return [current, pick] as const;
}
