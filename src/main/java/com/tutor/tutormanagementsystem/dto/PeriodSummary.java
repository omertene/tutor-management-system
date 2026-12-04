package com.tutor.tutormanagementsystem.dto;

import java.math.BigDecimal;

/* The headline numbers of one period - used for the comparison range, so the dashboard can show
   "+14% from the previous month" next to each KPI */
public record PeriodSummary(
        BigDecimal totalRevenue,
        BigDecimal incomeReceived,
        long totalLessons,
        double totalHours,
        long canceledLessons
) {
}
