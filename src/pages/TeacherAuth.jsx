import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { useNavigate } from "react-router-dom";

const AUTH_ERRORS = {
  "auth/user-not-found": "No account found with this email.",
  "auth/wrong-password": "Incorrect password.",
  "auth/email-already-in-use": "Email already registered.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/invalid-email": "Invalid email address.",
  "auth/invalid-credential": "Invalid email or password.",
  "auth/too-many-requests": "Too many attempts. Try again later.",
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TeacherAuth() {
  const nav = useNavigate();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [mi, setMi] = useState("");
  const [lastName, setLastName] = useState("");

  // Subject builder
  const [subjects, setSubjects] = useState([]);
  const [subjectForm, setSubjectForm] = useState({
    name: "", section: "", grade: "", startTime: "07:30", days: [],
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleDay = (day) => {
    setSubjectForm((f) => ({
      ...f,
      days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day],
    }));
  };

  const addSubject = () => {
    const { name, section, grade, startTime, days } = subjectForm;
    if (!name || !section || !grade || !startTime || days.length === 0) {
      setError("Fill all subject fields and select at least one day.");
      return;
    }
    setSubjects([...subjects, { name, section, grade, startTime, days }]);
    setSubjectForm({ name: "", section: "", grade: "", startTime: "07:30", days: [] });
    setError("");
  };

  const removeSubject = (i) => setSubjects(subjects.filter((_, idx) => idx !== i));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (mode === "signup" && subjects.length === 0) {
      setError("Add at least one subject before creating your account.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await setDoc(doc(db, "teachers", cred.user.uid), {
          email: cred.user.email,
          name: { first: firstName, mi, last: lastName },
          subjects,
          createdAt: Date.now(),
        });
      }
      nav("/teacher/dashboard");
    } catch (err) {
      setError(AUTH_ERRORS[err.code] || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card wide">
        <button className="back-btn" onClick={() => nav("/")}>← Back</button>
        <div className="auth-header">
          <div className="auth-icon">📋</div>
          <h2>Teacher Portal</h2>
          <p>MNCHS Faculty Access</p>
        </div>

        <div className="mode-toggle">
          <button className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Login</button>
          <button className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Sign Up</button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div className="field-row three">
              <div className="field">
                <label>First Name</label>
                <input placeholder="Juan" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
              </div>
              <div className="field">
                <label>M.I.</label>
                <input placeholder="A." maxLength={3} value={mi} onChange={(e) => setMi(e.target.value)} />
              </div>
              <div className="field">
                <label>Last Name</label>
                <input placeholder="Dela Cruz" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
              </div>
            </div>
          )}

          <div className="field">
            <label>Email Address</label>
            <input type="email" placeholder="you@school.edu.ph" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>Password</label>
            <input type="password" placeholder={mode === "signup" ? "Min. 6 characters" : "Enter password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
          </div>

          {mode === "signup" && (
            <div className="subject-builder">
              <div className="section-label">Subjects & Schedule</div>
              <div className="field-row">
                <div className="field">
                  <label>Subject Name</label>
                  <input placeholder="e.g. Mathematics" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} />
                </div>
                <div className="field">
                  <label>Grade</label>
                  <select value={subjectForm.grade} onChange={(e) => setSubjectForm({ ...subjectForm, grade: e.target.value })}>
                    <option value="">Select</option>
                    {["7","8","9","10","11","12"].map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Section</label>
                  <input placeholder="e.g. Rizal" value={subjectForm.section} onChange={(e) => setSubjectForm({ ...subjectForm, section: e.target.value })} />
                </div>
                <div className="field">
                  <label>Start Time</label>
                  <input type="time" value={subjectForm.startTime} onChange={(e) => setSubjectForm({ ...subjectForm, startTime: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label>Class Days</label>
                <div className="day-picker">
                  {DAYS.map((d) => (
                    <button key={d} type="button"
                      className={`day-btn ${subjectForm.days.includes(d) ? "active" : ""}`}
                      onClick={() => toggleDay(d)}>{d}</button>
                  ))}
                </div>
              </div>
              <button type="button" className="btn-add-subject" onClick={addSubject}>+ Add Subject</button>

              {subjects.length > 0 && (
                <div className="subject-list">
                  {subjects.map((s, i) => (
                    <div key={i} className="subject-chip">
                      <div>
                        <strong>{s.name}</strong>
                        <span>Grade {s.grade} – {s.section} · {s.days.join(",")} · {s.startTime}</span>
                      </div>
                      <button type="button" onClick={() => removeSubject(i)}>×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && <div className="error-msg">{error}</div>}
          <button type="submit" className="btn-primary full" disabled={loading}>
            {loading ? <span className="btn-spinner" /> : mode === "login" ? "Login" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}