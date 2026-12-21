import Modal from "../Modal";

/* Shown after clicking or drag-selecting a range on the schedule, so the
   teacher can pick between booking a lesson or changing availability. */

type ChooseActionModalProps = {
    date: string;
    startTime: string;
    endTime: string;
    /* picks which pair of options shows: book+block for available time,
       book+add for unavailable time - matches what the backend allows */
    isUnavailable: boolean;
    onClose: () => void;
    onBookLesson: () => void;
    onBlockTime: () => void;
    onAddAvailability: () => void;
};

export default function ChooseActionModal({
    date, startTime, endTime, isUnavailable,
    onClose, onBookLesson, onBlockTime, onAddAvailability,
}: ChooseActionModalProps) {
    return (
        <Modal title={isUnavailable ? "זמן לא זמין" : "זמן זמין"} onClose={onClose}>
            <div className="flex flex-col gap-3">
                <p className="text-sm text-slate-500">
                    {date} &middot; <span dir="ltr" className="inline-block">{startTime}&ndash;{endTime}</span>
                </p>
                <button
                    onClick={onBookLesson}
                    className="w-full rounded-lg bg-[#1e2a66] text-white text-sm font-medium py-2.5 hover:bg-[#18214f] transition-colors"
                >
                    קביעת שיעור כאן
                </button>
                {isUnavailable ? (
                    <button
                        onClick={onAddAvailability}
                        className="w-full rounded-lg bg-white border border-green-200 text-green-700 text-sm font-medium py-2.5 hover:bg-green-50 transition-colors"
                    >
                        הוספת זמינות
                    </button>
                ) : (
                    <button
                        onClick={onBlockTime}
                        className="w-full rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium py-2.5 hover:bg-red-50 transition-colors"
                    >
                        חסימת הזמן הזה
                    </button>
                )}
            </div>
        </Modal>
    );
}
