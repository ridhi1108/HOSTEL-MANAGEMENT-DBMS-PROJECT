-- HostelDB schema (SQLite). Run first, then seed.sql.
PRAGMA foreign_keys = ON;

CREATE TABLE hostels(
  hostel_id INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  type      TEXT CHECK(type IN ('Boys','Girls')),
  warden    TEXT);

CREATE TABLE rooms(
  room_id   INTEGER PRIMARY KEY,
  hostel_id INTEGER NOT NULL REFERENCES hostels(hostel_id),
  room_no   TEXT NOT NULL,
  floor     INTEGER,
  capacity  INTEGER CHECK(capacity BETWEEN 1 AND 6),
  room_type TEXT CHECK(room_type IN ('AC','Non-AC')),
  rent_per_month REAL CHECK(rent_per_month > 0));

CREATE TABLE students(
  student_id INTEGER PRIMARY KEY,
  name   TEXT NOT NULL,
  gender TEXT CHECK(gender IN ('M','F')),
  course TEXT, year INTEGER, city TEXT, joined DATE);

CREATE TABLE allocations(
  alloc_id   INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(student_id),
  room_id    INTEGER NOT NULL REFERENCES rooms(room_id),
  start_date DATE NOT NULL, end_date DATE,
  status TEXT CHECK(status IN ('Active','Vacated')));

CREATE TABLE payments(
  payment_id INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(student_id),
  month TEXT NOT NULL, amount REAL, paid_date DATE, mode TEXT,
  status TEXT CHECK(status IN ('Paid','Late','Pending')));

CREATE TABLE complaints(
  complaint_id INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(student_id),
  category TEXT,
  status TEXT CHECK(status IN ('Open','In Progress','Resolved')),
  raised_date DATE, resolved_date DATE);

CREATE TABLE visitors(
  visitor_id   INTEGER PRIMARY KEY,
  student_id   INTEGER NOT NULL REFERENCES students(student_id),
  visitor_name TEXT NOT NULL,
  relation     TEXT, purpose TEXT,
  check_in     DATETIME NOT NULL,
  check_out    DATETIME,
  CHECK(check_out IS NULL OR check_out >= check_in));

CREATE INDEX idx_rooms_hostel   ON rooms(hostel_id);
CREATE INDEX idx_alloc_room     ON allocations(room_id);
CREATE INDEX idx_alloc_student  ON allocations(student_id);
CREATE INDEX idx_pay_student    ON payments(student_id);
CREATE INDEX idx_visit_student  ON visitors(student_id);
CREATE INDEX idx_visit_checkin  ON visitors(check_in);

CREATE VIEW stay AS
SELECT a.alloc_id, s.student_id, s.name AS student, s.gender, s.course, s.year,
       h.name AS hostel, r.room_id, r.room_no, r.room_type, r.rent_per_month,
       a.start_date, a.status
FROM allocations a
JOIN students s ON s.student_id = a.student_id
JOIN rooms r    ON r.room_id    = a.room_id
JOIN hostels h  ON h.hostel_id  = r.hostel_id;

-- Business rule 1: a room can never exceed its capacity.
CREATE TRIGGER trg_capacity BEFORE INSERT ON allocations
WHEN NEW.status='Active' AND
     (SELECT COUNT(*) FROM allocations WHERE room_id=NEW.room_id AND status='Active')
     >= (SELECT capacity FROM rooms WHERE room_id=NEW.room_id)
BEGIN SELECT RAISE(ABORT,'Room is full'); END;

-- Business rule 2: only active residents can receive visitors.
CREATE TRIGGER trg_visitor_resident BEFORE INSERT ON visitors
WHEN (SELECT COUNT(*) FROM allocations WHERE student_id=NEW.student_id AND status='Active') = 0
BEGIN SELECT RAISE(ABORT,'Student is not an active resident'); END;
