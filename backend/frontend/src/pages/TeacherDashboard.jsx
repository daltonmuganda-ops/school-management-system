
import { useEffect, useState } from "react";

const API_URL = "http://localhost:8000/api";

function TeacherDashboard({ user, activePage }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadTeacherProfile() {
      try {
        const response = await fetch(`${API_URL}/my-profile/`, {
          credentials: "include",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Failed to load profile");
        }

        setProfile(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadTeacherProfile();
  }, []);

  if (loading) return <p>Loading teacher dashboard...</p>;
  if (error) return <p>{error}</p>;
  if (!profile) return <p>Teacher profile not found.</p>;

  return (
    <div className="dashboard-content">

      {activePage === "dashboard" && (
        <>
          <h2>Teacher Dashboard</h2>
          <p>Welcome, {profile.first_name || user?.username}!</p>

          <div className="stats-container">
            <div className="stat-card">
              <h3>Registration Number</h3>
              <h1>{profile.teacher_reg}</h1>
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

      {activePage === "profile" && (
        <>
          <h2>My Profile</h2>
          <p>Name: {profile.first_name} {profile.last_name}</p>
          <p>Registration: {profile.teacher_reg}</p>
          <p>Position: {profile.position}</p>
          <p>Phone: {profile.phone || "Not provided"}</p>
          <p>Address: {profile.address || "Not provided"}</p>
        </>
      )}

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
     
      {activePage === "examinations" && (
        <>
          <h2>Examinations</h2>
          <p>Manage examinations for your assigned subjects.</p>
        </>
      )}

      {activePage === "results" && (
        <>
          <h2>Results Management</h2>
          <p>Enter and manage examination results for your students.</p>
        </>
      )}

      {activePage === "reports" && (
        <>
          <h2>Reports</h2>
          <p>View reports for your assigned classes and subjects.</p>
        </>
      )}

      {activePage === "notifications" && (
        <>
          <h2>Notifications</h2>
          <p>Your school notifications will appear here.</p>
        </>
      )}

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
