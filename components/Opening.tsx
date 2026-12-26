"use client";

import { useEffect, useRef, useState } from "react";
import { playOpening } from "@/lib/opening";

interface OpeningProps {
    /** The page underneath can be shown. */
    ready: boolean;
    /** Called as the blocks start to clear. */
    onReveal: () => void;
}

/** Covers the page while it loads: a scrambled cube face that solves, then bursts open. */
export default function Opening({ ready, onReveal }: OpeningProps) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const latest = useRef({ ready, onReveal });
    const [done, setDone] = useState(false);

    useEffect(() => {
        latest.current = { ready, onReveal };
    }, [ready, onReveal]);

    useEffect(() => {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Someone following a link to a section, or reloading further down, wants that instead.
        if (reduced || window.location.hash || window.scrollY > 40) {
            latest.current.onReveal();
            setDone(true);
            return;
        }
        return playOpening(canvas.current!, {
            isReady: () => latest.current.ready,
            onReveal: () => latest.current.onReveal(),
            onDone: () => setDone(true),
        });
    }, []);

    if (done) return null;
    return (
        <>
            <noscript>
                <style>{".opening { display: none; }"}</style>
            </noscript>
            <canvas ref={canvas} className="opening" aria-hidden="true" />
        </>
    );
}
