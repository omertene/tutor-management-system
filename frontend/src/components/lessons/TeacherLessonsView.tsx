import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ListPager from "../ListPager";
import { SubjectIcon } from "../SubjectChip";
import { usePagination } from "../../hooks/usePagination";
import { hasLessonStarted, lessonMonthKey } from "../../types/lesson";
import type { Lesson } from "../../types/lesson";
import { formatMoney } from "../../utils/money";
import { relativeDayLabel, shortLessonDate } from "../../utils/lessonDates";
import { formatTimeOfDay, monthNames } from "../../utils/time";

const LESSONS_PER_PAGE = 8;

/* What the teacher still has to do with each lesson:
   pending = its time came but it was not marked yet, upcoming = still ahead */
type Kind = "pending" | "upcoming" | "done" | "canceled";
type TabKey = Kind | "all";

function lessonKind(lesson: Lesson): Kind {
    if (lesson.status === "CANCELLED") return "canceled";
    if (lesson.status === "COMPLETED") return "done";
    return hasLessonStarted(lesson) ? "pending" : "upcoming";
}

const inputClass =
    "rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0]";

/* "2026-08" -> "אוגוסט 2026" */
function monthLabel(key: string): string {
    const [year, month] = key.split("-").map(Number);
    return `${monthNames[month - 1]} ${year}`;
}

/* A day heading: "ד׳ 10.12 · בעוד 6 ימים" */
function dayHeading(date: string): string {
    const relative = relativeDayLabel(date);
    return relative ? `${shortLessonDate(date)} · ${relative}` : shortLessonDate(date);
}

type TeacherLessonsViewProps = {
    lessons: Lesson[];
    canCancel: (lesson: Lesson) => boolean;
    onComplete: (lessonId: number) => void;
    onCancel: (lesson: Lesson) => void;
    onUpdatePrice: (lessonId: number, price: number) => Promise<boolean>;
};

/* The teacher's lesson list: status tabs with counts (the one that needs action
   opens first), search, month filter, rows grouped by day. Booking a lesson
   happens on the schedule page. */
