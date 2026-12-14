
import React, { useEffect, useState } from "react";

const STUDENTS_API = "http://localhost:8000/api/students/";
const CLASSROOMS_API = "http://localhost:8000/api/classrooms/";

function StudentDashboard({ user, activePage }) {
    const [student, setStudent] = useState(null);
    const [classroomName, setClassroomName] = useState("Not assigned");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchStudentInformation = async () => {
            if (!user?.id) {
                setLoading(false);
                setError("Student account information is unavailable.");
                return;
            }

            try {
                setLoading(true);
                setError("");

                const [studentsResponse, classroomsResponse] =
                    await Promise.all([
                        fetch(STUDENTS_API, {
                            credentials: "include"
                        }),
                        fetch(CLASSROOMS_API, {
                            credentials: "include"
                        })
                    ]);

                if (!studentsResponse.ok) {
                    throw new Error("Could not load student information.");
                }

                if (!classroomsResponse.ok) {
                    throw new Error("Could not load classroom information.");
                }

                const studentsData = await studentsResponse.json();
                const classroomsData = await classroomsResponse.json();

                const students = Array.isArray(studentsData)
                    ? studentsData
                    : studentsData.results || [];

                const classrooms = Array.isArray(classroomsData)
                    ? classroomsData
                    : classroomsData.results || [];

                // Find the student belonging to the logged-in account
                const currentStudent = students.find(
                    (item) => Number(item.user) === Number(user.id)
                );

                if (!currentStudent) {
                    throw new Error(
                        "No student record is linked to this account."
                    );
                }

                setStudent(currentStudent);

                // Find the classroom name using its ID
                const assignedClassroom = classrooms.find(
                    (classroom) =>
                        Number(classroom.id) ===
                        Number(currentStudent.classroom)
                );

                setClassroomName(
                    assignedClassroom
                        ? assignedClassroom.name
                        : "Not assigned"
                );

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchStudentInformation();
    }, [user?.id]);

    return (
        <div className="dashboard-content">

            {loading ? (
                <p>Loading your student information...</p>
            ) : error ? (
                <p className="error-message">{error}</p>
            ) : (
                <>
                    {activePage === "dashboard" && (
                        <>
                            <h2>Student Dashboard</h2>

                            <p>Welcome, {user?.username}!</p>

                            <div className="stats-container">

                                <div className="stat-card">
                                    <h3>My Class</h3>
                                    <h1>{classroomName}</h1>
                                </div>

                                <div className="stat-card">
                                    <h3>My Subjects</h3>
                                    <h1>0</h1>
                                </div>

                                <div className="stat-card">
                                    <h3>Attendance</h3>
                                    <h1>Not available</h1>
                                </div>

                                <div className="stat-card">
                                    <h3>Fee Balance</h3>
                                    <h1>KSh 0</h1>
                                </div>

                            </div>
                        </>
                    )}

                    {activePage === "profile" && (
                        <>
                            <h2>My Profile</h2>
                            <p>Username: {user?.username}</p>
                            <p>Email: {user?.email}</p>
                            <p>
                                Name: {student.first_name} {student.last_name}
                            </p>
                            <p>
                                Registration Number: {student.student_reg}
                            </p>
                            <p>Class: {classroomName}</p>
                        </>
                    )}

                    {activePage === "classes" && (
                        <>
                            <h2>My Class</h2>
                            <p>Classroom: {classroomName}</p>
                            <p>
                                Student: {student.first_name} {student.last_name}
                            </p>
                        </>
                    )}

                    {activePage === "subjects" && (
                        <>
                            <h2>My Subjects</h2>
                            <p>Your registered subjects will appear here.</p>
                        </>
                    )}

                    {activePage === "examinations" && (
                        <>
                            <h2>Examinations</h2>
                            <p>Your examination timetable will appear here.</p>
                        </>
                    )}

                    {activePage === "results" && (
                        <>
                            <h2>My Results</h2>
                            <p>Your published examination results will appear here.</p>
                        </>
                    )}

                    {activePage === "fees" && (
                        <>
                            <h2>My School Fees</h2>
                            <p>Your fee structure, payments and outstanding balance will appear here.</p>
                        </>
                    )}

                    {activePage === "payments" && (
                        <>
                            <h2>Payment History</h2>
                            <p>Your payment records will appear here.</p>
                        </>
                    )}

                    {activePage === "announcements" && (
                        <>
                            <h2>School Announcements</h2>
                            <p>Announcements from administrators and teachers will appear here.</p>
                        </>
                    )}

                    {activePage === "notifications" && (
                        <>
                            <h2>My Notifications</h2>
                            <p>Your school notifications will appear here.</p>
                        </>
                    )}

                    {activePage === "settings" && (
                        <>
                            <h2>Settings</h2>
                            <p>Manage your account settings here.</p>
                        </>
                    )}
                </>
            )}

        </div>
    );
}

export default StudentDashboard;
