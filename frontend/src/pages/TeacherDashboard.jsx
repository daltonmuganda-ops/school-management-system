
import React, { useEffect, useState } from "react";

const API_URL = "http://localhost:8000/api";
const SERVER_URL = "http://localhost:8000";

// Get CSRF token for Django session authentication
function getCookie(name) {
    const cookies = document.cookie ? document.cookie.split(";") : [];

    for (let cookie of cookies) {
        cookie = cookie.trim();

        if (cookie.startsWith(name + "=")) {
            return decodeURIComponent(cookie.substring(name.length + 1));
        }
    }

    return "";
}

// Safely read API responses
async function readResponse(response) {
    const text = await response.text();

    let data = {};

    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(
            data.error ||
            data.detail ||
            data.message ||
            "The request failed."
        );
    }

    return data;
}

// Convert uploaded file URLs into browser-accessible URLs
function getFileUrl(file) {
    if (!file) return "";

    if (file.startsWith("http://") || file.startsWith("https://")) {
        return file;
    }

    return `${SERVER_URL}${file.startsWith("/") ? "" : "/"}${file}`;
}


// =====================================================
// ANSWER MARKING COMPONENT
// =====================================================

function AnswerMarkingCard({ answer, onSaved }) {
    const [marks, setMarks] = useState(
        answer.marks_awarded ?? ""
    );

    const [comment, setComment] = useState(
        answer.teacher_comment || ""
    );

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const questionMarks = Number(answer.question_marks || 0);

    const isMultipleChoice =
        answer.selected_option !== null &&
        answer.selected_option !== undefined;

    const saveMarks = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        const awardedMarks = Number(marks);

        if (marks === "" || !Number.isFinite(awardedMarks)) {
            setError("Please enter the marks awarded.");
            return;
        }

        if (awardedMarks < 0 || awardedMarks > questionMarks) {
            setError(
                `Marks must be between 0 and ${questionMarks}.`
            );
            return;
        }

        try {
            setSaving(true);

            const response = await fetch(
                `${API_URL}/examinations/answers/${answer.answer_id}/mark/`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRFToken": getCookie("csrftoken"),
                    },
                    body: JSON.stringify({
                        marks_awarded: awardedMarks,
                        teacher_comment: comment,
                    }),
                }
            );

            await readResponse(response);

            setSuccess("Marks saved successfully.");

            if (onSaved) {
                onSaved();
            }

        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="stat-card"
            style={{
                padding: "18px",
                marginBottom: "15px",
            }}
        >
            <h4>
                Question {answer.question_id}
            </h4>

            <p>
                <strong>Question:</strong>{" "}
                {answer.question_text}
            </p>

            <p>
                <strong>Question Type:</strong>{" "}
                {answer.question_type || "Not specified"}
            </p>

            <p>
                <strong>Maximum Marks:</strong>{" "}
                {questionMarks}
            </p>

            <div style={{ marginTop: "12px" }}>
                <strong>Student's Answer:</strong>

                {isMultipleChoice ? (
                    <p>
                        {answer.selected_option_text ||
                            "Selected option"}
                    </p>
                ) : (
                    <p style={{ whiteSpace: "pre-wrap" }}>
                        {answer.text_answer ||
                            "No written answer provided."}
                    </p>
                )}

                {answer.drawing_answer && (
                    <p>
                        <a
                            href={getFileUrl(answer.drawing_answer)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            View Student Drawing
                        </a>
                    </p>
                )}

                {answer.answer_file && (
                    <p>
                        <a
                            href={getFileUrl(answer.answer_file)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            View / Download Student Attachment
                        </a>
                    </p>
                )}
            </div>

            {isMultipleChoice ? (
                <div style={{ marginTop: "15px" }}>
                    <p>
                        <strong>Automatically Awarded Marks:</strong>{" "}
                        {answer.marks_awarded ?? 0} / {questionMarks}
                    </p>

                    <p>
                        <strong>Status:</strong>{" "}
                        {answer.is_marked
                            ? "Automatically marked"
                            : "Not marked"}
                    </p>
                </div>
            ) : (
                <form onSubmit={saveMarks}>
                    <hr />

                    <h4>Teacher Marking</h4>

                    <div style={{ marginBottom: "12px" }}>
                        <label>
                            <strong>Marks Awarded</strong>
                        </label>

                        <input
                            type="number"
                            min="0"
                            max={questionMarks}
                            step="0.01"
                            value={marks}
                            onChange={(e) => setMarks(e.target.value)}
                            required
                            style={{
                                display: "block",
                                width: "100%",
                                padding: "10px",
                                marginTop: "6px",
                            }}
                        />

                        <small>
                            Maximum allowed: {questionMarks} marks
                        </small>
                    </div>

                    <div style={{ marginBottom: "12px" }}>
                        <label>
                            <strong>Teacher Comment</strong>
                        </label>

                        <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            rows="3"
                            placeholder="Enter feedback for the student..."
                            style={{
                                display: "block",
                                width: "100%",
                                padding: "10px",
                                marginTop: "6px",
                            }}
                        />
                    </div>

                    {error && (
                        <p className="error-message" role="alert">
                            {error}
                        </p>
                    )}

                    {success && (
                        <p style={{ color: "green" }}>
                            {success}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={saving}
                    >
                        {saving
                            ? "Saving..."
                            : answer.is_marked
                                ? "Update Marks"
                                : "Save Marks"}
                    </button>
                </form>
            )}

            {isMultipleChoice && answer.teacher_comment && (
                <p>
                    <strong>Comment:</strong>{" "}
                    {answer.teacher_comment}
                </p>
            )}
        </div>
    );
}


// =====================================================
// TEACHER DASHBOARD
// =====================================================

function TeacherDashboard({ user, activePage }) {

    const [profile, setProfile] = useState(null);
    const [profileLoading, setProfileLoading] = useState(true);
    const [profileError, setProfileError] = useState("");

    const [examinations, setExaminations] = useState([]);
    const [examLoading, setExamLoading] = useState(false);
    const [examError, setExamError] = useState("");

    // Submission states
    const [selectedExam, setSelectedExam] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [submissionLoading, setSubmissionLoading] = useState(false);
    const [submissionError, setSubmissionError] = useState("");

    // Selected student attempt
    const [selectedAttempt, setSelectedAttempt] = useState(null);

    // Refresh submissions after marking
    const [refreshCount, setRefreshCount] = useState(0);
    const [results, setResults] = useState([]);
    const [resultsLoading, setResultsLoading] = useState(false);
    const [resultsError, setResultsError] = useState("");

    // =====================================================
    // LOAD TEACHER PROFILE
    // =====================================================

    useEffect(() => {

        let cancelled = false;

        async function loadTeacherProfile() {
            try {
                setProfileLoading(true);
                setProfileError("");

                const response = await fetch(
                    `${API_URL}/my-profile/`,
                    { credentials: "include" }
                );

                const data = await readResponse(response);

                if (!cancelled) {
                    setProfile(data);
                }

            } catch (err) {
                if (!cancelled) {
                    setProfileError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setProfileLoading(false);
                }
            }
        }

        loadTeacherProfile();

        return () => {
            cancelled = true;
        };

    }, []);


    // =====================================================
    // LOAD ASSIGNED EXAMINATIONS
    // =====================================================

    useEffect(() => {

        if (activePage !== "examinations") return;

        let cancelled = false;

        async function loadTeacherExaminations() {
            try {
                setExamLoading(true);
                setExamError("");

                const response = await fetch(
                    `${API_URL}/examinations/teacher/examinations/`,
                    { credentials: "include" }
                );

                const data = await readResponse(response);

                if (!cancelled) {
                    setExaminations(
                        Array.isArray(data)
                            ? data
                            : data.results || data.examinations || []
                    );
                }

            } catch (err) {
                if (!cancelled) {
                    setExamError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setExamLoading(false);
                }
            }
        }

        loadTeacherExaminations();

        return () => {
            cancelled = true;
        };

    }, [activePage]);


    // =====================================================
    // LOAD STUDENT SUBMISSIONS
    // =====================================================

    useEffect(() => {

        if (!selectedExam) return;

        let cancelled = false;

        async function loadSubmissions() {
            try {
                setSubmissionLoading(true);
                setSubmissionError("");

                const response = await fetch(
                    `${API_URL}/examinations/teacher/examinations/${selectedExam.exam_subject_id}/submissions/`,
                    { credentials: "include" }
                );

                const data = await readResponse(response);

                if (!cancelled) {
                    const attempts = Array.isArray(data)
                        ? data
                        : data.submissions || data.results || [];

                    setSubmissions(attempts);

                    // Refresh the selected student's latest answers
                    if (selectedAttempt) {
                        const updatedAttempt = attempts.find(
                            (item) =>
                                item.attempt_id === selectedAttempt.attempt_id
                        );

                        if (updatedAttempt) {
                            setSelectedAttempt(updatedAttempt);
                        }
                    }
                }

            } catch (err) {
                if (!cancelled) {
                    setSubmissionError(err.message);
                }
            } finally {
                if (!cancelled) {
                    setSubmissionLoading(false);
                }
            }
        }

        loadSubmissions();

        return () => {
            cancelled = true;
        };

    }, [selectedExam, refreshCount]);

    useEffect(() => {
        if (activePage !== "results") return;

        let cancelled = false;

        const fetchResults = async () => {
            setResultsLoading(true);
            setResultsError("");

            try {
                const response = await fetch(
                    `${API_URL}/examinations/results/`,
                    {
                        method: "GET",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json",
                        },
                    }
                );

                const data = await readResponse(response);

                if (!cancelled) {
                    setResults(
                        Array.isArray(data)
                            ? data
                            : data.results || []
                    );
                }
            } catch (error) {
                if (!cancelled) {
                    setResultsError(
                        error.message || "Failed to load examination results."
                    );
                }
            } finally {
                if (!cancelled) {
                    setResultsLoading(false);
                }
            }
        };

        fetchResults();

        return () => {
            cancelled = true;
        };
    }, [activePage]);


    // =====================================================
    // LOADING AND ERROR STATES
    // =====================================================

    if (profileLoading) {
        return (
            <div className="dashboard-content">
                <p>Loading teacher dashboard...</p>
            </div>
        );
    }

    if (profileError) {
        return (
            <div className="dashboard-content">
                <p className="error-message">{profileError}</p>
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="dashboard-content">
                <p>Teacher profile not found.</p>
            </div>
        );
    }


    const teacherName =
        `${profile.first_name || ""} ${profile.last_name || ""}`.trim()
        || user?.username
        || "Teacher";


    // =====================================================
    // OPEN EXAMINATION SUBMISSIONS
    // =====================================================

    function openSubmissions(exam) {
        setSelectedExam(exam);
        setSelectedAttempt(null);
        setSubmissions([]);
        setSubmissionError("");
    }

    function closeSubmissions() {
        setSelectedExam(null);
        setSelectedAttempt(null);
        setSubmissions([]);
        setSubmissionError("");
    }


    // =====================================================
    // MAIN DASHBOARD
    // =====================================================

    return (

        <div className="dashboard-content">

            {/* TEACHER DASHBOARD */}

            {activePage === "dashboard" && (
                <>
                    <h2>Teacher Dashboard</h2>

                    <p>Welcome, {teacherName}!</p>

                    <div className="stats-container">

                        <div className="stat-card">
                            <h3>Registration Number</h3>
                            <h1>{profile.teacher_reg || "Not available"}</h1>
                        </div>

                        <div className="stat-card">
                            <h3>My Class</h3>
                            <h1>{profile.classroom || "Not assigned"}</h1>
                        </div>

                        <div className="stat-card">
                            <h3>Subjects</h3>
                            <h1>{profile.subjects?.length || 0}</h1>
                        </div>

                    </div>
                </>
            )}


            {/* TEACHER PROFILE */}

            {activePage === "profile" && (
                <>
                    <h2>My Profile</h2>

                    <p>Name: {teacherName}</p>
                    <p>Registration: {profile.teacher_reg}</p>
                    <p>Position: {profile.position}</p>
                    <p>Phone: {profile.phone || "Not provided"}</p>
                    <p>Address: {profile.address || "Not provided"}</p>
                </>
            )}


            {/* TEACHER CLASSES */}

            {activePage === "classes" && (
                <>
                    <h2>My Classes</h2>

                    {profile.classroom ? (
                        <p>Class assigned to me: {profile.classroom}</p>
                    ) : (
                        <p>You have not been assigned a class yet.</p>
                    )}
                </>
            )}


            {/* TEACHER SUBJECTS */}

            {activePage === "subjects" && (
                <>
                    <h2>My Subjects</h2>

                    <h3>Subjects I Teach</h3>

                    {profile.subjects?.length > 0 ? (
                        <ul>
                            {profile.subjects.map((subject, index) => (
                                <li key={index}>{subject}</li>
                            ))}
                        </ul>
                    ) : (
                        <p>No subjects assigned yet.</p>
                    )}

                    <h3>Subjects I Lead</h3>

                    {profile.led_subjects?.length > 0 ? (
                        <ul>
                            {profile.led_subjects.map((subject, index) => (
                                <li key={index}>{subject}</li>
                            ))}
                        </ul>
                    ) : (
                        <p>No leadership assignments yet.</p>
                    )}
                </>
            )}


            {/* =================================================
                TEACHER EXAMINATIONS
            ================================================= */}

            {activePage === "examinations" && (

                <section>

                    <h2>My Assigned Examinations</h2>

                    <p>
                        View examinations, student submissions and mark
                        students' answers.
                    </p>

                    {examError && (
                        <p className="error-message" role="alert">
                            {examError}
                        </p>
                    )}

                    {examLoading ? (
                        <p>Loading your assigned examinations...</p>
                    ) : examinations.length === 0 ? (

                        <div className="stat-card">
                            <h3>No Examinations Found</h3>

                            <p>
                                No examinations have been assigned to
                                your teaching subjects yet.
                            </p>

                            <p>
                                Check with the administrator that your
                                teaching subjects have been assigned
                                correctly.
                            </p>
                        </div>

                    ) : (

                        <>
                            <p>
                                Total Assigned Examinations:{" "}
                                <strong>{examinations.length}</strong>
                            </p>

                            {examinations.map((exam) => (

                                <div
                                    className="stat-card"
                                    key={exam.exam_subject_id}
                                    style={{
                                        padding: "18px",
                                        marginBottom: "15px",
                                    }}
                                >

                                    <h3>{exam.examination_name}</h3>

                                    <p>
                                        <strong>Subject:</strong>{" "}
                                        {exam.subject_name}
                                    </p>

                                    <p>
                                        <strong>Start Date:</strong>{" "}
                                        {exam.start_date || "Not available"}
                                    </p>

                                    <p>
                                        <strong>End Date:</strong>{" "}
                                        {exam.end_date || "Not available"}
                                    </p>

                                    <p>
                                        <strong>Duration:</strong>{" "}
                                        {exam.duration_minutes} minutes
                                    </p>

                                    <p>
                                        <strong>Questions:</strong>{" "}
                                        {exam.question_count}
                                    </p>

                                    <p>
                                        <strong>Publication Status:</strong>{" "}
                                        {exam.is_published
                                            ? "Published"
                                            : "Not Published"}
                                    </p>

                                    {exam.instructions && (
                                        <div>
                                            <strong>Instructions:</strong>
                                            <p>{exam.instructions}</p>
                                        </div>
                                    )}

                                    {exam.paper_url ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                window.open(
                                                    `${API_URL}/examinations/teacher/examinations/${exam.exam_subject_id}/paper/`,
                                                    "_blank"
                                                )
                                            }
                                        >
                                            View Examination Paper
                                        </button>
                                    ) : (
                                        <p>
                                            No examination paper has been uploaded.
                                        </p>
                                    )}

                                    <div style={{ marginTop: "15px" }}>
                                        <button
                                            type="button"
                                            onClick={() => openSubmissions(exam)}
                                        >
                                            View Student Submissions / Mark
                                        </button>
                                    </div>

                                </div>

                            ))}
                        </>
                    )}


                    {/* =================================================
                        STUDENT SUBMISSIONS
                    ================================================= */}

                    {selectedExam && (

                        <section
                            className="stat-card"
                            style={{
                                padding: "20px",
                                marginTop: "25px",
                            }}
                        >

                            <button
                                type="button"
                                onClick={closeSubmissions}
                            >
                                Back to Examinations
                            </button>

                            <h2>
                                Student Submissions
                            </h2>

                            <h3>
                                {selectedExam.examination_name}
                            </h3>

                            <p>
                                Subject: {selectedExam.subject_name}
                            </p>

                            {submissionError && (
                                <p
                                    className="error-message"
                                    role="alert"
                                >
                                    {submissionError}
                                </p>
                            )}

                            {submissionLoading ? (
                                <p>Loading student submissions...</p>
                            ) : submissions.length === 0 ? (

                                <p>
                                    No students have submitted this examination yet.
                                </p>

                            ) : (

                                <>

                                    <p>
                                        Total Submitted Attempts:{" "}
                                        <strong>{submissions.length}</strong>
                                    </p>

                                    {submissions.map((attempt) => (

                                        <div
                                            className="stat-card"
                                            key={attempt.attempt_id}
                                            style={{
                                                padding: "15px",
                                                marginBottom: "15px",
                                            }}
                                        >

                                            <h3>
                                                {attempt.student_name ||
                                                    `Student ${attempt.student_id}`}
                                            </h3>

                                            <p>
                                                <strong>Student ID:</strong>{" "}
                                                {attempt.student_id}
                                            </p>

                                            <p>
                                                <strong>Submitted:</strong>{" "}
                                                {attempt.submitted_at || "Not available"}
                                            </p>

                                            <p>
                                                <strong>Questions:</strong>{" "}
                                                {attempt.total_questions ?? attempt.answers?.length ?? 0}
                                            </p>

                                            <p>
                                                <strong>Marked Questions:</strong>{" "}
                                                {attempt.marked_questions ?? 0}
                                            </p>

                                            <p>
                                                <strong>Marks Awarded:</strong>{" "}
                                                {attempt.total_marks_awarded ?? 0}
                                            </p>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSelectedAttempt(attempt)
                                                }
                                            >
                                                View Answers and Mark
                                            </button>

                                        </div>

                                    ))}

                                </>
                            )}


                            {/* =================================================
                                INDIVIDUAL STUDENT ANSWERS
                            ================================================= */}

                            {selectedAttempt && (

                                <section
                                    style={{
                                        marginTop: "25px",
                                        padding: "15px",
                                    }}
                                >

                                    <button
                                        type="button"
                                        onClick={() => setSelectedAttempt(null)}
                                    >
                                        Back to Student Submissions
                                    </button>

                                    <h2>
                                        Mark Student Examination
                                    </h2>

                                    <h3>
                                        {selectedAttempt.student_name ||
                                            `Student ${selectedAttempt.student_id}`}
                                    </h3>

                                    <p>
                                        <strong>Total Questions:</strong>{" "}
                                        {selectedAttempt.total_questions ??
                                            selectedAttempt.answers?.length ?? 0}
                                    </p>

                                    <p>
                                        <strong>Marked Questions:</strong>{" "}
                                        {selectedAttempt.marked_questions ?? 0}
                                    </p>

                                    <p>
                                        <strong>Marks Awarded:</strong>{" "}
                                        {selectedAttempt.total_marks_awarded ?? 0}
                                    </p>

                                    {!selectedAttempt.answers?.length ? (

                                        <p>
                                            No answers were returned for this student.
                                        </p>

                                    ) : (

                                        selectedAttempt.answers.map((answer) => (

                                            <AnswerMarkingCard
                                                key={answer.answer_id}
                                                answer={answer}
                                                onSaved={() =>
                                                    setRefreshCount((count) => count + 1)
                                                }
                                            />

                                        ))

                                    )}

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setRefreshCount((count) => count + 1)
                                        }
                                    >
                                        Refresh Marking Results
                                    </button>

                                </section>

                            )}

                        </section>

                    )}

                </section>

            )}


            {/* RESULTS */}

            {activePage === "results" && (
                <div className="results-management">
                    <h2>Results Management</h2>

                    <p>
                        View examination results for students in your
                        assigned subjects.
                    </p>

                    {resultsLoading && (
                        <p>Loading examination results...</p>
                    )}

                    {resultsError && (
                        <p className="error-message">
                            {resultsError}
                        </p>
                    )}

                    {!resultsLoading && !resultsError && (
                        <>
                            {results.length === 0 ? (
                                <p>
                                    No examination results are available
                                    for your assigned subjects yet.
                                </p>
                            ) : (
                                <div className="table-responsive">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Student</th>
                                                <th>Examination</th>
                                                <th>Subject</th>
                                                <th>Marks</th>
                                                <th>Grade</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {results.map((result) => (
                                                <tr key={result.id}>
                                                    <td>
                                                        {result.student_name}
                                                    </td>

                                                    <td>
                                                        {result.exam_name}
                                                    </td>

                                                    <td>
                                                        {result.subject_name}
                                                    </td>

                                                    <td>
                                                        {result.marks}
                                                    </td>

                                                    <td>
                                                        {result.grade}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}


            {/* REPORTS */}

            {activePage === "reports" && (
                <>
                    <h2>Reports</h2>

                    <p>
                        View reports for your assigned classes and subjects.
                    </p>
                </>
            )}


            {/* NOTIFICATIONS */}

            {activePage === "notifications" && (
                <>
                    <h2>Notifications</h2>

                    <p>Your school notifications will appear here.</p>
                </>
            )}


            {/* SETTINGS */}

            {activePage === "settings" && (
                <>
                    <h2>Settings</h2>

                    <p>Manage your account settings.</p>
                </>
            )}

        </div>
    );
}

export default TeacherDashboard;
