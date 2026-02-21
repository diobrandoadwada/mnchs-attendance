import { Navigate } from "react-router-dom";
import { useTeacherAuth } from "../hooks/useTeacherAuth";

export default function ProtectedTeacher({ children }) {
  const { teacher, loading } = useTeacherAuth();

  if (loading) {
    return (
      <div className="loader-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (!teacher) return <Navigate to="/teacher" replace />;
  return children;
}