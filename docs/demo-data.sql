-- ============================================================================
-- נתוני דמו ל-omerlessons (להרצה ב-pgAdmin על מסד tutor_db)
--  * מוחק: כל התלמידים, השיעורים, התשלומים, החומרים, המקצועות, לוח הזמנים והזמינות.
--  * נשאר: חשבון המורה (users עם role = TEACHER).
--  * כל תלמידי הדמו מתחברים עם הסיסמה:  Demo1234
--  * התאריכים יחסיים להיום, אז אפשר להריץ שוב בכל זמן ולקבל נתונים "טריים".
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

-- ---------- ניקוי ----------
DELETE FROM materials;
DELETE FROM payments;
DELETE FROM lessons;
DELETE FROM students;
DELETE FROM password_reset_tokens
 WHERE user_id IN (SELECT id FROM users WHERE role = 'STUDENT');
DELETE FROM users WHERE role = 'STUDENT';
DELETE FROM subjects;
DELETE FROM schedule_overrides;
DELETE FROM schedule_rules;

-- ---------- מקצועות ----------
INSERT INTO subjects (name) VALUES ('מתמטיקה'), ('פיזיקה'), ('אנגלית'), ('כימיה');

-- ---------- תלמידים (משתמש + תלמיד) ----------
-- מזהים זמניים בטבלה זמנית כדי לקשר הכל לפי אימייל
CREATE TEMP TABLE demo_students (
    email text PRIMARY KEY, first_name text, last_name text, phone text,
    rate numeric, level text, notes text, active boolean
) ON COMMIT DROP;

INSERT INTO demo_students VALUES
 ('noa.cohen@example.com',    'נועה',  'כהן',     '0501234567', 150, 'כיתה יא׳ - 5 יח׳',  'מתכוננת לבגרות במתמטיקה. מתקשה באינטגרלים.', true),
 ('yoav.levi@example.com',    'יואב',  'לוי',     '0522345678', 140, 'כיתה י׳',            'חכם, צריך עידוד להתמיד בתרגול.', true),
 ('maya.mizrahi@example.com', 'מיה',   'מזרחי',   '0543456789', 130, 'כיתה ט׳',            NULL, true),
 ('daniel.peretz@example.com','דניאל', 'פרץ',     '0584567890', 160, 'כיתה יב׳ - 5 יח׳',  'בגרות בפיזיקה בקיץ. שיעורים כפולים לפני המועד.', true),
 ('tamar.biton@example.com',  'תמר',   'ביטון',   '0505678901', 120, 'כיתה ח׳',            'אנגלית - דגש על הבנת הנקרא.', true),
 ('itay.avraham@example.com', 'איתי',  'אברהם',   '0526789012', 150, 'כיתה יא׳ - 4 יח׳',  NULL, true),
 ('shira.dahan@example.com',  'שירה',  'דהן',     '0547890123', 135, 'כיתה י׳',            'כימיה ומתמטיקה.', true),
 ('omer.katz@example.com',    'עומר',  'כץ',      '0588901234', 140, 'כיתה יב׳',           'סיים השנה. לא פעיל כרגע.', false);

INSERT INTO users (email, password, role, first_name, last_name, phone, created_at)
SELECT email, crypt('Demo1234', gen_salt('bf', 10)), 'STUDENT', first_name, last_name, phone, now() - interval '90 days'
FROM demo_students;

INSERT INTO students (id, hourly_rate, education_level, notes, active)
SELECT u.id, d.rate, d.level, d.notes, d.active
FROM demo_students d JOIN users u ON u.email = d.email;

-- ---------- שיעורים ----------
-- (אימייל, מקצוע, הפרש ימים מהיום, שעת התחלה, משך בשעות, סטטוס)
CREATE TEMP TABLE demo_lessons (
    email text, subject text, day_offset int, start_t time, hours numeric, status text, note text
) ON COMMIT DROP;

