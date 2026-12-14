
import React, { useCallback, useEffect, useState } from "react";

const API_BASE = "http://localhost:8000";
const API = `${API_BASE}/api`;

function getCookie(name) {
  const cookies = document.cookie ? document.cookie.split(";") : [];

  for (const cookie of cookies) {
    const trimmed = cookie.trim();

    if (trimmed.startsWith(`${name}=`)) {
      return decodeURIComponent(trimmed.substring(name.length + 1));
    }
  }

  return "";
}


async function apiRequest(endpoint, options = {}) {
    const method = options.method || "GET";

    // Obtain CSRF cookie before making requests
    if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
        await fetch(`${API}/csrf/`, {
            method: "GET",
            credentials: "include",
        });
    }

    const csrfToken = getCookie("csrftoken");

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
        if (csrfToken) {
            headers["X-CSRFToken"] = csrfToken;
        }
    }

    const response = await fetch(`${API}${endpoint}`, {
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
        data = { detail: text || "Invalid server response" };
    }

    if (!response.ok) {
        throw new Error(
            data?.detail ||
            data?.message ||
            `Request failed: ${response.status}`
        );
    }

    return data;
}


function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function Fee() {
  const [activeTab, setActiveTab] = useState("dashboard");

  const [structures, setStructures] = useState([]);
  const [studentFees, setStudentFees] = useState([]);
  const [payments, setPayments] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [structureForm, setStructureForm] = useState({
    academic_year: "",
    term: "",
    classroom: "",
    amount: "",
  });

  const [studentFeeForm, setStudentFeeForm] = useState({
    student: "",
    fee_structure: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    student_fee: "",
    amount: "",
    payment_method: "Cash",
    reference_number: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [structureData, studentFeeData, paymentData] =
        await Promise.all([
          apiRequest("/fee-structures/"),
          apiRequest("/student-fees/"),
          apiRequest("/payments/"),
        ]);

      setStructures(getList(structureData));
      setStudentFees(getList(studentFeeData));
      setPayments(getList(paymentData));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleStructureSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const payload = {
        academic_year: Number(structureForm.academic_year),
        term: Number(structureForm.term),
        amount: Number(structureForm.amount),
      };

      if (structureForm.classroom) {
        payload.classroom = Number(structureForm.classroom);
      }

      await apiRequest("/fee-structures/", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setStructureForm({
        academic_year: "",
        term: "",
        classroom: "",
        amount: "",
      });

      setSuccess("Fee structure created successfully.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleStudentFeeSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      await apiRequest("/student-fees/", {
        method: "POST",
        body: JSON.stringify({
          student: Number(studentFeeForm.student),
          fee_structure: Number(studentFeeForm.fee_structure),
        }),
      });

      setStudentFeeForm({
        student: "",
        fee_structure: "",
      });

      setSuccess("Student fee account created successfully.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      await apiRequest("/payments/", {
        method: "POST",
        body: JSON.stringify({
          student_fee: Number(paymentForm.student_fee),
          amount: Number(paymentForm.amount),
          payment_method: paymentForm.payment_method,
          reference_number: paymentForm.reference_number,
        }),
      });

      setPaymentForm({
        student_fee: "",
        amount: "",
        payment_method: "Cash",
        reference_number: "",
      });

      setSuccess("Payment recorded successfully.");
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  const totalCollected = payments
    .filter(payment => payment.status === "Confirmed")
    .reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
    );

  const totalBalance = studentFees.reduce(
    (total, fee) => total + Number(fee.balance || 0),
    0
  );

  const totalRequired = studentFees.reduce(
    (total, fee) => total + Number(fee.amount_required || 0),
    0
  );

  return (
    <div className="fee-page">
      <h1>Fee Management</h1>

      {error && <p role="alert">{error}</p>}
      {success && <p>{success}</p>}
      {loading && <p>Loading fee information...</p>}

      <nav>
        <button onClick={() => setActiveTab("dashboard")}>
          Dashboard
        </button>

        <button onClick={() => setActiveTab("structures")}>
          Fee Structures
        </button>

        <button onClick={() => setActiveTab("student-fees")}>
          Student Fees
        </button>

        <button onClick={() => setActiveTab("payments")}>
          Payments
        </button>
      </nav>

      {activeTab === "dashboard" && (
        <section>
          <h2>Fee Dashboard</h2>

          <p>Total Required: KSh {totalRequired.toLocaleString()}</p>
          <p>Total Collected: KSh {totalCollected.toLocaleString()}</p>
          <p>Outstanding Balance: KSh {totalBalance.toLocaleString()}</p>

          <p>Fee Structures: {structures.length}</p>
          <p>Student Fee Accounts: {studentFees.length}</p>
          <p>Payments Recorded: {payments.length}</p>
        </section>
      )}

      {activeTab === "structures" && (
        <section>
          <h2>Create Fee Structure</h2>

          <form onSubmit={handleStructureSubmit}>
            <label>Academic Year ID</label>
            <input
              type="number"
              required
              value={structureForm.academic_year}
              onChange={(e) =>
                setStructureForm({
                  ...structureForm,
                  academic_year: e.target.value,
                })
              }
            />

            <label>Term ID</label>
            <input
              type="number"
              required
              value={structureForm.term}
              onChange={(e) =>
                setStructureForm({
                  ...structureForm,
                  term: e.target.value,
                })
              }
            />

            <label>Classroom ID (optional)</label>
            <input
              type="number"
              value={structureForm.classroom}
              onChange={(e) =>
                setStructureForm({
                  ...structureForm,
                  classroom: e.target.value,
                })
              }
            />

            <label>Fee Amount (KSh)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={structureForm.amount}
              onChange={(e) =>
                setStructureForm({
                  ...structureForm,
                  amount: e.target.value,
                })
              }
            />

            <button type="submit">Save Fee Structure</button>
          </form>

          <h2>Fee Structures</h2>

          {structures.map((item) => (
            <div key={item.id}>
              <p>Structure ID: {item.id}</p>
              <p>Academic Year: {item.academic_year}</p>
              <p>Term: {item.term}</p>
              <p>Classroom: {item.classroom ?? "All classes"}</p>
              <p>Amount: KSh {item.amount}</p>
              <hr />
            </div>
          ))}
        </section>
      )}

      {activeTab === "student-fees" && (
        <section>
          <h2>Create Student Fee Account</h2>

          <form onSubmit={handleStudentFeeSubmit}>
            <label>Student ID</label>
            <input
              type="number"
              required
              value={studentFeeForm.student}
              onChange={(e) =>
                setStudentFeeForm({
                  ...studentFeeForm,
                  student: e.target.value,
                })
              }
            />

            <label>Fee Structure ID</label>
            <input
              type="number"
              required
              value={studentFeeForm.fee_structure}
              onChange={(e) =>
                setStudentFeeForm({
                  ...studentFeeForm,
                  fee_structure: e.target.value,
                })
              }
            />

            <button type="submit">Create Student Fee Account</button>
          </form>

          <h2>Student Fee Accounts</h2>

          {studentFees.map((fee) => (
            <div key={fee.id}>
              <p>Account ID: {fee.id}</p>
              <p>Student: {fee.student}</p>
              <p>Fee Structure: {fee.fee_structure}</p>
              <p>Required: KSh {fee.amount_required}</p>
              <p>Paid: KSh {fee.amount_paid}</p>
              <p>Balance: KSh {fee.balance}</p>
              <p>Status: {fee.payment_status || "Not provided"}</p>
              <hr />
            </div>
          ))}
        </section>
      )}

      {activeTab === "payments" && (
        <section>
          <h2>Record Student Payment</h2>

          <form onSubmit={handlePaymentSubmit}>
            <label>Student Fee Account</label>

            <select
              required
              value={paymentForm.student_fee}
              onChange={(e) =>
                setPaymentForm({
                  ...paymentForm,
                  student_fee: e.target.value,
                })
              }
            >
              <option value="">Select Student Fee Account</option>

              {studentFees
                .filter((fee) => Number(fee.balance) > 0)
                .map((fee) => (
                  <option key={fee.id} value={fee.id}>
                    Account #{fee.id} - Student {fee.student} -
                    Balance: KSh {fee.balance}
                  </option>
                ))}
            </select>

            <label>Payment Amount (KSh)</label>

            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={paymentForm.amount}
              onChange={(e) =>
                setPaymentForm({
                  ...paymentForm,
                  amount: e.target.value,
                })
              }
            />

            <label>Payment Method</label>

            <select
              value={paymentForm.payment_method}
              onChange={(e) =>
                setPaymentForm({
                  ...paymentForm,
                  payment_method: e.target.value,
                })
              }
            >
              <option value="Cash">Cash</option>
              <option value="M-Pesa">M-Pesa</option>
              <option value="Bank">Bank</option>
            </select>

            <label>Reference Number</label>

            <input
              type="text"
              value={paymentForm.reference_number}
              onChange={(e) =>
                setPaymentForm({
                  ...paymentForm,
                  reference_number: e.target.value,
                })
              }
            />

            <button type="submit">Record Payment</button>
          </form>

          <h2>Payment History</h2>

          {payments.map((payment) => (
            <div key={payment.id}>
              <p>Payment ID: {payment.id}</p>
              <p>Student Fee Account: {payment.student_fee}</p>
              <p>Amount: KSh {payment.amount}</p>
              <p>Method: {payment.payment_method}</p>
              <p>Status: {payment.status}</p>
              <p>Reference: {payment.reference_number || "N/A"}</p>
              <p>Date: {payment.payment_date}</p>
              <hr />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default Fee;