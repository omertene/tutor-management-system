/* The navbar entries for each role, in one place */
/* more: true puts the link in the "עוד" dropdown instead of the main bar.
   tab: true keeps it on the phone bottom tab bar; the rest go under its "עוד" button */
export type NavLink = { label: string; to: string; more?: boolean; tab?: boolean };

export const teacherLinks: NavLink[] = [
    { label: "בית", to: "/teacher", tab: true },
    { label: "תלמידים", to: "/teacher/register" },
    { label: "לוח זמנים", to: "/teacher/schedule-rules", tab: true },
    { label: "שיעורים", to: "/teacher/lessons", tab: true },
    { label: "תשלומים", to: "/teacher/payments", tab: true },
    { label: "חומרי לימוד", to: "/teacher/materials" },
    { label: "סטטיסטיקה", to: "/teacher/statistics", more: true },
    { label: "הגדרות", to: "/teacher/settings", more: true },
];

export const studentLinks: NavLink[] = [
    { label: "בית", to: "/student" },
    { label: "שיעורים", to: "/student/lessons" },
    { label: "חומרי לימוד", to: "/student/materials" },
    { label: "תשלומים", to: "/student/payments" },
];
