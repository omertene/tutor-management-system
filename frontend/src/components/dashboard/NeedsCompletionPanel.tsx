import { useState } from "react";
import PanelPager from "./PanelPager";
import { dayLabels, formatTimeOfDay } from "../../utils/time";
import type { DashboardLesson } from "../../types/dashboard";

/* Dashboard panel listing past lessons that still need to be marked completed
   or canceled - the teacher's daily to-do, so it is the first card on the page. */

const NEEDS_COMPLETION_PAGE_SIZE = 5;

/* "2026-11-24" -> "ג׳ 24.11" */
function formatDayMonth(date: string): string {
    const d = new Date(`${date}T00:00:00`);
    return `${dayLabels[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}`;
}

type NeedsCompletionPanelProps = {
    lessons: DashboardLesson[];
    onComplete: (lessonId: number) => void;
    onCancel: (lessonId: number) => void;
};

export default function NeedsCompletionPanel({ lessons, onComplete, onCancel }: NeedsCompletionPanelProps) {
    const [page, setPage] = useState(0);

    const totalPages = Math.max(1, Math.ceil(lessons.length / NEEDS_COMPLETION_PAGE_SIZE));
    // clamped so completing the last lesson on the final page doesn't strand the pager
    const safePage = Math.min(page, totalPages - 1);
    const pageItems = lessons.slice(
        safePage * NEEDS_COMPLETION_PAGE_SIZE,
        (safePage + 1) * NEEDS_COMPLETION_PAGE_SIZE
    );

    return (
        <div className={`rounded-2xl border bg-white shadow-sm ${lessons.length > 0 ? "border-[#c7d2fe]" : "border-slate-200"}`}>
            <div className="px-5 pt-4 pb-3">
                <h2 className="text-base font-extrabold text-slate-900">שיעורים שעברו וטרם אושרו</h2>
            </div>
            <div>
                {lessons.length === 0 && (
                    <p className="border-t border-slate-100 px-5 py-5 text-sm text-slate-500">הכל מסומן. אין שיעורים שמחכים.</p>
                )}
                {pageItems.map((lesson) => (
                    <div key={lesson.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 px-5 py-3">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold text-slate-900">
                                {lesson.studentFirstName} {lesson.studentLastName}
                            </p>
                            <p className="text-xs text-slate-500">
                                {lesson.subjectName} &middot; {formatDayMonth(lesson.date)} &middot;{" "}
                                <span dir="ltr" className="inline-block">{formatTimeOfDay(lesson.startTime)}</span>
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => onComplete(lesson.id)}
                                className="rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                            >
                                &#10003; הושלם
                            </button>
                            <button
                                onClick={() => onCancel(lesson.id)}
                                className="rounded-full border border-rose-200 bg-white px-3.5 py-1 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                            >
                                ביטול
                            </button>
                        </div>
                    </div>
                ))}
            </div>
            {lessons.length > NEEDS_COMPLETION_PAGE_SIZE && (
                <PanelPager page={safePage} totalPages={totalPages} onChange={setPage} />
            )}
        </div>
    );
}
