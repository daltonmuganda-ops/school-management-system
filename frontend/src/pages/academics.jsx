
import { useState } from "react";
import "../styles/Academics.css";

const FORM_OPTIONS = [
    "Form 1",
    "Form 2",
    "Form 3",
    "Form 4",
];

const pages = [
    ["academic-years", "Academic Years"],
    ["forms", "Forms"],
    ["terms", "School Terms"],
    ["classrooms", "Classrooms"],
    ["subjects", "School Subjects"],
    ["class-subjects", "Class Subject Assignments"],
    ["attendance", "Attendance Management"],
    ["attendance-report", "Attendance Report"],
];

function Table({ columns, rows, empty = "No records available." }) {
    return (
        <div className="academics-table-wrap">
            <table className="academics-table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column}>{column}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.length > 0 ? (
                        rows.map((row, i) => (
                            <tr key={row.id ?? i}>
                                {row.cells.map((cell, j) => (
                                    <td key={j}>{cell}</td>
                                ))}
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td
                                className="academics-empty"
                                colSpan={columns.length}
                            >
                                {empty}
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

function Status({ value }) {
    const key = String(value || "").toLowerCase();

    const cls =
        key === "present" || key === "current"
            ? "success"
            : key === "absent" || key === "inactive"
                ? "danger"
                : "warning";

    return (
        <span className={`academics-status ${cls}`}>
            {value || "—"}
        </span>
    );
}

function Field({
    label,
    name,
    value,
    onChange,
    type = "text",
    required = false,
    options,
    placeholder,
}) {
    return (
        <label className="academics-field">
            <span>{label}{required && " *"}</span>

            {options ? (
                <select
                    name={name}
                    value={value ?? ""}
                    onChange={onChange}
                    required={required}
                >
                    <option value="">Select {label}</option>
                    {options.map((option) => (
                        <option
                            key={option.value ?? option}
                            value={option.value ?? option}
                        >
                            {option.label ?? option}
                        </option>
                    ))}
                </select>
            ) : type === "textarea" ? (
                <textarea
                    name={name}
                    value={value ?? ""}
                    onChange={onChange}
                    placeholder={placeholder}
                    required={required}
                />
            ) : (
                <input
                    name={name}
                    type={type}
                    value={value ?? ""}
                    onChange={onChange}
                    placeholder={placeholder}
                    required={required}
                    min={type === "number" ? 1 : undefined}
                />
            )}
        </label>
    );
}

export default function Academics({
    academicYears = [],
    terms = [],
    classrooms = [],
    subjects = [],
    classSubjects = [],
    students = [],
    attendanceRecords = [],
    onSave,
    onDelete,
    loading = false,
    loadError = "",
    onRefresh,
}) {
    const [page, setPage] = useState("academic-years");
    const [selected, setSelected] = useState(null);
    const [form, setForm] = useState({});
    const [editing, setEditing] = useState(false);
    const [notice, setNotice] = useState("");
    const [saving, setSaving] = useState(false);

    // Change Academics section without leaving the dashboard page
    const changePage = (next) => {
        setPage(next);
        setSelected(null);
        setEditing(false);
        setForm({});
        setNotice("");
    };

    const updateField = (e) => {
        const { name, value, type, checked } = e.target;

        setForm((old) => ({
            ...old,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const startForm = (kind, item = null, selectedForm = "") => {
        setSelected({ kind, item });
        setEditing(true);

        if (item) {
            setForm({
                ...item,
                academic_year:
                    item.academic_year?.id ?? item.academic_year ?? "",
                classroom:
                    item.classroom?.id ?? item.classroom ?? "",
                subject:
                    item.subject?.id ?? item.subject ?? "",
                student: item.student?.id ?? item.student ?? "",
                is_current: Boolean(item.is_current),
                form: item.form || "Form 1",
                capacity: item.capacity ?? 40,
            });
        } else if (kind === "classroom") {
            setForm({
                form: selectedForm || "Form 1",
                name: "",
                capacity: 40,
            });
        } else if (kind === "academic-year") {
            setForm({
                year: new Date().getFullYear(),
                is_current: false,
            });
        } else if (kind === "attendance") {
            setForm({
                student: "",
                classroom: "",
                date: new Date().toISOString().slice(0, 10),
                status: "Present",
                remarks: "",
            });
        } else {
            setForm({});
        }

        setNotice("");
    };

    const selectForm = (formName) => {
        setPage("classrooms");
        startForm("classroom", null, formName);
    };

    const save = async (e) => {
        e.preventDefault();

        if (!selected || !onSave) {
            setNotice("Saving is not connected.");
            return;
        }

        const kind = selected.kind;
        let payload = {};

        if (kind === "academic-year") {
            if (!form.year || Number(form.year) < 2000) {
                setNotice("Enter a valid academic year.");
                return;
            }

            payload = {
                year: Number(form.year),
                is_current: Boolean(form.is_current),
            };
        }

        if (kind === "term") {
            if (
                !form.academic_year ||
                !form.name ||
                !form.start_date ||
                !form.end_date
            ) {
                setNotice("Please complete all required term fields.");
                return;
            }

            if (form.end_date < form.start_date) {
                setNotice("The end date cannot be before the start date.");
                return;
            }

            payload = {
                academic_year: Number(form.academic_year),
                name: form.name,
                start_date: form.start_date,
                end_date: form.end_date,
            };
        }

        if (kind === "classroom") {
            if (!FORM_OPTIONS.includes(form.form)) {
                setNotice("Please select Form 1, Form 2, Form 3 or Form 4.");
                return;
            }

            if (!form.name?.trim()) {
                setNotice("Please enter the classroom name.");
                return;
            }

            if (
                !Number.isInteger(Number(form.capacity)) ||
                Number(form.capacity) < 1
            ) {
                setNotice("Enter a valid classroom capacity.");
                return;
            }

            const duplicate = classrooms.some(
                (c) =>
                    String(c.form).toLowerCase() ===
                    String(form.form).toLowerCase() &&
                    String(c.name).trim().toLowerCase() ===
                    form.name.trim().toLowerCase() &&
                    String(c.id) !== String(selected.item?.id)
            );

            if (duplicate) {
                setNotice(`${form.form} ${form.name} already exists.`);
                return;
            }

            payload = {
                form: form.form,
                name: form.name.trim(),
                capacity: Number(form.capacity),
            };
        }

        if (kind === "subject") {
            if (!form.name?.trim() || !form.code?.trim()) {
                setNotice("Subject name and subject code are required.");
                return;
            }

            payload = {
                name: form.name.trim(),
                code: form.code.trim(),
                description: form.description || "",
            };
        }

        if (kind === "class-subject") {
            if (!form.classroom || !form.subject) {
                setNotice("Please select a classroom and a subject.");
                return;
            }

            payload = {
                classroom: Number(form.classroom),
                subject: Number(form.subject),
            };
        }

        if (kind === "attendance") {
            if (
                !form.student ||
                !form.classroom ||
                !form.date ||
                !form.status
            ) {
                setNotice("Please complete all required attendance fields.");
                return;
            }

            payload = {
                student: Number(form.student),
                classroom: Number(form.classroom),
                date: form.date,
                status: form.status,
                remarks: form.remarks || "",
            };
        }

        try {
            setSaving(true);
            console.log("Attendance payload:", payload);

            await onSave(kind, payload, selected.item?.id);

            setNotice(
                selected.item
                    ? "Record updated successfully."
                    : "Record created successfully."
            );

            setEditing(false);
            setSelected(null);
            setForm({});
        } catch (error) {
            setNotice(error.message || "Unable to save the record.");
        } finally {
            setSaving(false);
        }
    };

    const remove = async (kind, item) => {
        if (!window.confirm("Are you sure you want to delete this record?")) {
            return;
        }

        try {
            await onDelete(kind, item.id);
            setNotice("Record deleted successfully.");
        } catch (error) {
            setNotice(error.message || "Unable to delete the record.");
        }
    };

    const stats = {
        total: attendanceRecords.length,
        present: attendanceRecords.filter(
            (r) => r.status === "Present"
        ).length,
        absent: attendanceRecords.filter(
            (r) => r.status === "Absent"
        ).length,
        late: attendanceRecords.filter(
            (r) => r.status === "Late"
        ).length,
    };

    const heading =
        pages.find((p) => p[0] === page)?.[1] || "Academics";

    const renderForm = (title, fields, submitText) => (
        <section className="academics-panel">
            <div className="academics-panel-head">
                <h3>{title}</h3>
            </div>

            <form className="academics-form" onSubmit={save}>
                <div className="academics-form-grid">
                    {fields.map((field) => (
                        <Field
                            key={field.name}
                            {...field}
                            value={form[field.name] ?? ""}
                            onChange={updateField}
                        />
                    ))}
                </div>

                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        type="submit"
                        disabled={saving}
                    >
                        {saving ? "Saving..." : submitText}
                    </button>

                    <button
                        className="academics-btn light"
                        type="button"
                        disabled={saving}
                        onClick={() => {
                            setEditing(false);
                            setSelected(null);
                            setForm({});
                            setNotice("");
                        }}
                    >
                        Cancel
                    </button>
                </div>

                {notice && (
                    <p className="academics-notice">{notice}</p>
                )}
            </form>
        </section>
    );

    let content;

    // CREATE AND UPDATE FORMS
    if (editing && selected) {
        if (selected.kind === "academic-year") {
            content = renderForm(
                selected.item ? "Update Academic Year" : "Create Academic Year",
                [
                    {
                        label: "Academic Year",
                        name: "year",
                        type: "number",
                        required: true,
                    },
                    {
                        label: "Is Current Academic Year",
                        name: "is_current",
                        options: [
                            { value: true, label: "Yes" },
                            { value: false, label: "No" },
                        ],
                    },
                ],
                selected.item ? "Update Academic Year" : "Save Academic Year"
            );
        } else if (selected.kind === "term") {
            content = renderForm(
                selected.item ? "Update School Term" : "Create School Term",
                [
                    {
                        label: "Academic Year",
                        name: "academic_year",
                        required: true,
                        options: academicYears.map((y) => ({
                            value: y.id,
                            label: y.year,
                        })),
                    },
                    {
                        label: "Term Name",
                        name: "name",
                        required: true,
                        options: ["Term 1", "Term 2", "Term 3"],
                    },
                    {
                        label: "Start Date",
                        name: "start_date",
                        type: "date",
                        required: true,
                    },
                    {
                        label: "End Date",
                        name: "end_date",
                        type: "date",
                        required: true,
                    },
                ],
                selected.item ? "Update Term" : "Save Term"
            );
        } else if (selected.kind === "classroom") {
            content = renderForm(
                selected.item ? "Update Classroom" : "Create Classroom",
                [
                    {
                        label: "Select Form",
                        name: "form",
                        required: true,
                        options: FORM_OPTIONS,
                    },
                    {
                        label: "Classroom Name",
                        name: "name",
                        required: true,
                        placeholder: "Enter class name e.g. A, B, C",
                    },
                    {
                        label: "Maximum Capacity",
                        name: "capacity",
                        type: "number",
                        required: true,
                    },
                ],
                selected.item ? "Update Classroom" : "Create Classroom"
            );
        } else if (selected.kind === "subject") {
            content = renderForm(
                selected.item ? "Update Subject" : "Create New Subject",
                [
                    { label: "Subject Name", name: "name", required: true },
                    { label: "Subject Code", name: "code", required: true },
                    {
                        label: "Subject Description",
                        name: "description",
                        type: "textarea",
                    },
                ],
                selected.item ? "Update Subject" : "Save Subject"
            );
        } else if (selected.kind === "class-subject") {
            content = renderForm(
                selected.item
                    ? "Update Class Subject Assignment"
                    : "Assign Subject to Classroom",
                [
                    {
                        label: "Classroom",
                        name: "classroom",
                        required: true,
                        options: classrooms.map((c) => ({
                            value: c.id,
                            label: `${c.form} ${c.name}`,
                        })),
                    },
                    {
                        label: "Subject",
                        name: "subject",
                        required: true,
                        options: subjects.map((s) => ({
                            value: s.id,
                            label: `${s.code} - ${s.name}`,
                        })),
                    },
                ],
                selected.item ? "Update Assignment" : "Save Assignment"
            );
        } else if (selected.kind === "attendance") {
            content = renderForm(
                selected.item ? "Update Attendance" : "Record Student Attendance",
                [
                    {
                        label: "Student",
                        name: "student",
                        required: true,
                        options: students.map((student) => ({
                            value: student.id,
                            label: `${student.student_reg} - ${student.first_name} ${student.last_name}`,
                        })),
                    },
                    {
                        label: "Classroom",
                        name: "classroom",
                        required: true,
                        options: classrooms.map((c) => ({
                            value: c.id,
                            label: `${c.form} ${c.name}`,
                        })),
                    },
                    {
                        label: "Date",
                        name: "date",
                        type: "date",
                        required: true,
                    },
                    {
                        label: "Attendance Status",
                        name: "status",
                        required: true,
                        options: ["Present", "Absent", "Late"],
                    },
                    {
                        label: "Remarks",
                        name: "remarks",
                        type: "textarea",
                    },
                ],
                selected.item ? "Update Attendance" : "Save Attendance"
            );
        }
    }

    // ACADEMIC YEARS
    else if (page === "academic-years") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("academic-year")}
                    >
                        + Add Academic Year
                    </button>
                </div>

                <Table
                    columns={["#", "Year", "Current", "Actions"]}
                    rows={academicYears.map((y, i) => ({
                        id: y.id,
                        cells: [
                            i + 1,
                            y.year,
                            <Status value={y.is_current ? "Current" : "Inactive"} />,
                            <div className="academics-row-actions">
                                <button
                                    className="academics-btn small light"
                                    onClick={() => startForm("academic-year", y)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="academics-btn small danger"
                                    onClick={() => remove("academic-year", y)}
                                >
                                    Delete
                                </button>
                            </div>,
                        ],
                    }))}
                    empty="No academic years have been registered."
                />
            </>
        );
    }

    // FORMS
    else if (page === "forms") {
        content = (
            <section className="academics-panel">
                <h3>Select a Form to Create Its Classroom</h3>
                <p>Choose a form below to register a classroom under it.</p>

                <div className="academics-actions">
                    {FORM_OPTIONS.map((formName) => (
                        <button
                            key={formName}
                            type="button"
                            className="academics-btn primary"
                            onClick={() => selectForm(formName)}
                        >
                            Select {formName}
                        </button>
                    ))}
                </div>
            </section>
        );
    }

    // SCHOOL TERMS
    else if (page === "terms") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("term")}
                    >
                        + Add School Term
                    </button>
                </div>

                <Table
                    columns={["Academic Year", "Term", "Start Date", "End Date", "Actions"]}
                    rows={terms.map((t) => ({
                        id: t.id,
                        cells: [
                            t.academic_year_year ?? t.academic_year,
                            t.name,
                            t.start_date,
                            t.end_date,
                            <div className="academics-row-actions">
                                <button
                                    className="academics-btn small light"
                                    onClick={() => startForm("term", t)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="academics-btn small danger"
                                    onClick={() => remove("term", t)}
                                >
                                    Delete
                                </button>
                            </div>,
                        ],
                    }))}
                    empty="No school terms registered."
                />
            </>
        );
    }

    // CLASSROOMS
    else if (page === "classrooms") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("classroom")}
                    >
                        + Register New Classroom
                    </button>
                </div>

                <Table
                    columns={["#", "Classroom Name", "Form", "Capacity", "Actions"]}
                    rows={classrooms.map((c, i) => ({
                        id: c.id,
                        cells: [
                            i + 1,
                            c.name,
                            c.form || "—",
                            c.capacity,
                            <div className="academics-row-actions">
                                <button
                                    className="academics-btn small info"
                                    onClick={() =>
                                        setSelected({
                                            kind: "classroom-detail",
                                            item: c,
                                        })
                                    }
                                >
                                    View
                                </button>
                                <button
                                    className="academics-btn small light"
                                    onClick={() => startForm("classroom", c)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="academics-btn small danger"
                                    onClick={() => remove("classroom", c)}
                                >
                                    Delete
                                </button>
                            </div>,
                        ],
                    }))}
                    empty="No classrooms registered."
                />
            </>
        );
    }

    // SUBJECTS
    else if (page === "subjects") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("subject")}
                    >
                        + Create New Subject
                    </button>
                </div>

                <Table
                    columns={["#", "Subject Code", "Subject Name", "Action"]}
                    rows={subjects.map((s, i) => ({
                        id: s.id,
                        cells: [
                            i + 1,
                            s.code,
                            s.name,
                            <div className="academics-row-actions">
                                <button
                                    className="academics-btn small info"
                                    onClick={() =>
                                        setSelected({
                                            kind: "subject-detail",
                                            item: s,
                                        })
                                    }
                                >
                                    View
                                </button>
                                <button
                                    className="academics-btn small light"
                                    onClick={() => startForm("subject", s)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="academics-btn small danger"
                                    onClick={() => remove("subject", s)}
                                >
                                    Delete
                                </button>
                            </div>,
                        ],
                    }))}
                    empty="No subjects registered."
                />
            </>
        );
    }

    // CLASS SUBJECT ASSIGNMENTS
    else if (page === "class-subjects") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("class-subject")}
                    >
                        + Assign Subject to Class
                    </button>
                </div>

                <Table
                    columns={["#", "Classroom", "Subject Code", "Subject Name", "Actions"]}
                    rows={classSubjects.map((x, i) => ({
                        id: x.id,
                        cells: [
                            i + 1,
                            x.classroom_name ?? x.classroom,
                            x.subject_code ?? x.subject,
                            x.subject_name ?? "—",
                            <div className="academics-row-actions">
                                <button
                                    className="academics-btn small light"
                                    onClick={() => startForm("class-subject", x)}
                                >
                                    Edit
                                </button>
                                <button
                                    className="academics-btn small danger"
                                    onClick={() => remove("class-subject", x)}
                                >
                                    Delete
                                </button>
                            </div>,
                        ],
                    }))}
                    empty="No subjects assigned to classrooms."
                />
            </>
        );
    }

    // ATTENDANCE
    else if (page === "attendance") {
        content = (
            <>
                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("attendance")}
                    >
                        + Record Attendance
                    </button>

                    <button
                        className="academics-btn success-btn"
                        onClick={() => changePage("attendance-report")}
                    >
                        View Attendance Report
                    </button>
                </div>

                <section className="academics-panel">
                    <h3>Attendance Records</h3>

                    <Table
                        columns={["#", "Student", "Classroom", "Date", "Status", "Remarks", "Actions"]}
                        rows={attendanceRecords.map((r, i) => ({
                            id: r.id,
                            cells: [
                                i + 1,
                                r.student_name ?? r.student,
                                r.classroom_name ?? r.classroom,
                                r.date,
                                <Status value={r.status} />,
                                r.remarks || "-",
                                <div className="academics-row-actions">
                                    <button
                                        className="academics-btn small light"
                                        onClick={() => startForm("attendance", r)}
                                    >
                                        Edit
                                    </button>
                                    <button
                                        className="academics-btn small danger"
                                        onClick={() => remove("attendance", r)}
                                    >
                                        Delete
                                    </button>
                                </div>,
                            ],
                        }))}
                        empty="No attendance records available."
                    />
                </section>
            </>
        );
    }

    // ATTENDANCE REPORT
    else if (page === "attendance-report") {
        content = (
            <>
                <div className="academics-stats">
                    <div><span>Total Records</span><b>{stats.total}</b></div>
                    <div><span>Present</span><b>{stats.present}</b></div>
                    <div><span>Absent</span><b>{stats.absent}</b></div>
                    <div><span>Late</span><b>{stats.late}</b></div>
                </div>

                <section className="academics-panel">
                    <h3>Attendance Report</h3>

                    <Table
                        columns={["#", "Student", "Classroom", "Date", "Status"]}
                        rows={attendanceRecords.map((r, i) => ({
                            id: r.id,
                            cells: [
                                i + 1,
                                r.student_name ?? r.student,
                                r.classroom_name ?? r.classroom,
                                r.date,
                                <Status value={r.status} />,
                            ],
                        }))}
                    />

                    <button
                        className="academics-btn light"
                        onClick={() => changePage("attendance")}
                    >
                        Back to Attendance
                    </button>
                </section>
            </>
        );
    }

    // DETAILS
    else if (selected?.kind === "classroom-detail") {
        content = (
            <section className="academics-panel">
                <h3>{selected.item.name}</h3>
                <p><b>Classroom:</b> {selected.item.name}</p>
                <p><b>Form:</b> {selected.item.form}</p>
                <p><b>Capacity:</b> {selected.item.capacity} students</p>

                <div className="academics-actions">
                    <button
                        className="academics-btn primary"
                        onClick={() => startForm("classroom", selected.item)}
                    >
                        Edit Classroom
                    </button>
                    <button
                        className="academics-btn light"
                        onClick={() => setSelected(null)}
                    >
                        Back
                    </button>
                </div>
            </section>
        );
    } else if (selected?.kind === "subject-detail") {
        const assigned = classSubjects.filter(
            (x) =>
                String(x.subject?.id ?? x.subject) ===
                String(selected.item.id)
        );

        content = (
            <section className="academics-panel">
                <h3>{selected.item.name}</h3>
                <p><b>Subject Name:</b> {selected.item.name}</p>
                <p><b>Subject Code:</b> {selected.item.code}</p>
                <p><b>Description:</b> {selected.item.description || "—"}</p>

                <h4>Classes Offering This Subject</h4>
                <Table
                    columns={["#", "Classroom"]}
                    rows={assigned.map((x, i) => ({
                        id: x.id,
                        cells: [
                            i + 1,
                            x.classroom_name ?? x.classroom,
                        ],
                    }))}
                    empty="This subject has not been assigned to any class."
                />

                <button
                    className="academics-btn light"
                    onClick={() => setSelected(null)}
                >
                    Back
                </button>
            </section>
        );
    }

    const title =
        selected?.kind === "classroom-detail"
            ? "Classroom Details"
            : selected?.kind === "subject-detail"
                ? "Subject Details"
                : heading;

    return (
        <div className="academics-page">
            <div className="academics-heading">
                <div>
                    <p className="academics-eyebrow">
                        SCHOOL MANAGEMENT SYSTEM
                    </p>
                    <h2>{title}</h2>
                    <p>
                        Manage academic years, forms, school terms,
                        classrooms, subjects and student attendance.
                    </p>
                </div>
            </div>

            <nav className="academics-tabs">
                {pages.map(([id, label]) => (
                    <button
                        key={id}
                        className={page === id && !selected ? "active" : ""}
                        onClick={() => changePage(id)}
                    >
                        {label}
                    </button>
                ))}
            </nav>

            {loading && (
                <p className="academics-notice">
                    Loading Academics records...
                </p>
            )}

            {loadError && (
                <div className="academics-notice">
                    <p>{loadError}</p>
                    <button
                        className="academics-btn primary"
                        onClick={onRefresh}
                    >
                        Try Again
                    </button>
                </div>
            )}

            {notice && !editing && (
                <p className="academics-notice">{notice}</p>
            )}

            {content}
        </div>
    );
}
