import { Link, useParams } from "react-router-dom";
import NavBar from "../components/NavBar";
import SubjectChip from "../components/SubjectChip";
import { MaterialTypeIcon } from "../components/materials/MaterialTypeIcon";
import PanelPager from "../components/dashboard/PanelPager";
import { useStudentFile } from "../hooks/useStudentFile";
import { usePagination } from "../hooks/usePagination";
import { hasLessonStarted } from "../types/lesson";
import type { Lesson } from "../types/lesson";
import { materialTypeLabels, typeStyles } from "../types/material";
import type { Material } from "../types/material";
import { methodLabels } from "../types/payment";
import { teacherLinks } from "../constants/navLinks";
import { whatsappDigits } from "../utils/contact";
import { formatMoney } from "../utils/money";
import { formatDateAndTime, formatShortDateString, formatTimeOfDay } from "../utils/time";
import { relativeDayLabel, shortLessonDate } from "../utils/lessonDates";

/* The teacher's file on one student: who they are, what they owe, their lessons, payments and
   materials in one place, with the quick actions that belong to a student. */

const LESSONS_PER_PAGE = 6;
const SMALL_LIST_PER_PAGE = 5;

const cardClass = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const actionButton =
    "rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

function lessonStart(lesson: Lesson): string {
    return `${lesson.date}T${lesson.startTime}`;
}

