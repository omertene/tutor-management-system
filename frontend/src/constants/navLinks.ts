/* The navbar entries for each role, in one place */
/* more: true puts the link in the "עוד" dropdown instead of the main bar */
export type NavLink = { label: string; to: string; more?: boolean };

export const teacherLinks: NavLink[] = [
    { label: "בית", to: "/teacher" },
    { label: "תלמידים", to: "/teacher/register" },
    { label: "לוח זמנים", to: "/teacher/schedule-rules" },
    { label: "שיעורים", to: "/teacher/lessons" },
    { label: "תשלומים", to: "/teacher/payments" },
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
