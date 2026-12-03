import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ListPager from "../ListPager";
import { usePagination } from "../../hooks/usePagination";
import { apiFetch } from "../../utils/api";
import { CONTACT_PHONE, whatsappDigits } from "../../utils/contact";
import { longLessonDate, relativeDayLabel, shortLessonDate } from "../../utils/lessonDates";
import { formatTimeOfDay, monthNames } from "../../utils/time";
import { STUDENT_MIN_CANCEL_NOTICE_HOURS, lessonMonthKey } from "../../types/lesson";
import type { Lesson } from "../../types/lesson";
import type { Material } from "../../types/material";

/* What the student sees: the next lesson up front, the other planned lessons,
   then the lessons that already happened (grouped by month, 10 at a time). */

type StudentLessonSectionsProps = {
    upcoming: Lesson[];
    completed: Lesson[];
    canCancel: (lesson: Lesson) => boolean;
    onCancel: (lesson: Lesson) => void;
};

const LESSONS_PER_PAGE = 10;

const boxClass = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";
const rowGrid = "md:grid md:grid-cols-[110px_1fr_140px_1fr] md:items-center";
const rowClass = `flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 px-4 py-3 text-[15px] first:border-t-0 ${rowGrid}`;
const headerClass = `hidden bg-slate-100 px-4 py-2.5 text-xs text-slate-500 ${rowGrid}`;

/* "2026-09" -> "ספט׳ 2026" */
function monthLabel(key: string): string {
    const [year, month] = key.split("-").map(Number);
    return `${monthNames[month - 1]} ${year}`;
}

function LessonTime({ lesson }: { lesson: Lesson }) {
    return (
        <span dir="ltr" className="text-slate-500 md:text-right">
            {formatTimeOfDay(lesson.startTime)}&ndash;{formatTimeOfDay(lesson.endTime)}
        </span>
    );
}

