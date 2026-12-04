package com.tutor.tutormanagementsystem.dto;

import java.math.BigDecimal;
import java.util.List;

/* Everything the statistics dashboard needs in one response - KPIs plus the
   chart/table data */
public record DashboardStatisticsResponse(
        // KPI row
        BigDecimal totalRevenue,
        BigDecimal incomeReceived,
        long totalLessons,
        double totalHours,
        BigDecimal effectiveHourlyRate,

        // charts
        List<MonthlyTrend> monthlyTrend,
        List<SubjectPerformance> subjectBreakdown,

        // bottom tables
        List<StudentPerformance> topStudents,
        // lessons canceled in the range (by lesson date) - the cancellation-rate card
        long canceledLessons,
        // the comparison range's headline numbers; null when no comparison range was asked for
        PeriodSummary previousPeriod,
        // money received in the range, split by payment method
        List<MethodAmount> paymentMethods
) {
}
