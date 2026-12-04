import { formatMoney } from "../utils/money";
import { useState } from "react";
import { Link } from "react-router-dom";
import NavBar from "../components/NavBar";
import AddStudentModal from "../components/AddStudentModal";
import AddLessonModal from "../components/dashboard/AddLessonModal";
import UpcomingLessonsPanel from "../components/dashboard/UpcomingLessonsPanel";
import OutstandingDebtPanel from "../components/dashboard/OutstandingDebtPanel";
import NeedsCompletionPanel from "../components/dashboard/NeedsCompletionPanel";
import { useDashboard } from "../hooks/useDashboard";
import { teacherLinks } from "../constants/navLinks";

/* minutes -> "1.5" / "2". Separate from utils/time's formatHours, which takes
   hours, since the "lessons this week" card sums durations in minutes */
function formatHoursFromMinutes(totalMinutes: number): string {
    const hours = totalMinutes / 60;
    return hours % 1 === 0 ? String(hours) : hours.toFixed(1);
}

/* "בוקר טוב" / "צהריים טובים" / "ערב טוב" / "לילה טוב" by the hour */
function greeting(): string {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "בוקר טוב";
    if (hour >= 12 && hour < 18) return "צהריים טובים";
    if (hour >= 18 && hour < 22) return "ערב טוב";
    return "לילה טוב";
}

/* The teacher's home page: greeting, quick actions, stat cards and the dashboard panels */
function TeacherDashboard() {
    const {
        students, errorMessage,
        todaysLessons, tomorrowsLessons, needsCompletionLessons, debts,
        lessonsThisWeekCount, minutesThisWeek, revenueThisMonth,
        refresh, completeLesson, cancelLesson,
    } = useDashboard();

    const [showAddStudentModal, setShowAddStudentModal] = useState(false);
    const [showAddLessonModal, setShowAddLessonModal] = useState(false);

    const primaryButtonClass = "rounded-xl bg-[#1e2a66] px-4 py-2 text-sm font-semibold text-white hover:bg-[#18214f] transition-colors";
    const secondaryButtonClass = "rounded-xl border border-[#c7cdea] bg-white px-4 py-2 text-sm font-semibold text-[#1e2a66] hover:bg-slate-50 transition-colors";
    const statCardClass = "rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm";

    const totalDebt = debts.reduce((sum, debt) => sum + Number(debt.debt), 0);
    const activeStudents = students.filter((student) => student.active).length;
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
                        <button onClick={() => setShowAddLessonModal(true)} className={primaryButtonClass}>+ שיעור</button>
                        <button onClick={() => setShowAddStudentModal(true)} className={secondaryButtonClass}>+ תלמיד</button>
                        <Link to="/teacher/payments" className={secondaryButtonClass}>&#8362; רישום תשלום</Link>
                    </div>
                </div>

                {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

                <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">הכנסות החודש</p>
                        <p className="mt-1 text-2xl font-extrabold text-slate-900">{formatMoney(revenueThisMonth)}</p>
                    </div>
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">חובות פתוחים</p>
                        <p className={`mt-1 text-2xl font-extrabold ${totalDebt > 0 ? "text-amber-700" : "text-slate-900"}`}>{formatMoney(totalDebt)}</p>
                    </div>
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">שיעורים השבוע</p>
                        <p className="mt-1 text-2xl font-extrabold text-slate-900">
                            {lessonsThisWeekCount} <span className="text-sm font-normal text-slate-400">&middot; {formatHoursFromMinutes(minutesThisWeek)} שעות</span>
                        </p>
                    </div>
                    <div className={statCardClass}>
                        <p className="text-sm text-slate-500">תלמידים פעילים</p>
                        <p className="mt-1 text-2xl font-extrabold text-slate-900">{activeStudents}</p>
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

            {showAddLessonModal && (
                <AddLessonModal
                    students={students}
                    onClose={() => setShowAddLessonModal(false)}
                    onCreated={refresh}
                />
            )}
        </div>
    );
}

export default TeacherDashboard;
