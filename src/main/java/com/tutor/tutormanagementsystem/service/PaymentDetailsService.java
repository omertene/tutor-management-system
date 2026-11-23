package com.tutor.tutormanagementsystem.service;

import com.tutor.tutormanagementsystem.dto.PaymentDetailsDto;
import com.tutor.tutormanagementsystem.exception.InvalidRequestDataException;
import com.tutor.tutormanagementsystem.model.PaymentDetails;
import com.tutor.tutormanagementsystem.repository.PaymentDetailsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.regex.Pattern;

/* Reads and updates the teacher's payment details (bank account, Bit, Paybox) */
@Service
@RequiredArgsConstructor
public class PaymentDetailsService {

    static final int MAX_LENGTH = 100;
    /* digits plus the separators people actually type in phone / account numbers */
    private static final Pattern NUMBER_LIKE = Pattern.compile("[0-9+\\-\\s]+");

    private final PaymentDetailsRepository repository;

    /* Returns the saved details, or an all-empty set if the teacher hasn't entered any yet */
    @Transactional(readOnly = true)
    public PaymentDetailsDto get() {
        return repository.findById(PaymentDetails.SINGLE_ROW_ID)
                .map(this::toDto)
                .orElse(new PaymentDetailsDto(null, null, null, null, null, null));
    }

    /* Validates and saves the details, replacing whatever was stored. Blank fields are stored as empty. */
    @Transactional
    public PaymentDetailsDto update(PaymentDetailsDto request) {
        PaymentDetails details = PaymentDetails.builder()
                .id(PaymentDetails.SINGLE_ROW_ID)
                .payeeName(text(request.payeeName(), "שם המוטב"))
                .bankName(text(request.bankName(), "שם הבנק"))
                .bankBranch(numberLike(request.bankBranch(), "מספר הסניף"))
                .bankAccount(numberLike(request.bankAccount(), "מספר החשבון"))
                .bitPhone(numberLike(request.bitPhone(), "מספר ביט"))
                .payboxPhone(numberLike(request.payboxPhone(), "מספר פייבוקס"))
                .build();

        return toDto(repository.save(details));
    }

    /* Trims; blank becomes null; too long is rejected */
    private String text(String value, String fieldName) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        if (trimmed.length() > MAX_LENGTH) {
            throw new InvalidRequestDataException(fieldName + " ארוך מדי");
        }
        return trimmed;
    }

    /* Same as text(), and the value may only hold digits, +, - and spaces */
    private String numberLike(String value, String fieldName) {
        String trimmed = text(value, fieldName);
        if (trimmed != null && !NUMBER_LIKE.matcher(trimmed).matches()) {
            throw new InvalidRequestDataException(fieldName + " יכול להכיל ספרות בלבד");
        }
        return trimmed;
    }

    private PaymentDetailsDto toDto(PaymentDetails details) {
        return new PaymentDetailsDto(
                details.getPayeeName(), details.getBankName(), details.getBankBranch(),
                details.getBankAccount(), details.getBitPhone(), details.getPayboxPhone());
    }
}
