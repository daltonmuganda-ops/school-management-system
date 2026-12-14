
function Sidebar({ activePage, setActivePage, role }) {
    const menuItems = {
        admin: [
            { label: "Dashboard", page: "dashboard" },
            { label: "Students", page: "students" },
            { label: "Teachers", page: "teachers" },
            { label: "Academics", page: "academics" },
            { label: "Examinations", page: "examinations" },
            { label: "Fee Management", page: "Fee" },
            { label: "Reports", page: "reports" },
            { label: "Notifications", page: "notifications" },
            { label: "Settings", page: "settings" },
        ],
        teacher: [
            { label: "Dashboard", page: "dashboard" },
            { label: "My Profile", page: "profile" },
            { label: "My Classes", page: "classes" },
            { label: "My Subjects", page: "subjects" },
            { label: "Examinations", page: "examinations" },
            { label: "Results Management", page: "results" },
            { label: "Reports", page: "reports" },
            { label: "Notifications", page: "notifications" },
            { label: "Settings", page: "settings" },
        ],
        student: [
            { label: "Dashboard", page: "dashboard" },
            { label: "My Profile", page: "profile" },
            { label: "My Class", page: "classes" },
            { label: "My Subjects", page: "subjects" },
            { label: "Examinations", page: "examinations" },
            { label: "My Results", page: "results" },
            { label: "My Fees", page: "fees" },
            { label: "Payment History", page: "payments" },
            { label: "Announcements", page: "announcements" },
            { label: "Notifications", page: "notifications" },
            { label: "Settings", page: "settings" },
        ],
    };

    const currentMenu = menuItems[role] || [];

    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <h2>School System</h2>
            </div>

            <nav className="sidebar-menu">
                {currentMenu.map((item) => (
                    <button
                        key={item.page}
                        className={activePage === item.page ? "active" : ""}
                        onClick={() => setActivePage(item.page)}
                    >
                        {item.label}
                    </button>
                ))}
            </nav>
        </aside>
    );
}

export default Sidebar;
