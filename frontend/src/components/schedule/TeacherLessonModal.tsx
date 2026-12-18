import { lessonStatusLabels } from "../../types/lesson";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Modal from "../Modal";
import type { TeacherLesson } from "../../types/schedule";
import { formatMoney } from "../../utils/money";
import { hasLessonStarted } from "../../types/lesson";

/* Popup showing details for one of the teacher's lessons, with notes and
   the actions available for its current status. */

type TeacherLessonModalProps = {
    lesson: TeacherLesson;
    onClose: () => void;
    onSaveNotes: (lessonId: number, notes: string) => Promise<TeacherLesson | null>;
    onUpdatePrice: (lessonId: number, price: number) => Promise<TeacherLesson | null>;
    onComplete: (lessonId: number) => void;
    onEdit: (lesson: TeacherLesson) => void;
    onAddMaterial: (lesson: TeacherLesson) => void;
    onCancel: (lessonId: number) => void;
};

export default function TeacherLessonModal({
    lesson, onClose, onSaveNotes, onUpdatePrice, onComplete, onEdit, onAddMaterial, onCancel,
}: TeacherLessonModalProps) {
    /* own draft value so typing doesn't update the lesson list every keystroke */
    const [notesDraft, setNotesDraft] = useState(lesson.notes ?? "");
    const [savingNotes, setSavingNotes] = useState(false);

    /* price editing: closed -> typing -> (completed lessons only) a confirm step that explains the effect */
    const [priceStep, setPriceStep] = useState<"closed" | "typing" | "confirm">("closed");
    const [priceDraft, setPriceDraft] = useState("");
    const [priceError, setPriceError] = useState("");
    const [confirmingCancel, setConfirmingCancel] = useState(false);

    const isCompleted = lesson.status === "COMPLETED";
    const currentPrice = Number(lesson.priceAtBooking);
    const newPrice = Number(priceDraft);

    function openPriceEdit() {
        setPriceDraft(String(currentPrice));
        setPriceError("");
        setPriceStep("typing");
    }

    /* typing -> save right away for a scheduled lesson, or ask to confirm for a completed one */
    function handlePriceNext() {
        if (priceDraft.trim() === "" || !Number.isFinite(newPrice) || newPrice < 0) {
            setPriceError("המחיר חייב להיות מספר, 0 או יותר");
            return;
        }
        if (newPrice === currentPrice) {
            setPriceStep("closed");
            return;
        }
        setPriceError("");
        if (isCompleted) setPriceStep("confirm");
        else handlePriceSave();
    }

    async function handlePriceSave() {
        const updated = await onUpdatePrice(lesson.id, newPrice);
        if (updated) setPriceStep("closed");
        else setPriceStep("typing");
    }

    /* resync the draft whenever a different lesson (or a freshly saved one) shows */
    useEffect(() => {
        setNotesDraft(lesson.notes ?? "");
    }, [lesson.id, lesson.notes]);

    /* Saves the notes draft for this lesson */
    async function handleSaveNotes() {
        setSavingNotes(true);
        await onSaveNotes(lesson.id, notesDraft);
        setSavingNotes(false);
    }

    return (
        <Modal title="שיעור" onClose={onClose}>
            <div className="flex flex-col gap-2">
                <p className="flex items-center justify-between gap-2 text-sm font-medium text-slate-900">
                    <span>{lesson.studentFirstName} {lesson.studentLastName}</span>
                    <Link to={`/teacher/students/${lesson.studentId}`} className="text-xs font-semibold text-[#3249b0] hover:underline">תיק תלמיד</Link>
                </p>
                <p className="text-sm text-slate-700">{lesson.subjectName}</p>
                <p className="text-sm text-slate-500">
                    {lesson.date} &middot; <span dir="ltr" className="inline-block">{lesson.startTime.slice(0, 5)}&ndash;{lesson.endTime.slice(0, 5)}</span>
                </p>
                <p className="text-sm text-slate-500">סטטוס: {lessonStatusLabels[lesson.status] ?? lesson.status}</p>

                {lesson.status !== "CANCELLED" && (
                    <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                        {priceStep === "closed" && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-sm text-slate-700">מחיר השיעור: <b className="font-bold text-slate-900">{formatMoney(currentPrice)}</b></span>
                                <button onClick={openPriceEdit} className="text-sm font-semibold text-[#3249b0] hover:underline">עריכת מחיר</button>
                            </div>
                        )}
                        {priceStep === "typing" && (
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-medium text-slate-700">מחיר השיעור (₪)</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        inputMode="decimal"
                                        autoFocus
                                        value={priceDraft}
                                        onChange={(e) => { setPriceDraft(e.target.value); setPriceError(""); }}
                                        onKeyDown={(e) => { if (e.key === "Enter") handlePriceNext(); }}
                                        className="w-32 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                                    />
                                    <button onClick={handlePriceNext} className="rounded-full bg-[#1e2a66] px-3.5 py-1 text-sm font-semibold text-white hover:bg-[#18214f]">
                                        {isCompleted ? "המשך" : "שמירה"}
                                    </button>
                                    <button onClick={() => setPriceStep("closed")} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50">
                                        ביטול
                                    </button>
                                </div>
                                {priceError && <p className="text-sm text-red-600">{priceError}</p>}
                            </div>
                        )}
                        {priceStep === "confirm" && (
                            <div className="flex flex-col gap-2">
                                <p className="text-sm font-bold text-amber-800">לשנות מחיר של שיעור שכבר הושלם?</p>
                                <p className="text-sm text-amber-900">
                                    שינוי המחיר ישנה גם את החוב של {lesson.studentFirstName} וגם את ההכנסות של החודש שבו התקיים השיעור.
                                </p>
                                <div className="flex gap-2">
                                    <button onClick={handlePriceSave} className="rounded-full bg-[#1e2a66] px-3.5 py-1 text-sm font-semibold text-white hover:bg-[#18214f]">
                                        כן, לשנות מחיר
                                    </button>
                                    <button onClick={() => setPriceStep("typing")} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50">
                                        חזרה
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {lesson.status !== "CANCELLED" && (
                    <div className="flex flex-col gap-1 mt-2">
                        <label className="text-sm font-medium text-slate-700">הערות</label>
                        <textarea
                            value={notesDraft}
                            onChange={(e) => setNotesDraft(e.target.value)}
                            placeholder="מה נלמד, שיעורי בית, כל דבר שכדאי לזכור..."
                            rows={3}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0] focus:border-[#3249b0] resize-none"
                        />
                        <button
                            onClick={handleSaveNotes}
                            disabled={savingNotes || notesDraft === (lesson.notes ?? "")}
                            className="self-end px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white"
                        >
                            {savingNotes ? "שומר..." : "שמירת הערות"}
                        </button>
                    </div>
                )}

                {lesson.status !== "CANCELLED" && (
                    <button
                        onClick={() => onAddMaterial(lesson)}
                        className="mt-2 w-full rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium py-2.5 hover:bg-slate-50 transition-colors"
                    >
                        הוספת חומר לשיעור
                    </button>
                )}

                {lesson.status === "SCHEDULED" && (
                    <div className="flex flex-col gap-2 mt-2">
                        {hasLessonStarted(lesson) ? (
                            <button
                                onClick={() => onComplete(lesson.id)}
                                className="w-full rounded-lg bg-[#1e2a66] text-white text-sm font-medium py-2.5 hover:bg-[#18214f] transition-colors"
                            >
                                סימון כהושלם
                            </button>
                        ) : (
                            <p className="text-xs text-slate-400">אפשר לסמן כהושלם רק אחרי שהשיעור מתחיל.</p>
                        )}
                        <button
                            onClick={() => onEdit(lesson)}
                            className="w-full rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium py-2.5 hover:bg-slate-50 transition-colors"
                        >
                            עריכת שיעור
                        </button>
                        <button
                            onClick={() => onCancel(lesson.id)}
                            className="w-full rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium py-2.5 hover:bg-red-50 transition-colors"
                        >
                            ביטול שיעור
                        </button>
                    </div>
                )}

                {lesson.status === "COMPLETED" && (
                    <div className="flex flex-col gap-2 mt-2">
                        {!confirmingCancel ? (
                            <button
                                onClick={() => setConfirmingCancel(true)}
                                className="w-full rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium py-2.5 hover:bg-red-50 transition-colors"
                            >
                                ביטול שיעור
                            </button>
                        ) : (
                            <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3">
                                <p className="text-sm font-bold text-rose-800">לבטל שיעור שכבר הושלם?</p>
                                <p className="text-sm text-rose-900">
                                    הביטול ישנה גם את החוב של {lesson.studentFirstName} וגם את ההכנסות של החודש שבו התקיים השיעור. אי אפשר לשחזר את זה אחר כך.
                                </p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => onCancel(lesson.id)}
                                        className="rounded-full bg-rose-600 px-3.5 py-1 text-sm font-semibold text-white hover:bg-rose-700"
                                    >
                                        כן, לבטל את השיעור
                                    </button>
                                    <button
                                        onClick={() => setConfirmingCancel(false)}
                                        className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                        חזרה
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}
