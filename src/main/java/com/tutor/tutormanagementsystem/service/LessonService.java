package com.tutor.tutormanagementsystem.service;

import com.tutor.tutormanagementsystem.dto.BusySlotResponse;
import com.tutor.tutormanagementsystem.dto.LessonRequest;
import com.tutor.tutormanagementsystem.dto.LessonResponse;
import com.tutor.tutormanagementsystem.dto.StudentLessonRequest;
import com.tutor.tutormanagementsystem.exception.InvalidLessonStateException;
import com.tutor.tutormanagementsystem.exception.InvalidRequestDataException;
import com.tutor.tutormanagementsystem.exception.LessonAccessDeniedException;
import com.tutor.tutormanagementsystem.exception.LessonNotFoundException;
import com.tutor.tutormanagementsystem.exception.SlotNotAvailableException;
import com.tutor.tutormanagementsystem.model.Lesson;
import com.tutor.tutormanagementsystem.model.LessonStatus;
import com.tutor.tutormanagementsystem.model.Role;
import com.tutor.tutormanagementsystem.model.Student;
import com.tutor.tutormanagementsystem.model.Subject;
import com.tutor.tutormanagementsystem.repository.LessonRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/* Core business service for managing lessons (booking, editing, canceling, completing) */

@Service
@RequiredArgsConstructor
public class LessonService {

    private final LessonRepository lessonRepository;
    private final StudentService studentService;
    private final SubjectService subjectService;
    private final AvailabilityService availabilityService;
    private final EmailService emailService;

    @Value("${teacher.notification.email}")
    private String teacherNotificationEmail;

    private static final DateTimeFormatter NOTIFICATION_DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter NOTIFICATION_TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm");

    private static final long STUDENT_MIN_BOOKING_NOTICE_HOURS = 2;
    private static final long STUDENT_MIN_CANCEL_NOTICE_HOURS = 6;

    /* Teacher books a lesson for a student */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LessonResponse createLessonForStudent(LessonRequest request) {
        Student student = studentService.getStudentEntity(request.studentId());

        return createLesson(student, request.subjectId(), request.date(), request.startTime(), request.endTime(), request.price(), true);
    }

    /* Teacher records a lesson that already took place outside her weekly hours: nothing to open
       for booking anymore, so the availability check is skipped (overlap with another lesson is still refused) */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LessonResponse createPastLessonForStudent(LessonRequest request) {
        Student student = studentService.getStudentEntity(request.studentId());

        return createLesson(student, request.subjectId(), request.date(), request.startTime(), request.endTime(), request.price(), false);
    }

    /* Student books a lesson for themselves with a minimum 2-hour advance notice check */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LessonResponse createLessonAsStudent(Long studentId, StudentLessonRequest request) {
        Student student = studentService.getStudentEntity(studentId);

        /* Block last-minute bookings less than 2 hours before the start time */
        LocalDateTime requestedStart = LocalDateTime.of(request.date(), request.startTime());
        if (requestedStart.isBefore(LocalDateTime.now().plusHours(STUDENT_MIN_BOOKING_NOTICE_HOURS))) {
            throw new SlotNotAvailableException(
                    "אפשר לקבוע שיעור לפחות " + STUDENT_MIN_BOOKING_NOTICE_HOURS + " שעות מראש");
        }

        LessonResponse response;
        try {
            response = createLesson(student, request.subjectId(), request.date(), request.startTime(), request.endTime(), null, true);
        } catch (SlotNotAvailableException e) {
            /* Don't let a student learn that another student has a lesson booked here -
               "already booked" and "outside working hours" must look identical to them */
            throw new SlotNotAvailableException("השעה הזו לא פנויה");
        }

        /* Send email notification to teacher only when student books by themselves */
        notifyTeacherOfNewBooking(response);

        return response;
    }

    /* Sends an email to teacher about a new student booking */
    private void notifyTeacherOfNewBooking(LessonResponse lesson) {
        String subject = "נקבע שיעור חדש";
        String body = lesson.studentFirstName() + " " + lesson.studentLastName() + " קבע/ה שיעור "
                + lesson.subjectName() + " בתאריך " + lesson.date().format(NOTIFICATION_DATE_FORMAT)
                + " בשעה " + lesson.startTime().format(NOTIFICATION_TIME_FORMAT) + "-"
                + lesson.endTime().format(NOTIFICATION_TIME_FORMAT) + ".";

        /* a failed notification must never break the booking itself */
        try {
            emailService.sendEmail(teacherNotificationEmail, subject, body);
        } catch (Exception e) {
            org.slf4j.LoggerFactory.getLogger(LessonService.class)
                    .error("Failed to send booking notification email", e);
        }
    }


