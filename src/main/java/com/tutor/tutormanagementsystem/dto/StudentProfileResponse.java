package com.tutor.tutormanagementsystem.dto;

import java.math.BigDecimal;

/* The logged-in student's own basics: name for the greeting and their price per lesson hour */
public record StudentProfileResponse(String firstName, String lastName, BigDecimal hourlyRate) {
}
