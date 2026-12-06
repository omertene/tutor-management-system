# omerlessons — Tutor Management System

[![CI](https://github.com/omertene/tutor-management-system/actions/workflows/ci.yml/badge.svg)](https://github.com/omertene/tutor-management-system/actions/workflows/ci.yml)

A full-stack web app that a private tutor uses to run the whole business in one place: students, a weekly schedule with self-service booking, lessons that turn into billable debt, payments, shared study materials, reminders and statistics. Students get their own login where they book lessons, download materials and see what they owe.

It is **live and used with real students** at **https://omerlessons.com**. The interface is in Hebrew (right-to-left) and works on phones and desktops.

![Teacher dashboard](docs/screenshots/teacher-dashboard.png)

**Stack:** Java 17 · Spring Boot 4 · PostgreSQL · Spring Security + JWT · JMS (embedded ActiveMQ Artemis) · React 19 · TypeScript · Tailwind CSS 4 · Vite

**Infrastructure:** Docker (multi-stage builds) · Docker Compose · nginx · Caddy (automatic HTTPS) · AWS EC2 + S3 · GitHub Actions (CI + automatic deploy) · Cloudflare DNS

## Key design decisions

I built this for my own tutoring business, so it had to be correct with real money and real students. These are the decisions I care about most, with the code that implements them:

| Decision | Code |
| --- | --- |
| **Double-booking is impossible, not just unlikely.** A Postgres advisory lock serializes conflicting bookings, and a test fires concurrent requests at a real PostgreSQL to prove it. | [`LessonRepository`](src/main/java/com/tutor/tutormanagementsystem/repository/LessonRepository.java) (the lock), [`LessonBookingConcurrencyTest`](src/test/java/com/tutor/tutormanagementsystem/service/LessonBookingConcurrencyTest.java) |
| **History is never rewritten.** Each lesson stores its price at booking time, so changing a student's rate later does not change past debt. Editing a single lesson's price is an explicit, confirmed action. | [`LessonService`](src/main/java/com/tutor/tutormanagementsystem/service/LessonService.java) |
| **Reliable async email.** A scheduled producer queues reminders over JMS, and the listener marks a lesson as reminded only *after* the email was really sent, so a failure retries instead of silently dropping. Quiet hours (22:00–08:00) are respected. | [`jms/`](src/main/java/com/tutor/tutormanagementsystem/jms), [`LessonReminderService`](src/main/java/com/tutor/tutormanagementsystem/service/LessonReminderService.java) |
| **Security basics done properly.** BCrypt passwords, JWT with two roles, no public sign-up, per-email login lockout, and one-time password-reset links whose token is stored only as a hash. | [`security/`](src/main/java/com/tutor/tutormanagementsystem/security), [`PasswordResetService`](src/main/java/com/tutor/tutormanagementsystem/service/PasswordResetService.java) |
| **Clean layering on both sides.** `Controller → Service → Repository` with one error type per failure that carries its own HTTP status. On the frontend: thin pages, hooks that own state and API calls, and presentational components. | [Architecture](#architecture) |
| **Delivered, not just built.** CI runs the tests against a real PostgreSQL and lints and builds the frontend, and every green `main` deploys itself to the server. Backups are encrypted and nightly, and I tested a real restore. | [Testing and CI/CD](#testing-and-cicd), [Deployment](#deployment) |

## Screenshots

The teacher's side:

| | |
| --- | --- |
| ![Weekly schedule](docs/screenshots/schedule.png) **Schedule** — recurring availability, one-off overrides and booked lessons on one weekly grid. Past hours are shaded; lessons are colored by state (upcoming / waiting for approval / completed). | ![Lessons](docs/screenshots/lessons.png) **Lessons** — tabs for lessons waiting for approval, upcoming, done and canceled, with search and a month filter. Completing a lesson is what creates the debt. |
| ![Payments](docs/screenshots/payments.png) **Payments** — the record-payment form comes first, then open debts, every student with their balance, and the payment history. | ![Student file](docs/screenshots/student-file.png) **Student file** — one page per student: contact details, balance, lessons, payments and materials, with quick actions. |
| ![Materials](docs/screenshots/materials.png) **Study materials** — files, links and notes, optionally attached to a lesson, filtered by type, student and subject. | ![Statistics](docs/screenshots/statistics.png) **Statistics** — revenue, hours and a per-subject breakdown. |

The student's side:

| | |
| --- | --- |
| ![Student home](docs/screenshots/student-dashboard.png) **Home** — the next lesson, what is owed and the latest materials. | ![Login](docs/screenshots/login.png) **Login** — email and password, with a forgot-password flow. |

## Features

### Teacher

- **Students** — roster with search, filter by level, active / inactive, debt at a glance, WhatsApp shortcut, and a **student file** page that gathers everything about one student. Only the teacher creates accounts (no public sign-up).
- **Schedule** — weekly availability rules plus overrides that block or open a specific slot. Drag over the grid to create a lesson; a phone layout shows one day at a time.
- **Lessons** — book, edit, cancel, and mark as completed. Lessons that already happened but were not marked show up first, as the daily to-do. A lesson's price can be edited by hand (for example a half-price first lesson), and for a completed lesson the app first explains that the change affects debt and income.
- **Payments** — record payments (Paybox, Bit, cash, bank transfer, card), see who owes what, send a WhatsApp reminder, and cancel a payment with an explained confirmation. A student can also be in credit.
- **Study materials** — upload files (up to 20 MB, stored in the database), share links, or write notes. Can be added straight from a lesson.
- **Statistics** — revenue, lesson volume and hours, per-subject breakdown and top students, with charts.
- **Settings** — where students should send money (Bit, Paybox, bank account), shown to them on their payments page.
- Everything that grows (students, debts, payments, lessons, materials) is paginated, and choosing a student uses a searchable picker, so it stays usable with a hundred students.

### Student

- **Booking** — pick a free slot from the teacher's availability. Cancelling is allowed up to 6 hours before the lesson.
- **Lessons and materials** — upcoming and past lessons; files, links and notes from the teacher, per lesson or general.
- **Balance** — what was charged, what was paid, and how to pay.
- **Reminders** — an email before each lesson, outside quiet hours.
- **Account** — log in, or reset a forgotten password with a one-time link sent by email.

## Architecture

```
React SPA  --JSON/JWT-->  Spring Boot REST API  -->  PostgreSQL
                              |
                              +--> JMS (embedded Artemis) --> email reminders
```

**Backend** follows a strict layered structure — `Controller → Service → Repository` — with one hard rule: a service never reaches into another domain's repository directly, it goes through that domain's service. A few packages break the "one folder per layer" pattern on purpose, because they are cross-cutting infrastructure rather than another feature:

- `security/` — JWT creation and validation, the request filter that fills the security context on every call, and the per-email login rate limiter.
- `jms/` — the async reminder pipeline: a scheduler (every 30 minutes) queues lessons that need a reminder, and a listener sends the email and marks it sent.
- `exception/` — every domain error carries its own HTTP status, so a single `@RestControllerAdvice` maps all of them without a switch; framework-level failures (bad JSON, oversized uploads, auth errors, optimistic-lock conflicts) each get one explicit handler.
- `config/` — Spring wiring: the security filter chain, CORS, and seeding of the teacher account.

DTOs (Java records) are strictly separate from JPA entities. Nothing entity-shaped crosses the controller boundary, and some DTOs omit fields depending on who asks (a student never sees the teacher's private lesson notes).

**Frontend** mirrors the layering: pages are thin (layout only), hooks own state and talk to the API, and components are presentational and driven by props. A component lives in a feature folder only if exactly one page uses it. The UI is right-to-left throughout, with logical Tailwind utilities (`ms-`, `me-`, `start-`, `end-`) instead of left/right.

### Concurrency and data integrity

- Two people booking the same slot at once is resolved by a Postgres advisory lock, scoped to the transaction and keyed by date, so the database serializes the conflicting writes.
- `@Version` optimistic locking on lessons and payments returns a clean 409 instead of silently overwriting a concurrent edit.
- Lessons and payments are soft-deleted (a status flag) to keep history for statistics and debt; materials are hard-deleted because there is nothing to retain, and the UI asks first.
- Debt is computed, never stored: the sum of completed lessons' booked prices minus the sum of payments. Negative means the student is in credit.

### API overview

About 55 endpoints, grouped by area. Teacher endpoints require the `TEACHER` role; student endpoints are limited to the caller's own data.

| Area | Examples |
| --- | --- |
| Auth | login, forgot / reset password |
| Students (teacher) | list, create, edit, activate / deactivate, change a student's login email or password; the teacher's own password |
| Schedule | weekly rules, overrides, free slots for a student |
| Lessons | book, edit, cancel, complete, edit price, notes |
| Payments | record, edit, cancel, per-student debts, payment details |
| Materials | add link / note / file, list, download, delete |
| Statistics | revenue, hours, per-subject, top students |

## Testing and CI/CD

- **Over 130 tests in 15 classes**: service-level unit tests (lessons, payments, availability, rules, overrides, statistics, validation, password reset), security API tests, the login rate limiter, and a booking **concurrency test against real PostgreSQL**.
- **CI** (GitHub Actions, on every push to `main` and every pull request): the backend runs `./mvnw verify` against a throwaway PostgreSQL 16 service; the frontend runs `oxlint` and a full TypeScript build.
- **CD**: when CI passes on `main`, a workflow tells the production server to pull and rebuild the containers, through AWS SSM, so the pipeline needs no SSH access to the machine.

Run the backend tests locally with `./mvnw test` (they need the database values from `.env`).

## Running it locally

**With Docker (recommended)** — starts PostgreSQL, the backend and the frontend with one command:

```bash
cp .env.example .env      # fill in the values marked "required"
docker compose up --build
```

Then open `http://localhost:8400` (change the port with `WEB_PORT` in `.env`). The database lives in a Docker volume, so data survives restarts; `docker compose down -v` deletes it.

**Without Docker**

```bash
# backend: needs a PostgreSQL database matching spring.datasource.url
# in src/main/resources/application.properties, plus the values from .env
./mvnw spring-boot:run

# frontend
cd frontend
npm install
npm run dev               # http://localhost:5173, calling the backend at http://localhost:8080
```

Tables are created and updated automatically on startup (`ddl-auto=update`); a teacher account is seeded from the `.env` values on first run. Log in with it, create a student, and you have both sides of the app.

**Demo data** — to see the app full instead of empty, run [`docs/demo-data.sql`](docs/demo-data.sql) in any PostgreSQL client (for example pgAdmin) against a *local* database. It replaces students, lessons, payments, materials and subjects with a realistic set (eight students, about forty lessons, debts and a credit, notes and links) and keeps the teacher account. All demo students log in with the password `Demo1234`. Never run it against a database with real data. The screenshots above were taken from it.

## Deployment

The production site runs on a single AWS EC2 instance (Ubuntu, `t3.small`) with Docker Compose:

```
browser --HTTPS--> Caddy (80/443, automatic Let's Encrypt certificates)
                     |
                     v
                   nginx (frontend container: serves the React build, forwards /api/ to the backend)
                     |
                     v
                   Spring Boot backend  -->  PostgreSQL (data volume)
```

- **Only ports 80 and 443 are open to the internet.** The backend and the database are reachable only inside the Docker network; SSH is restricted to a single IP and uses a key pair.
- **One entry point.** nginx forwards `/api/` to the backend, so the browser talks to one origin: no CORS setup and no backend port exposed.
- **Multi-stage Docker builds** keep the images small: the build stage has the JDK / Node toolchain, the final image has only the JRE + the jar (backend) or nginx + static files (frontend).
- **Compose files:** `docker-compose.yml` is the base, `docker-compose.override.yml` loads automatically for local development (exposes the site on `WEB_PORT`), and `docker-compose.prod.yml` adds Caddy on the server (selected with `COMPOSE_FILE`).
- **Secrets** (`.env`) live only on the machine, outside git and outside the images, and are passed to the containers as environment variables at runtime. On the server they are generated with `openssl` and the file is `chmod 600`.
- **Resilience:** containers use `restart: unless-stopped`, and the full stack was verified to come back on its own after a server reboot.
- **Backups:** a nightly cron job runs `pg_dump`, keeps 14 days locally and copies each dump to a private, encrypted S3 bucket. The server writes to S3 through an IAM role limited to that bucket (no access keys on the machine). A restore was tested into a scratch database.
- **Cost alerts:** AWS Budgets send an email when real spend appears or when usage jumps.

Updates go out automatically after CI passes on `main`; by hand it is `git pull` and `docker compose up -d --build` on the server.

### Configuration

Configuration comes only from environment variables (see `.env.example`):

| Where | Variable | Purpose |
| --- | --- | --- |
| Backend | `DB_USERNAME`, `DB_PASSWORD` | Postgres credentials (Compose also uses them to create the database) |
| Backend | `DB_URL` | JDBC url; Compose sets it to the `postgres` service |
| Backend | `JWT_SECRET` | signs login tokens |
| Backend | `TEACHER_SEED_EMAIL`, `TEACHER_SEED_PASSWORD` | the teacher account created on first start |
| Backend | `CORS_ALLOWED_ORIGINS` | the frontend's address |
| Backend | `MAIL_USERNAME`, `MAIL_PASSWORD` | Gmail SMTP for lesson reminders and password resets |
| Backend | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | optional: send email over HTTPS where SMTP is blocked |
| Compose | `WEB_PORT` | local port for the site (default 8400) |
| Server only | `DOMAIN`, `COMPOSE_FILE` | domain Caddy serves, and which Compose files to load |
| Frontend | `VITE_API_URL` | the backend's address at build time (`/api` with the proxy) |
| Frontend | `VITE_CONTACT_PHONE` | optional contact line on the login screen; hidden when unset |

## Project structure

```
.
├── src/main/java/.../tutormanagementsystem
│   ├── controller/   REST endpoints, one per domain
│   ├── service/      business rules (booking, lessons, payments, statistics, ...)
│   ├── repository/   Spring Data JPA
│   ├── model/        JPA entities and enums
│   ├── dto/          request / response records
│   ├── security/     JWT, request filter, login rate limiter
│   ├── jms/          reminder scheduler and listener
│   ├── exception/    one class per domain error, mapped to HTTP in one place
│   └── config/       security chain, CORS, teacher seeding
├── src/test/java     unit, security and concurrency tests
├── frontend/src
│   ├── pages/        thin screens (teacher and student)
│   ├── hooks/        state and API calls
│   ├── components/   presentational pieces, grouped by feature
│   └── utils/        dates, money, validation helpers
├── Dockerfile, docker-compose*.yml, Caddyfile
└── .github/workflows/   CI and deploy
```

## Ideas for next

Add-to-calendar (`.ics`) for students, rescheduling a lesson without cancelling it, a "seen by student" mark on materials, and a lesson feedback link.