    /* Calculates exact price based on student hourly rate and lesson duration in minutes */
    private static BigDecimal priceForDuration(BigDecimal hourlyRate, LocalTime startTime, LocalTime endTime) {
        long minutes = java.time.Duration.between(startTime, endTime).toMinutes();
        return hourlyRate
                .multiply(BigDecimal.valueOf(minutes))
                .divide(BigDecimal.valueOf(60), 2, java.math.RoundingMode.HALF_UP);
    }

    /* The price the teacher typed in (never negative), or the calculated one when none was given */
    private static BigDecimal resolvePrice(BigDecimal requestedPrice, BigDecimal hourlyRate, LocalTime startTime, LocalTime endTime) {
        if (requestedPrice == null) {
            return priceForDuration(hourlyRate, startTime, endTime);
        }
        if (requestedPrice.signum() < 0) {
            throw new InvalidRequestDataException("המחיר לא יכול להיות שלילי");
        }
        return requestedPrice.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    /* Core booking logic: validates time, acquires pessimistic lock on date, and saves lesson */
    private LessonResponse createLesson(Student student, Long subjectId, LocalDate date, LocalTime startTime, LocalTime endTime, BigDecimal price, boolean requireAvailability) {

        Subject subject = subjectService.getSubjectEntity(subjectId);

        /* Ensure start time is strictly before end time */
        TimeValidation.requireValidRange(startTime, endTime);

        /* Pessimistic lock for this specific date to stop double-booking race conditions */
        lessonRepository.acquireDateLock(date.toEpochDay());

        /* Check if slot is open in tutor's weekly rules and overrides */
        if (requireAvailability && !availabilityService.isTimeAvailable(date, startTime, endTime)) {
            throw new SlotNotAvailableException("השעה הזו לא פנויה");
        }

        /* Check if another active lesson is already booked in this time range */
        boolean alreadyBooked = !lessonRepository
                .findAllByDateAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(date, endTime, startTime, LessonStatus.CANCELLED)
                .isEmpty();

        if (alreadyBooked) {
            throw new SlotNotAvailableException("השעה הזו כבר תפוסה");
        }

        /* Build and save new scheduled lesson entity with locked-in booking price */
        Lesson lesson = Lesson.builder()
                .student(student)
                .subject(subject)
                .date(date)
                .startTime(startTime)
                .endTime(endTime)
                .status(LessonStatus.SCHEDULED)
                .priceAtBooking(resolvePrice(price, student.getHourlyRate(), startTime, endTime))
                .build();

        lessonRepository.save(lesson);

        return toResponse(lesson, true);
    }


    /* Updates an existing scheduled lesson's date, time, subject, or student */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public LessonResponse updateLesson(Long lessonId, LessonRequest request) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));

        if (lesson.getStatus() != LessonStatus.SCHEDULED) {
            throw new InvalidLessonStateException("אפשר לערוך רק שיעור מתוזמן");
        }

        TimeValidation.requireValidRange(request.startTime(), request.endTime());

        Student student = studentService.getStudentEntity(request.studentId());
        Subject subject = subjectService.getSubjectEntity(request.subjectId());

        /* Lock target date to safely check overlaps */
        lessonRepository.acquireDateLock(request.date().toEpochDay());

        if (!availabilityService.isTimeAvailable(request.date(), request.startTime(), request.endTime())) {
            throw new SlotNotAvailableException("השעה הזו לא פנויה");
        }

        /* Make sure no other lesson overlaps this slot (ignore current lesson being updated) */
        boolean alreadyBooked = lessonRepository
                .findAllByDateAndStartTimeLessThanAndEndTimeGreaterThanAndStatusNot(
                        request.date(), request.endTime(), request.startTime(), LessonStatus.CANCELLED)
                .stream()
                .anyMatch(other -> !other.getId().equals(lessonId));

        if (alreadyBooked) {
            throw new SlotNotAvailableException("השעה הזו כבר תפוסה");
        }

        lesson.setStudent(student);
        lesson.setSubject(subject);
        lesson.setDate(request.date());
        lesson.setStartTime(request.startTime());
        lesson.setEndTime(request.endTime());
        lesson.setPriceAtBooking(resolvePrice(request.price(), student.getHourlyRate(), request.startTime(), request.endTime()));

        lessonRepository.save(lesson);

        return toResponse(lesson, true);
    }

    /* Cancels a lesson with permission and time-notice checks */
    @Transactional
    public LessonResponse cancelLesson(Long lessonId, Long callerId, Role callerRole) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));

        boolean isOwner = lesson.getStudent().getId().equals(callerId);

        /* Students can only cancel their own lessons */
        if (callerRole == Role.STUDENT && !isOwner) {
            throw new LessonAccessDeniedException("אפשר לבטל רק שיעורים שלך");
        }

        /* Completed lessons can only be canceled by the teacher */
        if (lesson.getStatus() == LessonStatus.COMPLETED && callerRole != Role.TEACHER) {
            throw new LessonAccessDeniedException("רק מורה יכול לבטל שיעור שהושלם");
        }

        if (lesson.getStatus() != LessonStatus.SCHEDULED && lesson.getStatus() != LessonStatus.COMPLETED) {
            throw new InvalidLessonStateException("אי אפשר לבטל את השיעור הזה");
        }

        /* Students must cancel at least 6 hours in advance */
        if (callerRole == Role.STUDENT) {
            LocalDateTime lessonStart = LocalDateTime.of(lesson.getDate(), lesson.getStartTime());
            if (lessonStart.isBefore(LocalDateTime.now().plusHours(STUDENT_MIN_CANCEL_NOTICE_HOURS))) {
                throw new InvalidLessonStateException(
                        "אפשר לבטל שיעור לפחות " + STUDENT_MIN_CANCEL_NOTICE_HOURS + " שעות מראש");
            }
        }

        lesson.setStatus(LessonStatus.CANCELLED);
        lessonRepository.save(lesson);

        return toResponse(lesson, callerRole == Role.TEACHER);
    }


    /* Marks a scheduled lesson as completed after its start time */
    @Transactional
    public LessonResponse completeLesson(Long lessonId) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));

        if (lesson.getStatus() != LessonStatus.SCHEDULED) {
            throw new InvalidLessonStateException("אפשר לסמן כהושלם רק שיעור מתוזמן");
        }

        LocalDateTime lessonStart = LocalDateTime.of(lesson.getDate(), lesson.getStartTime());
        if (lessonStart.isAfter(LocalDateTime.now())) {
            throw new InvalidLessonStateException("אי אפשר לסמן שיעור כהושלם לפני שהתחיל");
        }

        lesson.setStatus(LessonStatus.COMPLETED);
        lessonRepository.save(lesson);

        return toResponse(lesson, true);
    }

    /* Sets a lesson's price by hand. Allowed on any lesson that was not canceled */
    @Transactional
    public LessonResponse updateLessonPrice(Long lessonId, BigDecimal price) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));

        if (lesson.getStatus() == LessonStatus.CANCELLED) {
            throw new InvalidLessonStateException("אי אפשר לשנות מחיר של שיעור שבוטל");
        }
        if (price == null) {
            throw new InvalidRequestDataException("חסר מחיר");
        }

        lesson.setPriceAtBooking(resolvePrice(price, null, null, null));
        lessonRepository.save(lesson);

        return toResponse(lesson, true);
    }

    /* Saves private notes for teacher on a lesson */
    @Transactional
    public LessonResponse updateLessonNotes(Long lessonId, String notes) {
        Lesson lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));

        if (lesson.getStatus() == LessonStatus.CANCELLED) {
            throw new InvalidLessonStateException("אי אפשר להוסיף הערות לשיעור שבוטל");
        }

        lesson.setNotes(notes);
        lessonRepository.save(lesson);

        return toResponse(lesson, true);
    }

    /* Returns all lessons in the system for the teacher */
    public List<LessonResponse> getAllLessonsForTeacher() {
        return lessonRepository.findAll().stream()
                .map(lesson -> toResponse(lesson, true))
                .toList();
    }

    /* Returns only lessons belonging to a specific student (hiding private teacher notes) */
    public List<LessonResponse> getLessonsForStudent(Long studentId) {
        return lessonRepository.findAllByStudentId(studentId).stream()
                .map(lesson -> toResponse(lesson, false))
                .toList();
    }

    /* Returns anonymized busy time intervals for students to see calendar availability */
    public List<BusySlotResponse> getBusySlots(LocalDate startDate, LocalDate endDate) {
        return lessonRepository.findAllByStatusNotAndDateBetween(LessonStatus.CANCELLED, startDate, endDate).stream()
                .map(lesson -> new BusySlotResponse(lesson.getDate(), lesson.getStartTime(), lesson.getEndTime()))
                .toList();
    }

    /* Calculates total sum of completed lessons for a student */
    public BigDecimal sumCompletedLessonPricesForStudent(Long studentId) {
        return lessonRepository.sumLessonPricesForStudentByStatus(studentId, LessonStatus.COMPLETED);
    }

    /* Gets a lesson entity by ID or throws exception */
    public Lesson getLessonEntity(Long lessonId) {
        return lessonRepository.findById(lessonId)
                .orElseThrow(() -> new LessonNotFoundException("השיעור לא נמצא"));
    }

    /* Checks if any scheduled lesson exists in a specific date and time interval */
    public boolean hasScheduledLessonInRange(LocalDate date, LocalTime startTime, LocalTime endTime) {
        return !lessonRepository
                .findAllByDateAndStartTimeLessThanAndEndTimeGreaterThanAndStatus(date, endTime, startTime, LessonStatus.SCHEDULED)
                .isEmpty();
    }

    /* Counts how many upcoming lessons fall into a weekly slot */
    public long countUpcomingLessonsInWeeklySlot(DayOfWeek dayOfWeek, LocalTime startTime, LocalTime endTime) {
        LocalDate today = LocalDate.now();

        return lessonRepository.findAll().stream()
                .filter(lesson -> lesson.getStatus() == LessonStatus.SCHEDULED)
                .filter(lesson -> !lesson.getDate().isBefore(today))
                .filter(lesson -> lesson.getDate().getDayOfWeek() == dayOfWeek)
                .filter(lesson -> lesson.getStartTime().isBefore(endTime) && lesson.getEndTime().isAfter(startTime))
                .count();
    }

    /* Counts upcoming lessons that will lose coverage if a weekly rule is edited */
    public long countUpcomingLessonsLosingCoverage(
            DayOfWeek dayOfWeek, LocalTime oldStartTime, LocalTime oldEndTime,
            DayOfWeek newDayOfWeek, LocalTime newStartTime, LocalTime newEndTime) {
        LocalDate today = LocalDate.now();

        return lessonRepository.findAll().stream()
                .filter(lesson -> lesson.getStatus() == LessonStatus.SCHEDULED)
                .filter(lesson -> !lesson.getDate().isBefore(today))
                .filter(lesson -> lesson.getDate().getDayOfWeek() == dayOfWeek)
                .filter(lesson -> lesson.getStartTime().isBefore(oldEndTime) && lesson.getEndTime().isAfter(oldStartTime))
                .filter(lesson -> {
                    boolean stillCovered = lesson.getDate().getDayOfWeek() == newDayOfWeek
                            && lesson.getStartTime().isBefore(newEndTime) && lesson.getEndTime().isAfter(newStartTime);
                    return !stillCovered;
                })
                .count();
    }


    /* Gets completed lessons in a date range (optionally filtered by subject) for statistics */
    public List<Lesson> getCompletedLessonsInRange(LocalDate startDate, LocalDate endDate, Long subjectId) {
        return lessonRepository.findCompletedInRange(LessonStatus.COMPLETED, startDate, endDate, subjectId);
    }

    /* Returns list of years that have at least one completed lesson for UI dropdowns */
    public List<Integer> getYearsWithCompletedLessons() {
        return lessonRepository.findDistinctYearsWithCompletedLessons(LessonStatus.COMPLETED);
    }

    /* Converts lesson duration to decimal hours (e.g. 90 minutes = 1.5 hours) */
    public double lessonHours(Lesson lesson) {
        return java.time.Duration.between(lesson.getStartTime(), lesson.getEndTime()).toMinutes() / 60.0;
    }

    /* Calculates total revenue from completed lessons for the current month */
    public BigDecimal getCompletedLessonRevenueForCurrentMonth() {
        LocalDate today = LocalDate.now();
        LocalDate startOfMonth = today.withDayOfMonth(1);
        LocalDate endOfMonth = today.withDayOfMonth(today.lengthOfMonth());

        return lessonRepository.sumLessonPricesByStatusAndDateRange(LessonStatus.COMPLETED, startOfMonth, endOfMonth);
    }

    /* Maps Lesson entity to LessonResponse DTO (hiding notes from students) */
    private LessonResponse toResponse(Lesson lesson, boolean includeNotes) {
        return new LessonResponse(
                lesson.getId(),
                lesson.getStudent().getId(),
                lesson.getStudent().getUser().getFirstName(),
                lesson.getStudent().getUser().getLastName(),
                lesson.getSubject().getName(),
                lesson.getDate(),
                lesson.getStartTime(),
                lesson.getEndTime(),
                lesson.getStatus(),
                lesson.getSubject().getId(),
                lesson.getPriceAtBooking(),
                includeNotes ? lesson.getNotes() : null
        );
    }
}