INSERT INTO demo_lessons VALUES
 -- נועה: מתמטיקה פעמיים בשבוע
 ('noa.cohen@example.com','מתמטיקה',-42,'16:00',1.5,'COMPLETED','חזרנו על נגזרות'),
 ('noa.cohen@example.com','מתמטיקה',-35,'16:00',1.5,'COMPLETED',NULL),
 ('noa.cohen@example.com','מתמטיקה',-28,'16:00',1.5,'COMPLETED','התחלנו אינטגרלים'),
 ('noa.cohen@example.com','מתמטיקה',-21,'16:00',1.5,'COMPLETED',NULL),
 ('noa.cohen@example.com','מתמטיקה',-14,'16:00',1.5,'CANCELLED','התלמידה חלתה'),
 ('noa.cohen@example.com','מתמטיקה',-7, '16:00',1.5,'COMPLETED','תרגול בגרות 2023'),
 ('noa.cohen@example.com','מתמטיקה', 2, '16:00',1.5,'SCHEDULED',NULL),
 ('noa.cohen@example.com','מתמטיקה', 9, '16:00',1.5,'SCHEDULED',NULL),
 -- יואב
 ('yoav.levi@example.com','מתמטיקה',-40,'17:30',1,'COMPLETED',NULL),
 ('yoav.levi@example.com','מתמטיקה',-26,'17:30',1,'COMPLETED','משוואות ריבועיות'),
 ('yoav.levi@example.com','פיזיקה', -19,'17:30',1,'COMPLETED','קינמטיקה'),
 ('yoav.levi@example.com','פיזיקה', -5, '17:30',1,'COMPLETED',NULL),
 ('yoav.levi@example.com','פיזיקה',  3, '17:30',1,'SCHEDULED',NULL),
 ('yoav.levi@example.com','מתמטיקה', 10,'17:30',1,'SCHEDULED',NULL),
 -- מיה
 ('maya.mizrahi@example.com','מתמטיקה',-30,'15:00',1,'COMPLETED',NULL),
 ('maya.mizrahi@example.com','מתמטיקה',-23,'15:00',1,'COMPLETED',NULL),
 ('maya.mizrahi@example.com','מתמטיקה',-16,'15:00',1,'COMPLETED','גאומטריה'),
 ('maya.mizrahi@example.com','מתמטיקה', -9,'15:00',1,'CANCELLED',NULL),
 ('maya.mizrahi@example.com','מתמטיקה',  1,'15:00',1,'SCHEDULED',NULL),
 -- דניאל: פיזיקה כפולה
 ('daniel.peretz@example.com','פיזיקה',-38,'18:00',2,'COMPLETED','מכניקה - חוקי ניוטון'),
 ('daniel.peretz@example.com','פיזיקה',-31,'18:00',2,'COMPLETED',NULL),
 ('daniel.peretz@example.com','פיזיקה',-24,'18:00',2,'COMPLETED','חשמל'),
 ('daniel.peretz@example.com','פיזיקה',-17,'18:00',2,'COMPLETED',NULL),
 ('daniel.peretz@example.com','פיזיקה',-10,'18:00',2,'COMPLETED','מגנטיות'),
 ('daniel.peretz@example.com','פיזיקה', -3,'18:00',2,'COMPLETED',NULL),
 ('daniel.peretz@example.com','פיזיקה',  4,'18:00',2,'SCHEDULED',NULL),
 ('daniel.peretz@example.com','פיזיקה', 11,'18:00',2,'SCHEDULED',NULL),
 -- תמר
 ('tamar.biton@example.com','אנגלית',-33,'14:30',1,'COMPLETED',NULL),
 ('tamar.biton@example.com','אנגלית',-20,'14:30',1,'COMPLETED','הבנת הנקרא'),
 ('tamar.biton@example.com','אנגלית', -6,'14:30',1,'COMPLETED',NULL),
 ('tamar.biton@example.com','אנגלית',  5,'14:30',1,'SCHEDULED',NULL),
 -- איתי
 ('itay.avraham@example.com','מתמטיקה',-27,'19:00',1,'COMPLETED',NULL),
 ('itay.avraham@example.com','מתמטיקה',-13,'19:00',1,'COMPLETED','טריגונומטריה'),
 ('itay.avraham@example.com','מתמטיקה',  6,'19:00',1,'SCHEDULED',NULL),
 -- שירה
 ('shira.dahan@example.com','כימיה',  -22,'16:30',1,'COMPLETED','מבנה האטום'),
 ('shira.dahan@example.com','כימיה',  -8, '16:30',1,'COMPLETED',NULL),
 ('shira.dahan@example.com','מתמטיקה',-15,'16:30',1,'COMPLETED',NULL),
 ('shira.dahan@example.com','כימיה',   7, '16:30',1,'SCHEDULED',NULL),
 -- עומר (לא פעיל)
 ('omer.katz@example.com','מתמטיקה',-60,'17:00',1,'COMPLETED',NULL),
 ('omer.katz@example.com','מתמטיקה',-53,'17:00',1,'COMPLETED',NULL);

INSERT INTO lessons (student_id, date, start_time, end_time, subject_id, status, price_at_booking, notes, created_at, reminder_sent)
SELECT u.id,
       current_date + l.day_offset,
       l.start_t,
       l.start_t + (l.hours * interval '1 hour'),
       sb.id,
       l.status,
       s.hourly_rate * l.hours,
       l.note,
       now() - interval '60 days',
       l.day_offset < 0
FROM demo_lessons l
JOIN users u     ON u.email = l.email
JOIN students s  ON s.id = u.id
JOIN subjects sb ON sb.name = l.subject;

