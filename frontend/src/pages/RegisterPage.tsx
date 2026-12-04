import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import NavBar from "../components/NavBar";
import ListPager from "../components/ListPager";
import { usePagination } from "../hooks/usePagination";
import AddStudentModal from "../components/AddStudentModal";
import StudentRow from "../components/students/StudentRow";
import CredentialsModal from "../components/students/CredentialsModal";
import { useStudents } from "../hooks/useStudents";
import { teacherLinks } from "../constants/navLinks";
import type { Student } from "../types";

const STUDENTS_PER_PAGE = 10;

/* The teacher's student roster page - search, filter active/inactive, add a
   student, and open a row's edit or credentials */
function RegisterPage() {
    const {
        students, errorMessage, setErrorMessage, showingInactive,
        activeCount, inactiveCount, debtByStudentId,
        loadStudents, refresh, toggleActive, replaceStudent,
    } = useStudents();

    const [searchQuery, setSearchQuery] = useState("");
    const [showAddStudentModal, setShowAddStudentModal] = useState(false);
    const [credentialsStudent, setCredentialsStudent] = useState<Student | null>(null);

    const [tagFilter, setTagFilter] = useState("");

    /* "?edit=ID" (from the student file) opens that student's row in edit mode. Read once, then
       dropped from the address; an inactive student is found by switching to the inactive list */
    const [searchParams, setSearchParams] = useSearchParams();
    const [editId] = useState(() => {
        const value = searchParams.get("edit");
        return value && /^\d+$/.test(value) ? Number(value) : null;
    });
    useEffect(() => {
        if (editId !== null) setSearchParams({}, { replace: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const [triedInactive, setTriedInactive] = useState(false);
    useEffect(() => {
        if (editId === null || triedInactive || showingInactive) return;
        if (students.length > 0 && !students.some((s) => s.id === editId)) {
            setTriedInactive(true);
            void loadStudents(true);
        }
    }, [editId, students, triedInactive, showingInactive, loadStudents]);

    /* distinct education levels ("tags") among the loaded students */
    const tags = Array.from(new Set(students.map((s) => s.educationLevel).filter((t): t is string => !!t)));

    const query = searchQuery.trim().toLowerCase();
    const filteredStudents = students.filter((student) => {
        if (tagFilter && student.educationLevel !== tagFilter) return false;
        if (!query) return true;
        return `${student.firstName} ${student.lastName} ${student.phone ?? ""} ${student.email ?? ""} ${student.notes ?? ""}`
            .toLowerCase()
            .includes(query);
    });

    const { page, totalPages, visibleItems, setPage } = usePagination(
        filteredStudents, STUDENTS_PER_PAGE, `${query}|${tagFilter}|${showingInactive}`
    );

    /* arriving with ?edit=ID: jump to the page that holds that student's row */
    const jumpedToEdit = useRef(false);
    useEffect(() => {
        if (editId === null || jumpedToEdit.current) return;
        const index = filteredStudents.findIndex((s) => s.id === editId);
        if (index >= 0) {
            jumpedToEdit.current = true;
            setPage(Math.floor(index / STUDENTS_PER_PAGE) + 1);
        }
    }, [editId, filteredStudents, setPage]);

    /* The active / inactive segmented switch */
    function segmentClass(selected: boolean) {
        return `rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
            selected ? "bg-[#1e2a66] text-white" : "text-slate-600 hover:text-slate-900"
        }`;
    }

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-5xl px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-extrabold text-slate-900">תלמידים</h1>
                    <button
                        onClick={() => setShowAddStudentModal(true)}
                        className="rounded-xl bg-[#1e2a66] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#18214f]"
                    >
                        + הוספת תלמיד
                    </button>
                </div>

                <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            type="text"
                            placeholder="חיפוש לפי שם, טלפון או הערה..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="min-w-56 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                        />
                        {tags.length > 0 && (
                            <select
                                value={tagFilter}
                                onChange={(e) => setTagFilter(e.target.value)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                            >
                                <option value="">כל רמות הלימוד</option>
                                {tags.map((tag) => (
                                    <option key={tag} value={tag}>{tag}</option>
                                ))}
                            </select>
                        )}
                    </div>
                    <div className="mt-3 inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                        <button onClick={() => loadStudents(false)} className={segmentClass(!showingInactive)}>
                            פעילים ({activeCount})
                        </button>
                        <button onClick={() => loadStudents(true)} className={segmentClass(showingInactive)}>
                            לא פעילים ({inactiveCount})
                        </button>
                    </div>
                    {errorMessage && <p className="mt-2 text-sm text-red-600">{errorMessage}</p>}
                </div>

                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="hidden grid-cols-[1.2fr_1.4fr_auto] gap-6 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-500 md:grid">
                        <span>תלמיד והערות</span>
                        <span>מצב חשבון ויצירת קשר</span>
                        <span className="w-[8.5rem] text-end">פעולות</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {students.length === 0 && (
                            <p className="px-4 py-8 text-center text-sm text-slate-500">
                                {showingInactive ? "אין תלמידים לא פעילים." : "אין לך תלמידים פעילים עדיין."}
                            </p>
                        )}

                        {students.length > 0 && filteredStudents.length === 0 && (
                            <p className="px-4 py-8 text-center text-sm text-slate-500">לא נמצאו תלמידים מתאימים.</p>
                        )}

                        {visibleItems.map((student) => (
                            <StudentRow
                                key={student.id}
                                student={student}
                                debt={debtByStudentId[student.id] ?? 0}
                                onSaved={replaceStudent}
                                onError={setErrorMessage}
                                onOpenCredentials={setCredentialsStudent}
                                onToggleActive={toggleActive}
                                startEditing={student.id === editId}
                            />
                        ))}
                    </div>
                </div>
                {filteredStudents.length > STUDENTS_PER_PAGE && (
                    <ListPager page={page} totalPages={totalPages} totalItems={filteredStudents.length} perPage={STUDENTS_PER_PAGE} onChange={setPage} />
                )}
            </main>

            {showAddStudentModal && (
                <AddStudentModal onClose={() => setShowAddStudentModal(false)} onCreated={refresh} />
            )}

            {credentialsStudent && (
                <CredentialsModal
                    student={credentialsStudent}
                    onClose={() => setCredentialsStudent(null)}
                    onEmailChanged={(updated) => {
                        replaceStudent(updated);
                        setCredentialsStudent(updated);
                    }}
                />
            )}
        </div>
    );
}

export default RegisterPage;
