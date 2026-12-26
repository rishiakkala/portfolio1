import { useEffect, useRef, useState } from "react";
import { portfolioData } from "@/data/portfolio-data";
import { useTurns } from "@/lib/useTurns";

const { email, collaboration } = portfolioData.contact;
const PROMPTS = ["What I'm building:", "Where I'm stuck:", "Timeline or constraints:"];

/** `text`, one letter at a time whenever it changes. */
function useTyped(text: string) {
    const [typed, setTyped] = useState(text);

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setTyped(text);
            return;
        }
        let length = 0;
        const timer = window.setInterval(() => {
            length++;
            setTyped(text.slice(0, length));
            if (length >= text.length) clearInterval(timer);
        }, 26);
        return () => clearInterval(timer);
    }, [text]);

    return typed;
}

/** Pick a topic and a letter writes itself, ready to send from Gmail, Outlook or an email app. */
export default function Composer({ onPick }: { onPick: () => void }) {
    const letter = useRef<HTMLDivElement>(null);
    const [picked, pick] = useTurns(letter, collaboration.length, 4200);
    const [hovered, setHovered] = useState<number | null>(null);
    const current = hovered ?? picked;
    const [sent, setSent] = useState(false);
    const { short, topic } = collaboration[current];
    const typed = useTyped(topic);

    const greeting = "Hi Rishi, I'd like to talk about";
    const message = `${greeting} ${topic}.\r\n\r\n${PROMPTS.join("\r\n\r\n")}\r\n`;
    const subject = encodeURIComponent(short);
    const body = encodeURIComponent(message);
    const mailto = `mailto:${email}?subject=${subject}&body=${body}`;
    const to = encodeURIComponent(email);
    const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`;
    const outlook = `https://outlook.live.com/mail/0/deeplink/compose?to=${to}&subject=${subject}&body=${body}`;
    const [copyLabel, setCopyLabel] = useState("Copy letter");

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(`To: ${email}\r\nSubject: ${short}\r\n\r\n${message}`);
            setCopyLabel("Copied");
        } catch {
            setCopyLabel("Couldn't copy");
        }
        window.setTimeout(() => setCopyLabel("Copy letter"), 2000);
    };

    const send = () => {
        setSent(true);
        window.setTimeout(() => setSent(false), 1500);
    };

    return (
        <div className="composer">
            <h3 className="label">What would you like to talk about?</h3>
            <div className="topics">
                {collaboration.map((item, i) => (
                    <button
                        key={item.short}
                        type="button"
                        aria-pressed={i === current}
                        onPointerEnter={(event) => {
                            if (event.pointerType === "mouse") setHovered(i);
                        }}
                        onPointerLeave={() => setHovered(null)}
                        onClick={() => {
                            pick(i);
                            onPick();
                        }}
                    >
                        {item.short}
                        <span className="topic-area">{item.area}</span>
                    </button>
                ))}
            </div>
            <div className="letter-side" ref={letter}>
                <div className={sent ? "letter sent" : "letter"}>
                    <div className="letter-sheet">
                        <p className="letter-to"><span>To</span> <a href={`mailto:${email}`}>{email}</a></p>
                        <span className="letter-stamp" aria-hidden="true">AR</span>
                        <p className="letter-text">
                            {greeting} <span className="visually-hidden">{topic}.</span>
                            <mark aria-hidden="true">{typed}{typed === topic && "."}</mark>
                        </p>
                        {PROMPTS.map((prompt) => <p key={prompt} className="letter-prompt">{prompt}</p>)}
                    </div>
                </div>
                {/* Computers often have no working email app, so they get webmail first. The stylesheet picks. */}
                <a className="button letter-send with-mouse" href={gmail} target="_blank" rel="noopener noreferrer" onClick={send}>
                    Finish it in Gmail
                </a>
                <a className="button letter-send with-touch" href={mailto} onClick={send}>Finish it in your email app</a>
                <p className="letter-other">
                    <a className="with-mouse" href={outlook} target="_blank" rel="noopener noreferrer" onClick={send}>Outlook</a>
                    <a className="with-mouse" href={mailto} onClick={send}>Email app</a>
                    <button type="button" onClick={copy} aria-live="polite">{copyLabel}</button>
                </p>
            </div>
        </div>
    );
}
