import { smallSecondaryButtonClass } from "../constants/formStyles";

type ListPagerProps = {
    page: number; /* 1-based */
    totalPages: number;
    totalItems: number;
    perPage: number;
    onChange: (page: number) => void;
    /* Leaves out the "Showing 1-5 of 11" text, keeping just the prev/next controls */
    hideCount?: boolean;
};

/* The "Showing 1-10 of 34" footer with prev/next, shared by every paginated
   list (payments, debts, lessons, materials) instead of each having its own copy */
export default function ListPager({ page, totalPages, totalItems, perPage, onChange, hideCount = false }: ListPagerProps) {
    const firstShown = (page - 1) * perPage + 1;
    const lastShown = Math.min(page * perPage, totalItems);

    return (
        <div className={`mt-3 flex items-center ${hideCount ? "justify-center" : "justify-between"}`}>
            {!hideCount && (
                <p className="text-sm text-slate-500">
                    מוצגים {firstShown}-{lastShown} מתוך {totalItems}
                </p>
            )}
            <div className="flex items-center gap-2">
                <button onClick={() => onChange(Math.max(1, page - 1))} disabled={page === 1} className={smallSecondaryButtonClass}>
                    &rarr; הקודם
                </button>
                <span className="text-sm text-slate-500">עמוד {page} מתוך {totalPages}</span>
                <button onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page === totalPages} className={smallSecondaryButtonClass}>
                    הבא &larr;
                </button>
            </div>
        </div>
    );
}
