
function Navbar({ user, onLogout }) {
  const roleLabels = {
    admin: "Administrator",
    teacher: "Teacher",
    student: "Student",
  };

  const displayName =
    user?.first_name || user?.username || "User";

  const roleLabel = roleLabels[user?.role] || "User";

  return (
    <header className="navbar">
      <div>
        <h3>{roleLabel} Dashboard</h3>
        <p>Welcome to your School Management System</p>
      </div>

      <div className="navbar-user">
        <span>{displayName} ({roleLabel})</span>
        <button onClick={onLogout}>Logout</button>
      </div>
    </header>
  );
}

export default Navbar;
