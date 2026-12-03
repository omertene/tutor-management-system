package com.tutor.tutormanagementsystem.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/* where students send money: the teacher's bank account and Bit / Paybox numbers.
   There is a single teacher, so this table only ever holds one row (id = 1) and
   every field is optional - the teacher fills in only the methods they accept. */
@Entity
@Table(name = "payment_details")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentDetails {

    public static final long SINGLE_ROW_ID = 1L;

    @Id
    @Column(updatable = false, nullable = false)
    private Long id;

    private String payeeName;
    private String bankName;
    private String bankBranch;
    private String bankAccount;
    private String bitPhone;
    private String payboxPhone;
}
