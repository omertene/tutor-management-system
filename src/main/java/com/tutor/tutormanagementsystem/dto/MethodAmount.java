package com.tutor.tutormanagementsystem.dto;

import com.tutor.tutormanagementsystem.model.PaymentMethod;

import java.math.BigDecimal;

/* Money received through one payment method in a date range, e.g. PAYBOX, 1800, 6 payments */
public record MethodAmount(PaymentMethod method, BigDecimal total, long paymentCount) {
}
