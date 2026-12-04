import { Link } from "react-router-dom";
import NavBar from "../components/NavBar";
import TeacherLessonsView from "../components/lessons/TeacherLessonsView";
import StudentLessonSections from "../components/lessons/StudentLessonSections";
import { useLessons } from "../hooks/useLessons";
import { decodeToken } from "../utils/jwt";
import { todayDateString } from "../utils/time";
import { studentLinks, teacherLinks } from "../constants/navLinks";

/* Lessons page for both roles - the teacher sees the full list with status tabs
   (booking happens on the schedule page), a student sees their upcoming/completed lessons */
function LessonsPage() {
    /* ProtectedRoute guarantees a token before this page renders - the ?? ""
       keeps decodeToken's signature honest, its try/catch handles a bad value */
    const token = localStorage.getItem("token") ?? "";
    const { role } = decodeToken(token);
    const isTeacher = role === "TEACHER";

    const { lessons, errorMessage, canCancelLesson, cancelLesson, completeLesson, updateLessonPrice } = useLessons(role);

    const today = todayDateString();
    const nowTimeString = new Date().toTimeString().slice(0, 8);
    const upcomingLessons = lessons
        .filter((lesson) => lesson.status === "SCHEDULED")
        .filter((lesson) => lesson.date > today || (lesson.date === today && lesson.startTime > nowTimeString))
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
    const completedLessons = lessons
        .filter((lesson) => lesson.status === "COMPLETED")
        .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath={isTeacher ? "/teacher" : "/student"} links={isTeacher ? teacherLinks : studentLinks} />

            <main className="max-w-6xl mx-auto px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className={isTeacher ? "text-3xl font-extrabold text-slate-900" : "text-2xl font-semibold text-slate-900"}>
                        {isTeacher ? "שיעורים" : "השיעורים שלי"}
                    </h1>
                    <Link
                        to={isTeacher ? "/teacher/schedule-rules" : "/student"}
                        className="rounded-xl bg-[#1e2a66] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#18214f]"
                    >
                        + קביעת שיעור
                    </Link>
                </div>

                {errorMessage && <p className="text-sm text-red-600 mt-3">{errorMessage}</p>}

                {/* students book on the Schedule calendar - this page just lists
                    their lessons */}

                {isTeacher && (
                    <TeacherLessonsView
                        lessons={lessons}
                        canCancel={canCancelLesson}
                        onComplete={completeLesson}
                        onCancel={cancelLesson}
                        onUpdatePrice={updateLessonPrice}
                    />
                )}

                {!isTeacher && (
                    <StudentLessonSections
                        upcoming={upcomingLessons}
                        completed={completedLessons}
                        canCancel={canCancelLesson}
                        onCancel={cancelLesson}
                    />
                )}
            </main>
        </div>
    );
}

export default LessonsPage;
