package com.tutor.tutormanagementsystem.dto;

import java.math.BigDecimal;

/* Request to change the price of a single lesson (e.g. a discounted first lesson) */
public record UpdateLessonPriceRequest(BigDecimal price) {
}
