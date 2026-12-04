import { useEffect, useRef, useState } from "react";

/* A student chooser that stays usable with a long roster: it opens a list with a search box on top,
   so the teacher types a few letters instead of scrolling through every student. Enter picks the
   first match, Escape closes. It replaces the plain <select> in every teacher form. */

type PickerStudent = { id: number; firstName: string; lastName: string };

type StudentPickerProps = {
    students: PickerStudent[];
    /* the chosen student's id as a string, or "" for none (same shape the old <select> used) */
    value: string;
    onChange: (studentId: string) => void;
    placeholder?: string;
    /* when set, the list starts with this row (e.g. "כל התלמידים") that picks "none" - used by filters */
    clearLabel?: string;
    className?: string;
};

export default function StudentPicker({ students, value, onChange, placeholder = "בחירת תלמיד", clearLabel, className = "" }: StudentPickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const rootRef = useRef<HTMLDivElement>(null);

    const chosen = students.find((student) => String(student.id) === value);
    const matches = students.filter((student) =>
        `${student.firstName} ${student.lastName}`.toLowerCase().includes(query.trim().toLowerCase())
    );

    /* closes the list on a click anywhere outside it */
    useEffect(() => {
        if (!open) return;
        function onDown(e: MouseEvent) {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [open]);

    function pick(studentId: string) {
        onChange(studentId);
        setOpen(false);
        setQuery("");
    }

    return (
        <div ref={rootRef} className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-start text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
            >
                <span className={chosen ? "truncate" : "truncate text-slate-500"}>
                    {chosen ? `${chosen.firstName} ${chosen.lastName}` : (clearLabel ?? placeholder)}
                </span>
                <span aria-hidden="true" className="text-xs text-slate-400">&#9662;</span>
            </button>

            {open && (
                <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                    <input
                        autoFocus
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                if (matches.length > 0) pick(String(matches[0].id));
                            }
                            if (e.key === "Escape") setOpen(false);
                        }}
                        placeholder="חיפוש תלמיד..."
                        className="w-full border-b border-slate-100 px-3.5 py-2.5 text-sm focus:outline-none"
                    />
                    <div className="max-h-56 overflow-y-auto py-1">
                        {clearLabel && query.trim() === "" && (
                            <button
                                type="button"
                                onClick={() => pick("")}
                                className={`block w-full px-3.5 py-2 text-start text-sm hover:bg-slate-50 ${value === "" ? "font-bold text-[#1e2a66]" : "text-slate-700"}`}
                            >
                                {clearLabel}
                            </button>
                        )}
                        {matches.length === 0 && <p className="px-3.5 py-3 text-sm text-slate-500">לא נמצאו תלמידים.</p>}
                        {matches.map((student) => (
                            <button
                                key={student.id}
                                type="button"
                                onClick={() => pick(String(student.id))}
                                className={`block w-full px-3.5 py-2 text-start text-sm hover:bg-slate-50 ${
                                    String(student.id) === value ? "font-bold text-[#1e2a66]" : "text-slate-700"
                                }`}
                            >
                                {student.firstName} {student.lastName}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
