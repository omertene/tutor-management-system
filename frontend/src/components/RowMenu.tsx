import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/* The "⋮" overflow menu for the rarely used row actions. The menu is drawn on the page itself
   (not inside the row), so a card with rounded corners or a list that scrolls can never cut it
   off; it opens below the button, or above it when there is no room underneath. */

export type RowMenuItem = { label: string; onClick: () => void; danger?: boolean };

const MENU_WIDTH = 176;
const ITEM_HEIGHT = 40;
const GAP = 6;

export default function RowMenu({ items }: { items: RowMenuItem[] }) {
    const [open, setOpen] = useState(false);
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    /* places the menu next to the button, kept inside the window */
    useLayoutEffect(() => {
        if (!open || !buttonRef.current) return;
        const rect = buttonRef.current.getBoundingClientRect();
        const menuHeight = items.length * ITEM_HEIGHT + 8;
        const fitsBelow = rect.bottom + GAP + menuHeight <= window.innerHeight;
        const top = fitsBelow ? rect.bottom + GAP : Math.max(8, rect.top - GAP - menuHeight);
        const left = Math.min(Math.max(8, rect.left), window.innerWidth - MENU_WIDTH - 8);
        setPosition({ top, left });
    }, [open, items.length]);

    /* closes on an outside click, Escape, scrolling or resizing */
    useEffect(() => {
        if (!open) return;
        function onDown(event: MouseEvent) {
            const target = event.target as Node;
            if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
            setOpen(false);
        }
        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") setOpen(false);
        }
        const close = () => setOpen(false);
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        window.addEventListener("scroll", close, true);
        window.addEventListener("resize", close);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
        };
    }, [open]);

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label="פעולות נוספות"
                aria-expanded={open}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-slate-500 hover:bg-slate-100"
            >
                &#8942;
            </button>
            {open && position && createPortal(
                <div
                    ref={menuRef}
                    dir="rtl"
                    style={{ position: "fixed", top: position.top, left: position.left, width: MENU_WIDTH }}
                    className="z-50 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
                >
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            onClick={() => { setOpen(false); item.onClick(); }}
                            className={`block h-10 w-full px-4 text-start text-sm ${item.danger ? "text-rose-600 hover:bg-rose-50" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>,
                document.body,
            )}
        </>
    );
}
