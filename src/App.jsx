import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import StudentPortal from "./pages/StudentPortal";
import StudentDashboard from "./pages/StudentDashboard";
import TeacherAuth from "./pages/TeacherAuth";
import TeacherDashboard from "./pages/TeacherDashboard";
import ProtectedTeacher from "./pages/ProtectedTeacher";
import ProtectedStudent from "./pages/ProtectedStudent";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/student" element={<StudentPortal />} />
      <Route
        path="/student/dashboard"
        element={
          <ProtectedStudent>
            <StudentDashboard />
          </ProtectedStudent>
        }
      />
      <Route path="/teacher" element={<TeacherAuth />} />
      <Route
        path="/teacher/dashboard"
        element={
          <ProtectedTeacher>
            <TeacherDashboard />
          </ProtectedTeacher>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}