package com.tutor.tutormanagementsystem.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

/* Request to book a lesson for a student - used by the teacher's booking endpoint.
   price is optional: when it is null the price is worked out from the student's hourly rate
   and the lesson length, a number lets the teacher set it by hand (e.g. a half-price first lesson) */
public record LessonRequest(Long studentId, Long subjectId, LocalDate date, LocalTime startTime, LocalTime endTime,
                            BigDecimal price) {

    public LessonRequest(Long studentId, Long subjectId, LocalDate date, LocalTime startTime, LocalTime endTime) {
        this(studentId, subjectId, date, startTime, endTime, null);
    }
}
