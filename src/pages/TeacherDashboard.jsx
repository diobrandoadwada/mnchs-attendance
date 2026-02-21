import { useState, useEffect, useRef } from "react";
import { signOut } from "firebase/auth";
import {
  collection, query, where, getDocs, addDoc, doc,
  setDoc, onSnapshot, orderBy, Timestamp, updateDoc, getDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { useNavigate } from "react-router-dom";
import { useTeacherAuth } from "../hooks/useTeacherAuth";

const STATUS_STYLE = {
  Present:    { color: "#16a34a", bg: "#dcfce7", icon: "✓" },
  Late:       { color: "#d97706", bg: "#fef3c7", icon: "⏰" },
  Absent:     { color: "#dc2626", bg: "#fee2e2", icon: "✗" },
  "No Timeout": { color: "#7c3aed", bg: "#ede9fe", icon: "⚠" },
};

function today() { return new Date().toISOString().slice(0, 10); }
function fmtTime(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
}
function fmtDate(str) {
  if (!str) return "—";
  return new Date(str + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
}
function fmtName(n) {
  if (!n) return "—";
  if (typeof n === "string") return n;
  return `${n.last || ""}, ${n.first || ""} ${n.mi || ""}`.trim();
}

export default function TeacherDashboard() {
  const nav = useNavigate();
  const { teacher, loading: authLoading } = useTeacherAuth();
  const [activeTab, setActiveTab] = useState("realtime");

  // ── Data ──
  const [students, setStudents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  // ── Real-time ──
  const [rtSection, setRtSection] = useState("All Sections");
  const [rtLogs, setRtLogs] = useState([]);

  // ── DTR filters ──
  const [dtrSection, setDtrSection] = useState("All Sections");
  const [dtrStatus, setDtrStatus] = useState("All");
  const [logFilter, setLogFilter] = useState("none"); // none | day | month | range
  const [filterDay, setFilterDay] = useState(today());
  const [filterMonth, setFilterMonth] = useState(today().slice(0, 7));
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // ── Register student ──
  const [scanMode, setScanMode] = useState(false);
  const [scannedUID, setScannedUID] = useState("");
  const [regForm, setRegForm] = useState({ lrn: "", firstName: "", mi: "", lastName: "", grade: "", section: "", parentPhone: "" });
  const [regMsg, setRegMsg] = useState("");
  const scanUnsubRef = useRef(null);

  // ── Add student msg ──
  const [addMsg, setAddMsg] = useState("");

  useEffect(() => {
    if (teacher) {
      fetchStudents();
      fetchLogs();
      subscribeRealtime();
    }
    return () => { if (scanUnsubRef.current) scanUnsubRef.current(); };
  }, [teacher]);

  // ── Real-time listener for today's attendance ──
  const subscribeRealtime = () => {
    const q = query(
      collection(db, "attendance"),
      where("date", "==", today()),
      where("teacherId", "==", teacher?.uid || "")
    );
    return onSnapshot(q, (snap) => {
      setRtLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  };

  const fetchStudents = async () => {
    const snap = await getDocs(collection(db, "students"));
    setStudents(snap.docs.map((d) => ({ lrn: d.id, ...d.data() })));
  };

  const fetchLogs = async () => {
    setDataLoading(true);
    try {
      const snap = await getDocs(query(collection(db, "attendance"), orderBy("date", "desc")));
      setLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
    finally { setDataLoading(false); }
  };

  // ── RFID Scan listener ──
  const startScan = () => {
    setScanMode(true);
    setScannedUID("");
    setRegMsg("Waiting for card tap...");
    if (scanUnsubRef.current) scanUnsubRef.current();
    const q = query(collection(db, "rfidScan"), where("claimed", "==", false));
    scanUnsubRef.current = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const newest = snap.docs[snap.docs.length - 1];
        setScannedUID(newest.data().uid);
        setRegMsg(`Card detected: ${newest.data().uid}`);
        updateDoc(newest.ref, { claimed: true });
        if (scanUnsubRef.current) scanUnsubRef.current();
      }
    });
  };

  const registerStudent = async () => {
    const { lrn, firstName, mi, lastName, grade, section, parentPhone } = regForm;
    if (!scannedUID) { setRegMsg("Scan a card first."); return; }
    if (!lrn || !firstName || !lastName || !grade || !section) { setRegMsg("Fill all required fields."); return; }
    if (!/^\d{12}$/.test(lrn)) { setRegMsg("LRN must be exactly 12 digits."); return; }
    try {
      await setDoc(doc(db, "students", lrn), {
        name: { first: firstName, mi, last: lastName },
        grade, section,
        rfidUID: scannedUID,
        parentPhone: parentPhone || "",
      });
      setRegMsg(`✓ Student "${lastName}, ${firstName}" registered successfully!`);
      setScannedUID("");
      setRegForm({ lrn: "", firstName: "", mi: "", lastName: "", grade: "", section: "", parentPhone: "" });
      fetchStudents();
    } catch (e) { setRegMsg("Error: LRN may already exist."); }
  };

  // ── DTR filter logic ──
  const getSections = () => {
    const secs = new Set();
    teacher?.subjects?.forEach((s) => secs.add(s.section));
    return ["All Sections", ...Array.from(secs)];
  };

  const applyFilters = (list) => {
    return list.filter((r) => {
      const secMatch = dtrSection === "All Sections" || r.section === dtrSection;
      const stMatch = dtrStatus === "All" || r.status === dtrStatus;
      let dateMatch = true;
      if (logFilter === "day") dateMatch = r.date === filterDay;
      else if (logFilter === "month") dateMatch = r.date?.startsWith(filterMonth);
      else if (logFilter === "range" && filterFrom && filterTo) dateMatch = r.date >= filterFrom && r.date <= filterTo;
      return secMatch && stMatch && dateMatch;
    });
  };

  // ── RT stats ──
  const rtFiltered = rtSection === "All Sections" ? rtLogs : rtLogs.filter((r) => r.section === rtSection);
  const rtStats = {
    Present:      rtFiltered.filter((r) => r.status === "Present").length,
    Late:         rtFiltered.filter((r) => r.status === "Late").length,
    Absent:       rtFiltered.filter((r) => r.status === "Absent").length,
    "No Timeout": rtFiltered.filter((r) => r.status === "No Timeout").length,
  };
  const rtTotal = rtFiltered.length || 1;

  const dtrFiltered = applyFilters(logs);

  const logout = async () => { await signOut(auth); nav("/"); };

  if (authLoading) return <div className="loader-screen"><div className="spinner" /></div>;

  const teacherName = teacher?.name
    ? `${teacher.name.last}, ${teacher.name.first} ${teacher.name.mi || ""}`.trim()
    : teacher?.email;

  return (
    <div className="tdash-screen">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">M</div>
          <div><strong>MNCHS</strong><span>Attendance Portal</span></div>
        </div>

        <nav className="sidebar-nav">
          {[
            { id: "realtime", icon: "🟢", label: "Real-Time Monitor" },
            { id: "dtr",      icon: "📊", label: "DTR / Logs" },
            { id: "register", icon: "🪪", label: "Register Student" },
            { id: "students", icon: "👥", label: "All Students" },
            { id: "subjects", icon: "📚", label: "My Subjects" },
          ].map((item) => (
            <button key={item.id} className={`nav-item ${activeTab === item.id ? "active" : ""}`} onClick={() => setActiveTab(item.id)}>
              <span>{item.icon}</span> {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="teacher-info">
            <div className="teacher-avatar">{(teacher?.name?.last || teacher?.email || "T").charAt(0).toUpperCase()}</div>
            <div><strong>{teacherName}</strong><span>{teacher?.subjects?.length || 0} subjects</span></div>
          </div>
          <button className="btn-logout" onClick={logout}>Logout</button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="tdash-main">

        {/* ══ REAL-TIME TAB ══ */}
        {activeTab === "realtime" && (
          <div className="tab-content">
            <div className="tab-header">
              <div>
                <h2>🟢 Real-Time Student Monitoring</h2>
                <p className="tab-sub">Today — {new Date().toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
            </div>

            {/* Section filter pills */}
            <div className="rt-section-filter">
              <span>Filter Section:</span>
              {getSections().map((s) => (
                <button key={s} className={`section-pill ${rtSection === s ? "active" : ""}`} onClick={() => setRtSection(s)}>{s}</button>
              ))}
            </div>

            {/* Stat boxes */}
            <div className="rt-stat-grid">
              {Object.entries(rtStats).map(([status, count]) => {
                const s = STATUS_STYLE[status];
                const pct = Math.round((count / rtTotal) * 100);
                return (
                  <div key={status} className="rt-stat-box" style={{ "--clr": s.color, "--bg": s.bg }}>
                    <div className="rt-stat-icon">{s.icon}</div>
                    <div className="rt-stat-count">{count}</div>
                    <div className="rt-stat-label">{status}</div>
                    <div className="rt-stat-pct">{pct}%</div>
                  </div>
                );
              })}
            </div>

            {/* Pie chart CSS */}
            <div className="pie-section">
              <h3>IN/OUT Distribution — {rtSection}</h3>
              <div className="pie-wrap">
                <div className="pie-chart" style={{
                  background: `conic-gradient(
                    #16a34a 0% ${(rtStats.Present / rtTotal) * 100}%,
                    #d97706 ${(rtStats.Present / rtTotal) * 100}% ${((rtStats.Present + rtStats.Late) / rtTotal) * 100}%,
                    #dc2626 ${((rtStats.Present + rtStats.Late) / rtTotal) * 100}% ${((rtStats.Present + rtStats.Late + rtStats.Absent) / rtTotal) * 100}%,
                    #7c3aed ${((rtStats.Present + rtStats.Late + rtStats.Absent) / rtTotal) * 100}% 100%
                  )`
                }}>
                  <div className="pie-hole">
                    <span>{rtFiltered.length}</span>
                    <small>records</small>
                  </div>
                </div>
                <div className="pie-legend">
                  {Object.entries(rtStats).map(([status, count]) => {
                    const s = STATUS_STYLE[status];
                    return (
                      <div key={status} className="legend-item">
                        <span className="legend-dot" style={{ background: s.color }} />
                        <span>{status}: {count} ({Math.round((count / rtTotal) * 100)}%)</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live table */}
            <div className="section-card">
              <h3>Live Records — Today</h3>
              {rtFiltered.length === 0 ? (
                <div className="empty-state">No records yet for today.</div>
              ) : (
                <div className="table-wrap">
                  <table className="att-table">
                    <thead><tr><th>Name</th><th>LRN</th><th>Section</th><th>Subject</th><th>Time In</th><th>Time Out</th><th>Status</th></tr></thead>
                    <tbody>
                      {rtFiltered.map((r) => {
                        const s = STATUS_STYLE[r.status] || STATUS_STYLE.Absent;
                        return (
                          <tr key={r.id}>
                            <td><strong>{fmtName(r.name)}</strong></td>
                            <td className="mono muted">{r.lrn}</td>
                            <td>{r.section}</td>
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
          </div>
        )}

        {/* ══ DTR TAB ══ */}
        {activeTab === "dtr" && (
          <div className="tab-content">
            <div className="tab-header">
              <h2>📊 Daily Time Record (DTR)</h2>
              <button className="btn-refresh" onClick={fetchLogs}>↻ Refresh</button>
            </div>

            {/* Filters card */}
            <div className="filter-card">
              <div className="filter-card-title">🔽 Filters</div>
              <div className="field-row">
                <div className="field inline">
                  <label>IN/OUT Status</label>
                  <select value={dtrStatus} onChange={(e) => setDtrStatus(e.target.value)}>
                    <option value="All">All</option>
                    {Object.keys(STATUS_STYLE).map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="field inline">
                  <label>Section</label>
                  <select value={dtrSection} onChange={(e) => setDtrSection(e.target.value)}>
                    {getSections().map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              {/* Log filtering */}
              <div className="log-filter-box">
                <div className="log-filter-title">📅 Log Filtering</div>
                <div className="log-filter-tabs">
                  {[["none", "No Filter"], ["day", "Specific Day"], ["month", "Specific Month"], ["range", "Date Range"]].map(([val, label]) => (
                    <button key={val} className={`log-tab ${logFilter === val ? "active" : ""}`} onClick={() => setLogFilter(val)}>{label}</button>
                  ))}
                </div>
                {logFilter === "day" && (
                  <div className="field" style={{ marginTop: 12, maxWidth: 240 }}>
                    <label>Select a Specific Day</label>
                    <input type="date" value={filterDay} onChange={(e) => setFilterDay(e.target.value)} />
                  </div>
                )}
                {logFilter === "month" && (
                  <div className="field" style={{ marginTop: 12, maxWidth: 240 }}>
                    <label>Select Month</label>
                    <input type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} />
                  </div>
                )}
                {logFilter === "range" && (
                  <div className="field-row" style={{ marginTop: 12 }}>
                    <div className="field inline"><label>From</label><input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} /></div>
                    <div className="field inline"><label>To</label><input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} /></div>
                  </div>
                )}
                <button className="btn-ghost sm" style={{ marginTop: 12 }} onClick={() => { setLogFilter("none"); setDtrSection("All Sections"); setDtrStatus("All"); }}>
                  ↺ Reset All Filters
                </button>
              </div>
            </div>

            {/* DTR Table */}
            <div className="section-card">
              <div className="section-head">
                <h3>Daily Time Record (DTR) — {dtrFiltered.length} records</h3>
                <button className="btn-export" onClick={() => exportCSV(dtrFiltered)}>⬇ Export CSV</button>
              </div>
              {dataLoading ? (
                <div className="center-spinner"><div className="spinner" /></div>
              ) : dtrFiltered.length === 0 ? (
                <div className="empty-state">No records match the selected filters.</div>
              ) : (
                <div className="table-wrap">
                  <table className="att-table">
                    <thead>
                      <tr>
                        <th>Student Name</th>
                        <th>RFID UID</th>
                        <th>LRN</th>
                        <th>Grade</th>
                        <th>Section</th>
                        <th>Subject</th>
                        <th>Status</th>
                        <th>Time In</th>
                        <th>Time Out</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dtrFiltered.map((r) => {
                        const s = STATUS_STYLE[r.status] || STATUS_STYLE.Absent;
                        return (
                          <tr key={r.id}>
                            <td><strong>{fmtName(r.name)}</strong></td>
                            <td className="mono muted">{r.rfidUID || "—"}</td>
                            <td className="mono muted">{r.lrn}</td>
                            <td>{r.grade}</td>
                            <td>{r.section}</td>
                            <td>{r.subject || "—"}</td>
                            <td><span className="status-badge" style={{ color: s.color, background: s.bg }}>{s.icon} {r.status}</span></td>
                            <td>{fmtTime(r.timeIn)}</td>
                            <td>{fmtTime(r.timeOut)}</td>
                            <td>{fmtDate(r.date)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ REGISTER TAB ══ */}
        {activeTab === "register" && (
          <div className="tab-content">
            <div className="tab-header">
              <h2>🪪 Register Student</h2>
            </div>

            <div className="section-card">
              <h3>Step 1 — Scan MIFARE Card</h3>
              <p className="tab-sub" style={{ marginBottom: 16 }}>Place the unregistered MIFARE card on the RFID reader, then click Scan.</p>
              <div className="scan-row">
                <button className={`btn-scan ${scanMode ? "scanning" : ""}`} onClick={startScan} disabled={scanMode && !scannedUID}>
                  {scanMode && !scannedUID ? <><span className="btn-spinner" /> Waiting for card...</> : "📡 Start Scan"}
                </button>
                {scannedUID && (
                  <div className="uid-badge">
                    <span>✓ Card UID:</span>
                    <code>{scannedUID}</code>
                  </div>
                )}
              </div>
            </div>

            <div className={`section-card ${!scannedUID ? "disabled-card" : ""}`}>
              <h3>Step 2 — Fill Student Info</h3>
              <div className="field-row three">
                <div className="field"><label>First Name *</label><input placeholder="Juan" value={regForm.firstName} onChange={(e) => setRegForm({ ...regForm, firstName: e.target.value })} disabled={!scannedUID} /></div>
                <div className="field"><label>M.I.</label><input placeholder="A." maxLength={3} value={regForm.mi} onChange={(e) => setRegForm({ ...regForm, mi: e.target.value })} disabled={!scannedUID} /></div>
                <div className="field"><label>Last Name *</label><input placeholder="Dela Cruz" value={regForm.lastName} onChange={(e) => setRegForm({ ...regForm, lastName: e.target.value })} disabled={!scannedUID} /></div>
              </div>
              <div className="field-row">
                <div className="field"><label>LRN (12 digits) *</label><input placeholder="000000000000" maxLength={12} inputMode="numeric" value={regForm.lrn} onChange={(e) => setRegForm({ ...regForm, lrn: e.target.value.replace(/\D/g, "") })} disabled={!scannedUID} /></div>
                <div className="field"><label>Grade *</label>
                  <select value={regForm.grade} onChange={(e) => setRegForm({ ...regForm, grade: e.target.value })} disabled={!scannedUID}>
                    <option value="">Select</option>
                    {["7","8","9","10","11","12"].map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field"><label>Section *</label><input placeholder="e.g. Rizal" value={regForm.section} onChange={(e) => setRegForm({ ...regForm, section: e.target.value })} disabled={!scannedUID} /></div>
                <div className="field"><label>Parent Phone</label><input placeholder="09XXXXXXXXX" value={regForm.parentPhone} onChange={(e) => setRegForm({ ...regForm, parentPhone: e.target.value })} disabled={!scannedUID} /></div>
              </div>
              {regMsg && <div className={`save-msg ${regMsg.startsWith("✓") ? "ok" : regMsg.startsWith("Waiting") ? "info" : "err"}`} style={{ marginBottom: 12 }}>{regMsg}</div>}
              <button className="btn-primary" onClick={registerStudent} disabled={!scannedUID}>Register Student</button>
            </div>
          </div>
        )}

        {/* ══ ALL STUDENTS TAB ══ */}
        {activeTab === "students" && (
          <div className="tab-content">
            <div className="tab-header">
              <h2>👥 All Students</h2>
              <button className="btn-refresh" onClick={fetchStudents}>↻ Refresh</button>
            </div>
            <div className="section-card">
              <h3>Registered Students ({students.length})</h3>
              {students.length === 0 ? (
                <div className="empty-state">No students registered yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="att-table">
                    <thead><tr><th>Name</th><th>LRN</th><th>Grade</th><th>Section</th><th>RFID UID</th><th>Parent Phone</th></tr></thead>
                    <tbody>
                      {students.map((s) => (
                        <tr key={s.lrn}>
                          <td><strong>{fmtName(s.name)}</strong></td>
                          <td className="mono muted">{s.lrn}</td>
                          <td>{s.grade}</td>
                          <td>{s.section}</td>
                          <td className="mono muted">{s.rfidUID || <span className="chip-hint">Not linked</span>}</td>
                          <td className="muted">{s.parentPhone || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ MY SUBJECTS TAB ══ */}
        {activeTab === "subjects" && (
          <div className="tab-content">
            <div className="tab-header"><h2>📚 My Subjects</h2></div>
            <div className="section-card">
              <h3>Subjects & Schedules</h3>
              {!teacher?.subjects?.length ? (
                <div className="empty-state">No subjects added. Update your profile to add subjects.</div>
              ) : (
                <div className="subject-cards">
                  {teacher.subjects.map((s, i) => (
                    <div key={i} className="subject-card">
                      <div className="subject-card-name">{s.name}</div>
                      <div className="subject-card-meta">
                        <span>📖 Grade {s.grade} – {s.section}</span>
                        <span>📅 {Array.isArray(s.days) ? s.days.join(", ") : s.days}</span>
                        <span>🕐 Starts {s.startTime} · Late after {lateTime(s.startTime)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ── Helpers ──
function lateTime(startTime) {
  if (!startTime) return "—";
  const [h, m] = startTime.split(":").map(Number);
  const late = new Date(0, 0, 0, h, m + 5);
  return late.toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" });
}

function exportCSV(rows) {
  const headers = ["Name","RFID","LRN","Grade","Section","Subject","Status","TimeIn","TimeOut","Date"];
  const lines = rows.map((r) => [
    fmtName(r.name), r.rfidUID || "", r.lrn, r.grade, r.section,
    r.subject || "", r.status,
    r.timeIn ? (r.timeIn.toDate ? r.timeIn.toDate().toISOString() : r.timeIn) : "",
    r.timeOut ? (r.timeOut.toDate ? r.timeOut.toDate().toISOString() : r.timeOut) : "",
    r.date,
  ].join(","));
  const csv = [headers.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `dtr-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}