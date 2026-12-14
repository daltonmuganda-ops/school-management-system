
import React, { useCallback, useEffect, useState } from "react";

const API_BASE = (
    import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

const API = `${API_BASE}/api`;

const EXAMINATIONS_API = `${API}/examinations/`;
const EXAM_SUBJECTS_API = `${API}/exam-subjects/`;
const RESULTS_API = `${API}/results/`;

const PREVIEW_API = `${API}/examinations/questions/import/preview/`;
const CONFIRM_API = `${API}/examinations/questions/import/confirm/`;
const MARKS_API = `${API}/examinations/questions/marks/`;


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
            typeof data === "object" && data !== null
                ? data.error ||
                  data.detail ||
                  data.message ||
                  JSON.stringify(data)
                : data || `Request failed: ${response.status}`
        );
    }

    return data;
}


function getList(data) {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.results)) {
        return data.results;
    }

    return [];
}


function Examination() {

    // =====================================================
    // GENERAL STATES
    // =====================================================

    const [activeTab, setActiveTab] = useState("dashboard");
    const [editingExamId, setEditingExamId] = useState(null);

    const [examinations, setExaminations] = useState([]);
    const [examSubjects, setExamSubjects] = useState([]);
    const [results, setResults] = useState([]);

    const [loading, setLoading] = useState(false);
    const [studentLoading, setStudentLoading] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");


    // =====================================================
    // EXAMINATION FORM
    // =====================================================

    const emptyExamForm = {
        name: "",
        academic_year: "",
        term: "",
        start_date: "",
        end_date: "",
        instructions: "",
        paper: null,
    };

    const [examForm, setExamForm] = useState(emptyExamForm);


    // =====================================================
    // EXAM SUBJECT FORM
    // =====================================================

    const [subjectForm, setSubjectForm] = useState({
        examination: "",
        subject: "",
    });


    // =====================================================
    // RESULTS FORM
    // =====================================================

    const [resultForm, setResultForm] = useState({
        student: "",
        exam_subject: "",
        marks: "",
    });

    const [studentId, setStudentId] = useState("");
    const [studentResults, setStudentResults] = useState([]);


    // =====================================================
    // QUESTION IMPORT STATES
    // No second document upload is needed.
    // =====================================================

    const [importSubject, setImportSubject] = useState("");
    const [previewQuestions, setPreviewQuestions] = useState([]);
    const [importing, setImporting] = useState(false);


    // =====================================================
    // QUESTION MARKS MANAGEMENT
    // =====================================================

    const [markSubject, setMarkSubject] = useState("");
    const [markQuestions, setMarkQuestions] = useState([]);

    const [loadingMarkQuestions, setLoadingMarkQuestions] = useState(false);
    const [savingMarks, setSavingMarks] = useState(false);


    // =====================================================
    // LOAD EXAMINATION DATA
    // =====================================================

    const loadData = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const [examData, subjectData, resultData] =
                await Promise.all([
                    apiRequest(EXAMINATIONS_API),
                    apiRequest(EXAM_SUBJECTS_API),
                    apiRequest(RESULTS_API),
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


    // =====================================================
    // RESET EXAMINATION FORM
    // =====================================================

    function resetExamForm() {

        setEditingExamId(null);
        setExamForm({ ...emptyExamForm });

        const fileInput = document.getElementById("exam-paper");

        if (fileInput) {
            fileInput.value = "";
        }

    }


    // =====================================================
    // CREATE OR UPDATE EXAMINATION
    // UPLOAD THE DOCUMENT ONCE HERE
    // =====================================================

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

            await apiRequest(
                editingExamId
                    ? `${EXAMINATIONS_API}${editingExamId}/`
                    : EXAMINATIONS_API,
                {
                    method: editingExamId ? "PATCH" : "POST",
                    body: formData,
                }
            );

            setSuccess(
                editingExamId
                    ? "Examination updated successfully."
                    : "Examination created successfully. You can now assign subjects and import questions from this paper."
            );

            resetExamForm();

            await loadData();

        } catch (err) {

            setError(err.message);

        }

    }


    // =====================================================
    // EDIT EXAMINATION
    // =====================================================

    function handleEditExam(exam) {

        setEditingExamId(exam.id);

        setExamForm({
            name: exam.name || "",
            academic_year: exam.academic_year || "",
            term: exam.term || "",
            start_date: exam.start_date || "",
            end_date: exam.end_date || "",
            instructions: exam.instructions || "",
            paper: null,
        });

        setActiveTab("examinations");

        setError("");
        setSuccess("");

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });

    }


    // =====================================================
    // PUBLISH OR UNPUBLISH EXAMINATION
    // =====================================================

    async function togglePublish(exam) {

        setError("");
        setSuccess("");

        try {

            await apiRequest(
                `${EXAMINATIONS_API}${exam.id}/`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        is_published: !exam.is_published,
                    }),
                }
            );

            setSuccess(
                exam.is_published
                    ? "Examination unpublished successfully."
                    : "Examination published successfully."
            );

            await loadData();

        } catch (err) {

            setError(err.message);

        }

    }


    // =====================================================
    // ASSIGN SUBJECT TO EXAMINATION
    // =====================================================

    async function handleSubjectSubmit(e) {

        e.preventDefault();

        setError("");
        setSuccess("");

        try {

            await apiRequest(EXAM_SUBJECTS_API, {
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


    // =====================================================
    // PREVIEW QUESTIONS FROM EXISTING EXAMINATION PAPER
    // NO SECOND UPLOAD
    // =====================================================

    async function handleWordPreview(e) {

        e.preventDefault();

        setError("");
        setSuccess("");

        setPreviewQuestions([]);

        if (!importSubject) {
            setError("Please select an examination subject.");
            return;
        }

        setImporting(true);

        try {

            const data = await apiRequest(PREVIEW_API, {
                method: "POST",

                body: JSON.stringify({
                    exam_subject: Number(importSubject),
                }),
            });

            setPreviewQuestions(
                (data.questions || []).map((question) => ({
                    ...question,
                    marks: "",
                }))
            );

            setSuccess(
                `${data.total_questions} questions extracted successfully from ${data.paper_name}.`
            );

        } catch (err) {

            setError(err.message);

        } finally {

            setImporting(false);

        }

    }


    // =====================================================
    // CONFIRM AND SAVE IMPORTED QUESTIONS
    // =====================================================

    async function handleConfirmImport() {

        setError("");
        setSuccess("");

        if (
            !Array.isArray(previewQuestions) ||
            previewQuestions.length === 0
        ) {
            setError("No questions available to import.");
            return;
        }

        const payload = {
            exam_subject: Number(importSubject),

            questions: previewQuestions.map((question, index) => ({
                question_text: question.question_text,
                question_type: "TEXT",

                marks:
                    question.marks === "" || question.marks == null
                        ? null
                        : question.marks,

                order: index + 1,
            })),
        };

        setImporting(true);

        try {

            const data = await apiRequest(CONFIRM_API, {
                method: "POST",
                body: JSON.stringify(payload),
            });

            setSuccess(
                data.message ||
                `${previewQuestions.length} questions imported successfully.`
            );

            setPreviewQuestions([]);

            // Load the imported questions into marks management.
            setMarkSubject(importSubject);

            await loadQuestionsForMarks(importSubject);

            await loadData();

        } catch (err) {

            setError(err.message);

        } finally {

            setImporting(false);

        }

    }


    // =====================================================
    // LOAD EXISTING QUESTIONS AND THEIR MARKS
    // =====================================================

    async function loadQuestionsForMarks(subjectId = markSubject) {

        if (!subjectId) {
            setError("Please select an examination subject.");
            return;
        }

        setLoadingMarkQuestions(true);
        setError("");
        setMarkQuestions([]);

        try {

            const data = await apiRequest(
                `${MARKS_API}?exam_subject=${subjectId}`
            );

            setMarkQuestions(getList(data));

            if (getList(data).length === 0) {
                setSuccess(
                    "No questions have been imported for this subject yet."
                );
            } else {
                setSuccess(
                    `${getList(data).length} questions loaded. You can assign or update their marks.`
                );
            }

        } catch (err) {

            setError(err.message);

        } finally {

            setLoadingMarkQuestions(false);

        }

    }


    // =====================================================
    // SAVE MARKS FOR ALL QUESTIONS
    // =====================================================

    async function saveQuestionMarks() {

        if (!markSubject) {
            setError("Please select an examination subject.");
            return;
        }

        if (!markQuestions.length) {
            setError("No questions available.");
            return;
        }

        const missingMarks = markQuestions.find(
            (question) =>
                question.marks === "" ||
                question.marks === null ||
                question.marks === undefined
        );

        if (missingMarks) {
            setError(
                `Please assign marks to Question ${missingMarks.order}.`
            );
            return;
        }

        setSavingMarks(true);
        setError("");
        setSuccess("");

        try {

            const data = await apiRequest(MARKS_API, {
                method: "POST",

                body: JSON.stringify({
                    exam_subject: Number(markSubject),

                    questions: markQuestions.map((question) => ({
                        id: question.id,
                        marks: question.marks,
                    })),
                }),
            });

            setSuccess(data.message);

            await loadQuestionsForMarks(markSubject);

        } catch (err) {

            setError(err.message);

        } finally {

            setSavingMarks(false);

        }

    }


    // =====================================================
    // RECORD STUDENT RESULTS
    // =====================================================

    async function handleResultSubmit(e) {

        e.preventDefault();

        setError("");
        setSuccess("");

        const marks = Number(resultForm.marks);

        if (
            resultForm.marks === "" ||
            !Number.isFinite(marks) ||
            marks < 0 ||
            marks > 100
        ) {
            setError("Marks must be between 0 and 100.");
            return;
        }

        try {

            await apiRequest(RESULTS_API, {
                method: "POST",

                body: JSON.stringify({
                    student: Number(resultForm.student),
                    exam_subject: Number(resultForm.exam_subject),
                    marks,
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


    // =====================================================
    // SEARCH STUDENT RESULTS
    // =====================================================

    async function handleStudentSearch(e) {

        e.preventDefault();

        if (!studentId) {
            setError("Enter a student ID.");
            return;
        }

        setError("");
        setSuccess("");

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


    // =====================================================
    // DASHBOARD CALCULATIONS
    // =====================================================

    const averageMarks = results.length
        ? (
            results.reduce(
                (total, result) =>
                    total + Number(result.marks || 0),
                0
            ) / results.length
        ).toFixed(2)
        : "0.00";


    // =====================================================
    // MAIN PAGE
    // =====================================================

    return (

        <div className="examination-page">

            <h1>Examination Management</h1>


            {/* ERROR MESSAGE */}

            {error && (
                <p
                    role="alert"
                    style={{ color: "red" }}
                >
                    Error: {error}
                </p>
            )}


            {/* SUCCESS MESSAGE */}

            {success && (
                <p
                    role="status"
                    style={{ color: "green" }}
                >
                    {success}
                </p>
            )}


            {loading && (
                <p>Loading examination information...</p>
            )}


            {/* =================================================
                NAVIGATION
            ================================================= */}

            <nav>

                <button
                    type="button"
                    onClick={() => setActiveTab("dashboard")}
                >
                    Dashboard
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("examinations")}
                >
                    Examinations
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("subjects")}
                >
                    Exam Subjects
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("results")}
                >
                    Results
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab("student-results")}
                >
                    Student Results
                </button>

            </nav>


            {/* =================================================
                DASHBOARD
            ================================================= */}

            {activeTab === "dashboard" && (

                <section>

                    <h2>Examination Dashboard</h2>

                    <p>
                        Total Examinations: {examinations.length}
                    </p>

                    <p>
                        Assigned Subjects: {examSubjects.length}
                    </p>

                    <p>
                        Results Recorded: {results.length}
                    </p>

                    <p>
                        Average Marks: {averageMarks}%
                    </p>

                    <button
                        type="button"
                        onClick={loadData}
                    >
                        Refresh Data
                    </button>

                </section>

            )}


            {/* =================================================
                EXAMINATIONS AND QUESTION IMPORT
                ALL IN ONE MENU
            ================================================= */}

            {activeTab === "examinations" && (

                <section>

                    {/* CREATE OR EDIT EXAMINATION */}

                    <h2>
                        {editingExamId
                            ? "Edit Examination"
                            : "Create Examination"}
                    </h2>

                    <p>
                        Create an examination and upload its paper once.
                        You can import questions from the same uploaded
                        document below.
                    </p>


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


                        <label>
                            Upload Examination Paper (PDF, DOC or DOCX)
                        </label>

                        <input
                            id="exam-paper"
                            type="file"
                            accept=".pdf,.doc,.docx"
                            required={!editingExamId}
                            onChange={(e) =>
                                setExamForm({
                                    ...examForm,
                                    paper: e.target.files[0] || null,
                                })
                            }
                        />

                        {examForm.paper && (
                            <p>
                                Selected file: {examForm.paper.name}
                            </p>
                        )}

                        {editingExamId && (
                            <p>
                                Leave the file input empty to keep the
                                previously uploaded paper.
                            </p>
                        )}


                        <button type="submit">
                            {editingExamId
                                ? "Update Examination"
                                : "Create Examination"}
                        </button>


                        {editingExamId && (

                            <button
                                type="button"
                                onClick={resetExamForm}
                            >
                                Cancel Editing
                            </button>

                        )}

                    </form>


                    <hr />


                    {/* EXAMINATION LIST */}

                    <h2>Examination List</h2>

                    {examinations.length === 0 && (
                        <p>
                            No examinations have been created yet.
                        </p>
                    )}


                    {examinations.map((exam) => (

                        <div
                            key={exam.id}
                            className="stat-card"
                        >

                            <h3>{exam.name}</h3>

                            <p>ID: {exam.id}</p>

                            <p>
                                Academic Year:{" "}
                                {exam.academic_year_name ||
                                 exam.academic_year}
                            </p>

                            <p>
                                Term: {exam.term_name || exam.term}
                            </p>

                            <p>
                                Start Date: {exam.start_date}
                            </p>

                            <p>
                                End Date: {exam.end_date}
                            </p>

                            <p>
                                Instructions: {exam.instructions || "None"}
                            </p>

                            <p>
                                Status:{" "}
                                {exam.is_published
                                    ? "Published"
                                    : "Unpublished"}
                            </p>


                            {exam.paper && (

                                <p>
                                    Uploaded Paper:{" "}
                                    <a
                                        href={exam.paper}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View / Download Paper
                                    </a>
                                </p>

                            )}


                            <button
                                type="button"
                                onClick={() => handleEditExam(exam)}
                            >
                                Edit Examination
                            </button>


                            <button
                                type="button"
                                onClick={() => togglePublish(exam)}
                            >
                                {exam.is_published
                                    ? "Unpublish Examination"
                                    : "Publish Examination"}
                            </button>


                            <hr />

                        </div>

                    ))}


                    {/* =================================================
                        IMPORT QUESTIONS FROM THE EXISTING PAPER
                    ================================================= */}

                    <hr />

                    <h2>Import Questions from Uploaded Paper</h2>

                    <p>
                        Select an examination subject. The system will
                        automatically read the paper uploaded above.
                        You do not need to upload the document again.
                    </p>


                    <form onSubmit={handleWordPreview}>

                        <label>
                            Select Examination Subject
                        </label>

                        <select
                            required
                            value={importSubject}
                            onChange={(e) => {

                                setImportSubject(e.target.value);

                                setPreviewQuestions([]);

                                setMarkSubject("");
                                setMarkQuestions([]);

                                setError("");
                                setSuccess("");

                            }}
                        >

                            <option value="">
                                -- Select Exam Subject --
                            </option>


                            {examSubjects.map((item) => {

                                const exam = examinations.find(
                                    (exam) =>
                                        Number(exam.id) ===
                                        Number(item.examination)
                                );

                                return (

                                    <option
                                        key={item.id}
                                        value={item.id}
                                    >
                                        {exam?.name || `Examination ${item.examination}`}
                                        {" - Subject ID: "}
                                        {item.subject}
                                        {" - Exam Subject ID: "}
                                        {item.id}
                                    </option>

                                );

                            })}

                        </select>


                        <button
                            type="submit"
                            disabled={importing}
                        >

                            {importing
                                ? "Reading Uploaded Paper..."
                                : "Preview Questions from Uploaded Paper"}

                        </button>

                    </form>


                    {/* =================================================
                        QUESTION PREVIEW
                    ================================================= */}

                    {previewQuestions.length > 0 && (

                        <div>

                            <hr />

                            <h2>Preview Extracted Questions</h2>

                            <p>
                                {previewQuestions.length} questions were
                                extracted from the uploaded examination paper.
                            </p>

                            <p>
                                Review the questions below. You can assign
                                marks now or leave them blank and assign
                                marks later.
                            </p>


                            {previewQuestions.map((question, index) => (

                                <div
                                    className="stat-card"
                                    key={question.order}
                                    style={{
                                        padding: "15px",
                                        marginBottom: "15px",
                                    }}
                                >

                                    <h3>
                                        Question {index + 1}
                                    </h3>

                                    <p>
                                        {question.question_text}
                                    </p>


                                    <label>
                                        Marks (Optional)
                                    </label>

                                    <input
                                        type="number"
                                        step="any"
                                        placeholder="Assign marks later if necessary"
                                        value={question.marks ?? ""}
                                        onChange={(e) => {

                                            setPreviewQuestions((previous) =>
                                                previous.map((item, itemIndex) =>
                                                    itemIndex === index
                                                        ? {
                                                            ...item,
                                                            marks: e.target.value,
                                                        }
                                                        : item
                                                )
                                            );

                                        }}
                                    />

                                    <p>
                                        Question Type: Written Answer
                                    </p>

                                </div>

                            ))}


                            <button
                                type="button"
                                disabled={importing}
                                onClick={handleConfirmImport}
                            >

                                {importing
                                    ? "Importing Questions..."
                                    : "Confirm and Save Questions"}

                            </button>

                        </div>

                    )}


                    {/* =================================================
                        ASSIGN OR UPDATE QUESTION MARKS
                    ================================================= */}

                    <hr />

                    <h2>Assign or Update Question Marks</h2>

                    <p>
                        Load previously imported questions and assign
                        marks before students start their examinations.
                    </p>


                    <label>
                        Select Examination Subject
                    </label>


                    <select
                        value={markSubject}
                        onChange={(e) => {

                            setMarkSubject(e.target.value);
                            setMarkQuestions([]);

                            setError("");
                            setSuccess("");

                        }}
                    >

                        <option value="">
                            -- Select Exam Subject --
                        </option>


                        {examSubjects.map((item) => (

                            <option
                                key={item.id}
                                value={item.id}
                            >
                                Exam Subject ID: {item.id}
                                {" - Examination: "}
                                {item.examination}
                                {" - Subject: "}
                                {item.subject}
                            </option>

                        ))}

                    </select>


                    <button
                        type="button"
                        onClick={() => loadQuestionsForMarks()}
                        disabled={
                            loadingMarkQuestions || !markSubject
                        }
                    >

                        {loadingMarkQuestions
                            ? "Loading Questions..."
                            : "Load Imported Questions"}

                    </button>


                    {markQuestions.length > 0 && (

                        <div>

                            <hr />

                            <h3>
                                Assign Marks to Questions
                            </h3>

                            {markQuestions.map((question, index) => (

                                <div
                                    className="stat-card"
                                    key={question.id}
                                    style={{
                                        padding: "15px",
                                        marginBottom: "15px",
                                    }}
                                >

                                    <h3>
                                        Question {question.order || index + 1}
                                    </h3>

                                    <p>
                                        {question.question_text}
                                    </p>


                                    <label>
                                        Marks
                                    </label>

                                    <input
                                        type="number"
                                        step="any"
                                        placeholder="Enter marks"
                                        value={question.marks ?? ""}
                                        onChange={(e) => {

                                            setMarkQuestions((previous) =>
                                                previous.map((item) =>
                                                    item.id === question.id
                                                        ? {
                                                            ...item,
                                                            marks: e.target.value,
                                                        }
                                                        : item
                                                )
                                            );

                                        }}
                                    />

                                </div>

                            ))}


                            <button
                                type="button"
                                onClick={saveQuestionMarks}
                                disabled={savingMarks}
                            >

                                {savingMarks
                                    ? "Saving Marks..."
                                    : "Save All Question Marks"}

                            </button>

                        </div>

                    )}

                </section>

            )}


            {/* =================================================
                EXAM SUBJECTS
            ================================================= */}

            {activeTab === "subjects" && (

                <section>

                    <h2>Assign Subject to Examination</h2>


                    <form onSubmit={handleSubjectSubmit}>

                        <label>Examination</label>

                        <select
                            required
                            value={subjectForm.examination}
                            onChange={(e) =>
                                setSubjectForm({
                                    ...subjectForm,
                                    examination: e.target.value,
                                })
                            }
                        >

                            <option value="">
                                -- Select Examination --
                            </option>

                            {examinations.map((exam) => (

                                <option
                                    key={exam.id}
                                    value={exam.id}
                                >
                                    {exam.name} (ID: {exam.id})
                                </option>

                            ))}

                        </select>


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


                    <hr />

                    <h2>Assigned Subjects</h2>


                    {examSubjects.length === 0 && (
                        <p>No subjects have been assigned yet.</p>
                    )}


                    {examSubjects.map((item) => (

                        <div
                            className="stat-card"
                            key={item.id}
                        >

                            <p>
                                Exam Subject ID: {item.id}
                            </p>

                            <p>
                                Examination ID: {item.examination}
                            </p>

                            <p>
                                Subject ID: {item.subject}
                            </p>

                        </div>

                    ))}

                </section>

            )}


            {/* =================================================
                RESULTS
            ================================================= */}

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

                        <select
                            required
                            value={resultForm.exam_subject}
                            onChange={(e) =>
                                setResultForm({
                                    ...resultForm,
                                    exam_subject: e.target.value,
                                })
                            }
                        >

                            <option value="">
                                -- Select Exam Subject --
                            </option>

                            {examSubjects.map((item) => (

                                <option
                                    key={item.id}
                                    value={item.id}
                                >
                                    Exam Subject ID: {item.id}
                                </option>

                            ))}

                        </select>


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


                    <hr />

                    <h2>All Results</h2>


                    {results.map((result) => (

                        <div
                            className="stat-card"
                            key={result.id}
                        >

                            <p>Result ID: {result.id}</p>
                            <p>Student: {result.student}</p>
                            <p>Exam Subject: {result.exam_subject}</p>
                            <p>Marks: {result.marks}</p>
                            <p>Grade: {result.grade || "N/A"}</p>

                        </div>

                    ))}

                </section>

            )}


            {/* =================================================
                INDIVIDUAL STUDENT RESULTS
            ================================================= */}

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

                        <div
                            className="stat-card"
                            key={result.id || index}
                        >

                            <p>Student: {result.student}</p>
                            <p>Exam Subject: {result.exam_subject}</p>
                            <p>Marks: {result.marks}</p>
                            <p>Grade: {result.grade || "N/A"}</p>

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
