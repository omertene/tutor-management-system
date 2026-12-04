import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../utils/api";
import type { Subject } from "../types";
import type { DashboardStatistics, RangePreset } from "../types/statistics";
import { toDateString } from "../utils/time";

type Resolved = {
    startDate: string;
    endDate: string;
    /* the range the cards are compared against, null for "all time" */
    compare: { startDate: string; endDate: string } | null;
    /* "from the previous month" - the end of the trend badges */
    compareLabel: string;
};

const DAY_MS = 86400000;

/* Turns a quick range into the dates the backend queries. A range that is still running (this month,
   this quarter, this year) is compared with the same number of days at the start of the previous one,
   so a half month is not measured against a whole one. */
function resolveRange(preset: RangePreset, customMonth: string): Resolved {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const year = today.getFullYear();
    const month = today.getMonth();

    let start: Date;
    let end: Date;
    let prevStart: Date;
    let prevEnd: Date;
    let compareLabel = "מהחודש הקודם";

    if (preset === "all") {
        /* end date is intentionally far in the future rather than "today", since a lesson or payment
           dated ahead would otherwise fall outside "all time" */
        return {
            startDate: "2000-01-01",
            endDate: toDateString(new Date(year + 10, 11, 31)),
            compare: null,
            compareLabel: "",
        };
    }

    if (preset === "year") {
        start = new Date(year, 0, 1);
        end = new Date(year, 11, 31);
        prevStart = new Date(year - 1, 0, 1);
        prevEnd = new Date(year - 1, 11, 31);
        compareLabel = "משנה קודמת";
    } else if (preset === "quarter") {
        const quarterStartMonth = Math.floor(month / 3) * 3;
        start = new Date(year, quarterStartMonth, 1);
        end = new Date(year, quarterStartMonth + 3, 0);
        prevStart = new Date(year, quarterStartMonth - 3, 1);
        prevEnd = new Date(year, quarterStartMonth, 0);
        compareLabel = "מהרבעון הקודם";
    } else {
        let monthStart: Date;
        if (preset === "lastMonth") monthStart = new Date(year, month - 1, 1);
        else if (preset === "custom" && /^\d{4}-\d{2}$/.test(customMonth)) monthStart = new Date(Number(customMonth.slice(0, 4)), Number(customMonth.slice(5)) - 1, 1);
        else monthStart = new Date(year, month, 1);
        start = monthStart;
        end = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
        prevStart = new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1);
        prevEnd = new Date(monthStart.getFullYear(), monthStart.getMonth(), 0);
    }

    /* days of this range that already passed, and the same count from the start of the previous one */
    const effectiveEnd = end < today ? end : today;
    const elapsedDays = Math.max(1, Math.round((effectiveEnd.getTime() - start.getTime()) / DAY_MS) + 1);
    const comparableEnd = new Date(prevStart.getTime() + (elapsedDays - 1) * DAY_MS);

    return {
        startDate: toDateString(start),
        endDate: toDateString(end),
        compare: { startDate: toDateString(prevStart), endDate: toDateString(comparableEnd < prevEnd ? comparableEnd : prevEnd) },
        compareLabel,
    };
}

/* All the data-fetching and filter state behind the statistics dashboard - the
   page just reads these values and renders */
export function useStatistics() {
    const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [errorMessage, setErrorMessage] = useState("");

    const [preset, setPreset] = useState<RangePreset>("month");
    const [customMonth, setCustomMonth] = useState("");
    const [subjectId, setSubjectId] = useState("");

    const range = useMemo(() => resolveRange(preset, customMonth), [preset, customMonth]);

    /* Loads subjects (for the filter dropdown) once on mount */
    useEffect(() => {
        async function loadSubjects() {
            try {
                const response = await apiFetch(`/subjects`);
                if (!response.ok) return;
                setSubjects((await response.json()) as Subject[]);
            } catch {
                /* Subject filter is a non-essential enhancement - fail quietly and
                   just leave the dropdown showing "All subjects" */
            }
        }
        loadSubjects();
    }, []);

    /* Reloads the statistics whenever the range or subject filter changes */
    useEffect(() => {
        async function loadStatistics() {
            setErrorMessage("");
            try {
                const params = new URLSearchParams({ startDate: range.startDate, endDate: range.endDate });
                if (subjectId) params.set("subjectId", subjectId);
                if (range.compare) {
                    params.set("compareStartDate", range.compare.startDate);
                    params.set("compareEndDate", range.compare.endDate);
                }

                const response = await apiFetch(`/teacher/statistics/dashboard?${params.toString()}`);
                if (!response.ok) {
                    setErrorMessage("טעינת הסטטיסטיקה נכשלה");
                    return;
                }
                setStatistics((await response.json()) as DashboardStatistics);
            } catch {
                setErrorMessage("אין חיבור לשרת. נסו שוב.");
            }
        }
        loadStatistics();
    }, [range, subjectId]);

    return {
        statistics, subjects, errorMessage,
        preset, setPreset,
        customMonth, setCustomMonth,
        subjectId, setSubjectId,
        compareLabel: range.compareLabel,
        rangeStart: range.startDate,
        rangeEnd: range.endDate,
    };
}
