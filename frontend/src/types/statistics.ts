import type { PaymentMethod } from "./payment";

/* The shapes GET /teacher/statistics/dashboard returns, mirroring
   DashboardStatisticsResponse on the backend */

export type MonthlyTrend = {
    year: number;
    month: number;
    revenue: number;
    incomeReceived: number;
    hours: number;
};

export type SubjectPerformance = {
    subjectName: string;
    lessonCount: number;
    totalHours: number;
    totalRevenue: number;
};

export type StudentPerformance = {
    studentId: number;
    firstName: string;
    lastName: string;
    lessonCount: number;
    totalBilled: number;
};

/* The headline numbers of the comparison range (e.g. the previous month) */
export type PeriodSummary = {
    totalRevenue: number;
    incomeReceived: number;
    totalLessons: number;
    totalHours: number;
    canceledLessons: number;
};

/* Money received in the range through one payment method */
export type MethodAmount = {
    method: PaymentMethod;
    total: number;
    paymentCount: number;
};

export type DashboardStatistics = {
    totalRevenue: number;
    incomeReceived: number;
    totalLessons: number;
    totalHours: number;
    effectiveHourlyRate: number;
    monthlyTrend: MonthlyTrend[];
    subjectBreakdown: SubjectPerformance[];
    topStudents: StudentPerformance[];
    canceledLessons: number;
    /* null when no comparison range was asked for ("all time") */
    previousPeriod: PeriodSummary | null;
    paymentMethods: MethodAmount[];
};

/* The quick ranges on the statistics page; "custom" is one chosen month */
export type RangePreset = "month" | "lastMonth" | "quarter" | "year" | "all" | "custom";
