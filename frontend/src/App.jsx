
import { useEffect, useState } from "react";

import "./App.css";
import "./styles/Dashboard.css";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import Login from "./components/Login";

import AdminDashboard from "./pages/AdminDashboard";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentDashboard from "./pages/StudentDashboard";

import Examination from "./pages/Examination";
import Student from "./components/Student";
import Teacher from "./components/Teacher";
import Academics from "./pages/Academics";
import Fee from "./components/Fee";

const API_URL = "http://localhost:8000/api";
const ACADEMICS_URL = "http://localhost:8000/academics";

const ACADEMICS_ENDPOINTS = {
    "academic-year": "years",
    term: "terms",
    classroom: "classrooms",
    subject: "subjects",
    "class-subject": "class-subjects",
    attendance: "attendance",
};

const EMPTY_ACADEMICS = {
    academicYears: [],
    terms: [],
    classrooms: [],
    subjects: [],
    classSubjects: [],
    students: [],
    attendanceRecords: [],
};

function App() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activePage, setActivePage] = useState("dashboard");

    const [academicsData, setAcademicsData] = useState(EMPTY_ACADEMICS);
    const [academicsLoading, setAcademicsLoading] = useState(false);
    const [academicsError, setAcademicsError] = useState("");

    function getCsrfToken() {
        return document.cookie
            .split("; ")
            .find((row) => row.trim().startsWith("csrftoken="))
            ?.split("=")[1];
    }

    async function apiRequest(url, options = {}) {
        const csrf = getCsrfToken();

        const headers = {
            ...(options.body
                ? { "Content-Type": "application/json" }
                : {}),
            ...options.headers,
        };

        if (csrf && options.method && options.method !== "GET") {
            headers["X-CSRFToken"] = decodeURIComponent(csrf);
        }

        const response = await fetch(url, {
            credentials: "include",
            ...options,
            headers,
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            let message = `Request failed (${response.status}).`;

            if (data && typeof data === "object") {
                message = Object.entries(data)
                    .map(([key, value]) => {
                        const detail =
                            typeof value === "object"
                                ? JSON.stringify(value)
                                : String(value);

                        return `${key}: ${detail}`;
                    })
                    .join("\n") || message;
            }

            throw new Error(message);
        }

        return data;
    }

    // Check login
    useEffect(() => {
        async function checkLogin() {
            try {
                const response = await fetch(`${API_URL}/me/`, {
                    credentials: "include",
                });

                if (!response.ok) {
                    setUser(null);
                    return;
                }

                setUser(await response.json());
            } catch (error) {
                console.error("Authentication error:", error);
                setUser(null);
            } finally {
                setLoading(false);
            }
        }

        checkLogin();
    }, []);

    // Load all Academics records
    
async function loadAcademics() {
    setAcademicsLoading(true);
    setAcademicsError("");

    try {
        const endpoints = Object.entries(ACADEMICS_ENDPOINTS);

        const results = await Promise.all(
            endpoints.map(async ([kind, endpoint]) => {
                try {
                    const data = await apiRequest(
                        `${ACADEMICS_URL}/${endpoint}/`
                    );

                    return {
                        kind,
                        data: Array.isArray(data)
                            ? data
                            : data?.results || [],
                        error: null,
                    };
                } catch (error) {
                    console.error(
                        `Failed loading ${kind} (${endpoint}):`,
                        error.message
                    );

                    return {
                        kind,
                        data: [],
                        error: `${kind}: ${error.message}`,
                    };
                }
            })
        );

        let students = [];

        try {
            const data = await apiRequest(`${API_URL}/students/`);

            students = Array.isArray(data)
                ? data
                : data?.results || [];
        } catch (error) {
            console.error("Failed loading students:", error.message);
        }

        const records = Object.fromEntries(
            results.map((result) => [result.kind, result.data])
        );

        setAcademicsData({
            academicYears: records["academic-year"] || [],
            terms: records.term || [],
            classrooms: records.classroom || [],
            subjects: records.subject || [],
            classSubjects: records["class-subject"] || [],
            attendanceRecords: records.attendance || [],
            students,
        });

        const errors = results
            .filter((result) => result.error)
            .map((result) => result.error);

        if (errors.length) {
            setAcademicsError(errors.join("\n"));
        }

        console.log("Students loaded:", students);
        console.log("Attendance loaded:", records.attendance);
    } catch (error) {
        console.error("Academics loading error:", error);
        setAcademicsError(error.message);
    } finally {
        setAcademicsLoading(false);
    }
}


    // Load Academics when its dashboard page opens
    useEffect(() => {
        if (user && user.role === "admin" && activePage === "academics") {
            loadAcademics();
        }
    }, [user, activePage]);

    // Create or update any Academics record
    async function saveAcademic(kind, payload, id) {
        const endpoint = ACADEMICS_ENDPOINTS[kind];

        if (!endpoint) {
            throw new Error(`Unknown Academics section: ${kind}`);
        }

        const url = id
            ? `${ACADEMICS_URL}/${endpoint}/${id}/`
            : `${ACADEMICS_URL}/${endpoint}/`;

        const data = await apiRequest(url, {
            method: id ? "PATCH" : "POST",
            body: JSON.stringify(payload),
        });

        await loadAcademics();

        return data;
    }

    // Delete any Academics record
    async function deleteAcademic(kind, id) {
        const endpoint = ACADEMICS_ENDPOINTS[kind];

        if (!endpoint) {
            throw new Error(`Unknown Academics section: ${kind}`);
        }

        await apiRequest(
            `${ACADEMICS_URL}/${endpoint}/${id}/`,
            { method: "DELETE" }
        );

        await loadAcademics();
    }

    // Logout
    async function handleLogout() {
        try {
            const csrf = getCsrfToken();

            await fetch(`${API_URL}/logout/`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "X-CSRFToken": csrf
                        ? decodeURIComponent(csrf)
                        : "",
                },
            });
        } catch (error) {
            console.error("Logout error:", error);
        } finally {
            setUser(null);
            setAcademicsData(EMPTY_ACADEMICS);
            setActivePage("dashboard");
        }
    }

    if (loading) {
        return <p>Checking your account...</p>;
    }

    if (!user) {
        return <Login onLogin={setUser} />;
    }

    function renderAdminPage() {
        switch (activePage) {
            case "dashboard":
                return <AdminDashboard />;

            case "students":
                return <Student />;

            case "teachers":
                return <Teacher />;

            case "academics":
                return (
                    <Academics
                        {...academicsData}
                        onSave={saveAcademic}
                        onDelete={deleteAcademic}
                        loading={academicsLoading}
                        loadError={academicsError}
                        onRefresh={loadAcademics}
                    />
                );

            case "Fee":
                return <Fee />;

            case "examinations":
                return <Examination />;

            default:
                return (
                    <div className="page-content">
                        <h2>{activePage}</h2>
                        <p>This section will be implemented next.</p>
                    </div>
                );
        }
    }

    return (
        <div className="dashboard-layout">
            <Sidebar
                activePage={activePage}
                setActivePage={setActivePage}
                role={user.role}
            />

            <div className="main-area">
                <Navbar
                    user={user}
                    onLogout={handleLogout}
                />

                {user.role === "admin" && renderAdminPage()}

                {user.role === "teacher" && (
                    <TeacherDashboard
                        user={user}
                        activePage={activePage}
                    />
                )}

                {user.role === "student" && (
                    <StudentDashboard
                        user={user}
                        activePage={activePage}
                    />
                )}

                {!["admin", "teacher", "student"].includes(user.role) && (
                    <p>Your account role is not recognized.</p>
                )}
            </div>
        </div>
    );
}

export default App;
