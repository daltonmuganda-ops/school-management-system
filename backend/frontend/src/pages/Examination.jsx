
import React, { useCallback, useEffect, useState } from "react";

const API_BASE = (
    import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

const API = `${API_BASE}/api`;
const EXAMINATIONS_API = `${API}/examinations/`;

function getCookie(name) {
    const cookies = document.cookie ? document.cookie.split(";") : [];

    for (const cookie of cookies) {
        const trimmed = cookie.trim();

        if (trimmed.startsWith(`${name}=`)) {
            return decodeURIComponent(
                trimmed.substring(name.length + 1)
            );
        }
    }

    return "";
}

async function apiRequest(url, options = {}) {
    const method = options.method || "GET";
    const isFormData = options.body instanceof FormData;

    const headers = {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(options.headers || {}),
    };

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

    const text = await response.text();

    let data = null;

    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = text;
    }

    if (!response.ok) {
        throw new Error(
            typeof data === "object"
                ? data?.detail ||
                  data?.message ||
                  JSON.stringify(data)
                : data || `Request failed: ${response.status}`
        );
    }

    return data;
}

function getList(data) {
    if (Array.isArray(data)) {
        return data;
    }

    if (Array.isArray(data?.results)) {
        return data.results;
    }

    return [];
}

function Examination() {
    const [activeTab, setActiveTab] = useState("dashboard");

    const [examinations, setExaminations] = useState([]);
    const [examSubjects, setExamSubjects] = useState([]);
    const [results, setResults] = useState([]);

    const [examForm, setExamForm] = useState({
        name: "",
        academic_year: "",
        term: "",
        start_date: "",
        end_date: "",
        instructions: "",
        paper: null,
    });

    const [subjectForm, setSubjectForm] = useState({
        examination: "",
        subject: "",
    });

    const [resultForm, setResultForm] = useState({
        student: "",
        exam_subject: "",
        marks: "",
    });

    const [studentId, setStudentId] = useState("");
    const [studentResults, setStudentResults] = useState([]);

    const [loading, setLoading] = useState(false);
    const [studentLoading, setStudentLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    // Load examination information
    const loadData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [examData, subjectData, resultData] =
                await Promise.all([
                    apiRequest(EXAMINATIONS_API),
                    apiRequest(`${EXAMINATIONS_API}subjects/`),
                    apiRequest(`${EXAMINATIONS_API}results/`),
                ]);

            setExaminations(getList(examData));
            setExamSubjects(getList(subjectData));
            setResults(getList(resultData));

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Create examination with instructions and uploaded paper
    async function handleExamSubmit(e) {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (examForm.end_date < examForm.start_date) {
            setError("End date cannot be before start date.");
            return;
        }

        try {
            const formData = new FormData();

            formData.append("name", examForm.name);
            formData.append("academic_year", examForm.academic_year);
            formData.append("term", examForm.term);
            formData.append("start_date", examForm.start_date);
            formData.append("end_date", examForm.end_date);
            formData.append("instructions", examForm.instructions);

            if (examForm.paper) {
                formData.append("paper", examForm.paper);
            }

            await apiRequest(EXAMINATIONS_API, {
                method: "POST",
                body: formData,
            });

            setExamForm({
                name: "",
                academic_year: "",
                term: "",
                start_date: "",
                end_date: "",
                instructions: "",
                paper: null,
            });

            const fileInput = document.getElementById("exam-paper");
            if (fileInput) {
                fileInput.value = "";
            }

            setSuccess("Examination created successfully.");

            await loadData();

        } catch (err) {
            setError(err.message);
        }
    }

    // Assign subject to examination
    async function handleSubjectSubmit(e) {
        e.preventDefault();

        setError("");
        setSuccess("");

        try {
            await apiRequest(`${EXAMINATIONS_API}subjects/`, {
                method: "POST",
                body: JSON.stringify({
                    examination: Number(subjectForm.examination),
                    subject: Number(subjectForm.subject),
                }),
            });

            setSubjectForm({
                examination: "",
                subject: "",
            });

            setSuccess("Subject assigned successfully.");

            await loadData();

        } catch (err) {
            setError(err.message);
        }
    }

    // Record student results
    async function handleResultSubmit(e) {
        e.preventDefault();

        setError("");
        setSuccess("");

        const marks = Number(resultForm.marks);

        if (marks < 0 || marks > 100) {
            setError("Marks must be between 0 and 100.");
            return;
        }

        try {
            await apiRequest(`${EXAMINATIONS_API}results/`, {
                method: "POST",
                body: JSON.stringify({
                    student: Number(resultForm.student),
                    exam_subject: Number(resultForm.exam_subject),
                    marks: marks,
                }),
            });

            setResultForm({
                student: "",
                exam_subject: "",
                marks: "",
            });

            setSuccess("Student result recorded successfully.");

            await loadData();

        } catch (err) {
            setError(err.message);
        }
    }

    // Calculate average marks
    const averageMarks = results.length
        ? (
            results.reduce(
                (total, result) =>
                    total + Number(result.marks || 0),
                0
            ) / results.length
        ).toFixed(2)
        : "0.00";

    // Search for an individual student's results
    async function handleStudentSearch(e) {
        e.preventDefault();

        if (!studentId) {
            setError("Enter a student ID.");
            return;
        }

        setError("");
        setStudentResults([]);
        setStudentLoading(true);

        try {
            const data = await apiRequest(
                `${EXAMINATIONS_API}student/${studentId}/results/`
            );

            setStudentResults(getList(data));

        } catch (err) {
            setError(err.message);
        } finally {
            setStudentLoading(false);
        }
    }

    return (
        <div className="examination-page">

            <h1>Examination Management</h1>

            {error && (
                <p role="alert" style={{ color: "red" }}>
                    Error: {error}
                </p>
            )}

            {success && (
                <p style={{ color: "green" }}>
                    {success}
                </p>
            )}

            {loading && (
                <p>Loading examination information...</p>
            )}

            <nav>
                <button onClick={() => setActiveTab("dashboard")}>
                    Dashboard
                </button>

                <button onClick={() => setActiveTab("examinations")}>
                    Examinations
                </button>

                <button onClick={() => setActiveTab("subjects")}>
                    Exam Subjects
                </button>

                <button onClick={() => setActiveTab("results")}>
                    Results
                </button>

                <button onClick={() => setActiveTab("student-results")}>
                    Student Results
                </button>
            </nav>

            {/* DASHBOARD */}
            {activeTab === "dashboard" && (
                <section>
                    <h2>Examination Dashboard</h2>

                    <p>Total Examinations: {examinations.length}</p>
                    <p>Assigned Subjects: {examSubjects.length}</p>
                    <p>Results Recorded: {results.length}</p>
                    <p>Average Marks: {averageMarks}%</p>

                    <button onClick={loadData}>
                        Refresh Data
                    </button>
                </section>
            )}

            {/* EXAMINATIONS */}
            {activeTab === "examinations" && (
                <section>
                    <h2>Create Examination</h2>

                    <form onSubmit={handleExamSubmit}>

                        <label>Examination Name</label>
                        <input
                            type="text"
                            required
                            value={examForm.name}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    name: e.target.value,
                                })
                            }
                        />

                        <label>Academic Year ID</label>
                        <input
                            type="number"
                            required
                            value={examForm.academic_year}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    academic_year: e.target.value,
                                })
                            }
                        />

                        <label>Term ID</label>
                        <input
                            type="number"
                            required
                            value={examForm.term}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    term: e.target.value,
                                })
                            }
                        />

                        <label>Start Date</label>
                        <input
                            type="date"
                            required
                            value={examForm.start_date}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    start_date: e.target.value,
                                })
                            }
                        />

                        <label>End Date</label>
                        <input
                            type="date"
                            required
                            value={examForm.end_date}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    end_date: e.target.value,
                                })
                            }
                        />

                        <label>Examination Instructions</label>
                        <textarea
                            rows="5"
                            placeholder="Enter examination instructions..."
                            value={examForm.instructions}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    instructions: e.target.value,
                                })
                            }
                        />

                        <label>Upload Examination Paper (PDF or Word)</label>
                        <input
                            id="exam-paper"
                            type="file"
                            accept=".pdf,.doc,.docx"
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    paper: e.target.files[0] || null,
                                })
                            }
                        />

                        {examForm.paper && (
                            <p>Selected file: {examForm.paper.name}</p>
                        )}

                        <button type="submit">
                            Create Examination
                        </button>

                    </form>

                    <h2>Examination List</h2>

                    {examinations.length === 0 && (
                        <p>No examinations have been created yet.</p>
                    )}

                    {examinations.map((exam) => (
                        <div key={exam.id}>
                            <p>ID: {exam.id}</p>
                            <p>Name: {exam.name}</p>
                            <p>Academic Year: {exam.academic_year}</p>
                            <p>Term: {exam.term}</p>
                            <p>Start Date: {exam.start_date}</p>
                            <p>End Date: {exam.end_date}</p>
                            <p>Instructions: {exam.instructions || "None"}</p>

                            {exam.paper && (
                                <p>
                                    Examination Paper:{" "}
                                    <a
                                        href={exam.paper}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View / Download Paper
                                    </a>
                                </p>
                            )}

                            <hr />
                        </div>
                    ))}
                </section>
            )}

            {/* EXAM SUBJECTS */}
            {activeTab === "subjects" && (
                <section>
                    <h2>Assign Subject to Examination</h2>

                    <form onSubmit={handleSubjectSubmit}>
                        <label>Examination ID</label>
                        <input
                            type="number"
                            required
                            value={subjectForm.examination}
                            onChange={(e) =>
                                setSubjectForm({
                                    ...subjectForm,
                                    examination: e.target.value,
                                })
                            }
                        />

                        <label>Subject ID</label>
                        <input
                            type="number"
                            required
                            value={subjectForm.subject}
                            onChange={(e) =>
                                setSubjectForm({
                                    ...subjectForm,
                                    subject: e.target.value,
                                })
                            }
                        />

                        <button type="submit">
                            Assign Subject
                        </button>
                    </form>

                    <h2>Assigned Subjects</h2>

                    {examSubjects.map((item) => (
                        <div key={item.id}>
                            <p>ID: {item.id}</p>
                            <p>Examination: {item.examination}</p>
                            <p>Subject: {item.subject}</p>
                            <hr />
                        </div>
                    ))}
                </section>
            )}

            {/* RESULTS */}
            {activeTab === "results" && (
                <section>
                    <h2>Record Student Results</h2>

                    <form onSubmit={handleResultSubmit}>
                        <label>Student ID</label>
                        <input
                            type="number"
                            required
                            value={resultForm.student}
                            onChange={(e) =>
                                setResultForm({
                                    ...resultForm,
                                    student: e.target.value,
                                })
                            }
                        />

                        <label>Exam Subject ID</label>
                        <input
                            type="number"
                            required
                            value={resultForm.exam_subject}
                            onChange={(e) =>
                                setResultForm({
                                    ...resultForm,
                                    exam_subject: e.target.value,
                                })
                            }
                        />

                        <label>Marks (0–100)</label>
                        <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            required
                            value={resultForm.marks}
                            onChange={(e) =>
                                setResultForm({
                                    ...resultForm,
                                    marks: e.target.value,
                                })
                            }
                        />

                        <button type="submit">
                            Save Result
                        </button>
                    </form>

                    <h2>All Results</h2>

                    {results.map((result) => (
                        <div key={result.id}>
                            <p>Result ID: {result.id}</p>
                            <p>Student: {result.student}</p>
                            <p>Exam Subject: {result.exam_subject}</p>
                            <p>Marks: {result.marks}</p>
                            <p>Grade: {result.grade || "N/A"}</p>
                            <hr />
                        </div>
                    ))}
                </section>
            )}

            {/* INDIVIDUAL STUDENT RESULTS */}
            {activeTab === "student-results" && (
                <section>
                    <h2>View Student Results</h2>

                    <form onSubmit={handleStudentSearch}>
                        <label>Student ID</label>
                        <input
                            type="number"
                            required
                            value={studentId}
                            onChange={(e) =>
                                setStudentId(e.target.value)
                            }
                        />

                        <button type="submit">
                            Search Results
                        </button>
                    </form>

                    {studentLoading && (
                        <p>Searching student results...</p>
                    )}

                    {studentResults.map((result, index) => (
                        <div key={result.id || index}>
                            <p>Student: {result.student}</p>
                            <p>Exam Subject: {result.exam_subject}</p>
                            <p>Marks: {result.marks}</p>
                            <p>Grade: {result.grade || "N/A"}</p>
                            <hr />
                        </div>
                    ))}

                    {!studentLoading &&
                        studentResults.length === 0 &&
                        studentId && (
                            <p>No results found for this student.</p>
                        )}
                </section>
            )}

        </div>
    );
}

export default Examination;
