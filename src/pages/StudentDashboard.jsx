import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, orderBy, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

const STATUS_STYLE = {
  Present:      { color: "#16a34a", bg: "#dcfce7", icon: "✓" },
  Late:         { color: "#d97706", bg: "#fef3c7", icon: "⏰" },
  Absent:       { color: "#dc2626", bg: "#fee2e2", icon: "✗" },
  "No Timeout": { color: "#7c3aed", bg: "#ede9fe", icon: "⚠" },
};

function fmtTime(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
}
function fmtDate(str) {
  if (!str) return "—";
  return new Date(str + "T00:00:00").toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function fmtNameDisplay(n) {
  if (!n) return "—";
  if (typeof n === "string") return n;
  return `${n.first || ""} ${n.mi ? n.mi + "." : ""} ${n.last || ""}`.trim();
}
function fmtNameFormal(n) {
  if (!n) return "—";
  if (typeof n === "string") return n;
  return `${n.last || ""}, ${n.first || ""} ${n.mi ? n.mi + "." : ""}`.trim();
}

export default function StudentDashboard() {
  const nav = useNavigate();
  const session = JSON.parse(localStorage.getItem("studentSession") || "null");

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState("All Classes");
  const [subjects, setSubjects] = useState([]); // unique subjects from records
  const [teacherMap, setTeacherMap] = useState({}); // subject → teacher name

  useEffect(() => {
    if (!session) return;
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch attendance records
      const q = query(
        collection(db, "attendance"),
        where("lrn", "==", session.lrn),
        orderBy("date", "desc")
      );
      const snap = await getDocs(q);
      const recs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRecords(recs);

      // Get unique subjects
      const uniqueSubjects = [...new Set(recs.map((r) => r.subject).filter(Boolean))];
      setSubjects(uniqueSubjects);

      // Fetch teacher names for each subject
      const tSnap = await getDocs(collection(db, "teachers"));
      const tMap = {};
      tSnap.docs.forEach((d) => {
        const data = d.data();
        if (data.subjects) {
          data.subjects.forEach((s) => {
            const teacherName = data.name
              ? fmtNameDisplay(data.name)
              : data.email;
            tMap[s.name] = teacherName;
          });
        }
      });
      setTeacherMap(tMap);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("studentSession");
    nav("/student");
  };

  if (!session) return null;

  // Filter records
  const filtered = subjectFilter === "All Classes"
    ? records
    : records.filter((r) => r.subject === subjectFilter);

  // Stats
  const stats = {
    Total:   filtered.length,
    Present: filtered.filter((r) => r.status === "Present").length,
    Late:    filtered.filter((r) => r.status === "Late").length,
    Absent:  filtered.filter((r) => r.status === "Absent" || r.status === "No Timeout").length,
  };

  const attendanceRate = filtered.length > 0
    ? Math.round(((stats.Present + stats.Late) / filtered.length) * 100)
    : 0;

  // Past 2 days
  const allDates = [...new Set(records.map((r) => r.date))].sort().reverse();
  const past2Dates = allDates.slice(0, 2);
  const past2Records = records.filter((r) => past2Dates.includes(r.date));

  const nameDisplay = session.name && typeof session.name === "object"
    ? fmtNameDisplay(session.name)
    : session.name;

  return (
    <div className="sdash-screen">
      {/* Header */}
      <header className="sdash-header">
        <div className="sdash-header-left">
          <div className="sdash-logo">M</div>
          <div>
            <strong>MNCHS Attendance Portal</strong>
            <span>Student Portal</span>
          </div>
        </div>
        <button className="btn-ghost sm" onClick={logout}>Logout</button>
      </header>

      <main className="sdash-main">
        {/* Profile Card */}
        <div className="profile-card">
          <div className="profile-avatar">
            {(session.name?.last || session.name || "S").charAt(0).toUpperCase()}
          </div>
          <div className="profile-info">
            <h2 className="profile-name">{nameDisplay}</h2>
            <div className="profile-meta">
              <span>🎓 Grade {session.grade} – {session.section}</span>
              <span>🪪 LRN: {session.lrn}</span>
            </div>
          </div>
          <div className="profile-rate">
            <div className="rate-ring" style={{ "--pct": attendanceRate }}>
              <span>{attendanceRate}%</span>
            </div>
            <div className="rate-label">Attendance Rate</div>
          </div>
        </div>

        {/* Subject filter tabs */}
        <div className="subject-filter-row">
          <span className="filter-label">Filter:</span>
          <div className="filter-tabs">
            {["All Classes", ...subjects].map((s) => (
              <button key={s} className={`filter-tab ${subjectFilter === s ? "active" : ""}`} onClick={() => setSubjectFilter(s)}>{s}</button>
            ))}
          </div>
        </div>

        {/* Stats row */}
        <div className="stu-stats-grid">
          {[
            { label: "Total Days",  val: stats.Total,   color: "#2563eb", bg: "#eff6ff", icon: "📅" },
            { label: "Present",     val: stats.Present, color: "#16a34a", bg: "#dcfce7", icon: "✓" },
            { label: "Late",        val: stats.Late,    color: "#d97706", bg: "#fef3c7", icon: "⏰" },
            { label: "Absent",      val: stats.Absent,  color: "#dc2626", bg: "#fee2e2", icon: "✗" },
          ].map((item) => (
            <div key={item.label} className="stu-stat-card" style={{ "--clr": item.color, "--bg": item.bg }}>
              <div className="stu-stat-icon">{item.icon}</div>
              <div className="stu-stat-val">{item.val}</div>
              <div className="stu-stat-label">{item.label}</div>
            </div>
          ))}
        </div>

        {/* Subjects & Teachers */}
        {subjects.length > 0 && (
          <div className="section-card">
            <h3>My Subjects & Teachers</h3>
            <div className="enrolled-subjects">
              {subjects.map((s) => (
                <div key={s} className="enrolled-chip">
                  <span className="enrolled-icon">📚</span>
                  <div>
                    <strong>{s}</strong>
                    <span>{teacherMap[s] ? `👤 ${teacherMap[s]}` : "—"}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Past 2 Days */}
        <div className="section-card">
          <h3>My Attendance (Past 2 Days)</h3>
          <p className="tab-sub" style={{ marginBottom: 12 }}>
            You must have both IN and OUT records to be marked Present. IN time after class start is considered Late.
          </p>
          {loading ? (
            <div className="center-spinner"><div className="spinner" /></div>
          ) : past2Records.length === 0 ? (
            <div className="empty-state">No attendance records in the last 2 days.</div>
          ) : (
            <div className="table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Time In</th>
                    <th>Time Out</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {past2Records.map((r) => {
                    const s = STATUS_STYLE[r.status] || STATUS_STYLE.Absent;
                    return (
                      <tr key={r.id}>
                        <td>{fmtDate(r.date)}</td>
                        <td>{r.subject || "—"}</td>
                        <td>{fmtTime(r.timeIn)}</td>
                        <td>{fmtTime(r.timeOut)}</td>
                        <td><span className="status-badge" style={{ color: s.color, background: s.bg }}>{s.icon} {r.status}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Full attendance history */}
        <div className="section-card">
          <div className="section-head">
            <h3>Full Attendance History</h3>
            <span className="muted" style={{ fontSize: "0.8rem" }}>{filtered.length} records</span>
          </div>
          {loading ? (
            <div className="center-spinner"><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">No attendance records found.</div>
          ) : (
            <div className="table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Time In</th>
                    <th>Time Out</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const s = STATUS_STYLE[r.status] || STATUS_STYLE.Absent;
                    return (
                      <tr key={r.id}>
                        <td>{fmtDate(r.date)}</td>
                        <td>{r.subject || "—"}</td>
                        <td className="muted">{teacherMap[r.subject] || "—"}</td>
                        <td>{fmtTime(r.timeIn)}</td>
                        <td>{fmtTime(r.timeOut)}</td>
                        <td><span className="status-badge" style={{ color: s.color, background: s.bg }}>{s.icon} {r.status}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}