"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Experience from "@/components/Experience";
import Projects from "@/components/Projects";
import Skills from "@/components/Skills";
import Publications from "@/components/Publications";
import Education from "@/components/Education";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import Opening from "@/components/Opening";
import { portfolioData } from "@/data/portfolio-data";
import type { Engine } from "@/lib/blocks";
import { PortfolioMotion } from "@/lib/motion";

const projectScenes = portfolioData.projects.map((project) => project.scene);

export default function Portfolio() {
    const root = useRef<HTMLDivElement>(null);
    const motion = useRef<PortfolioMotion | null>(null);
    const [selected, setSelected] = useState(0);
    // The current selection, for when the engine finishes loading.
    const latest = useRef(selected);
    const revealed = useRef(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        latest.current = selected;
        motion.current?.select(selected);
    }, [selected]);

    useEffect(() => {
        let cancelled = false;

        const start = async () => {
            let engine: Engine | null = null;
            try {
                // three.js is large, so it loads after the page is readable.
                const { createEngine } = await import("@/lib/blocks");
                if (cancelled) return;
                engine = createEngine();
            } catch (error) {
                console.warn("Block scenes are unavailable:", error);
            }
            if (cancelled || !root.current) return;
            motion.current = new PortfolioMotion(root.current, {
                engine,
                projectScenes,
                selected: latest.current,
                onSelect: setSelected,
                waiting: !revealed.current,
            });
            setReady(true);
        };
        start();

        return () => {
            cancelled = true;
            motion.current?.destroy();
            motion.current = null;
        };
    }, []);

    const reveal = useCallback(() => {
        revealed.current = true;
        motion.current?.begin();
    }, []);

    return (
        <div id="top" className="page" ref={root}>
            <Opening ready={ready} onReveal={reveal} />
            <Navbar />
            <Hero />
            <main>
                <About />
                <Experience />
                <Projects selected={selected} onSelect={setSelected} />
                <Skills />
                <Publications />
                <Education />
                <Contact onPick={() => motion.current?.spinCube()} />
            </main>
            <Footer />
        </div>
    );
}
