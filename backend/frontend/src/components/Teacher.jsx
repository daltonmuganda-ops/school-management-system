
import React, { useEffect, useState } from "react";

const API_URL = "http://localhost:8000/api";
const TEACHER_URL = `${API_URL}/teachers/`;
const CLASSROOM_URL = `${API_URL}/classrooms/`;
const SUBJECT_URL = `${API_URL}/subjects/`;

const initialForm = {
    teacher_reg: "",
    user: "",
    position: "",
    first_name: "",
    last_name: "",
    phone: "",
    address: "",
    subjects: [],
    led_subjects: [],
    class_teacher_of: "",
};

function getCookie(name) {
    const cookies = document.cookie.split(";");

    for (const cookie of cookies) {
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
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    if (response.status === 204) return null;

    return response.json();
}

function getList(data) {
    return Array.isArray(data) ? data : data.results || [];
}

function Teacher() {
    const [teachers, setTeachers] = useState([]);
    const [classrooms, setClassrooms] = useState([]);
    const [subjects, setSubjects] = useState([]);

    const [form, setForm] = useState(initialForm);
    const [editingId, setEditingId] = useState(null);
    const [selectedTeacher, setSelectedTeacher] = useState(null);

    const [search, setSearch] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadTeachers();
        loadClassrooms();
        loadSubjects();
    }, []);

    async function loadTeachers() {
        try {
            setLoading(true);
            setError("");

            const data = await apiRequest(TEACHER_URL);
            setTeachers(getList(data));

        } catch (err) {
            console.error("Teacher loading error:", err);
            setError(err.message);

        } finally {
            setLoading(false);
        }
    }

    async function loadClassrooms() {
        try {
            const data = await apiRequest(CLASSROOM_URL);
            setClassrooms(getList(data));
        } catch (err) {
            console.error("Classroom loading error:", err);
        }
    }

    async function loadSubjects() {
        try {
            const data = await apiRequest(SUBJECT_URL);
            setSubjects(getList(data));
        } catch (err) {
            console.error("Subject loading error:", err);
        }
    }

    function handleChange(e) {
        const { name, value } = e.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    }

    function handleMultiSelect(e) {
        const values = Array.from(
            e.target.selectedOptions,
            (option) => Number(option.value)
        );

        setForm((previous) => ({
            ...previous,
            [e.target.name]: values,
        }));
    }

    function resetForm() {
        setForm(initialForm);
        setEditingId(null);
    }

    async function handleSubmit(e) {
        e.preventDefault();

        setError("");
        setMessage("");
        setLoading(true);

        const payload = {
            ...form,
            user: Number(form.user),
            subjects: form.subjects.map(Number),
            led_subjects: form.led_subjects.map(Number),
            class_teacher_of: form.class_teacher_of
                ? Number(form.class_teacher_of)
                : null,
        };

        try {
            if (editingId) {
                await apiRequest(`${TEACHER_URL}${editingId}/`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });

                setMessage("Teacher information updated successfully.");

            } else {
                await apiRequest(TEACHER_URL, {
                    method: "POST",
                    body: JSON.stringify(payload),
                });

                setMessage("Teacher registered successfully.");
            }

            resetForm();
            await loadTeachers();

        } catch (err) {
            console.error("Saving teacher error:", err);
            setError(err.message);

        } finally {
            setLoading(false);
        }
    }

    function handleEdit(teacher) {
        setEditingId(teacher.id);

        setForm({
            teacher_reg: teacher.teacher_reg || "",
            user: teacher.user || "",
            position: teacher.position || "",
            first_name: teacher.first_name || "",
            last_name: teacher.last_name || "",
            phone: teacher.phone || "",
            address: teacher.address || "",
            subjects: teacher.subjects || [],
            led_subjects: teacher.led_subjects || [],
            class_teacher_of: teacher.class_teacher_of || "",
        });

        setSelectedTeacher(null);

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    }

    async function handleDelete(id) {
        if (!window.confirm("Are you sure you want to delete this teacher?")) {
            return;
        }

        try {
            setError("");

            await apiRequest(`${TEACHER_URL}${id}/`, {
                method: "DELETE",
            });

            setMessage("Teacher deleted successfully.");
            setSelectedTeacher(null);

            await loadTeachers();

        } catch (err) {
            console.error("Deleting teacher error:", err);
            setError(err.message);
        }
    }

    function getClassroomName(id) {
        const classroom = classrooms.find(
            (room) => room.id === id
        );

        return classroom
            ? classroom.name || classroom.class_name ||
                classroom.classroom_name || `Classroom ${id}`
            : id || "Not assigned";
    }

    function getSubjectNames(ids) {
        if (!Array.isArray(ids)) return "None";

        return ids.map((id) => {
            const subject = subjects.find(
                (item) => item.id === id
            );

            return subject
                ? subject.name || subject.subject_name || `Subject ${id}`
                : `Subject ${id}`;
        }).join(", ") || "None";
    }

    const filteredTeachers = teachers.filter((teacher) =>
        `${teacher.teacher_reg} ${teacher.first_name} ${teacher.last_name}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    return (
        <div className="teacher-container">

            <h1>Teacher Management</h1>
            <p>Register, view and manage school teachers.</p>

            {message && (
                <p style={{ color: "green" }}>{message}</p>
            )}

            {error && (
                <p style={{ color: "red", whiteSpace: "pre-wrap" }}>
                    {error}
                </p>
            )}

            <section className="teacher-form-card">

                <h2>
                    {editingId ? "Update Teacher" : "Register New Teacher"}
                </h2>

                <form onSubmit={handleSubmit}>

                    <label>Teacher Registration Number *</label>
                    <input
                        name="teacher_reg"
                        value={form.teacher_reg}
                        onChange={handleChange}
                        required
                    />

                    <label>Existing User ID *</label>
                    <input
                        type="number"
                        name="user"
                        value={form.user}
                        onChange={handleChange}
                        required
                    />

                    <label>Position *</label>
                    <select
                        name="position"
                        value={form.position}
                        onChange={handleChange}
                        required
                    >
                        <option value="">Select Position</option>
                        <option value="headteacher">Headteacher</option>
                        <option value="deputy_headteacher">Deputy Headteacher</option>
                        <option value="senior_teacher">Senior Teacher</option>
                        <option value="class_teacher">Class Teacher</option>
                        <option value="subject_teacher">Subject Teacher</option>
                    </select>

                    <label>First Name *</label>
                    <input
                        name="first_name"
                        value={form.first_name}
                        onChange={handleChange}
                        required
                    />

                    <label>Last Name *</label>
                    <input
                        name="last_name"
                        value={form.last_name}
                        onChange={handleChange}
                        required
                    />

                    <label>Phone Number</label>
                    <input
                        name="phone"
                        value={form.phone}
                        onChange={handleChange}
                    />

                    <label>Address</label>
                    <textarea
                        name="address"
                        value={form.address}
                        onChange={handleChange}
                    />

                    <label>Subjects Taught</label>
                    <select
                        multiple
                        name="subjects"
                        value={form.subjects.map(String)}
                        onChange={handleMultiSelect}
                    >
                        {subjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                                {subject.name || subject.subject_name || `Subject ${subject.id}`}
                            </option>
                        ))}
                    </select>

                    <small>Hold Ctrl to select multiple subjects.</small>

                    <label>Subjects Led</label>
                    <select
                        multiple
                        name="led_subjects"
                        value={form.led_subjects.map(String)}
                        onChange={handleMultiSelect}
                    >
                        {subjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                                {subject.name || subject.subject_name || `Subject ${subject.id}`}
                            </option>
                        ))}
                    </select>

                    <small>Hold Ctrl to select multiple subjects.</small>

                    <label>Class Teacher Assignment</label>
                    <select
                        name="class_teacher_of"
                        value={form.class_teacher_of}
                        onChange={handleChange}
                    >
                        <option value="">Not Assigned</option>

                        {classrooms.map((room) => (
                            <option key={room.id} value={room.id}>
                                {room.name || room.class_name || room.classroom_name || `Classroom ${room.id}`}
                            </option>
                        ))}
                    </select>

                    <button type="submit" disabled={loading}>
                        {loading
                            ? "Saving..."
                            : editingId
                                ? "Save Changes"
                                : "Register Teacher"}
                    </button>

                    {editingId && (
                        <button type="button" onClick={resetForm}>
                            Cancel
                        </button>
                    )}

                </form>
            </section>

            <hr />

            <section>
                <h2>Registered Teachers ({teachers.length})</h2>

                <input
                    type="text"
                    placeholder="Search teachers..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                {loading ? (
                    <p>Loading teachers...</p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table border="1" cellPadding="10" cellSpacing="0">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Registration No.</th>
                                    <th>First Name</th>
                                    <th>Last Name</th>
                                    <th>Position</th>
                                    <th>Phone</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredTeachers.map((teacher, index) => (
                                    <tr key={teacher.id}>
                                        <td>{index + 1}</td>
                                        <td>{teacher.teacher_reg}</td>
                                        <td>{teacher.first_name}</td>
                                        <td>{teacher.last_name}</td>
                                        <td>{teacher.position?.replaceAll("_", " ")}</td>
                                        <td>{teacher.phone || "Not provided"}</td>

                                        <td>
                                            <button onClick={() => setSelectedTeacher(teacher)}>
                                                View
                                            </button>

                                            <button onClick={() => handleEdit(teacher)}>
                                                Edit
                                            </button>

                                            <button onClick={() => handleDelete(teacher.id)}>
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}

                                {filteredTeachers.length === 0 && (
                                    <tr>
                                        <td colSpan="7">No teachers found.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {selectedTeacher && (
                <section className="teacher-profile-card">
                    <h2>
                        {selectedTeacher.first_name} {selectedTeacher.last_name}
                    </h2>

                    <p><strong>Registration:</strong> {selectedTeacher.teacher_reg}</p>
                    <p><strong>Position:</strong> {selectedTeacher.position?.replaceAll("_", " ")}</p>
                    <p><strong>User ID:</strong> {selectedTeacher.user}</p>
                    <p><strong>Phone:</strong> {selectedTeacher.phone || "Not provided"}</p>
                    <p><strong>Address:</strong> {selectedTeacher.address || "Not provided"}</p>
                    <p><strong>Class Teacher Of:</strong> {getClassroomName(selectedTeacher.class_teacher_of)}</p>
                    <p><strong>Subjects Taught:</strong> {getSubjectNames(selectedTeacher.subjects)}</p>
                    <p><strong>Subjects Led:</strong> {getSubjectNames(selectedTeacher.led_subjects)}</p>

                    <button onClick={() => handleEdit(selectedTeacher)}>
                        Edit Teacher
                    </button>

                    <button onClick={() => setSelectedTeacher(null)}>
                        Close Profile
                    </button>
                </section>
            )}

        </div>
    );
}

export default Teacher;
