package com.tutor.tutormanagementsystem.controller;

import com.tutor.tutormanagementsystem.dto.PaymentDetailsDto;
import com.tutor.tutormanagementsystem.service.PaymentDetailsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/* where students should send payments: the teacher edits it, the student only reads it */
@RestController
@RequiredArgsConstructor
public class PaymentDetailsController {

    private final PaymentDetailsService paymentDetailsService;

    @PreAuthorize("hasRole('TEACHER')")
    @GetMapping("/teacher/payment-details")
    public ResponseEntity<PaymentDetailsDto> getForTeacher() {
        return ResponseEntity.ok(paymentDetailsService.get());
    }

    @PreAuthorize("hasRole('TEACHER')")
    @PutMapping("/teacher/payment-details")
    public ResponseEntity<PaymentDetailsDto> update(@RequestBody PaymentDetailsDto request) {
        return ResponseEntity.ok(paymentDetailsService.update(request));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @GetMapping("/student/payment-details")
    public ResponseEntity<PaymentDetailsDto> getForStudent() {
        return ResponseEntity.ok(paymentDetailsService.get());
    }
}