export default function TeacherLessonsView({ lessons, canCancel, onComplete, onCancel, onUpdatePrice }: TeacherLessonsViewProps) {
    const navigate = useNavigate();
    const [tab, setTab] = useState<TabKey | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [monthFilter, setMonthFilter] = useState("ALL");
    /* the scheduled lesson whose cancel is waiting for a second click, and the open "..." menu */
    const [confirmId, setConfirmId] = useState<number | null>(null);
    const [menuId, setMenuId] = useState<number | null>(null);
    /* the lesson whose price is being edited in its row, and the typed value */
    const [priceEditId, setPriceEditId] = useState<number | null>(null);
    const [priceDraft, setPriceDraft] = useState("");
    /* a completed lesson asks for a second, explained confirmation before its price changes */
    const [priceConfirming, setPriceConfirming] = useState(false);

    function startPriceEdit(lesson: Lesson) {
        setMenuId(null);
        setConfirmId(null);
        setPriceDraft(String(Number(lesson.priceAtBooking)));
        setPriceConfirming(false);
        setPriceEditId(lesson.id);
    }

    /* "next" validates; a completed lesson then shows the confirmation, any other saves at once */
    async function savePrice(lesson: Lesson, confirmed = false) {
        const value = Number(priceDraft);
        if (priceDraft.trim() === "" || !Number.isFinite(value) || value < 0) return;
        if (lesson.status === "COMPLETED" && !confirmed) {
            setPriceConfirming(true);
            return;
        }
        if (await onUpdatePrice(lesson.id, value)) setPriceEditId(null);
        setPriceConfirming(false);
    }

    useEffect(() => {
        if (menuId === null) return;
        function close() {
            setMenuId(null);
        }
        document.addEventListener("click", close);
        return () => document.removeEventListener("click", close);
    }, [menuId]);

    const counts: Record<Kind, number> = { pending: 0, upcoming: 0, done: 0, canceled: 0 };
    for (const lesson of lessons) counts[lessonKind(lesson)]++;

    const activeTab: TabKey = tab ?? (counts.pending > 0 ? "pending" : "upcoming");
    const tabs: { key: TabKey; label: string; count: number }[] = [
        { key: "pending", label: "ממתינים לאישור", count: counts.pending },
        { key: "upcoming", label: "קרובים", count: counts.upcoming },
        { key: "done", label: "הושלמו", count: counts.done },
        { key: "canceled", label: "בוטלו", count: counts.canceled },
        { key: "all", label: "הכל", count: lessons.length },
    ];

    const availableMonths = Array.from(new Set(lessons.map((lesson) => lessonMonthKey(lesson.date)))).sort().reverse();
    const query = searchQuery.trim().toLowerCase();

    const oldestFirst = activeTab === "pending" || activeTab === "upcoming";
    const filtered = lessons
        .filter((lesson) => activeTab === "all" || lessonKind(lesson) === activeTab)
        .filter((lesson) => monthFilter === "ALL" || lessonMonthKey(lesson.date) === monthFilter)
        .filter((lesson) =>
            !query || `${lesson.studentFirstName} ${lesson.studentLastName} ${lesson.subjectName}`.toLowerCase().includes(query)
        )
        .sort((a, b) => {
            const order = (a.date + a.startTime).localeCompare(b.date + b.startTime);
            return oldestFirst ? order : -order;
        });

    const { page, totalPages, visibleItems, setPage } = usePagination(
        filtered, LESSONS_PER_PAGE, `${activeTab}|${searchQuery}|${monthFilter}`
    );

    const billable = filtered.filter((lesson) => lesson.status !== "CANCELLED");
    const billableTotal = billable.reduce((sum, lesson) => sum + Number(lesson.priceAtBooking), 0);

    return (
        <>
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <input
                        type="text"
                        placeholder="חיפוש לפי תלמיד או מקצוע..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={`${inputClass} min-w-56 flex-1`}
                    />
                    <select
                        value={monthFilter}
                        onChange={(e) => setMonthFilter(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                    >
                        <option value="ALL">כל החודשים</option>
                        {availableMonths.map((key) => (
                            <option key={key} value={key}>{monthLabel(key)}</option>
                        ))}
                    </select>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    {tabs.map((item) => (
                        <button
                            key={item.key}
                            onClick={() => { setTab(item.key); setConfirmId(null); }}
                            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                                activeTab === item.key
                                    ? "border-[#1e2a66] bg-[#1e2a66] text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            {item.label}
                            <span className={`ms-1.5 ${activeTab === item.key ? "text-white/70" : "text-slate-400"}`}>{item.count}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {visibleItems.length === 0 && (
                    <p className="px-4 py-10 text-center text-sm text-slate-500">
                        {activeTab === "pending" && lessons.length > 0 && !query && monthFilter === "ALL"
                            ? "הכל מסומן. אין שיעורים שמחכים."
                            : lessons.length === 0 ? "אין שיעורים עדיין." : "לא נמצאו שיעורים."}
                    </p>
                )}

                {visibleItems.map((lesson, index) => {
                    const kind = lessonKind(lesson);
                    const showHeading = index === 0 || visibleItems[index - 1].date !== lesson.date;
                    return (
                        <div key={lesson.id}>
                            {showHeading && (
                                <div className={`bg-slate-50 px-5 py-2 text-xs font-semibold text-slate-500 ${index === 0 ? "" : "border-t border-slate-100"}`}>
                                    {dayHeading(lesson.date)}
                                </div>
                            )}
                            <div
                                className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 px-5 py-3 ${
                                    kind === "pending" ? "border-s-4 border-s-amber-400" : ""
                                }`}
                            >
                                <span dir="ltr" className="w-24 text-sm font-bold text-slate-900">
                                    {formatTimeOfDay(lesson.startTime)}&ndash;{formatTimeOfDay(lesson.endTime)}
                                </span>
                                <div className="min-w-32 flex-1">
                                    <p className={`text-[15px] font-semibold ${kind === "canceled" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                                        {lesson.studentId !== undefined ? (
                                            <Link to={`/teacher/students/${lesson.studentId}`} className="hover:text-[#3249b0] hover:underline">
                                                {lesson.studentFirstName} {lesson.studentLastName}
                                            </Link>
                                        ) : (
                                            <>{lesson.studentFirstName} {lesson.studentLastName}</>
                                        )}
                                    </p>
                                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500"><SubjectIcon name={lesson.subjectName} className="h-3.5 w-3.5 text-slate-400" />{lesson.subjectName}</p>
                                </div>
                                <span className="w-16 text-sm text-slate-500">{formatMoney(lesson.priceAtBooking)}</span>

                                <div className="flex items-center gap-2">
                                    {kind === "pending" && (
                                        <button
                                            onClick={() => onComplete(lesson.id)}
                                            className="rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                                        >
                                            &#10003; הושלם
                                        </button>
                                    )}
                                    {(kind === "pending" || kind === "upcoming") && canCancel(lesson) && (
                                        <button
                                            onClick={() => setConfirmId(lesson.id)}
                                            className="rounded-full border border-rose-200 bg-white px-3.5 py-1 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50"
                                        >
                                            ביטול
                                        </button>
                                    )}
                                    {kind === "upcoming" && (
                                        <span className="rounded-md bg-[#1e2a66] px-2.5 py-0.5 text-xs font-semibold text-white">קרוב</span>
                                    )}
                                    {kind === "done" && (
                                        <span className="rounded-md bg-[#e3e7f5] px-2.5 py-0.5 text-xs font-semibold text-[#3a4580]">הושלם</span>
                                    )}
                                    {kind === "canceled" && (
                                        <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">בוטל</span>
                                    )}
                                    {kind !== "canceled" && (
                                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                onClick={() => setMenuId(menuId === lesson.id ? null : lesson.id)}
                                                aria-label="פעולות נוספות"
                                                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-slate-500 hover:bg-slate-100"
                                            >
                                                &#8942;
                                            </button>
                                            {menuId === lesson.id && (
                                                <div className="absolute end-0 top-9 z-10 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                                                    <button
                                                        onClick={() => startPriceEdit(lesson)}
                                                        className="block w-full px-4 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                                                    >
                                                        עריכת מחיר
                                                    </button>
                                                    {lesson.studentId !== undefined && (
                                                        <button
                                                            onClick={() => navigate(`/teacher/materials?addStudent=${lesson.studentId}&addLesson=${lesson.id}`)}
                                                            className="block w-full px-4 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                                                        >
                                                            הוספת חומר
                                                        </button>
                                                    )}
                                                    {/* a completed lesson already counts as income, so cancelling it hides here */}
                                                    {kind === "done" && canCancel(lesson) && (
                                                        <button
                                                            onClick={() => { setMenuId(null); setPriceEditId(null); setConfirmId(lesson.id); }}
                                                            className="block w-full px-4 py-2 text-start text-sm text-rose-600 hover:bg-rose-50"
                                                        >
                                                            ביטול שיעור שהושלם
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {priceEditId === lesson.id && (
                                    <div className="flex w-full flex-wrap items-center gap-2 text-sm text-slate-700">
                                        מחיר השיעור (₪)
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            inputMode="decimal"
                                            autoFocus
                                            value={priceDraft}
                                            onChange={(e) => setPriceDraft(e.target.value)}
                                            onKeyDown={(e) => { if (e.key === "Enter") savePrice(lesson); }}
                                            disabled={priceConfirming}
                                            className="w-28 rounded-xl border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                                        />
                                        {priceConfirming ? (
                                            <>
                                                <span className="w-full text-amber-900">
                                                    <b className="font-bold">לשנות מחיר של שיעור שכבר הושלם?</b> זה ישנה גם את החוב של {lesson.studentFirstName} וגם את ההכנסות של החודש שבו התקיים השיעור.
                                                </span>
                                                <button
                                                    onClick={() => savePrice(lesson, true)}
                                                    className="rounded-full bg-[#1e2a66] px-3.5 py-1 font-semibold text-white hover:bg-[#18214f]"
                                                >
                                                    כן, לשנות מחיר
                                                </button>
                                                <button
                                                    onClick={() => setPriceConfirming(false)}
                                                    className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                                                >
                                                    חזרה
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => savePrice(lesson)}
                                                    className="rounded-full bg-[#1e2a66] px-3.5 py-1 font-semibold text-white hover:bg-[#18214f]"
                                                >
                                                    {kind === "done" ? "המשך" : "שמירה"}
                                                </button>
                                                <button
                                                    onClick={() => setPriceEditId(null)}
                                                    className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                                                >
                                                    ביטול
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}

                                {confirmId === lesson.id && (
                                    <div className="flex w-full flex-wrap items-center gap-2 text-sm text-rose-700">
                                        {kind === "done" ? (
                                            <span className="w-full">
                                                <b className="font-bold">לבטל שיעור שכבר הושלם?</b> הביטול ישנה גם את החוב של {lesson.studentFirstName} וגם את ההכנסות של החודש שבו התקיים השיעור. אי אפשר לשחזר את זה אחר כך.
                                            </span>
                                        ) : (
                                            <span>לבטל את השיעור?</span>
                                        )}
                                        <button
                                            onClick={() => { setConfirmId(null); onCancel(lesson); }}
                                            className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 font-semibold hover:bg-rose-100"
                                        >
                                            כן, לבטל
                                        </button>
                                        <button
                                            onClick={() => setConfirmId(null)}
                                            className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                                        >
                                            חזרה
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {filtered.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
                    <span>בתצוגה: {billable.length} שיעורים &middot; {formatMoney(billableTotal)}</span>
                    {totalPages > 1 && (
                        <ListPager page={page} totalPages={totalPages} totalItems={filtered.length} perPage={LESSONS_PER_PAGE} onChange={setPage} hideCount />
                    )}
                </div>
            )}
        </>
    );
}

