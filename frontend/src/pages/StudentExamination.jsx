
import React, { useCallback, useEffect, useState } from "react";

const API = "http://localhost:8000/api/examinations";

const ENDPOINTS = {
    exams: `${API}/student/examinations/`,
    start: `${API}/start/`,
    save: (id) => `${API}/attempts/${id}/save-answer/`,
    questions: (id) => `${API}/attempts/${id}/questions/`,
    submit: (id) => `${API}/attempts/${id}/submit/`,
    results: (studentId) => `${API}/student/${studentId}/results/`,
};

// Support normal lists and paginated API responses.
const getList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.questions)) return data.questions;
    return [];
};

// Read CSRF cookie.
const getCookie = (name) => {
    const cookies = document.cookie
        ? document.cookie.split(";")
        : [];

    for (const cookie of cookies) {
        const trimmed = cookie.trim();

        if (trimmed.startsWith(`${name}=`)) {
            return decodeURIComponent(
                trimmed.substring(name.length + 1)
            );
        }
    }

    return "";
};

// Format countdown.
const formatTime = (seconds) => {
    const safeSeconds = Math.max(0, Math.floor(seconds));

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const remainingSeconds = safeSeconds % 60;

    return [
        String(hours).padStart(2, "0"),
        String(minutes).padStart(2, "0"),
        String(remainingSeconds).padStart(2, "0"),
    ].join(":");
};

// API request helper.
async function apiRequest(url, options = {}) {
    const method = options.method || "GET";
    const headers = {
        ...options.headers,
    };

    if (!(options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
    }

    if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
        const csrfToken = getCookie("csrftoken");

        if (csrfToken) {
            headers["X-CSRFToken"] = csrfToken;
        }
    }

    const response = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: "include",
    });

    const contentType = response.headers.get("content-type");

    let data;

    if (contentType?.includes("application/json")) {
        data = await response.json();
    } else {
        data = await response.text();
    }

    if (!response.ok) {
        const errorMessage =
            typeof data === "object" && data !== null
                ? data.error ||
                  data.detail ||
                  data.message ||
                  JSON.stringify(data)
                : data;

        throw new Error(
            errorMessage || `Request failed (${response.status})`
        );
    }

    return data;
}


function StudentExamination({ user }) {
    console.log("Logged-in user:", user);
    console.log("Student User ID:", user?.id);
    // Examination list.
    const [examinations, setExaminations] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    // Selected examination and attempt.
    const [selectedExam, setSelectedExam] = useState(null);
    const [attemptId, setAttemptId] = useState(null);

    // Questions and answers.
    const [questions, setQuestions] = useState([]);
    const [answers, setAnswers] = useState({});

    // Examination timer.
    const [deadline, setDeadline] = useState(null);
    const [remainingTime, setRemainingTime] = useState(0);

    // Saving and submission states.
    const [saving, setSaving] = useState({});
    const [startingExamId, setStartingExamId] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    // Student results.
    const [results, setResults] = useState([]);
    const [resultsLoading, setResultsLoading] = useState(false);
    const [resultsError, setResultsError] = useState("");
    const [activeSection, setActiveSection] = useState("examinations");


    // =====================================================
    // LOAD AVAILABLE EXAMINATIONS
    // =====================================================

    const loadExaminations = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest(ENDPOINTS.exams);

            setExaminations(getList(data));

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);


    useEffect(() => {
        loadExaminations();
    }, [loadExaminations]);

    // =====================================================
// LOAD STUDENT RESULTS
// =====================================================

const loadResults = useCallback(async () => {
    if (!user?.id) {
        setResultsError(
            "Student ID is missing. Please log in again."
        );
        return;
    }

    try {
        setResultsLoading(true);
        setResultsError("");

        const data = await apiRequest(
            ENDPOINTS.results(user.id)
        );

        setResults(getList(data));

    } catch (err) {
        setResultsError(err.message);
    } finally {
        setResultsLoading(false);
    }
}, [user?.id]);