export default function StudentFilePage() {
    const { studentId } = useParams();
    const id = Number(studentId);
    const { student, lessons, payments, materials, debt, loading, errorMessage } = useStudentFile(id);

    const live = lessons.filter((l) => l.status !== "CANCELLED");
    const upcoming = live
        .filter((l) => l.status === "SCHEDULED" && !hasLessonStarted(l))
        .sort((a, b) => lessonStart(a).localeCompare(lessonStart(b)));
    const earlier = live
        .filter((l) => !(l.status === "SCHEDULED" && !hasLessonStarted(l)))
        .sort((a, b) => lessonStart(b).localeCompare(lessonStart(a)));
    const completedCount = live.filter((l) => l.status === "COMPLETED").length;
    const nextLesson = upcoming[0];

    /* one list: what is coming first, then what already happened (newest first) */
    const lessonList = [...upcoming, ...earlier];
    const sortedPayments = [...payments].sort((a, b) => (b.paymentDate ?? b.createdAt).localeCompare(a.paymentDate ?? a.createdAt));
    const sortedMaterials = [...materials].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

    const lessonPager = usePagination(lessonList, LESSONS_PER_PAGE);
    const paymentPager = usePagination(sortedPayments, SMALL_LIST_PER_PAGE);
    const materialPager = usePagination(sortedMaterials, SMALL_LIST_PER_PAGE);

    const balance = debt ? Number(debt.debt) : 0;

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-6xl px-4 py-8">
                <Link to="/teacher/register" className="text-sm font-semibold text-[#3249b0] hover:underline">&rarr; לכל התלמידים</Link>

                {loading && <p className="mt-6 text-sm text-slate-500">טוען...</p>}
                {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}
                {!loading && !student && !errorMessage && <p className="mt-6 text-sm text-slate-500">התלמיד לא נמצא.</p>}

                {student && (
                    <>
                        {/* who */}
                        <section className={`${cardClass} mt-4 flex flex-wrap items-start justify-between gap-4 p-5`}>
                            <div className="flex items-start gap-4">
                                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1e2a66] text-lg font-extrabold text-white">
                                    {student.firstName.slice(0, 1)}{student.lastName.slice(0, 1)}
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-2xl font-extrabold text-slate-900">{student.firstName} {student.lastName}</h1>
                                        {!student.active && <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">לא פעיל</span>}
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                        {student.educationLevel && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{student.educationLevel}</span>}
                                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">{formatMoney(student.hourlyRate)} לשעה</span>
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                                        {student.phone && (
                                            <span className="flex items-center gap-2">
                                                <span dir="ltr" className="inline-block">{student.phone}</span>
                                                <a
                                                    href={`https://wa.me/${whatsappDigits(student.phone)}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                                >
                                                    וואטסאפ
                                                </a>
                                            </span>
                                        )}
                                        <span dir="ltr" className="inline-block">{student.email}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <Link to={`/teacher/register?edit=${student.id}`} className={actionButton}>עריכת פרטים</Link>
                                <Link to="/teacher/schedule-rules" className={actionButton}>לוח זמנים</Link>
                                <Link to={`/teacher/materials?addStudent=${student.id}`} className={actionButton}>הוספת חומר</Link>
                                <Link
                                    to={`/teacher/payments?student=${student.id}`}
                                    className="rounded-xl bg-[#1e2a66] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#18214f]"
                                >
                                    רישום תשלום
                                </Link>
                            </div>

                            {student.notes && (
                                <p className="w-full rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                                    <span className="font-bold text-slate-900">הערות: </span>{student.notes}
                                </p>
                            )}
                        </section>

                        {/* numbers */}
                        <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className={`${cardClass} px-5 py-4`}>
                                <p className="text-sm font-semibold text-slate-500">יתרה</p>
                                {balance > 0 ? (
                                    <p className="mt-1 text-2xl font-extrabold text-rose-600">חוב {formatMoney(balance)}</p>
                                ) : balance < 0 ? (
                                    <p className="mt-1 text-2xl font-extrabold text-[#1e2a66]">זכות {formatMoney(Math.abs(balance))}</p>
                                ) : (
                                    <p className="mt-1 text-2xl font-extrabold text-emerald-600">מסודר</p>
                                )}
                                {debt && <p className="mt-0.5 text-xs text-slate-500">שולם {formatMoney(debt.totalPaid)} מתוך {formatMoney(debt.totalOwed)}</p>}
                            </div>
                            <div className={`${cardClass} px-5 py-4`}>
                                <p className="text-sm font-semibold text-slate-500">שיעורים שהושלמו</p>
                                <p className="mt-1 text-2xl font-extrabold text-slate-900">{completedCount}</p>
                                <p className="mt-0.5 text-xs text-slate-500">{upcoming.length} קרובים</p>
                            </div>
                            <div className={`${cardClass} px-5 py-4`}>
                                <p className="text-sm font-semibold text-slate-500">השיעור הבא</p>
                                {nextLesson ? (
                                    <>
                                        <p className="mt-1 text-2xl font-extrabold text-slate-900">{relativeDayLabel(nextLesson.date) ?? shortLessonDate(nextLesson.date)}</p>
                                        <p className="mt-0.5 text-xs text-slate-500">{shortLessonDate(nextLesson.date)} · <span dir="ltr" className="inline-block">{formatTimeOfDay(nextLesson.startTime)}</span></p>
                                    </>
                                ) : (
                                    <p className="mt-1 text-lg font-bold text-slate-400">אין שיעור קרוב</p>
                                )}
                            </div>
                            <div className={`${cardClass} px-5 py-4`}>
                                <p className="text-sm font-semibold text-slate-500">חומרי לימוד</p>
                                <p className="mt-1 text-2xl font-extrabold text-slate-900">{materials.length}</p>
                                <p className="mt-0.5 text-xs text-slate-500">{materialSummary(materials)}</p>
                            </div>
                        </section>

                        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                            {/* lessons */}
                            <section className={`${cardClass} overflow-hidden`}>
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                                    <h2 className="text-base font-extrabold text-slate-900">שיעורים</h2>
                                    <Link to="/teacher/lessons" className="text-xs font-semibold text-[#3249b0] hover:underline">לכל השיעורים</Link>
                                </div>
                                {lessonList.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">אין שיעורים עדיין.</p>}
                                {lessonPager.visibleItems.map((lesson, index) => {
                                    const isUpcoming = upcoming.includes(lesson);
                                    const prev = lessonPager.visibleItems[index - 1];
                                    const showHeading = index === 0 || upcoming.includes(prev) !== isUpcoming;
                                    return (
                                        <div key={lesson.id}>
                                            {showHeading && <p className="bg-slate-50 px-5 py-1.5 text-xs font-semibold text-slate-500">{isUpcoming ? "קרובים" : "אחרונים"}</p>}
                                            <div className="border-t border-slate-100 first:border-t-0"><LessonLine lesson={lesson} /></div>
                                        </div>
                                    );
                                })}
                                {lessonList.length > LESSONS_PER_PAGE && (
                                    <PanelPager page={lessonPager.page - 1} totalPages={lessonPager.totalPages} onChange={(p) => lessonPager.setPage(p + 1)} />
                                )}
                            </section>

                            {/* payments */}
                            <section className={`${cardClass} overflow-hidden`}>
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                                    <h2 className="text-base font-extrabold text-slate-900">
                                        תשלומים אחרונים
                                        <span className="ms-2 text-xs font-normal text-slate-400">{payments.length} תשלומים נרשמו</span>
                                    </h2>
                                    <Link to={`/teacher/payments?student=${student.id}`} className="text-xs font-semibold text-[#3249b0] hover:underline">רישום תשלום</Link>
                                </div>
                                {sortedPayments.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">אין תשלומים עדיין.</p>}
                                <div className="divide-y divide-slate-100">
                                    {paymentPager.visibleItems.map((payment) => (
                                        <div key={payment.id} className="flex items-center justify-between gap-3 px-5 py-3">
                                            <div>
                                                <p className="text-sm font-bold text-emerald-700">{formatMoney(payment.amount)}</p>
                                                <p className="text-xs text-slate-500">{methodLabels[payment.method]}{payment.notes ? ` · ${payment.notes}` : ""}</p>
                                            </div>
                                            <span className="text-sm text-slate-600"><span dir="ltr" className="inline-block">{formatShortDateString(payment.paymentDate ?? payment.createdAt.slice(0, 10))}</span></span>
                                        </div>
                                    ))}
                                </div>
                                {sortedPayments.length > SMALL_LIST_PER_PAGE && (
                                    <PanelPager page={paymentPager.page - 1} totalPages={paymentPager.totalPages} onChange={(p) => paymentPager.setPage(p + 1)} />
                                )}
                            </section>
                        </div>

                        {/* materials */}
                        <section className={`${cardClass} mt-4 overflow-hidden`}>
                            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                                <h2 className="text-base font-extrabold text-slate-900">חומרי לימוד</h2>
                                <Link to={`/teacher/materials?addStudent=${student.id}`} className="text-xs font-semibold text-[#3249b0] hover:underline">הוספת חומר</Link>
                            </div>
                            {sortedMaterials.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">אין חומרי לימוד עדיין.</p>}
                            <div className="divide-y divide-slate-100">
                                {materialPager.visibleItems.map((material) => (
                                    <Link key={material.id} to={`/teacher/materials?material=${material.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50">
                                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${typeStyles[material.type]}`} title={materialTypeLabels[material.type]}>
                                            <MaterialTypeIcon type={material.type} className="h-4 w-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-slate-900">{material.title}</p>
                                            <p className="text-xs text-slate-500">
                                                {material.lessonDate && material.lessonStartTime
                                                    ? <>משיעור <span dir="ltr" className="inline-block">{formatDateAndTime(material.lessonDate, material.lessonStartTime)}</span></>
                                                    : "חומר כללי"}
                                            </p>
                                        </div>
                                        {material.lessonSubject && <SubjectChip name={material.lessonSubject} />}
                                    </Link>
                                ))}
                            </div>
                            {sortedMaterials.length > SMALL_LIST_PER_PAGE && (
                                <PanelPager page={materialPager.page - 1} totalPages={materialPager.totalPages} onChange={(p) => materialPager.setPage(p + 1)} />
                            )}
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}

/* "3 קבצים · 2 קישורים" for the materials card */
function materialSummary(materials: Material[]): string {
    const count = (type: Material["type"]) => materials.filter((m) => m.type === type).length;
    const parts = [
        count("FILE") > 0 ? `${count("FILE")} קבצים` : "",
        count("LINK") > 0 ? `${count("LINK")} קישורים` : "",
        count("NOTE") > 0 ? `${count("NOTE")} הערות` : "",
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(" · ") : "אין חומרים";
}

function LessonLine({ lesson }: { lesson: Lesson }) {
    const isUpcoming = lesson.status === "SCHEDULED" && !hasLessonStarted(lesson);
    const isDone = lesson.status === "COMPLETED";
    return (
        <div className="flex items-center gap-3 px-5 py-3">
            <div className="w-20 shrink-0">
                <p className="text-sm font-bold text-slate-900">{shortLessonDate(lesson.date)}</p>
                <p dir="ltr" className="text-start text-xs text-slate-500">{formatTimeOfDay(lesson.startTime)}&ndash;{formatTimeOfDay(lesson.endTime)}</p>
            </div>
            <div className="flex-1"><SubjectChip name={lesson.subjectName} /></div>
            {isUpcoming ? (
                <span className="rounded-md bg-[#1e2a66] px-2.5 py-0.5 text-xs font-semibold text-white">קרוב</span>
            ) : isDone ? (
                <span className="rounded-md bg-[#e3e7f5] px-2.5 py-0.5 text-xs font-semibold text-[#3a4580]">הושלם</span>
            ) : (
                <span className="rounded-md bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">ממתין לאישור</span>
            )}
        </div>
    );
}
