
import { useEffect, useState } from "react";
import "../styles/Dashboard.css";

const API_URL = "http://localhost:8000/api";

function AdminDashboard() {
    const [stats, setStats] = useState({
        total_students: 0,
        total_teachers: 0,
        total_classes: 0,
        total_examinations: 0,
        upcoming_examinations: 0,
        ongoing_examinations: 0,
        completed_examinations: 0,
        total_results: 0,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchDashboardStats = async () => {
            try {
                const response = await fetch(
                    `${API_URL}/dashboard/`,
                    {
                        method: "GET",
                        credentials: "include",
                    }
                );

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(
                        errorData.detail || `Request failed: ${response.status}`
                    );
                }

                const data = await response.json();

                setStats({
                    total_students: data.total_students ?? 0,
                    total_teachers: data.total_teachers ?? 0,
                    total_classes: data.total_classes ?? 0,
                    total_examinations: data.total_examinations ?? 0,
                    upcoming_examinations: data.upcoming_examinations ?? 0,
                    ongoing_examinations: data.ongoing_examinations ?? 0,
                    completed_examinations: data.completed_examinations ?? 0,
                    total_results: data.total_results ?? 0,
                });

            } catch (err) {
                console.error("Dashboard error:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardStats();
    }, []);

    if (loading) {
        return (
            <div className="dashboard-content">
                <h2>Loading dashboard...</h2>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-content">
                <h2>Dashboard Overview</h2>
                <p style={{ color: "red" }}>{error}</p>
                <button onClick={() => window.location.reload()}>
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="dashboard-content">
            <h2>Dashboard Overview</h2>
            <p>Here's what's happening in your school today.</p>

            <div className="stats-container">

                <div className="stat-card">
                    <h3>Total Students</h3>
                    <h1>{stats.total_students}</h1>
                </div>

                <div className="stat-card">
                    <h3>Total Teachers</h3>
                    <h1>{stats.total_teachers}</h1>
                </div>

                <div className="stat-card">
                    <h3>Total Classes</h3>
                    <h1>{stats.total_classes}</h1>
                </div>

                <div className="stat-card">
                    <h3>Total Examinations</h3>
                    <h1>{stats.total_examinations}</h1>
                </div>

                <div className="stat-card">
                    <h3>Upcoming Examinations</h3>
                    <h1>{stats.upcoming_examinations}</h1>
                </div>

                <div className="stat-card">
                    <h3>Ongoing Examinations</h3>
                    <h1>{stats.ongoing_examinations}</h1>
                </div>

                <div className="stat-card">
                    <h3>Completed Examinations</h3>
                    <h1>{stats.completed_examinations}</h1>
                </div>

                <div className="stat-card">
                    <h3>Total Results</h3>
                    <h1>{stats.total_results}</h1>
                </div>

            </div>
        </div>
    );
}

export default AdminDashboard;
