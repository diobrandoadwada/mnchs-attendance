import { Navigate } from "react-router-dom";

export default function ProtectedStudent({ children }) {
  const session = localStorage.getItem("studentSession");
  if (!session) return <Navigate to="/student" replace />;
  return children;
}