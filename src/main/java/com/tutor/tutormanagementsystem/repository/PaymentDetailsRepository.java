package com.tutor.tutormanagementsystem.repository;

import com.tutor.tutormanagementsystem.model.PaymentDetails;
import org.springframework.data.jpa.repository.JpaRepository;

/* Spring Data JPA repository for the single PaymentDetails row */
public interface PaymentDetailsRepository extends JpaRepository<PaymentDetails, Long> {
}
