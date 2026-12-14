
import React, { useEffect, useState } from "react";

const API_URL = "http://localhost:8000/api";
const STUDENT_URL = `${API_URL}/students/`;
const CLASSROOM_URL = `${API_URL}/classrooms/`;

function getCookie(name) {
    const cookies = document.cookie.split(";");

    for (let cookie of cookies) {
        const [key, ...value] = cookie.trim().split("=");

        if (key === name) {
            return decodeURIComponent(value.join("="));
        }
    }

    return null;
}

async function apiRequest(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { ...options.headers };

    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
        headers["X-CSRFToken"] = getCookie("csrftoken") || "";
    }

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: "include",
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`HTTP ${response.status}: ${error}`);
    }

    if (response.status === 204) return null;

    return response.json();
}

function Student() {
    const [students, setStudents] = useState([]);
    const [classrooms, setClassrooms] = useState([]);
    const [loading, setLoading] = useState(true);

    const initialForm = {
        student_reg: "",
        user: "",
        first_name: "",
        last_name: "",
        classroom: "",
        is_repeater: false,
        date_of_birth: "",
        phone: "",
        address: "",
    };

    const [form, setForm] = useState(initialForm);

    const [editingId, setEditingId] = useState(null);
    const [search, setSearch] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        loadStudents();
        loadClassrooms();
    }, []);

    async function loadStudents() {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest(STUDENT_URL);

            setStudents(
                Array.isArray(data) ? data : data.results || []
            );
        } catch (err) {
            console.error("Student loading error:", err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function loadClassrooms() {
        try {
            const data = await apiRequest(CLASSROOM_URL);

            setClassrooms(
                Array.isArray(data) ? data : data.results || []
            );
        } catch (err) {
            console.error("Classroom loading error:", err);
            setError(err.message);
        }
    }

    function handleChange(e) {
        const { name, value, type, checked } = e.target;

        setForm({
            ...form,
            [name]: type === "checkbox" ? checked : value,
        });
    }

    function resetForm() {
        setForm(initialForm);
        setEditingId(null);
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setMessage("");

        const payload = {
            ...form,
            user: Number(form.user),
            classroom: form.classroom
                ? Number(form.classroom)
                : null,
            is_repeater: form.is_repeater,
            date_of_birth: form.date_of_birth || null,
        };

        try {
            if (editingId) {
                await apiRequest(`${STUDENT_URL}${editingId}/`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });

                setMessage("Student updated successfully.");
            } else {
                await apiRequest(STUDENT_URL, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });

                setMessage("Student registered successfully.");
            }

            resetForm();
            await loadStudents();

        } catch (err) {
            console.error("Saving student error:", err);
            setError(err.message);
        }
    }

    function handleEdit(student) {
        setEditingId(student.id);

        setForm({
            student_reg: student.student_reg || "",
            user: student.user || "",
            first_name: student.first_name || "",
            last_name: student.last_name || "",
            classroom: student.classroom || "",
            is_repeater: student.is_repeater || false,
            date_of_birth: student.date_of_birth || "",
            phone: student.phone || "",
            address: student.address || "",
        });

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    }

    async function handleDelete(id) {
        if (!window.confirm("Are you sure you want to delete this student?")) {
            return;
        }

        try {
            await apiRequest(`${STUDENT_URL}${id}/`, {
                method: "DELETE",
            });

            setMessage("Student deleted successfully.");
            await loadStudents();

        } catch (err) {
            console.error("Deleting student error:", err);
            setError(err.message);
        }
    }

    function getClassroomName(classroomId) {
        if (!classroomId) return "Not assigned";

        const room = classrooms.find(
            (room) => room.id === Number(classroomId)
        );

        return room ? room.name : "Not assigned";
    }

    const filteredStudents = students.filter((student) =>
        `${student.first_name} ${student.last_name} ${student.student_reg}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    return (
        <div style={{ padding: "25px", fontFamily: "Arial" }}>
            <h1>Student Management</h1>

            {message && (
                <p style={{ color: "green" }}>{message}</p>
            )}

            {error && (
                <p style={{ color: "red" }}>{error}</p>
            )}

            <h2>{editingId ? "Update Student" : "Register Student"}</h2>

            <form onSubmit={handleSubmit}>

                <input
                    name="student_reg"
                    placeholder="Student Registration Number"
                    value={form.student_reg}
                    onChange={handleChange}
                    required
                />

                <input
                    name="user"
                    type="number"
                    placeholder="User ID"
                    value={form.user}
                    onChange={handleChange}
                    required
                />

                <input
                    name="first_name"
                    placeholder="First Name"
                    value={form.first_name}
                    onChange={handleChange}
                    required
                />

                <input
                    name="last_name"
                    placeholder="Last Name"
                    value={form.last_name}
                    onChange={handleChange}
                    required
                />

                {/* CLASS SELECTION */}

                <select
                    name="classroom"
                    value={form.classroom}
                    onChange={handleChange}
                    required
                >
                    <option value="">Select Form</option>

                    {classrooms.map((room) => (
                        <option key={room.id} value={room.id}>
                            {room.name}
                        </option>
                    ))}
                </select>

                {/* REPEATER STATUS */}

                <label>
                    <input
                        type="checkbox"
                        name="is_repeater"
                        checked={form.is_repeater}
                        onChange={handleChange}
                    />
                    Is this student a repeater?
                </label>

                <p>
                    {form.is_repeater
                        ? "Repeater: Yes"
                        : "Repeater: No"}
                </p>

                <input
                    type="date"
                    name="date_of_birth"
                    value={form.date_of_birth}
                    onChange={handleChange}
                />

                <input
                    name="phone"
                    placeholder="Phone Number"
                    value={form.phone}
                    onChange={handleChange}
                />

                <textarea
                    name="address"
                    placeholder="Address"
                    value={form.address}
                    onChange={handleChange}
                />

                <button type="submit">
                    {editingId ? "Update Student" : "Register Student"}
                </button>

                {editingId && (
                    <button type="button" onClick={resetForm}>
                        Cancel
                    </button>
                )}
            </form>

            <hr />

            <h2>Student List ({filteredStudents.length})</h2>

            <input
                placeholder="Search students..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />

            {loading ? (
                <p>Loading students...</p>
            ) : (
                <table border="1" cellPadding="10" cellSpacing="0">
                    <thead>
                        <tr>
                            <th>Registration No.</th>
                            <th>First Name</th>
                            <th>Last Name</th>
                            <th>Form</th>
                            <th>Repeater</th>
                            <th>Phone</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {filteredStudents.map((student) => (
                            <tr key={student.id}>
                                <td>{student.student_reg}</td>
                                <td>{student.first_name}</td>
                                <td>{student.last_name}</td>

                                <td>
                                    {getClassroomName(student.classroom)}
                                </td>

                                <td>
                                    {student.is_repeater ? "Yes" : "No"}
                                </td>

                                <td>{student.phone}</td>

                                <td>
                                    <button onClick={() => handleEdit(student)}>
                                        Edit
                                    </button>

                                    <button onClick={() => handleDelete(student.id)}>
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        ))}

                        {filteredStudents.length === 0 && (
                            <tr>
                                <td colSpan="7">No students found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            )}
        </div>
    );
}

export default Student;
