import { useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useNavigate } from "react-router-dom";

export default function StudentPortal() {
  const nav = useNavigate();
  const [lrn, setLrn] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    const cleaned = lrn.trim();
    if (!/^\d{12}$/.test(cleaned)) {
      setError("LRN must be exactly 12 digits.");
      return;
    }

    setLoading(true);
    try {
      const snap = await getDoc(doc(db, "students", cleaned));
      if (!snap.exists()) {
        setError("LRN not found. Please contact your teacher.");
        return;
      }

      const data = snap.data();
      localStorage.setItem(
        "studentSession",
        JSON.stringify({
          lrn: cleaned,
          name: data.name,
          grade: data.grade,
          section: data.section,
        })
      );
      nav("/student/dashboard");
    } catch (err) {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <button className="back-btn" onClick={() => nav("/")}>← Back</button>
        <div className="auth-header">
          <div className="auth-icon">🎓</div>
          <h2>Student Portal</h2>
          <p>Enter your Learner Reference Number</p>
        </div>
        <form onSubmit={handleLogin}>
          <div className="field">
            <label>LRN</label>
            <input
              type="text"
              placeholder="000000000000"
              maxLength={12}
              value={lrn}
              onChange={(e) => setLrn(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              required
            />
            <span className="field-hint">{lrn.length}/12 digits</span>
          </div>
          {error && <div className="error-msg">{error}</div>}
          <button type="submit" className="btn-primary full" disabled={loading}>
            {loading ? <span className="btn-spinner" /> : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}