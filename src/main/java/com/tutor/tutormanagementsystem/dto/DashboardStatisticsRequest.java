package com.tutor.tutormanagementsystem.dto;

import java.time.LocalDate;

/* Filters for the statistics dashboard - date range plus an optional subject
   (null = all subjects). compareStartDate / compareEndDate are an optional second range
   (e.g. the previous month) that the KPI cards are compared against; both null = no comparison. */
public record DashboardStatisticsRequest(
        LocalDate startDate, LocalDate endDate, Long subjectId,
        LocalDate compareStartDate, LocalDate compareEndDate) {

    /* no comparison range */
    public DashboardStatisticsRequest(LocalDate startDate, LocalDate endDate, Long subjectId) {
        this(startDate, endDate, subjectId, null, null);
    }

    public boolean hasComparison() {
        return compareStartDate != null && compareEndDate != null;
    }
}
