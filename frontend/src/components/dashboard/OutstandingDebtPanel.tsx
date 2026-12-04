import { formatMoney } from "../../utils/money";
import { whatsappDigits } from "../../utils/contact";
import { useState } from "react";
import PanelPager from "./PanelPager";
import type { Debt } from "../../types/dashboard";

/* Dashboard panel listing students who still owe money, with a WhatsApp reminder
   button for those who have a phone number, and paging when there are more than a few. */

const DEBT_PAGE_SIZE = 5;

type OutstandingDebtPanelProps = {
    debts: Debt[];
    /* studentId -> phone, for the reminder button */
    phones: Record<number, string>;
};

export default function OutstandingDebtPanel({ debts, phones }: OutstandingDebtPanelProps) {
    const [page, setPage] = useState(0);

    const totalPages = Math.max(1, Math.ceil(debts.length / DEBT_PAGE_SIZE));
    // clamped rather than stored, so deleting the last row on the final page can't
    // leave the pager pointing past the end of the list
    const safePage = Math.min(page, totalPages - 1);
    const pageItems = debts.slice(safePage * DEBT_PAGE_SIZE, (safePage + 1) * DEBT_PAGE_SIZE);

    function reminderLink(debt: Debt): string | null {
        const phone = phones[debt.studentId];
        if (!phone) return null;
        const text = `היי ${debt.studentFirstName}, תזכורת קטנה: יתרה לתשלום על סך ${formatMoney(debt.debt)}. תודה!`;
        return `https://wa.me/${whatsappDigits(phone)}?text=${encodeURIComponent(text)}`;
    }

    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="px-5 pt-4 pb-3">
                <h2 className="text-base font-extrabold text-slate-900">חובות פתוחים</h2>
            </div>
            <div>
                {debts.length === 0 && (
                    <p className="border-t border-slate-100 px-5 py-5 text-sm text-slate-500">אין חובות פתוחים.</p>
                )}
                {pageItems.map((debt) => {
                    const reminder = reminderLink(debt);
                    return (
                        <div key={debt.studentId} className="flex items-center gap-3 border-t border-slate-100 px-5 py-3">
                            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-slate-900">
                                {debt.studentFirstName} {debt.studentLastName}
                            </span>
                            <span className="text-[15px] font-semibold text-amber-700">{formatMoney(debt.debt)}</span>
                            {reminder && (
                                <a
                                    href={reminder}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-full border border-emerald-200 px-3 py-1 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
                                >
                                    תזכורת
                                </a>
                            )}
                        </div>
                    );
                })}
            </div>
            {debts.length > DEBT_PAGE_SIZE && (
                <PanelPager page={safePage} totalPages={totalPages} onChange={setPage} />
            )}
        </div>
    );
}