-- ---------- תשלומים ----------
-- נועה ברזרבה (יתרת זכות 75), עומר ותמר מאוזנים, ויואב/מיה/דניאל/איתי/שירה חייבים (חובות בדף התשלומים)
CREATE TEMP TABLE demo_payments (
    email text, amount numeric, day_offset int, method text, note text
) ON COMMIT DROP;

INSERT INTO demo_payments VALUES
 ('noa.cohen@example.com',     675, -20,'BIT',          'חודש קודם'),
 ('noa.cohen@example.com',     525,  -6,'BIT',          'כולל מקדמה'),
 ('yoav.levi@example.com',     280, -12,'BANK_TRANSFER',NULL),
 ('maya.mizrahi@example.com',  260, -15,'CASH',         NULL),
 ('daniel.peretz@example.com',1280, -25,'BANK_TRANSFER','תשלום על 4 שיעורים'),
 ('daniel.peretz@example.com', 320,  -2,'PAYBOX',       NULL),
 ('tamar.biton@example.com',   360,  -5,'CASH',         NULL),
 ('itay.avraham@example.com',  150, -12,'BIT',          NULL),
 ('shira.dahan@example.com',   270, -14,'CREDIT_CARD',  'חלקי'),
 ('omer.katz@example.com',     280, -50,'CASH',         NULL);

INSERT INTO payments (student_id, amount, payment_date, method, notes, created_at, cancelled)
SELECT u.id, p.amount, current_date + p.day_offset, p.method, p.note, now(), false
FROM demo_payments p JOIN users u ON u.email = p.email;

-- ---------- חומרי לימוד (קישורים והערות, ללא קבצים) ----------
-- חלק מקושרים לשיעור שהושלם של אותו תלמיד
INSERT INTO materials (student_id, lesson_id, title, description, type, url, uploaded_at)
SELECT u.id,
       (SELECT l.id FROM lessons l WHERE l.student_id = u.id AND l.status = 'COMPLETED' ORDER BY l.date DESC LIMIT 1),
       m.title, m.descr, m.type, m.url, now() - (m.days_ago * interval '1 day')
FROM (VALUES
 ('noa.cohen@example.com',     'סיכום אינטגרלים',         'נוסחאות עיקריות ודוגמאות פתורות', 'NOTE', NULL,                                  3),
 ('noa.cohen@example.com',     'שאלון בגרות 035581',       'לתרגול עד השיעור הבא',            'LINK', 'https://www.example.com/bagrut-math',  8),
 ('yoav.levi@example.com',     'תרגילי קינמטיקה',          NULL,                              'LINK', 'https://www.example.com/kinematics',   4),
 ('yoav.levi@example.com',     'הערות מהשיעור האחרון',     'לחזור על חוק ניוטון השני',        'NOTE', NULL,                                  4),
 ('daniel.peretz@example.com', 'דף נוסחאות בפיזיקה',       'לשמור ליד השולחן בבחינה',         'NOTE', NULL,                                  2),
 ('daniel.peretz@example.com', 'סימולציית מעגלי חשמל',     NULL,                              'LINK', 'https://www.example.com/circuits',     9),
 ('tamar.biton@example.com',   'Reading comprehension tips','אסטרטגיות לקריאת קטע',           'NOTE', NULL,                                  6),
 ('shira.dahan@example.com',   'טבלה מחזורית אינטראקטיבית', NULL,                             'LINK', 'https://www.example.com/periodic',     8)
) AS m(email, title, descr, type, url, days_ago)
JOIN users u ON u.email = m.email;

-- ---------- פרטי תשלום של המורה ----------
INSERT INTO payment_details (id, payee_name, bank_name, bank_branch, bank_account, bit_phone, paybox_phone)
VALUES (1, 'עומר טנא', 'בנק הפועלים (12)', '600', '123456', '0501112233', '0501112233')
ON CONFLICT (id) DO UPDATE SET
    payee_name = EXCLUDED.payee_name, bank_name = EXCLUDED.bank_name, bank_branch = EXCLUDED.bank_branch,
    bank_account = EXCLUDED.bank_account, bit_phone = EXCLUDED.bit_phone, paybox_phone = EXCLUDED.paybox_phone;

-- ---------- זמינות שבועית (ימים א׳-ה׳) ----------
INSERT INTO schedule_rules (day_of_week, start_time, end_time) VALUES
 ('SUNDAY',   '14:00', '20:00'),
 ('MONDAY',   '14:00', '20:00'),
 ('TUESDAY',  '14:00', '20:00'),
 ('WEDNESDAY','14:00', '20:00'),
 ('THURSDAY', '14:00', '19:00');

COMMIT;

-- בדיקה מהירה:
-- SELECT u.first_name, count(*) FILTER (WHERE l.status='COMPLETED') AS done FROM users u LEFT JOIN lessons l ON l.student_id=u.id WHERE u.role='STUDENT' GROUP BY 1;
