package com.tutor.tutormanagementsystem.service;

import com.tutor.tutormanagementsystem.dto.PaymentDetailsDto;
import com.tutor.tutormanagementsystem.exception.InvalidRequestDataException;
import com.tutor.tutormanagementsystem.model.PaymentDetails;
import com.tutor.tutormanagementsystem.repository.PaymentDetailsRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/* unit test for the teacher's payment details - empty default, trimming, and input validation */
@ExtendWith(MockitoExtension.class)
class PaymentDetailsServiceTest {

    @Mock
    private PaymentDetailsRepository repository;

    @InjectMocks
    private PaymentDetailsService service;

    private PaymentDetailsDto dto(String payee, String bank, String branch, String account, String bit, String paybox) {
        return new PaymentDetailsDto(payee, bank, branch, account, bit, paybox);
    }

    @Test
    void get_whenNothingSavedYet_returnsAllEmpty() {
        when(repository.findById(PaymentDetails.SINGLE_ROW_ID)).thenReturn(Optional.empty());

        PaymentDetailsDto result = service.get();

        assertThat(result).isEqualTo(dto(null, null, null, null, null, null));
    }

    @Test
    void update_trimsFieldsAndTurnsBlankIntoNull() {
        when(repository.save(any(PaymentDetails.class))).thenAnswer(invocation -> invocation.getArgument(0));

        PaymentDetailsDto result = service.update(dto("  עידו לוי ", "בנק הפועלים (12)", "682", "  ", "050-1234567", null));

        assertThat(result.payeeName()).isEqualTo("עידו לוי");
        assertThat(result.bankAccount()).isNull();
        assertThat(result.bitPhone()).isEqualTo("050-1234567");
        assertThat(result.payboxPhone()).isNull();
    }

    @Test
    void update_alwaysWritesTheSingleRow() {
        when(repository.save(any(PaymentDetails.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.update(dto("עידו", null, null, null, null, null));

        verify(repository).save(org.mockito.ArgumentMatchers.argThat(saved -> saved.getId() == PaymentDetails.SINGLE_ROW_ID));
    }

    @Test
    void update_withLettersInAccountNumber_isRejected() {
        PaymentDetailsDto bad = dto(null, null, null, "12ab34", null, null);

        assertThatThrownBy(() -> service.update(bad))
                .isInstanceOf(InvalidRequestDataException.class)
                .hasMessageContaining("מספר החשבון");
        verify(repository, never()).save(any());
    }

    @Test
    void update_withTooLongName_isRejected() {
        PaymentDetailsDto bad = dto("א".repeat(PaymentDetailsService.MAX_LENGTH + 1), null, null, null, null, null);

        assertThatThrownBy(() -> service.update(bad))
                .isInstanceOf(InvalidRequestDataException.class)
                .hasMessageContaining("ארוך מדי");
    }
}
