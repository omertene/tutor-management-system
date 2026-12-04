import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import { CONTACT_PHONE, whatsappDigits } from "../utils/contact";

/* Simple outline icons for the phone bottom tab bar, keyed by the link target */
const tabIcons: Record<string, string> = {
    "/student": "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
    "/student/lessons": "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4",
    "/student/materials": "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
    "/student/payments": "M3 6h18v12H3zM3 10h18M7 15h3",
};

type NavBarProps = {
    homePath: string;
    links: { label: string; to: string; more?: boolean }[];
};

/* Shared top nav for every page after login. homePath/links are passed in per
   role (teacher vs student) since each role sees different pages */
function NavBar({ homePath, links }: NavBarProps) {
    /* Students get a "help" link that opens WhatsApp with the teacher (only if a phone is configured) */
    const showHelp = homePath === "/student" && CONTACT_PHONE;
    const showTabBar = homePath === "/student";

    /* Links marked "more" live in an "עוד" dropdown on wide screens (inline on phones) */
    const mainLinks = links.filter((link) => !link.more);
    const moreLinks = links.filter((link) => link.more);
    const [moreOpen, setMoreOpen] = useState(false);
    const { pathname } = useLocation();
    const moreActive = moreLinks.some((link) => pathname.startsWith(link.to));

    useEffect(() => {
        setMoreOpen(false);
    }, [pathname]);

    /* Closes the dropdown on any click outside it */
    useEffect(() => {
        if (!moreOpen) return;
        const close = () => setMoreOpen(false);
        document.addEventListener("click", close);
        return () => document.removeEventListener("click", close);
    }, [moreOpen]);

    const navLinkClass = ({ isActive }: { isActive: boolean }) =>
        `flex h-16 shrink-0 items-center border-b-[3px] px-3.5 text-[15px] font-semibold transition-colors ${
            isActive ? "border-[#fbbf24] text-[#1e2a66]" : "border-transparent text-slate-600 hover:text-[#1e2a66]"
        }`;

    /* Reserve room at the bottom of the page for the fixed phone tab bar */
    useEffect(() => {
        if (!showTabBar) return;
        document.body.classList.add("has-bottom-nav");
        return () => document.body.classList.remove("has-bottom-nav");
    }, [showTabBar]);

    return (
        <>
        <header className="bg-white border-b border-slate-200">
            <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-16 gap-4">
                <NavLink to={homePath} dir="ltr" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[#1e2a66]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#fbbf24]" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#18214f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
                            <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
                        </svg>
                    </span>
                    omerlessons
                </NavLink>

                <nav className={`${showTabBar ? "hidden md:flex" : "flex overflow-x-auto md:overflow-visible"} flex-1 items-center gap-1`}>
                    {mainLinks.map((link) => (
                        <NavLink key={link.to} to={link.to} end={link.to === homePath} className={navLinkClass}>
                            {link.label}
                        </NavLink>
                    ))}
                    {moreLinks.map((link) => (
                        <NavLink key={link.to} to={link.to} className={`${navLinkClass} md:hidden`}>
                            {link.label}
                        </NavLink>
                    ))}
                    {moreLinks.length > 0 && (
                        <div className="relative hidden md:block">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setMoreOpen(!moreOpen);
                                }}
                                aria-expanded={moreOpen}
                                className={`flex h-16 items-center gap-1 border-b-[3px] px-3.5 text-[15px] font-semibold transition-colors ${
                                    moreActive ? "border-[#fbbf24] text-[#1e2a66]" : "border-transparent text-slate-600 hover:text-[#1e2a66]"
                                }`}
                            >
                                עוד <span aria-hidden="true" className="text-xs">&#9662;</span>
                            </button>
                            {moreOpen && (
                                <div className="absolute end-0 top-full z-40 min-w-[150px] rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                                    {moreLinks.map((link) => (
                                        <NavLink
                                            key={link.to}
                                            to={link.to}
                                            className={({ isActive }) =>
                                                `block px-4 py-2 text-sm font-medium ${isActive ? "bg-slate-50 text-[#1e2a66]" : "text-slate-700 hover:bg-slate-50"}`
                                            }
                                        >
                                            {link.label}
                                        </NavLink>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </nav>

                <div className="flex items-center gap-1">
                    {showHelp && (
                        <a
                            href={`https://wa.me/${whatsappDigits(CONTACT_PHONE!)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 rounded-md text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                        >
                            עזרה
                        </a>
                    )}
                    <LogoutButton />
                </div>
            </div>
        </header>
            {showTabBar && (
                <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
                    {links.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            end={link.to === homePath}
                            className={({ isActive }) =>
                                `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? "text-[#1e2a66]" : "text-slate-500"}`
                            }
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d={tabIcons[link.to] ?? "M4 12h16"} />
                            </svg>
                            {link.label}
                        </NavLink>
                    ))}
                </nav>
            )}
        </>
    );
}

export default NavBar;
