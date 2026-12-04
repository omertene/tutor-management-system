/* A subject's name with a small icon and its own color. The icon is picked from the subject's
   name (Hebrew or English); a subject we don't know gets a plain book. */

type SubjectKind = "math" | "physics" | "english" | "chemistry" | "other";

function kindOf(name: string): SubjectKind {
    const n = name.toLowerCase();
    if (n.includes("math") || n.includes("מתמט") || n.includes("חשבון") || n.includes("אלגברה")) return "math";
    if (n.includes("phys") || n.includes("פיזיק")) return "physics";
    if (n.includes("engl") || n.includes("אנגלי")) return "english";
    if (n.includes("chem") || n.includes("כימי")) return "chemistry";
    return "other";
}

const chipStyles: Record<SubjectKind, string> = {
    math: "border-teal-200 bg-teal-50 text-teal-800",
    physics: "border-indigo-200 bg-indigo-50 text-indigo-800",
    english: "border-pink-200 bg-pink-50 text-pink-800",
    chemistry: "border-lime-200 bg-lime-50 text-lime-800",
    other: "border-slate-200 bg-slate-50 text-slate-700",
};

export function SubjectIcon({ name, className = "h-3.5 w-3.5" }: { name: string; className?: string }) {
    const kind = kindOf(name);
    const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

    if (kind === "math") {
        /* plus / minus / multiply / divide - the four operations */
        return (
            <svg {...common}>
                <path d="M6 4v6M3 7h6" />
                <path d="M15 7h6" />
                <path d="M4 16l5 5M9 16l-5 5" />
                <path d="M15 18.5h6" /><circle cx="18" cy="15.5" r=".6" fill="currentColor" /><circle cx="18" cy="21.5" r=".6" fill="currentColor" />
            </svg>
        );
    }
    if (kind === "physics") {
        /* an atom: nucleus and three orbits */
        return (
            <svg {...common}>
                <circle cx="12" cy="12" r="1.6" fill="currentColor" />
                <ellipse cx="12" cy="12" rx="10" ry="4" />
                <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
                <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
            </svg>
        );
    }
    if (kind === "english") {
        /* a speech bubble */
        return (
            <svg {...common}>
                <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z" />
                <path d="M8.5 13l2-5 2 5M9.2 11.5h2.6" />
            </svg>
        );
    }
    if (kind === "chemistry") {
        /* a flask */
        return (
            <svg {...common}>
                <path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3" />
                <path d="M7.5 15h9" />
            </svg>
        );
    }
    /* an open book */
    return (
        <svg {...common}>
            <path d="M2 5.5A1.5 1.5 0 0 1 3.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H3.5A1.5 1.5 0 0 1 2 16.5z" />
            <path d="M22 5.5A1.5 1.5 0 0 0 20.5 4H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6.5a1.5 1.5 0 0 0 1.5-1.5z" />
        </svg>
    );
}

export default function SubjectChip({ name }: { name: string }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-bold ${chipStyles[kindOf(name)]}`}>
            <SubjectIcon name={name} />
            {name}
        </span>
    );
}
