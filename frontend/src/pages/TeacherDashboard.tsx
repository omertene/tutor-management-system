import { formatMoney } from "../utils/money";
import { useState } from "react";
import { Link } from "react-router-dom";
import NavBar from "../components/NavBar";
import AddStudentModal from "../components/AddStudentModal";
import UpcomingLessonsPanel from "../components/dashboard/UpcomingLessonsPanel";
import OutstandingDebtPanel from "../components/dashboard/OutstandingDebtPanel";
import NeedsCompletionPanel from "../components/dashboard/NeedsCompletionPanel";
import { dayFullNames, formatTimeOfDay, toDateString } from "../utils/time";
import { useDashboard } from "../hooks/useDashboard";
import { teacherLinks } from "../constants/navLinks";

/* "בוקר טוב" / "צהריים טובים" / "ערב טוב" / "לילה טוב" by the hour */
function greeting(): string {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "בוקר טוב";
    if (hour >= 12 && hour < 18) return "צהריים טובים";
    if (hour >= 18 && hour < 22) return "ערב טוב";
    return "לילה טוב";
}

/* "היום" / "מחר" / "יום ג׳ 24.11" for the next-lesson card */
function formatNextLessonWhen(date: string): string {
    if (date === toDateString(new Date())) return "היום";
    if (date === toDateString(new Date(Date.now() + 24 * 60 * 60 * 1000))) return "מחר";
    const d = new Date(`${date}T00:00:00`);
    return `${dayFullNames[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}`;
}

/* The teacher's home page: greeting, quick actions, stat cards and the dashboard panels */
function TeacherDashboard() {
    const {
        students, errorMessage,
        todaysLessons, tomorrowsLessons, needsCompletionLessons, debts,
        nextLesson, revenueThisMonth, receivedThisMonth,
        refresh, completeLesson, cancelLesson,
    } = useDashboard();

    const [showAddStudentModal, setShowAddStudentModal] = useState(false);

    const primaryButtonClass = "rounded-xl bg-[#1e2a66] px-4 py-2 text-sm font-semibold text-white hover:bg-[#18214f] transition-colors";
    const secondaryButtonClass = "rounded-xl border border-[#c7cdea] bg-white px-4 py-2 text-sm font-semibold text-[#1e2a66] hover:bg-slate-50 transition-colors";
    const statCardClass = "rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm";

    const totalDebt = debts.reduce((sum, debt) => sum + Number(debt.debt), 0);
    /* studentId -> phone, so the debt panel can offer a WhatsApp reminder */
    const phones: Record<number, string> = {};
    for (const student of students) {
        if (student.phone) phones[student.id] = student.phone;
    }

    const todayLabel = new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" });

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-6xl px-4 py-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{greeting()}</h1>
                        <p className="text-sm text-slate-500">{todayLabel}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link to="/teacher/schedule-rules" className={primaryButtonClass}>+ שיעור</Link>
                        <button onClick={() => setShowAddStudentModal(true)} className={secondaryButtonClass}>+ תלמיד</button>
                        <Link to="/teacher/payments" className={secondaryButtonClass}>&#8362; רישום תשלום</Link>
                    </div>
                </div>

                {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
                    <div className={`${statCardClass} col-span-2 lg:col-span-1`}>
                        <p className="text-sm text-slate-500">הרווחת החודש</p>
                        <p className="mt-1 text-2xl font-extrabold text-slate-900">{formatMoney(revenueThisMonth)}</p>
                        <p className="mt-0.5 text-xs text-slate-500">התקבל החודש: {formatMoney(receivedThisMonth)}</p>
                    </div>
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">חובות פתוחים</p>
                        <p className={`mt-1 text-2xl font-extrabold ${totalDebt > 0 ? "text-amber-700" : "text-slate-900"}`}>{formatMoney(totalDebt)}</p>
                    </div>
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">השיעור הבא</p>
                        {nextLesson ? (
                            <>
                                <p className="mt-1 truncate text-lg font-extrabold text-slate-900">
                                    {nextLesson.studentFirstName} {nextLesson.studentLastName}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {formatNextLessonWhen(nextLesson.date)} &middot;{" "}
                                    <span dir="ltr" className="inline-block">{formatTimeOfDay(nextLesson.startTime)}</span>
                                </p>
                                {/* TODO: point at the student file once that page exists */}
                                <Link to="/teacher/register" className="mt-1.5 inline-block text-xs font-semibold text-[#3249b0] hover:underline">
                                    פתח תיק תלמיד &larr;
                                </Link>
                            </>
                        ) : (
                            <p className="mt-1 text-sm text-slate-500">אין שיעורים קרובים</p>
                        )}
                    </div>
                </div>

                <div className="mt-5 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.1fr_1fr]">
                    <div className="flex flex-col gap-4">
                        <NeedsCompletionPanel
                            lessons={needsCompletionLessons}
                            onComplete={completeLesson}
                            onCancel={cancelLesson}
                        />
                        <OutstandingDebtPanel debts={debts} phones={phones} />
                    </div>
                    <UpcomingLessonsPanel todaysLessons={todaysLessons} tomorrowsLessons={tomorrowsLessons} />
                </div>
            </main>

            {showAddStudentModal && (
                <AddStudentModal onClose={() => setShowAddStudentModal(false)} onCreated={refresh} />
            )}
        </div>
    );
}

export default TeacherDashboard;
