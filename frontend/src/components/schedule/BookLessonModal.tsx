import { useState } from "react";
import Modal from "../Modal";
import TimeSelect from "../TimeSelect";
import { inputClassFull, labelClass } from "../../constants/formStyles";
import { formatMoney } from "../../utils/money";
import { addOneHour, timeToMinutes } from "../../utils/time";
import type { Subject, TeacherLesson, TeacherStudent } from "../../types/schedule";

/* Modal for the teacher to book a new lesson, or edit an existing one when
   draft.lessonId is set. */

/* What the modal opens with: a blank booking for a chosen range, or an
   existing lesson being edited */
export type LessonDraft = {
    lessonId: number | null;
    date: string;
    startTime: string;
    endTime: string;
    studentId: string;
    subjectId: string;
    /* routes to the endpoint that also creates an ADD override, so this can
       book outside the teacher's normal weekly availability */
    outsideHours: boolean;
    /* the saved price when editing; empty for a new lesson, which starts at the student's calculated price */
    price: string;
};

/* Builds an empty draft for booking a brand new lesson */
export function draftForNewLesson(date: string, startTime: string, endTime: string, outsideHours = false): LessonDraft {
    return { lessonId: null, date, startTime, endTime, studentId: "", subjectId: "", outsideHours, price: "" };
}

/* Builds a draft pre-filled from an existing lesson, for editing */
export function draftForExistingLesson(lesson: TeacherLesson): LessonDraft {
    return {
        lessonId: lesson.id,
        date: lesson.date,
        startTime: lesson.startTime.slice(0, 5),
        endTime: lesson.endTime.slice(0, 5),
        studentId: String(lesson.studentId),
        subjectId: String(lesson.subjectId),
        outsideHours: false,
        price: String(lesson.priceAtBooking),
    };
}

type BookLessonModalProps = {
    draft: LessonDraft;
    students: TeacherStudent[];
    subjects: Subject[];
    onClose: () => void;
    onSave: (
        body: { studentId: number; subjectId: number; date: string; startTime: string; endTime: string; price?: number },
        editingLessonId: number | null,
        bookingOutsideHours: boolean,
    ) => Promise<string | null>;
};

export default function BookLessonModal({ draft, students, subjects, onClose, onSave }: BookLessonModalProps) {
    const [date, setDate] = useState(draft.date);
    const [startTime, setStartTime] = useState(draft.startTime);
    const [endTime, setEndTime] = useState(draft.endTime);
    const [studentId, setStudentId] = useState(draft.studentId);
    const [subjectId, setSubjectId] = useState(draft.subjectId);
    /* the price stays "automatic" (hourly rate x length) until the teacher touches it;
       an existing lesson always starts with its saved price so editing the time can't reset it */
    const [price, setPrice] = useState(draft.price);
    const [priceTouched, setPriceTouched] = useState(draft.lessonId !== null);
    const [error, setError] = useState("");

    const isEditing = draft.lessonId !== null;

    const student = students.find((s) => String(s.id) === studentId);
    const minutes = startTime && endTime ? timeToMinutes(endTime) - timeToMinutes(startTime) : 0;
    const autoPrice = student && minutes > 0 ? Math.round((student.hourlyRate * minutes) / 60 * 100) / 100 : null;
    const shownPrice = priceTouched ? price : autoPrice === null ? "" : String(autoPrice);

    function setManualPrice(value: string) {
        setPrice(value);
        setPriceTouched(true);
    }

    /* Keeps the lesson an hour long by default when the start moves */
    function handleStartTimeChange(value: string) {
        setStartTime(value);
        if (value) setEndTime(addOneHour(value));
    }

    /* Validates the form and saves the lesson (create or edit) */
    async function handleSave() {
        setError("");

        if (!studentId || !subjectId || !date || !startTime || !endTime) {
            setError("יש למלא את כל השדות");
            return;
        }

        const priceNumber = Number(shownPrice);
        if (priceTouched && (shownPrice.trim() === "" || !Number.isFinite(priceNumber) || priceNumber < 0)) {
            setError("המחיר חייב להיות מספר, 0 או יותר");
            return;
        }

        const failure = await onSave(
            {
                studentId: Number(studentId),
                subjectId: Number(subjectId),
                date,
                startTime,
                endTime,
                ...(priceTouched ? { price: priceNumber } : {}),
            },
            draft.lessonId,
            draft.outsideHours,
        );

        if (failure) {
            setError(failure);
            return;
        }

        onClose();
    }

    return (
        <Modal title={isEditing ? "עריכת שיעור" : "קביעת שיעור"} onClose={onClose}>
            <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <label className={labelClass}>תלמיד</label>
                    <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputClassFull}>
                        <option value="">בחירת תלמיד</option>
                        {students.map((student) => (
                            <option key={student.id} value={student.id}>
                                {student.firstName} {student.lastName}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>מקצוע</label>
                    <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputClassFull}>
                        <option value="">בחירת מקצוע</option>
                        {subjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                                {subject.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>תאריך</label>
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClassFull} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>שעת התחלה</label>
                        <TimeSelect value={startTime} onChange={handleStartTimeChange} className={inputClassFull} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>שעת סיום</label>
                        <TimeSelect value={endTime} onChange={setEndTime} className={inputClassFull} />
                    </div>
                </div>

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>מחיר השיעור (₪)</label>
                    <input
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={shownPrice}
                        onChange={(e) => setManualPrice(e.target.value)}
                        placeholder={student ? "" : "קודם בוחרים תלמיד"}
                        className={inputClassFull}
                    />
                    {autoPrice !== null && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>מחיר רגיל: {formatMoney(autoPrice)}</span>
                            <button
                                type="button"
                                onClick={() => setManualPrice(String(Math.round(autoPrice / 2 * 100) / 100))}
                                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                חצי מחיר
                            </button>
                            <button
                                type="button"
                                onClick={() => setManualPrice(String(autoPrice))}
                                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                מחיר מלא
                            </button>
                        </div>
                    )}
                </div>

                {error && <p className="text-sm text-red-600">{error}</p>}

                <button
                    onClick={handleSave}
                    className="w-full mt-2 rounded-lg bg-[#1e2a66] text-white text-sm font-medium py-2.5 hover:bg-[#18214f] transition-colors"
                >
                    {isEditing ? "שמירת שינויים" : "קביעת שיעור"}
                </button>
            </div>
        </Modal>
    );
}
