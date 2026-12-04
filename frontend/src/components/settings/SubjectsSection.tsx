import { useEffect, useState } from "react";
import { apiFetch, readErrorMessage } from "../../utils/api";
import { SubjectIcon } from "../SubjectChip";
import type { Subject } from "../../types";

/* Manages the subjects lessons can be booked under - owns its own list
   and errors, the surrounding page holds no state of its own. Each subject shows how many
   lessons use it; one that is in use cannot be deleted (the server refuses too). */
export default function SubjectsSection() {
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [lessonCounts, setLessonCounts] = useState<Record<number, number>>({});
    const [newSubject, setNewSubject] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    /* the subject whose delete is waiting for a second click */
    const [confirmId, setConfirmId] = useState<number | null>(null);

    /* Loads the subject list, and the lessons to count per subject, once on mount */
    useEffect(() => {
        async function load() {
            const [subjectsRes, lessonsRes] = await Promise.all([apiFetch(`/subjects`), apiFetch(`/teacher/lessons`)]);
            if (!subjectsRes.ok) {
                setErrorMessage("טעינת המקצועות נכשלה");
                return;
            }
            setSubjects((await subjectsRes.json()) as Subject[]);

            if (lessonsRes.ok) {
                const lessons = (await lessonsRes.json()) as { subjectId: number }[];
                const counts: Record<number, number> = {};
                for (const lesson of lessons) counts[lesson.subjectId] = (counts[lesson.subjectId] ?? 0) + 1;
                setLessonCounts(counts);
            }
        }
        load();
    }, []);

    /* Creates the subject and adds it to the list */
    async function handleAdd() {
        setErrorMessage("");

        const response = await apiFetch(`/subjects`, {
            method: "POST",
            body: JSON.stringify({ name: newSubject }),
        });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "הוספת המקצוע נכשלה"));
            return;
        }

        const created = (await response.json()) as Subject;
        setSubjects((current) => [...current, created]);
        setNewSubject("");
    }

    /* Deletes the subject (the row already asked for confirmation) */
    async function handleDelete(subject: Subject) {
        setErrorMessage("");
        setConfirmId(null);

        const response = await apiFetch(`/subjects/${subject.id}`, { method: "DELETE" });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "מחיקת המקצוע נכשלה"));
            return;
        }

        setSubjects((current) => current.filter((s) => s.id !== subject.id));
    }

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">מקצועות</h2>
            <p className="mt-1 text-sm text-slate-500">
                המקצועות שאפשר לקבוע בהם שיעורים. אפשר גם להוסיף מקצוע חדש ישירות מדף השיעורים בזמן קביעת שיעור.
            </p>

            <div className="mt-4 flex gap-2">
                <input
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                    placeholder="שם המקצוע"
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0] focus:border-[#3249b0]"
                />
                <button
                    onClick={handleAdd}
                    disabled={!newSubject.trim()}
                    className="rounded-xl bg-[#1e2a66] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#18214f] disabled:cursor-not-allowed disabled:opacity-50"
                >
                    הוספת מקצוע
                </button>
            </div>

            {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

            <div className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {subjects.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-500">אין מקצועות עדיין.</p>}
                {subjects.map((subject) => {
                    const count = lessonCounts[subject.id] ?? 0;
                    return (
                        <div key={subject.id} className="px-4 py-3">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                        <SubjectIcon name={subject.name} className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-bold text-slate-900">{subject.name}</p>
                                        <p className="text-xs text-slate-500">{count === 0 ? "אין שיעורים" : count === 1 ? "שיעור אחד" : `${count} שיעורים`}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setConfirmId(subject.id)}
                                    disabled={count > 0}
                                    title={count > 0 ? "אי אפשר למחוק מקצוע שיש בו שיעורים" : undefined}
                                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-300 disabled:hover:bg-white disabled:hover:text-slate-700"
                                >
                                    מחיקה
                                </button>
                            </div>
                            {confirmId === subject.id && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm">
                                    <span className="flex-1 text-rose-900"><b className="font-bold">למחוק את {subject.name}?</b> אי אפשר לשחזר.</span>
                                    <button onClick={() => handleDelete(subject)} className="rounded-full bg-rose-600 px-3.5 py-1 font-semibold text-white hover:bg-rose-700">כן, למחוק</button>
                                    <button onClick={() => setConfirmId(null)} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50">חזרה</button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
