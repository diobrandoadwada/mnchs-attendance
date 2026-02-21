import { useNavigate } from "react-router-dom";
import mnchsLogo from "../assets/logo.png";
import depedLogo from "../assets/rfid.png.png";

export default function Home() {
  const nav = useNavigate();
  return (
    <div className="home-screen">
      <div className="home-card">

        {/* Logos Row */}
        <div className="home-logos">
          <img src={depedLogo} alt="DepEd Logo" className="home-logo" />
          <div className="home-logo-divider" />
          <img src={mnchsLogo} alt="MNCHS Logo" className="home-logo" />
        </div>

        <h1 className="home-title">Attendance Portal</h1>
        <p className="home-school">Masbate National Comprehensive Highschool</p>
        <p className="home-sub">RFID Attendance System Dashboard</p>

        {/* Portal Cards */}
        <div className="portal-cards">
          <div className="portal-card" onClick={() => nav("/teacher")}>
            <div className="portal-card-icon">📋</div>
            <h3>Teacher Portal</h3>
            <p>Access student attendance records and manage DTR</p>
          </div>
          <div className="portal-card" onClick={() => nav("/student")}>
            <div className="portal-card-icon">🎓</div>
            <h3>Student Portal</h3>
            <p>View your personal attendance records</p>
          </div>
        </div>

        <p className="home-footer">School Year 2024 – 2025</p>
      </div>
    </div>
  );
}