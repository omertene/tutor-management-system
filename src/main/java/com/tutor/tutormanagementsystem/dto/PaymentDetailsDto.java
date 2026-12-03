package com.tutor.tutormanagementsystem.dto;

/* The teacher's payment details - used both as the update request and as the response.
   A field the teacher doesn't use is null/blank, and the student's screen hides it. */
public record PaymentDetailsDto(
        String payeeName,
        String bankName,
        String bankBranch,
        String bankAccount,
        String bitPhone,
        String payboxPhone
) {
}
