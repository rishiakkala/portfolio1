/** Names of the block scenes defined in lib/blocks.js. */
export type PrincipleScene = "retrieve" | "agents" | "failure";
export type ExperienceScene = "wallAgents" | "wallAircraft" | "wallBars";
export type ProjectScene = "dotg" | "plane" | "statement" | "terminal" | "chain" | "reel";

export interface Principle {
    text: string;
    scene: PrincipleScene;
    sceneLabel: string;
}

export interface Experience {
    organization: string;
    role: string;
    period: string;
    scene: ExperienceScene;
    sceneLabel: string;
}

export interface Project {
    title: string;
    thesis: string;
    description: string;
    insight: string;
    technologies: string[];
    github: string;
    linkLabel: string;
    scene: ProjectScene;
    sceneLabel: string;
}

export interface Publication {
    title: string;
    /** Phrases of the title to mark, spelled exactly as they appear in it. */
    highlights: string[];
    contribution: string;
    venue: string;
    year: string;
    link: string;
    linkLabel: string;
}

export interface Education {
    degree: string;
    institution: string;
    from: number;
    to: number;
    summary: string;
}

const hero = {
    firstName: "Rishi",
    lastName: "Akkala",
    role: "AI/ML Engineer & Researcher",
    tagline: "Building intelligent systems that solve real-world problems",
    fields: ["Machine Learning", "AI Agents", "Computer Vision", "Systems"],
};

const about = {
    lead: "I build AI systems centered around RAG, agentic workflows, and intelligent orchestration.",
    body: "My work focuses on designing end-to-end pipelines where language models interact with data, tools, and other models to solve real problems. Through projects spanning RAG-based applications, conversational agents, and ML-driven systems, I aim to build solutions that are scalable, robust, and grounded in practical constraints.",
};

const principles: Principle[] = [
    {
        text: "Design retrieval before generation",
        scene: "retrieve",
        sceneLabel: "A grid of blocks is scanned and four matching blocks are lifted out",
    },
    {
        text: "Treat agents as systems, not scripts",
        scene: "agents",
        sceneLabel: "Five small clusters orbit a hub and exchange signals with it",
    },
    {
        text: "Measure failure modes, not just accuracy",
        scene: "failure",
        sceneLabel: "Faulty blocks push out of a wall one at a time",
    },
];

const experience: Experience[] = [
    {
        organization: "Skypa Systems",
        role: "AI/ML Engineer",
        period: "May 2026 – Present",
        scene: "wallAgents",
        sceneLabel: "A wall of blocks where a hub and four agents stand out in white",
    },
    {
        organization: "Defence Research and Development Laboratory (DRDL), DRDO",
        role: "Real-time computer vision",
        period: "May 2025 – June 2025",
        scene: "wallAircraft",
        sceneLabel: "A wall of blocks where an aircraft stands out in orange",
    },
    {
        organization: "Infosys Springboard",
        role: "LLM applications and automation",
        period: "Nov 2024 – Jan 2025",
        scene: "wallBars",
        sceneLabel: "A wall of blocks where a rising bar chart stands out in blue",
    },
];

const projects: Project[] = [
    {
        title: "Multi-Agent Orchestration (DOTG)",
        thesis: "Coordinating autonomous agents under real-world constraints",
        description: "A modular framework that orchestrates multiple AI agents as a coherent system rather than isolated scripts, with task decomposition, agent coordination, and recovery-aware execution where failures, retries, and partial results are expected.",
        insight: "Designed to study how agent reliability emerges from orchestration, not model complexity.",
        technologies: ["Python", "LangChain", "OpenAI API"],
        github: "https://github.com/rishiakkala/DOTG",
        linkLabel: "Source code for DOTG",
        scene: "dotg",
        sceneLabel: "A hub of blocks linked to six agents. One breaks apart and recovers.",
    },
    {
        title: "Aircraft Detection, YOLOv8",
        thesis: "Real-time computer vision system for aircraft detection at scale",
        description: "An end-to-end pipeline for detecting aircraft in aerial imagery and video streams, balancing accuracy, latency, and robustness across diverse environmental conditions.",
        insight: "Accuracy mattered, but dataset quality and observability mattered more.",
        technologies: ["Python", "YOLOv8", "OpenCV", "PyTorch"],
        github: "https://github.com/rishiakkala/Aircraft-Detection-Using-YOLOv8",
        linkLabel: "Source code for Aircraft Detection",
        scene: "plane",
        sceneLabel: "A block-built aircraft inside a detection box",
    },
    {
        title: "Income Statements with LLMs",
        thesis: "LLM-powered system for automated financial document understanding",
        description: "Extracts, summarizes, and queries income statements. A reliable ingestion and parsing pipeline feeds retrieval-augmented generation, reducing hallucinations while staying traceable to the source data.",
        insight: "LLMs are treated as reasoning layers, not sources of truth.",
        technologies: ["Python", "LangChain", "Mistral API", "Streamlit"],
        github: "https://github.com/rishiakkala/Analysing_Income_Statement_with_LLM",
        linkLabel: "Source code for Income Statements",
        scene: "statement",
        sceneLabel: "An income statement whose figures lift off the page",
    },
    {
        title: "Instrukt AI Agents",
        thesis: "Modular terminal-first AI agent environment",
        description: "Create, configure, and orchestrate modular agents from the terminal, designed around a one-tool-per-agent philosophy. Containerization keeps every agent isolated and reproducible.",
        insight: "Agents are environments first, interfaces second.",
        technologies: ["Python", "LangChain", "Docker", "Textual"],
        github: "https://github.com/rishiakkala/Instrukt-AI-Agents",
        linkLabel: "Source code for Instrukt",
        scene: "terminal",
        sceneLabel: "Stacked terminal windows typing commands",
    },
    {
        title: "NFT TrustScore",
        thesis: "On-chain and off-chain credibility scoring for NFT assets",
        description: "Models wallet behavior, ownership dispersion, trading velocity, and contract activity to generate one unified trust score, and flags suspicious patterns such as wash trading.",
        insight: "Trust is modeled as behavior over time, not a single metric.",
        technologies: ["Python", "Web3 / Blockchain APIs", "Pandas", "Scoring Models"],
        github: "https://github.com/rishiakkala/NFT_TrustScore",
        linkLabel: "Source code for NFT TrustScore",
        scene: "chain",
        sceneLabel: "Three interlocked chain links",
    },
    {
        title: "Hybrid Movie Recommendation",
        thesis: "Collaborative filtering and deep learning for personalized recommendations",
        description: "Blends matrix factorization with neural models to capture explicit user-item interactions and latent preference patterns, addressing sparsity and cold-start scenarios.",
        insight: "Hybrid systems outperform pure models when data is imperfect.",
        technologies: ["Python", "Apache Spark / PySpark", "Deep Learning", "MovieLens"],
        github: "https://github.com/rishiakkala/Hybrid-Movie-Recommendation-System-using-Collaborative-Filtering-and-Deep-Learning",
        linkLabel: "Source code for Movie Recommendation",
        scene: "reel",
        sceneLabel: "A turning film reel feeding out film",
    },
];

