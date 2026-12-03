-- Named queries used by the API (server.py) and the in-browser demo.
-- Format:  "-- name: <id>" followed by ONE statement. Parameters are :named.

-- name: kpis
SELECT (SELECT COUNT(*) FROM students) AS students,
       (SELECT COUNT(*) FROM allocations WHERE status='Active') AS residents,
       (SELECT SUM(capacity) FROM rooms) AS beds,
       (SELECT IFNULL(SUM(amount),0) FROM payments WHERE status<>'Pending') AS collected,
       (SELECT IFNULL(SUM(amount),0) FROM payments WHERE status='Pending') AS dues,
       (SELECT COUNT(*) FROM complaints WHERE status<>'Resolved') AS open_complaints,
       (SELECT COUNT(*) FROM visitors WHERE check_out IS NULL) AS visitors_inside;

-- name: occupancy
SELECT h.name AS hostel,
       ROUND(100.0*COUNT(a.alloc_id)/(SELECT SUM(capacity) FROM rooms r2 WHERE r2.hostel_id=h.hostel_id),1) AS pct
FROM hostels h JOIN rooms r ON r.hostel_id=h.hostel_id
LEFT JOIN allocations a ON a.room_id=r.room_id AND a.status='Active'
GROUP BY h.hostel_id;

-- name: fees_by_month
SELECT month, SUM(amount) AS collected FROM payments WHERE status<>'Pending' GROUP BY month ORDER BY month;

-- name: complaints_by_category
SELECT category, COUNT(*) AS n FROM complaints GROUP BY category ORDER BY n DESC;

-- name: visitors_by_month
SELECT strftime('%Y-%m',check_in) AS month, COUNT(*) AS n FROM visitors GROUP BY month ORDER BY month;

-- name: defaulters
SELECT st.student, st.hostel, COUNT(*) AS months, SUM(p.amount) AS due
FROM payments p JOIN stay st ON st.student_id=p.student_id AND st.status='Active'
WHERE p.status='Pending' GROUP BY st.student_id ORDER BY due DESC LIMIT 8;

-- name: hostels
SELECT hostel_id, name, type FROM hostels;

-- name: residents
SELECT alloc_id, student, course, year, hostel, room_no, room_type, start_date FROM stay
WHERE status='Active' AND (student LIKE '%'||:q||'%' OR room_no=:q) AND (:hostel='' OR hostel=:hostel)
ORDER BY hostel, room_no, student LIMIT 200;

-- name: resident_options
SELECT student_id, student, hostel, room_no FROM stay WHERE status='Active' ORDER BY student;

-- name: rooms_map
SELECT h.name AS hostel, r.room_id, r.room_no, r.capacity, r.room_type, COUNT(a.alloc_id) AS occupied
FROM rooms r JOIN hostels h ON h.hostel_id=r.hostel_id
LEFT JOIN allocations a ON a.room_id=r.room_id AND a.status='Active'
GROUP BY r.room_id ORDER BY h.hostel_id, r.room_no;

-- name: room_residents
SELECT student, course, year FROM stay WHERE room_id=:id AND status='Active' ORDER BY student;

-- name: add_student
INSERT INTO students(name,gender,course,year,city,joined) VALUES(:name,:gender,:course,:year,:city,date('now'));

-- name: allocate
INSERT INTO allocations(student_id,room_id,start_date,status)
SELECT :sid, r.room_id, date('now'), 'Active' FROM rooms r JOIN hostels h ON h.hostel_id=r.hostel_id
WHERE h.type=:htype AND r.capacity > (SELECT COUNT(*) FROM allocations a WHERE a.room_id=r.room_id AND a.status='Active')
ORDER BY r.room_id LIMIT 1;

-- name: vacate
UPDATE allocations SET status='Vacated', end_date=date('now') WHERE alloc_id=:id AND status='Active';

-- name: payments_list
SELECT p.payment_id, s.name AS student, p.month, p.amount, p.status, p.paid_date, p.mode
FROM payments p JOIN students s ON s.student_id=p.student_id
WHERE (:status='' OR p.status=:status) AND s.name LIKE '%'||:q||'%'
ORDER BY p.month DESC, p.payment_id DESC LIMIT 200;

-- name: pay
UPDATE payments SET status='Paid', paid_date=date('now'), mode=:mode WHERE payment_id=:id AND status='Pending';

-- name: complaints_list
SELECT c.complaint_id, s.name AS student, c.category, c.status, c.raised_date, c.resolved_date
FROM complaints c JOIN students s ON s.student_id=c.student_id
WHERE (:status='' OR c.status=:status)
ORDER BY CASE c.status WHEN 'Open' THEN 0 WHEN 'In Progress' THEN 1 ELSE 2 END, c.raised_date DESC LIMIT 200;

-- name: add_complaint
INSERT INTO complaints(student_id,category,status,raised_date) VALUES(:sid,:category,'Open',date('now'));

-- name: set_complaint
UPDATE complaints SET status=:status, resolved_date=CASE WHEN :status='Resolved' THEN date('now') END WHERE complaint_id=:id;

-- name: visitors_list
SELECT v.visitor_id, v.visitor_name, v.relation, v.purpose, s.name AS student, v.check_in, v.check_out
FROM visitors v JOIN students s ON s.student_id=v.student_id
WHERE (:inside=0 OR v.check_out IS NULL) ORDER BY v.check_in DESC LIMIT 100;

-- name: add_visitor
INSERT INTO visitors(student_id,visitor_name,relation,purpose,check_in)
VALUES(:sid,:vname,:relation,:purpose,datetime('now'));

-- name: checkout
UPDATE visitors SET check_out=datetime('now') WHERE visitor_id=:id AND check_out IS NULL;
