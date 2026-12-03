package com.tutor.tutormanagementsystem.controller;

import com.tutor.tutormanagementsystem.dto.AvailabilityOverrideResponse;
import com.tutor.tutormanagementsystem.dto.ScheduleRuleResponse;
import com.tutor.tutormanagementsystem.dto.StudentProfileResponse;
import com.tutor.tutormanagementsystem.model.Student;
import com.tutor.tutormanagementsystem.security.AuthenticatedUser;
import com.tutor.tutormanagementsystem.service.StudentService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.tutor.tutormanagementsystem.service.ScheduleOverrideService;
import com.tutor.tutormanagementsystem.service.ScheduleRuleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;


/* read-only, student-facing view of the teacher's weekly availability and one-off
   exceptions */
@RestController
@RequestMapping("/student")
@RequiredArgsConstructor
public class StudentAvailabilityController {

    private final ScheduleRuleService scheduleRuleService;
    private final ScheduleOverrideService scheduleOverrideService;
    private final StudentService studentService;

    /* the logged-in student's own name and lesson price (greeting, payments screen) */
    @PreAuthorize("hasRole('STUDENT')")
    @GetMapping("/me")
    public ResponseEntity<StudentProfileResponse> getMe(@AuthenticationPrincipal AuthenticatedUser caller) {
        Student student = studentService.getStudentEntity(caller.id());
        return ResponseEntity.ok(new StudentProfileResponse(
                student.getUser().getFirstName(), student.getUser().getLastName(), student.getHourlyRate()));
    }

    /* the teacher's recurring weekly availability (e.g. "Mondays 4-8pm") */
    @PreAuthorize("hasRole('STUDENT')")
    @GetMapping("/schedule-rules")
    public ResponseEntity<List<ScheduleRuleResponse>> getScheduleRules() {
        return ResponseEntity.ok(scheduleRuleService.getAllScheduleRules());
    }

    /* one-off exceptions to the weekly rules (extra availability or blocked-off time) */
    @PreAuthorize("hasRole('STUDENT')")
    @GetMapping("/schedule-overrides")
    public ResponseEntity<List<AvailabilityOverrideResponse>> getScheduleOverrides() {
        return ResponseEntity.ok(scheduleOverrideService.getAllScheduleOverridesForStudent());
    }
}
