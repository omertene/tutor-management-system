import { useEffect, useState } from "react";
import StudentPicker from "../StudentPicker";
import { apiFetch, readErrorMessage, SessionExpiredError } from "../../utils/api";
import { inputClass, labelClass, primaryButtonClass } from "../../constants/formStyles";
import { formatDateAndTime } from "../../utils/time";
import { MaterialTypeIcon } from "./MaterialTypeIcon";
import type { Material, MaterialLesson, MaterialType } from "../../types/material";
import type { Student } from "../../types";

/* The teacher's add-material card: one form for link / note / file, a segmented switch picks the
   type and swaps in just the field it needs. It can arrive pre-filled with a student and lesson
   (from "add material" on a lesson). */

/* max lessons shown in the "attach to lesson" dropdown */
const LESSON_PICKER_LIMIT = 15;

const typeLabels: Record<MaterialType, string> = { LINK: "קישור", NOTE: "הערה", FILE: "קובץ" };

type AddMaterialFormProps = {
    students: Student[];
    prefill: { studentId: string; lessonId: string } | null;
    onCreated: (material: Material) => void;
    onError: (message: string) => void;
};

export default function AddMaterialForm({ students, prefill, onCreated, onError }: AddMaterialFormProps) {
    const [studentId, setStudentId] = useState("");
    const [lessons, setLessons] = useState<MaterialLesson[]>([]);
    const [lessonId, setLessonId] = useState("");
    const [title, setTitle] = useState("");
    const [addType, setAddType] = useState<MaterialType>("LINK");

    /* For NOTE this field is the actual note text, not just extra info */
    const [description, setDescription] = useState("");
    const [url, setUrl] = useState("");
    const [file, setFile] = useState<File | null>(null);

    /* Teacher picked a student - load that student's lessons so one can be
       picked from a dropdown instead of typing a lesson id */
    async function handleStudentChange(newStudentId: string, keepLessonId = "") {
        onError("");
        setStudentId(newStudentId);
        setLessonId("");
        setLessons([]);

        if (!newStudentId) return;

        const response = await apiFetch(`/teacher/students/${newStudentId}/lessons`);
        if (!response.ok) {
            onError("טעינת השיעורים נכשלה");
            return;
        }

        const data = (await response.json()) as MaterialLesson[];
        const sorted = data
            .filter((lesson) => lesson.status !== "CANCELLED")
            .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
        /* Keep the dropdown short for students with a lot of lessons - but never cut the lesson we arrived with */
        const shown = sorted.slice(0, LESSON_PICKER_LIMIT);
        const wanted = keepLessonId ? sorted.find((lesson) => String(lesson.id) === keepLessonId) : undefined;
        if (wanted && !shown.includes(wanted)) shown.push(wanted);
        setLessons(shown);
        if (wanted) setLessonId(keepLessonId);
    }

    /* arriving from a lesson: student and lesson are already chosen */
    useEffect(() => {
        if (prefill) void handleStudentChange(prefill.studentId, prefill.lessonId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [prefill]);

    /* Clears the type-specific fields so switching tabs after a successful
       add doesn't carry stale values over */
    function resetForm() {
        setTitle("");
        setDescription("");
        setUrl("");
        setFile(null);
    }

    /* Sends the right request for the selected type (link/note/file) */
    async function handleSubmit() {
        onError("");

        let response: Response;

        try {
            if (addType === "FILE") {
                if (!file) {
                    onError("יש לבחור קובץ");
                    return;
                }
                const formData = new FormData();
                formData.append("studentId", studentId);
                if (lessonId) formData.append("lessonId", lessonId);
                formData.append("title", title);
                formData.append("description", description);
                formData.append("file", file);

                response = await apiFetch(`/teacher/materials/file`, { method: "POST", body: formData });
            } else {
                const path = addType === "LINK" ? "/teacher/materials/link" : "/teacher/materials/note";
                const body: Record<string, unknown> = {
                    studentId: Number(studentId),
                    lessonId: lessonId ? Number(lessonId) : null,
                    title,
                    description,
                };
                if (addType === "LINK") body.url = url;

                response = await apiFetch(path, { method: "POST", body: JSON.stringify(body) });
            }
        } catch (e) {
            /* apiFetch throws SessionExpiredError on its way to redirecting to
               /login - let that pass through instead of showing a pointless
               error banner right before the page navigates away. Anything else
               here is the request itself failing (e.g. connection reset by a
               file too large for the server to even respond with a clean 413) */
            if (e instanceof SessionExpiredError) throw e;
            onError("ההעלאה נכשלה - ייתכן שהקובץ גדול מדי או שהחיבור נקטע");
            return;
        }

        if (!response.ok) {
            const fallback = addType === "LINK" ? "הוספת הקישור נכשלה"
                : addType === "NOTE" ? "הוספת ההערה נכשלה"
                : "העלאת הקובץ נכשלה";
            onError(await readErrorMessage(response, fallback));
            return;
        }

        onCreated((await response.json()) as Material);
        resetForm();
    }

    const submitDisabled =
        !studentId ||
        !title ||
        (addType === "LINK" && !url) ||
        (addType === "NOTE" && !description) ||
        (addType === "FILE" && !file);

    return (
        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h2 className="text-lg font-extrabold text-slate-900">הוספת חומר לימוד חדש</h2>

                {/* type switch */}
                <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                    {(["LINK", "NOTE", "FILE"] as MaterialType[]).map((type) => (
                        <button
                            key={type}
                            type="button"
                            onClick={() => setAddType(type)}
                            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                                addType === type ? "bg-[#1e2a66] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            <MaterialTypeIcon type={type} className="h-3.5 w-3.5" />
                            {typeLabels[type]}
                        </button>
                    ))}
                </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-3">
                <div className="flex flex-col gap-1">
                    <label className={labelClass}>תלמיד *</label>
                    <StudentPicker students={students} value={studentId} onChange={(id) => void handleStudentChange(id)} />
                </div>

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>שיעור (אופציונלי)</label>
                    <select value={lessonId} onChange={(e) => setLessonId(e.target.value)} disabled={!studentId} className={`${inputClass} w-full bg-white`}>
                        <option value="">ללא שיעור מסוים</option>
                        {lessons.map((lesson) => (
                            <option key={lesson.id} value={lesson.id}>
                                {lesson.subjectName} — {formatDateAndTime(lesson.date, lesson.startTime)}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>כותרת *</label>
                    <input placeholder="לדוגמה: דף תרגול משוואות או סיכום שיעור" value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputClass} w-full`} />
                </div>

                {addType === "LINK" && (
                    <>
                        <div className="flex flex-col gap-1">
                            <label className={labelClass}>כתובת (URL) *</label>
                            <input dir="ltr" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} className={`${inputClass} w-full text-start`} />
                        </div>
                        <div className="flex flex-col gap-1 md:col-span-2">
                            <label className={labelClass}>תיאור (אופציונלי)</label>
                            <input placeholder="הסבר קצר לתלמיד על הקישור..." value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} w-full`} />
                        </div>
                    </>
                )}

                {addType === "NOTE" && (
                    <div className="flex flex-col gap-1 md:col-span-3">
                        <label className={labelClass}>טקסט ההערה *</label>
                        <textarea
                            placeholder="כאן כותבים את ההערה..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className={`${inputClass} w-full`}
                        />
                    </div>
                )}

                {addType === "FILE" && (
                    <>
                        <div className="flex flex-col gap-1">
                            <label className={labelClass}>קובץ *</label>
                            <input
                                type="file"
                                onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                                className="text-sm text-slate-600 file:me-2 file:cursor-pointer file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-50"
                            />
                        </div>
                        <div className="flex flex-col gap-1 md:col-span-2">
                            <label className={labelClass}>תיאור (אופציונלי)</label>
                            <input placeholder="הסבר קצר לתלמיד על הקובץ..." value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} w-full`} />
                        </div>
                    </>
                )}
            </div>

            <div className="mt-4">
                <button onClick={handleSubmit} disabled={submitDisabled} className={primaryButtonClass}>
                    {addType === "FILE" ? "העלאת קובץ" : "הוספת חומר"}
                </button>
            </div>
        </section>
    );
}
