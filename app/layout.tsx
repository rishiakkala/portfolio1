import type { Metadata } from "next";
import { Anybody, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const display = Anybody({
    subsets: ["latin"],
    axes: ["wdth"],
    variable: "--font-display",
    display: "swap",
});

const text = Hanken_Grotesk({
    subsets: ["latin"],
    variable: "--font-text",
    display: "swap",
});

export const metadata: Metadata = {
    title: "Rishi Akkala, AI/ML Engineer and Researcher",
    description: "Personal portfolio of Rishi Akkala, showcasing AI/ML engineering expertise, research publications, and professional experience.",
    keywords: ["AI", "ML", "Machine Learning", "Artificial Intelligence", "Engineer", "Researcher", "Portfolio"],
    authors: [{ name: "Rishi Akkala" }],
    openGraph: {
        title: "Rishi Akkala, AI/ML Engineer and Researcher",
        description: "Personal portfolio of Rishi Akkala, showcasing AI/ML engineering expertise, research publications, and professional experience.",
        type: "website",
    },
    robots: {
        index: true,
        follow: true,
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${display.variable} ${text.variable}`}>
            <body>{children}</body>
        </html>
    );
}
