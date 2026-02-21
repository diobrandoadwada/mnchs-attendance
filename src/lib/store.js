// src/lib/store.js
const KEY = "mnchs_offline_v1";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {
      teachers: {},      // email -> {email, pass, sections:[], createdAt}
      session: null,     // { email }
      students: {},      // email -> [{id,name,lrn,grade,section}]
      dtr: {},           // email -> [{id,lrn,name,grade,section,dateISO,tsISO,status}]
    };
  } catch {
    return { teachers: {}, session: null, students: {}, dtr: {} };
  }
}
function save(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function signUpTeacher({ email, pass, sections }) {
  const db = load();
  const e = email.trim().toLowerCase();
  if (!e || !pass) throw new Error("Email and password required.");
  if (db.teachers[e]) throw new Error("Email already registered.");

  db.teachers[e] = {
    email: e,
    pass,
    sections,
    createdAt: new Date().toISOString(),
  };

  // empty class at first (NO random students)
  db.students[e] = db.students[e] || [];
  db.dtr[e] = db.dtr[e] || [];

  db.session = { email: e };
  save(db);
  return { email: e };
}

export function logInTeacher({ email, pass }) {
  const db = load();
  const e = email.trim().toLowerCase();
  const t = db.teachers[e];
  if (!t) throw new Error("No teacher account found.");
  if (t.pass !== pass) throw new Error("Wrong password.");
  db.session = { email: e };
  save(db);
  return { email: e };
}

export function logOutTeacher() {
  const db = load();
  db.session = null;
  save(db);
}

export function getSession() {
  return load().session;
}

export function getTeacher(email) {
  const db = load();
  const e = email.trim().toLowerCase();
  return db.teachers[e] || null;
}

export function getTeacherSections(email) {
  const t = getTeacher(email);
  return t?.sections || [];
}

export function addStudent(email, { name, lrn, grade, section }) {
  const db = load();
  const e = email.trim().toLowerCase();
  db.students[e] = db.students[e] || [];

  if (db.students[e].some(s => s.lrn === lrn)) {
    throw new Error("LRN already exists in your class list.");
  }

  db.students[e].push({
    id: crypto.randomUUID(),
    name,
    lrn,
    grade,
    section,
  });
  save(db);
}

export function getStudents(email) {
  const db = load();
  const e = email.trim().toLowerCase();
  return db.students[e] || [];
}

export function addDTR(email, entry) {
  const db = load();
  const e = email.trim().toLowerCase();
  db.dtr[e] = db.dtr[e] || [];
  db.dtr[e].push({ id: crypto.randomUUID(), ...entry });
  save(db);
}

export function getDTR(email) {
  const db = load();
  const e = email.trim().toLowerCase();
  return db.dtr[e] || [];
}