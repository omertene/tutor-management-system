import type { MaterialType } from "../../types/material";

/* Small line icons for the three material kinds (link / note / file) */
export function MaterialTypeIcon({ type, className = "h-4 w-4" }: { type: MaterialType; className?: string }) {
    const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
    if (type === "LINK") {
        return (
            <svg {...common}>
                <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
                <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
            </svg>
        );
    }
    if (type === "NOTE") {
        return (
            <svg {...common}>
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 3v5h5M9 13h6M9 17h4" />
            </svg>
        );
    }
    return (
        <svg {...common}>
            <path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.07-7.07l8.6-8.6a3.33 3.33 0 0 1 4.71 4.71l-8.6 8.6a1.67 1.67 0 0 1-2.36-2.36l7.9-7.9" />
        </svg>
    );
}
