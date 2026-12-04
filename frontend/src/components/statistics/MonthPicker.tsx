import { useEffect, useRef, useState } from "react";
import { monthNames } from "../../utils/time";

/* "Pick a month" chip with its own little calendar: a year with arrows and the twelve months.
   (The browser's month input hides its picker behind a transparent overlay, which did nothing
   when clicked, so this is a plain popup.) value is "YYYY-MM" or "" */

const FIRST_YEAR = 2020;

type MonthPickerProps = {
    value: string;
    selected: boolean;
    onPick: (value: string) => void;
    chipClass: string;
};

export default function MonthPicker({ value, selected, onPick, chipClass }: MonthPickerProps) {
    const now = new Date();
    const [open, setOpen] = useState(false);
    const [year, setYear] = useState(value ? Number(value.slice(0, 4)) : now.getFullYear());
    const rootRef = useRef<HTMLDivElement>(null);

    /* closes on a click anywhere outside */
    useEffect(() => {
        if (!open) return;
        function onDown(e: MouseEvent) {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [open]);

    const label = selected && value ? `${monthNames[Number(value.slice(5)) - 1]} ${value.slice(0, 4)}` : "חודש מסוים";

    return (
        <div ref={rootRef} className="relative">
            <button type="button" onClick={() => setOpen((v) => !v)} className={chipClass}>{label}</button>

            {open && (
                <div className="absolute start-0 top-full z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => setYear((y) => y - 1)}
                            disabled={year <= FIRST_YEAR}
                            aria-label="שנה קודמת"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                            &rarr;
                        </button>
                        <span className="text-sm font-extrabold text-slate-900">{year}</span>
                        <button
                            type="button"
                            onClick={() => setYear((y) => y + 1)}
                            disabled={year >= now.getFullYear()}
                            aria-label="שנה הבאה"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        >
                            &larr;
                        </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                        {monthNames.map((name, index) => {
                            const key = `${year}-${String(index + 1).padStart(2, "0")}`;
                            const inFuture = year === now.getFullYear() && index > now.getMonth();
                            const isChosen = selected && value === key;
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    disabled={inFuture}
                                    onClick={() => { onPick(key); setOpen(false); }}
                                    className={`rounded-lg px-1 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                                        isChosen ? "bg-[#1e2a66] text-white" : "text-slate-700 hover:bg-slate-100"
                                    }`}
                                >
                                    {name}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