useEffect(() => {
    if (activeSection === "results") {
        loadResults();
    }
}, [activeSection, loadResults]);


    // =====================================================
    // LOAD QUESTIONS FOR AN EXAMINATION ATTEMPT
    // =====================================================

    const loadAttemptQuestions = async (id) => {

        const data = await apiRequest(
            ENDPOINTS.questions(id)
        );

        // Django returns a direct list of questions.
        const loadedQuestions = getList(data);

        setQuestions(loadedQuestions);

        // Restore answers previously saved by the student.
        const restoredAnswers = {};

        loadedQuestions.forEach((question) => {

            if (question.answer) {

                restoredAnswers[question.id] = {
                    text_answer:
                        question.answer.text_answer || "",

                    selected_option:
                        question.answer.selected_option || "",

                };

            }

        });

        setAnswers(restoredAnswers);
    };


    // =====================================================
    // START OR CONTINUE AN EXAMINATION
    // =====================================================

    const startExamination = async (exam) => {

        const examSubjectId =
            exam.exam_subject_id ?? exam.exam_subject;

        if (!examSubjectId) {
            setError(
                "Examination subject ID is missing. Please refresh the page."
            );
            return;
        }

        try {

            setError("");
            setMessage("Starting examination...");

            setStartingExamId(Number(examSubjectId));

            const data = await apiRequest(ENDPOINTS.start, {
                method: "POST",

                body: JSON.stringify({
                    exam_subject: Number(examSubjectId),
                }),
            });

            const id =
                data.attempt?.id ||
                data.attempt_id ||
                data.id;

            if (!id) {
                throw new Error(
                    "The server did not return an examination attempt ID."
                );
            }

            // Use the original server start time.
            // This also preserves the timer when continuing an attempt.
            const startedAt = new Date(data.started_at);

            const duration = Number(
                data.duration_minutes ||
                exam.duration_minutes ||
                60
            );

            if (Number.isNaN(startedAt.getTime())) {
                throw new Error(
                    "The server did not return a valid examination start time."
                );
            }

            const calculatedDeadline = new Date(
                startedAt.getTime() + duration * 60 * 1000
            );

            setDeadline(calculatedDeadline.toISOString());

            const initialRemainingTime = Math.max(
                0,
                Math.floor(
                    (calculatedDeadline.getTime() - Date.now()) / 1000
                )
            );

            setRemainingTime(initialRemainingTime);

            setSelectedExam(exam);
            setAttemptId(id);

            setQuestions([]);
            setAnswers({});

            // Load the actual examination questions.
            await loadAttemptQuestions(id);

            setMessage("");

        } catch (err) {

            setMessage("");
            setError(err.message);

        } finally {

            setStartingExamId(null);

        }
    };


    // =====================================================
    // UPDATE ANSWERS LOCALLY
    // =====================================================

    const updateAnswer = (questionId, field, value) => {

        setAnswers((previous) => ({
            ...previous,

            [questionId]: {
                ...(previous[questionId] || {}),
                [field]: value,
            },
        }));

    };


    // =====================================================
    // SAVE AN INDIVIDUAL ANSWER
    // =====================================================

    const saveAnswer = async (question) => {

        if (!attemptId) return;

        const questionId = question.id;
        const answer = answers[questionId] || {};

        try {

            setError("");
            setMessage("");

            setSaving((previous) => ({
                ...previous,
                [questionId]: true,
            }));

            const isDrawing =
                question.question_type === "DRAWING";

            const file = isDrawing
                ? answer.drawing_answer
                : answer.answer_file;

            // Save uploaded files using FormData.
            if (file instanceof File) {

                const formData = new FormData();

                formData.append("question", questionId);

                if (isDrawing) {
                    formData.append("drawing_answer", file);
                } else {
                    formData.append("answer_file", file);
                }

                await apiRequest(ENDPOINTS.save(attemptId), {
                    method: "POST",
                    body: formData,
                });

            } else {

                // Save written or multiple-choice answers.
                const payload = {
                    question: questionId,
                };

                if (question.question_type === "MCQ") {

                    payload.selected_option =
                        answer.selected_option || null;

                } else if (question.question_type === "TEXT") {

                    payload.text_answer =
                        answer.text_answer || "";

                }

                await apiRequest(ENDPOINTS.save(attemptId), {
                    method: "POST",
                    body: JSON.stringify(payload),
                });

            }

            setMessage(
                `Question ${question.order} saved successfully.`
            );

        } catch (err) {

            setError(
                `Could not save Question ${question.order}: ${err.message}`
            );

        } finally {

            setSaving((previous) => ({
                ...previous,
                [questionId]: false,
            }));

        }
    };


    // =====================================================
    // EXAMINATION COUNTDOWN TIMER
    // =====================================================

    useEffect(() => {

        if (!deadline || !attemptId) return;

        const updateTimer = () => {

            const seconds = Math.max(
                0,
                Math.floor(
                    (new Date(deadline).getTime() - Date.now()) / 1000
                )
            );

            setRemainingTime(seconds);

        };

        updateTimer();

        const timer = setInterval(updateTimer, 1000);

        return () => clearInterval(timer);

    }, [deadline, attemptId]);


    // =====================================================
    // SUBMIT EXAMINATION
    // =====================================================

    const submitExamination = async () => {

        if (!attemptId) return;

        const confirmed = window.confirm(
            "Are you sure you want to submit your examination? You cannot continue answering after submission."
        );

        if (!confirmed) return;

        try {

            setSubmitting(true);
            setError("");
            setMessage("");

            await apiRequest(ENDPOINTS.submit(attemptId), {
                method: "POST",
                body: JSON.stringify({}),
            });

            setMessage(
                "Your examination has been submitted successfully."
            );

            setSelectedExam(null);
            setAttemptId(null);

            setQuestions([]);
            setAnswers({});

            setDeadline(null);
            setRemainingTime(0);

            // Refresh the examination list.
            await loadExaminations();

        } catch (err) {

            setError(err.message);

        } finally {

            setSubmitting(false);

        }
    };


    // =====================================================
    // RETURN TO EXAMINATION LIST
    // =====================================================

    const goBack = () => {

        const confirmed = window.confirm(
            "Return to My Examinations? Any answers that you have not saved may be lost."
        );

        if (!confirmed) return;

        setSelectedExam(null);
        setAttemptId(null);

        setQuestions([]);
        setAnswers({});

        setDeadline(null);
        setRemainingTime(0);

        setError("");
        setMessage("");

        loadExaminations();
    };


    // =====================================================
    // INITIAL LOADING SCREEN
    // =====================================================

    if (loading && activeSection === "examinations") {

        return (
            <div className="stat-card">
                <p>Loading your examinations...</p>
            </div>
        );

    }


    // =====================================================
    // EXAMINATION QUESTION INTERFACE
    // =====================================================

    if (attemptId && selectedExam) {

        return (

            <div className="student-examination">

                <h2>
                    {selectedExam.examination_name ||
                     selectedExam.examination ||
                     "Examination"}
                </h2>

                <h3>
                    {selectedExam.subject_name ||
                     selectedExam.subject ||
                     "Subject"}
                </h3>


                {/* COUNTDOWN TIMER */}

                <div className="stat-card">

                    <h3>Time Remaining</h3>

                    <h1
                        style={{
                            color:
                                remainingTime <= 300
                                    ? "red"
                                    : "inherit",
                        }}
                    >
                        {formatTime(remainingTime)}
                    </h1>

                    {remainingTime <= 0 && (
                        <p className="error-message">
                            Your examination time has ended.
                            Please submit your examination.
                        </p>
                    )}

                    <p>
                        Do not close or refresh this page while taking
                        your examination.
                    </p>

                </div>


                {/* EXAMINATION INSTRUCTIONS */}

                {selectedExam.instructions && (

                    <div className="stat-card">

                        <h3>Examination Instructions</h3>

                        <p>{selectedExam.instructions}</p>

                    </div>

                )}


                {/* ERROR AND SUCCESS MESSAGES */}

                {error && (
                    <p className="error-message" role="alert">
                        {error}
                    </p>
                )}

                {message && (
                    <p role="status">
                        {message}
                    </p>
                )}


                {/* EXAMINATION QUESTIONS */}

                {questions.length === 0 ? (

                    <div className="stat-card">

                        <p>
                            No questions were returned for this examination.
                        </p>

                    </div>

                ) : (

                    questions.map((question, index) => {

                        const answer = answers[question.id] || {};

                        return (

                            <div
                                className="stat-card"
                                key={question.id}
                            >

                                <h3>
                                    Question {index + 1}
                                </h3>

                                <p>
                                    {question.question_text}
                                </p>

                                <p>
                                    <strong>
                                        Marks: {question.marks ?? "Not assigned"}
                                    </strong>
                                </p>


                                {/* QUESTION IMAGE */}

                                {question.question_image && (

                                    <img
                                        src={question.question_image}
                                        alt="Question illustration"
                                        style={{
                                            maxWidth: "100%",
                                            height: "auto",
                                        }}
                                    />

                                )}


                                {/* MULTIPLE CHOICE QUESTION */}

                                {question.question_type === "MCQ" && (

                                    <div>

                                        {question.options?.map((option) => (

                                            <label
                                                key={option.id}
                                                style={{
                                                    display: "block",
                                                    margin: "12px 0",
                                                }}
                                            >

                                                <input
                                                    type="radio"
                                                    name={`question-${question.id}`}
                                                    value={option.id}
                                                    checked={
                                                        Number(answer.selected_option) ===
                                                        Number(option.id)
                                                    }
                                                    onChange={() =>
                                                        updateAnswer(
                                                            question.id,
                                                            "selected_option",
                                                            option.id
                                                        )
                                                    }
                                                    disabled={remainingTime <= 0}
                                                />

                                                {" "}
                                                {option.option_text}

                                            </label>

                                        ))}

                                    </div>

                                )}


                                {/* WRITTEN QUESTION */}

                                {question.question_type === "TEXT" && (

                                    <textarea
                                        rows="6"
                                        value={answer.text_answer || ""}
                                        onChange={(event) =>
                                            updateAnswer(
                                                question.id,
                                                "text_answer",
                                                event.target.value
                                            )
                                        }
                                        placeholder="Write your answer here..."
                                        disabled={remainingTime <= 0}
                                        style={{
                                            width: "100%",
                                            padding: "10px",
                                        }}
                                    />

                                )}


                                {/* DRAWING QUESTION */}

                                {question.question_type === "DRAWING" && (

                                    <div>

                                        <p>
                                            Upload your drawing or diagram.
                                        </p>

                                        <input
                                            type="file"
                                            accept="image/*,.pdf"
                                            disabled={remainingTime <= 0}
                                            onChange={(event) =>
                                                updateAnswer(
                                                    question.id,
                                                    "drawing_answer",
                                                    event.target.files[0]
                                                )
                                            }
                                        />

                                        {answer.drawing_answer && (

                                            <p>
                                                Selected file:
                                                {" "}
                                                {answer.drawing_answer.name}
                                            </p>

                                        )}

                                    </div>

                                )}


                                {/* FILE ATTACHMENT QUESTION */}

                                {question.question_type === "FILE" && (

                                    <div>

                                        <p>
                                            Upload your practical work or answer file.
                                        </p>

                                        <input
                                            type="file"
                                            disabled={remainingTime <= 0}
                                            onChange={(event) =>
                                                updateAnswer(
                                                    question.id,
                                                    "answer_file",
                                                    event.target.files[0]
                                                )
                                            }
                                        />

                                        {answer.answer_file && (

                                            <p>
                                                Selected file:
                                                {" "}
                                                {answer.answer_file.name}
                                            </p>

                                        )}

                                    </div>

                                )}


                                {/* SAVE ANSWER BUTTON */}

                                <button
                                    type="button"
                                    disabled={
                                        saving[question.id] ||
                                        remainingTime <= 0
                                    }
                                    onClick={() => saveAnswer(question)}
                                >

                                    {saving[question.id]
                                        ? "Saving..."
                                        : "Save Answer"}

                                </button>

                            </div>

                        );

                    })

                )}


                {/* FINISH EXAMINATION */}

                <div className="stat-card">

                    <h3>Finish Examination</h3>

                    <p>
                        Make sure you have saved your answers before submitting.
                    </p>

                    <button
                        type="button"
                        onClick={submitExamination}
                        disabled={submitting}
                    >

                        {submitting
                            ? "Submitting..."
                            : "Submit Examination"}

                    </button>

                </div>


                <button
                    type="button"
                    onClick={goBack}
                    disabled={submitting}
                >
                    Back to My Examinations
                </button>

            </div>

        );

    }


    // =====================================================
    // MY EXAMINATIONS LIST
    // =====================================================

    
