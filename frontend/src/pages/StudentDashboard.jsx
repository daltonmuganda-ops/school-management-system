import StudentExamination from "./StudentExamination";
import React, { useEffect, useState } from "react";

const API = "http://localhost:8000/api";

const ENDPOINTS = {
    students: `${API}/students/`,
    classrooms: `${API}/classrooms/`,
    classSubjects: `${API}/class-subjects/`,
    attendance: `${API}/attendance/`,
    examinations: `${API}/examinations/`,
    results: `${API}/results/`,
    fees: `${API}/student-fees/`,
    payments: `${API}/payments/`,
    notifications: `${API}/notifications/`,
};

const getList = (data) =>
    Array.isArray(data) ? data : data?.results || [];

const money = (amount) =>
    `KSh ${Number(amount || 0).toLocaleString("en-KE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatDate = (date) =>
    date
        ? new Date(`${date}T00:00:00`).toLocaleDateString()
        : "Not available";

function StudentDashboard({ user, activePage }) {
    const [student, setStudent] = useState(null);
    const [classroom, setClassroom] = useState(null);

    const [subjects, setSubjects] = useState([]);
    const [attendance, setAttendance] = useState([]);
    const [examinations, setExaminations] = useState([]);
    const [results, setResults] = useState([]);
    const [fees, setFees] = useState([]);
    const [payments, setPayments] = useState([]);
    const [notifications, setNotifications] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        const loadData = async () => {
            if (!user?.id) {
                setError("Student account information is unavailable.");
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                setError("");

                const entries = await Promise.all(
                    Object.entries(ENDPOINTS).map(async ([key, endpoint]) => {

                        const url = key === "results"
                            ? `${API}/examinations/student/${user.id}/results/`
                            : endpoint;

                        const response = await fetch(url, {
                            credentials: "include",
                        });

                        if (!response.ok) {
                            throw new Error(
                                `${key} request failed (${response.status}).`
                            );
                        }

        return [key, getList(await response.json())];
    })
);
                if (cancelled) return;

                const data = Object.fromEntries(entries);

                const currentStudent = data.students.find(
                    (item) => Number(item.user) === Number(user.id)
                );

                if (!currentStudent) {
                    throw new Error(
                        "No student record is linked to this account."
                    );
                }

                const assignedClassroom = data.classrooms.find(
                    (item) =>
                        Number(item.id) === Number(currentStudent.classroom)
                );

                setStudent(currentStudent);
                setClassroom(assignedClassroom || null);

                setSubjects(
                    data.classSubjects.filter(
                        (item) =>
                            Number(item.classroom) ===
                            Number(currentStudent.classroom)
                    )
                );

                setAttendance(data.attendance);
                setExaminations(
                    data.examinations.filter(
                        (exam) => exam.is_published
                    )
                );
                setResults(data.results);
                setFees(data.fees);
                setPayments(data.payments);
                setNotifications(data.notifications);

            } catch (err) {
                if (!cancelled) {
                    setError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadData();

        return () => {
            cancelled = true;
        };
    }, [user?.id]);

    if (loading) {
        return <div className="dashboard-content">
            <p>Loading your school information...</p>
        </div>;
    }

    if (error) {
        return <div className="dashboard-content">
            <p className="error-message">{error}</p>
        </div>;
    }

    if (!student) return null;

    const studentName =
        `${student.first_name || ""} ${student.last_name || ""}`.trim();

    const classroomName = classroom
        ? `${classroom.form} ${classroom.name}`
        : "Not assigned";

    const present = attendance.filter(
        (item) => item.status === "Present"
    ).length;

    const absent = attendance.filter(
        (item) => item.status === "Absent"
    ).length;

    const late = attendance.filter(
        (item) => item.status === "Late"
    ).length;

    const attendanceRate = attendance.length
        ? ((present / attendance.length) * 100).toFixed(1)
        : "0";

    const totalRequired = fees.reduce(
        (sum, item) => sum + Number(item.amount_required || 0), 0
    );

    const totalPaid = fees.reduce(
        (sum, item) => sum + Number(item.amount_paid || 0), 0
    );

    const totalBalance = fees.reduce(
        (sum, item) => sum + Number(item.balance || 0), 0
    );

    const unread = notifications.filter(
        (item) => !item.is_read
    ).length;

    return (
        <div className="dashboard-content">

            {activePage === "dashboard" && (
                <>
                    <h2>Student Dashboard</h2>
                    <p>Welcome, {studentName || user.username}!</p>

                    <div className="stats-container">
                        <div className="stat-card">
                            <h3>My Class</h3>
                            <h1>{classroomName}</h1>
                        </div>

                        <div className="stat-card">
                            <h3>My Subjects</h3>
                            <h1>{subjects.length}</h1>
                        </div>

                        <div className="stat-card">
                            <h3>Attendance</h3>
                            <h1>{attendanceRate}%</h1>
                        </div>

                        <div className="stat-card">
                            <h3>Fee Balance</h3>
                            <h1>{money(totalBalance)}</h1>
                        </div>
                    </div>

                    <h3>Academic Summary</h3>
                    <p>Published examinations: {examinations.length}</p>
                    <p>Results: {results.length}</p>
                    <p>Present days: {present}</p>
                    <p>Absent days: {absent}</p>
                    <p>Late days: {late}</p>

                    <h3>Fee Summary</h3>
                    <p>Total Required: {money(totalRequired)}</p>
                    <p>Total Paid: {money(totalPaid)}</p>
                    <p>Outstanding Balance: {money(totalBalance)}</p>

                    <h3>Notifications</h3>
                    <p>Unread notifications: {unread}</p>
                </>
            )}

            {activePage === "profile" && (
                <>
                    <h2>My Profile</h2>
                    <p>Username: {user.username}</p>
                    <p>Email: {user.email || "Not provided"}</p>
                    <p>Name: {studentName}</p>
                    <p>Registration Number: {student.student_reg}</p>
                    <p>Date of Birth: {formatDate(student.date_of_birth)}</p>
                    <p>Phone: {student.phone || "Not provided"}</p>
                    <p>Address: {student.address || "Not provided"}</p>
                    <p>Class: {classroomName}</p>
                </>
            )}

            {activePage === "classes" && (
                <>
                    <h2>My Class</h2>
                    <p>Classroom: {classroomName}</p>
                    <p>Form: {classroom?.form || "Not assigned"}</p>
                    <p>Capacity: {classroom?.capacity ?? "Not available"}</p>
                    <p>Student: {studentName}</p>
                </>
            )}

            {activePage === "subjects" && (
                <>
                    <h2>My Subjects</h2>

                    {subjects.length === 0
                        ? <p>No subjects assigned to your class yet.</p>
                        : subjects.map((item) => (
                            <div className="stat-card" key={item.id}>
                                <h3>{item.subject_name}</h3>
                                <p>Code: {item.subject_code}</p>
                                <p>Class: {item.classroom_name}</p>
                            </div>
                        ))}
                </>
            )}

            {activePage === "attendance" && (
                <>
                    <h2>My Attendance</h2>
                    <p>Present: {present}</p>
                    <p>Absent: {absent}</p>
                    <p>Late: {late}</p>
                    <p>Attendance Rate: {attendanceRate}%</p>

                    {attendance.length === 0
                        ? <p>No attendance records available.</p>
                        : attendance.map((item) => (
                            <div className="stat-card" key={item.id}>
                                <p>Date: {formatDate(item.date)}</p>
                                <p>Status: {item.status}</p>
                                <p>Remarks: {item.remarks || "None"}</p>
                            </div>
                        ))}
                </>
            )}

            {activePage === "examinations" && (
                <StudentExamination user={user} />
            )}

            {activePage === "results" && (
                <>
                    <h2>My Examination Results</h2>

                    {results.length === 0
                        ? <p>No published results available.</p>
                        : results.map((item) => (
                            <div className="stat-card" key={item.id}>
                                <h3>{item.examination_name}</h3>
                                <p>Subject: {item.subject_name}</p>
                                <p>Marks: {item.marks}%</p>
                                <p>Grade: {item.grade}</p>
                            </div>
                        ))}
                </>
            )}

            {activePage === "fees" && (
                <>
                    <h2>My School Fees</h2>

                    <div className="stats-container">
                        <div className="stat-card">
                            <h3>Total Required</h3>
                            <h2>{money(totalRequired)}</h2>
                        </div>

                        <div className="stat-card">
                            <h3>Total Paid</h3>
                            <h2>{money(totalPaid)}</h2>
                        </div>

                        <div className="stat-card">
                            <h3>Outstanding Balance</h3>
                            <h2>{money(totalBalance)}</h2>
                        </div>
                    </div>

                    {fees.map((fee) => (
                        <div className="stat-card" key={fee.id}>
                            <h3>Fee Account #{fee.id}</h3>
                            <p>Required: {money(fee.amount_required)}</p>
                            <p>Paid: {money(fee.amount_paid)}</p>
                            <p>Balance: {money(fee.balance)}</p>
                            <p>Status: {fee.payment_status}</p>
                        </div>
                    ))}
                </>
            )}

            {activePage === "payments" && (
                <>
                    <h2>My Payment History</h2>

                    {payments.length === 0
                        ? <p>No payment records available.</p>
                        : payments.map((payment) => (
                            <div className="stat-card" key={payment.id}>
                                <h3>Payment #{payment.id}</h3>
                                <p>Amount: {money(payment.amount)}</p>
                                <p>Date: {formatDate(payment.payment_date)}</p>
                                <p>Method: {payment.payment_method}</p>
                                <p>Reference: {payment.reference_number || "Not provided"}</p>
                                <p>Status: {payment.status}</p>
                            </div>
                        ))}
                </>
            )}

            {activePage === "notifications" && (
                <>
                    <h2>My Notifications</h2>

                    {notifications.length === 0
                        ? <p>You have no notifications.</p>
                        : notifications.map((item) => (
                            <div className="stat-card" key={item.id}>
                                <h3>{item.title}</h3>
                                <p>{item.message}</p>
                                <p>
                                    Date: {item.created_at
                                        ? new Date(item.created_at).toLocaleString()
                                        : "Not available"}
                                </p>
                                <p>Status: {item.is_read ? "Read" : "Unread"}</p>
                            </div>
                        ))}
                </>
            )}

            {activePage === "announcements" && (
                <>
                    <h2>School Announcements</h2>
                    <p>
                        Announcements need a separate Announcement model
                        and API endpoint in your backend.
                    </p>
                </>
            )}

            {activePage === "settings" && (
                <>
                    <h2>Settings</h2>
                    <p>Username: {user.username}</p>
                    <p>Email: {user.email || "Not provided"}</p>
                    <p>Contact your administrator to change account details.</p>
                </>
            )}

        </div>
    );
}

export default StudentDashboard;