export default function StudentLessonSections({ upcoming, completed, canCancel, onCancel }: StudentLessonSectionsProps) {
    /* The lesson the student pressed "cancel" on, waiting for them to confirm */
    const [confirming, setConfirming] = useState<Lesson | null>(null);

    /* Which lessons have materials attached, so the "lesson materials" link only
       appears where there is something to open. A failed request just hides it. */
    const [lessonsWithMaterials, setLessonsWithMaterials] = useState<Set<number>>(new Set());
    useEffect(() => {
        async function loadMaterials() {
            const response = await apiFetch("/student/materials");
            if (!response.ok) return;
            const materials = (await response.json()) as Material[];
            setLessonsWithMaterials(new Set(materials.flatMap((m) => (m.lessonId === null ? [] : [m.lessonId]))));
        }
        loadMaterials();
    }, []);

    const next = upcoming[0] ?? null;
    const planned = upcoming.slice(1);
    const nextLabel = next ? relativeDayLabel(next.date) : null;

    /* Both lists page through 10 at a time so a long history never makes the screen scroll forever */
    const plannedPaging = usePagination(planned, LESSONS_PER_PAGE, String(planned.length));
    const historyPaging = usePagination(completed, LESSONS_PER_PAGE, String(completed.length));
    const shownHistory = historyPaging.visibleItems;

    function cancelButton(lesson: Lesson) {
        const allowed = canCancel(lesson);
        return (
            <button
                onClick={() => setConfirming(lesson)}
                disabled={!allowed}
                title={allowed ? undefined : `לא ניתן לבטל פחות מ-${STUDENT_MIN_CANCEL_NOTICE_HOURS} שעות לפני תחילת השיעור.`}
                className="rounded-full border border-rose-200 bg-white px-3 py-1 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
            >
                ביטול
            </button>
        );
    }

    return (
        <div className="mt-5 flex flex-col gap-6">
            {next ? (
                <section className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-[18px] bg-[linear-gradient(160deg,#18214f_0%,#1e2a66_55%,#27377d_100%)] px-6 py-5 text-white">
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-2 text-sm font-bold text-[#fbbf24]">
                            <span className="h-2 w-2 rounded-full bg-[#fbbf24]" />
                            השיעור הבא{nextLabel ? ` · ${nextLabel}` : ""}
                        </span>
                        <span className="text-[28px] font-extrabold leading-tight tracking-tight">{next.subjectName}</span>
                        <span className="text-[16px] text-[#e0e7ff]">
                            {longLessonDate(next.date)} &middot;{" "}
                            <span dir="ltr" className="inline-block font-semibold">
                                {formatTimeOfDay(next.startTime)}&ndash;{formatTimeOfDay(next.endTime)}
                            </span>
                        </span>
                    </div>
                    <div className="flex flex-col items-start gap-1.5 sm:items-end">
                        <button
                            onClick={() => setConfirming(next)}
                            disabled={!canCancel(next)}
                            className="rounded-full border border-white/50 px-5 py-1.5 text-sm font-medium transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                        >
                            ביטול שיעור
                        </button>
                        <span className="text-xs text-[#c7d2fe]">
                            אפשר לבטל עד {STUDENT_MIN_CANCEL_NOTICE_HOURS} שעות לפני השיעור. אחר כך, לתיאום{" "}
                            {CONTACT_PHONE ? (
                                <a
                                    href={`https://wa.me/${whatsappDigits(CONTACT_PHONE)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline"
                                >
                                    מול המורה
                                </a>
                            ) : (
                                "מול המורה"
                            )}
                            .
                        </span>
                    </div>
                </section>
            ) : (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[linear-gradient(160deg,#18214f_0%,#1e2a66_55%,#27377d_100%)] px-6 py-5 text-white">
                    <span className="text-[24px] font-extrabold tracking-tight">אין שיעורים עתידיים</span>
                    <Link to="/student" className="rounded-full bg-[#fbbf24] px-5 py-1.5 text-sm font-bold text-[#18214f] hover:bg-[#f5b414]">
                        לקביעת שיעור
                    </Link>
                </section>
            )}

            {planned.length > 0 && (
                <section className={boxClass}>
                    <div className={`${headerClass} md:grid`}>
                        <span className="text-sm font-semibold text-slate-900">שיעורים מתוכננים</span>
                        <span>מקצוע</span>
                        <span>שעה</span>
                        <span>פעולות</span>
                    </div>
                    <h2 className="border-b border-slate-100 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 md:hidden">
                        שיעורים מתוכננים
                    </h2>
                    {plannedPaging.visibleItems.map((lesson) => (
                        <div key={lesson.id} className={rowClass}>
                            <span>{shortLessonDate(lesson.date)}</span>
                            <span className="font-semibold text-slate-900">{lesson.subjectName}</span>
                            <LessonTime lesson={lesson} />
                            <span>{cancelButton(lesson)}</span>
                        </div>
                    ))}
                </section>
            )}
            {planned.length > LESSONS_PER_PAGE && (
                <ListPager page={plannedPaging.page} totalPages={plannedPaging.totalPages} totalItems={planned.length} perPage={LESSONS_PER_PAGE} onChange={plannedPaging.setPage} />
            )}

            <section>
                <h2 className="mb-3 text-lg font-extrabold text-slate-900">שיעורים שהיו</h2>
                {completed.length === 0 ? (
                    <p className={`${boxClass} px-4 py-8 text-center text-sm text-slate-500`}>עדיין אין שיעורים שהושלמו.</p>
                ) : (
                    <div className={boxClass}>
                        <div className={`${headerClass} md:grid`}>
                            <span>תאריך</span>
                            <span>מקצוע</span>
                            <span>שעה</span>
                            <span />
                        </div>
                        {shownHistory.map((lesson, index) => {
                            const month = lessonMonthKey(lesson.date);
                            const startsMonth = index === 0 || lessonMonthKey(shownHistory[index - 1].date) !== month;
                            return (
                                <div key={lesson.id}>
                                    {startsMonth && (
                                        <div className="border-t border-slate-200 bg-slate-100 px-4 py-1.5 text-xs text-slate-600 first:border-t-0">
                                            {monthLabel(month)}
                                        </div>
                                    )}
                                    <div className={rowClass}>
                                        <span>{shortLessonDate(lesson.date)}</span>
                                        <span className="font-semibold text-slate-900">{lesson.subjectName}</span>
                                        <LessonTime lesson={lesson} />
                                        <span>
                                            {lessonsWithMaterials.has(lesson.id) && (
                                                <Link to={`/student/materials?lesson=${lesson.id}`} className="text-sm font-semibold text-[#27377d] hover:underline">
                                                    חומרי שיעור
                                                </Link>
                                            )}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
                {completed.length > LESSONS_PER_PAGE && (
                    <ListPager page={historyPaging.page} totalPages={historyPaging.totalPages} totalItems={completed.length} perPage={LESSONS_PER_PAGE} onChange={historyPaging.setPage} />
                )}
            </section>

            {confirming && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onClick={() => setConfirming(null)}>
                    <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-lg font-extrabold text-slate-900">לבטל את השיעור?</h3>
                        <p className="mt-2 text-[15px] text-slate-600">
                            {confirming.subjectName}, {shortLessonDate(confirming.date)}{" "}
                            <span dir="ltr" className="inline-block">
                                {formatTimeOfDay(confirming.startTime)}&ndash;{formatTimeOfDay(confirming.endTime)}
                            </span>
                            . אי אפשר לשחזר ביטול.
                        </p>
                        <div className="mt-5 flex gap-2">
                            <button
                                onClick={() => {
                                    onCancel(confirming);
                                    setConfirming(null);
                                }}
                                className="flex-1 rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                            >
                                כן, בטל שיעור
                            </button>
                            <button onClick={() => setConfirming(null)} className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                                חזרה
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