return (
    <div className="student-examination">

        {/* STUDENT NAVIGATION */}
        <div className="student-navigation">
            <button
                type="button"
                onClick={() => {
                    setActiveSection("examinations");
                    setError("");
                    setMessage("");
                }}
            >
                My Examinations
            </button>

            <button
                type="button"
                onClick={() => {
                    setActiveSection("results");
                    setResultsError("");
                }}
            >
                My Results
            </button>
        </div>

        {activeSection === "results" ? (

            /* MY RESULTS */
            <div className="student-results">

                <h2>My Examination Results</h2>

                <button
                    type="button"
                    onClick={loadResults}
                    disabled={resultsLoading}
                >
                    {resultsLoading ? "Loading..." : "Refresh Results"}
                </button>

                {resultsError && (
                    <p className="error-message" role="alert">
                        {resultsError}
                    </p>
                )}

                {resultsLoading ? (

                    <p>Loading your examination results...</p>

                ) : results.length === 0 && !resultsError ? (

                    <div className="stat-card">
                        <h3>No Results Available</h3>
                        <p>
                            Your results will appear here after
                            your teacher has marked your answers
                            and the examination results are available.
                        </p>
                    </div>

                ) : (

                    results.map((result) => (

                        <div className="stat-card" key={result.id}>

                            <h3>
                                {result.exam_name || "Examination"}
                            </h3>

                            <p>
                                <strong>Subject:</strong>{" "}
                                {result.subject_name || "Not available"}
                            </p>

                            <p>
                                <strong>Marks:</strong>{" "}
                                {result.marks ?? "Not released"}
                            </p>

                            <p>
                                <strong>Grade:</strong>{" "}
                                {result.grade || "Not released"}
                            </p>

                        </div>

                    ))

                )}

            </div>

        ) : (

            /* MY EXAMINATIONS */
            <div>

                <h2>My Examinations</h2>

                <p>
                    Welcome {user?.username || "Student"}.
                    Select an examination to begin.
                </p>

                {error && (
                    <p className="error-message" role="alert">
                        {error}
                    </p>
                )}

                {message && (
                    <p role="status">{message}</p>
                )}

                {examinations.length === 0 ? (

                    <div className="stat-card">
                        <p>
                            No examinations are currently available.
                        </p>
                    </div>

                ) : (

                    examinations.map((exam, index) => {

                        const examSubjectId =
                            exam.exam_subject_id ?? exam.exam_subject;

                        const status = exam.attempt_status;

                        const isClosed =
                            status === "SUBMITTED" ||
                            status === "EXPIRED";

                        const isStarting =
                            Number(startingExamId) ===
                            Number(examSubjectId);

                        return (

                            <div
                                className="stat-card"
                                key={examSubjectId ?? index}
                            >

                                <h3>
                                    {exam.examination_name ||
                                     exam.examination ||
                                     "Examination"}
                                </h3>

                                <p>
                                    Subject:{" "}
                                    {exam.subject_name ||
                                     exam.subject ||
                                     "Subject not available"}
                                </p>

                                <p>
                                    Duration:{" "}
                                    {exam.duration_minutes || 60} minutes
                                </p>

                                {exam.instructions && (
                                    <p>
                                        Instructions: {exam.instructions}
                                    </p>
                                )}

                                <p>
                                    Status: {status || "Not started"}
                                </p>

                                {isClosed ? (

                                    <p>
                                        This examination attempt is already closed.
                                    </p>

                                ) : (

                                    <button
                                        type="button"
                                        disabled={isStarting}
                                        onClick={() => startExamination(exam)}
                                    >
                                        {isStarting
                                            ? "Opening Examination..."
                                            : status === "IN_PROGRESS"
                                                ? "Continue Examination"
                                                : "Start Examination"}
                                    </button>

                                )}

                            </div>

                        );
                    })

                )}

            </div>

        )}

        </div>
    );
}

export default StudentExamination;
