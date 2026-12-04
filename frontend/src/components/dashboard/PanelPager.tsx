/* Small prev/next footer shared by the dashboard panels that page their
   list (Outstanding debt, Needs completion). */

type PanelPagerProps = {
    page: number;
    totalPages: number;
    onChange: (page: number) => void;
};

export default function PanelPager({ page, totalPages, onChange }: PanelPagerProps) {
    const linkClass = "text-sm text-[#27377d] hover:underline font-semibold disabled:text-slate-300 disabled:no-underline disabled:cursor-default";

    return (
        <div className="px-5 py-2.5 border-t border-slate-100 flex items-center justify-between">
            <button onClick={() => onChange(Math.max(0, page - 1))} disabled={page === 0} className={linkClass}>
                &rarr; הקודם
            </button>
            <span className="text-xs text-slate-400">עמוד {page + 1}</span>
            <button
                onClick={() => onChange(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className={linkClass}
            >
                הבא &larr;
            </button>
        </div>
    );
}
