import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";

export function useTeacherAuth() {
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const snap = await getDoc(doc(db, "teachers", user.uid));
        if (snap.exists()) {
          setTeacher({ uid: user.uid, ...snap.data() });
        } else {
          setTeacher(null);
        }
      } else {
        setTeacher(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  return { teacher, loading };
}