const skills = {
    motto: "Tools change. System design principles don't.",
    // "<what> for <why>": phones set the two parts in different sizes.
    design: [
        "RAG pipelines for knowledge-grounded AI",
        "Agent workflows for task planning and automation",
        "Evaluation systems for reliability and failure analysis",
        "Data pipelines for ingestion, transformation, and retrieval",
        "Backend services for AI-driven applications",
        "Deployment architectures for scalable systems",
    ],
    tools: [
        { category: "Programming", items: ["Python", "Java", "C", "R", "Bash"] },
        { category: "Data & databases", items: ["MySQL", "MongoDB", "Pandas", "NumPy", "Power BI", "Apache Spark"] },
        { category: "Machine learning & AI", items: ["TensorFlow", "Scikit-learn", "LangChain"] },
        { category: "Web development", items: ["HTML", "CSS", "JavaScript", "Node.js", "Flask"] },
        { category: "Tools & DevOps", items: ["Git", "GitHub", "CI/CD", "API Integration"] },
        { category: "Cloud", items: ["AWS", "GCP"] },
    ],
};

const publications: Publication[] = [
    {
        title: "Enhanced Classification of Migraine Headaches: Leveraging Machine Learning, Deep Learning, and Bayesian Networks with Data Augmentation",
        highlights: ["Migraine Headaches", "Bayesian Networks", "Data Augmentation"],
        contribution: "Proposed a hybrid ML–DL–Bayesian framework with data augmentation to improve migraine classification on limited clinical datasets.",
        venue: "International Conference on Artificial Intelligence and Data Engineering (AIDE)",
        year: "May 2025",
        link: "https://ieeexplore.ieee.org/document/10987334",
        linkLabel: "Read it on IEEE Xplore",
    },
];

/** Newest first. */
const education: Education[] = [
    {
        degree: "Bachelor of Technology in Computer Engineering (Artificial Intelligence)",
        institution: "Amrita Vishwa Vidyapeetham, Amaravati",
        from: 2022,
        to: 2026,
        summary: "This phase shaped my interest in system-level AI and real-world constraints, through AI/ML projects, research-oriented coursework, and system-level implementations.",
    },
    {
        degree: "Senior Secondary Education",
        institution: "Sri Chaitanya College, Hyderabad",
        from: 2020,
        to: 2022,
        summary: "Established strong analytical foundations in mathematics and logical reasoning.",
    },
];

const contact = {
    email: "rishiakkala6@gmail.com",
    resume: "https://drive.google.com/file/d/17SQyk_lHTO5wWDWLt1u2EPyqIrv9JaAb/view?usp=sharing",
    links: [
        { label: "GitHub", href: "https://github.com/rishiakkala" },
        { label: "LinkedIn", href: "https://linkedin.com/in/rishiakkala" },
        { label: "Instagram", href: "https://www.instagram.com/rishiakkala/" },
    ],
    // `short` labels a button, and `topic` finishes "I'd like to talk about …".
    collaboration: [
        {
            area: "Designing RAG and agentic architectures for real-world constraints",
            short: "RAG and agents",
            topic: "designing a RAG or agentic architecture",
        },
        {
            area: "Research-driven ML systems with evaluation-first thinking",
            short: "ML research",
            topic: "a research-driven ML system",
        },
        {
            area: "System orchestration across models, tools, and data",
            short: "Orchestration",
            topic: "orchestrating models, tools, and data",
        },
        {
            area: "Technical consulting for early-stage or research-heavy products",
            short: "Consulting",
            topic: "technical consulting for our product",
        },
    ],
};

export const portfolioData = {
    hero,
    about,
    principles,
    experience,
    projects,
    skills,
    publications,
    education,
    contact,
};
