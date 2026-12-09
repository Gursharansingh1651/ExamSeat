import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  apiDelete,
  apiGet,
  apiPost,
  formatExamDate,
  formatExamTime,
  normaliseId,
} from "../lib/api";
import type { Examination, Room, SeatingPlan, Student } from "../types";
import {
  RoomAssignmentWorkspace,
  StudentAssignmentWorkspace,
} from "../components/teacher/ExaminationWorkspaces";
import SeatingPlansSection from "../components/teacher/SeatingPlansSection";

type TeacherViewId =
  | "dashboard"
  | "examinations"
  | "create-examination"
  | "students"
  | "add-student"
  | "examination-workspace"
  | "examination-room-workspace"
  | "rooms"
  | "add-room"
  | "seating-plans";

const VIEW_TITLES: Record<TeacherViewId, string> = {
  dashboard: "Dashboard",
  examinations: "Examinations",
  "create-examination": "Create Examination",
  students: "Students",
  "add-student": "Add Student",
  "examination-workspace": "Manage Examination Students",
  "examination-room-workspace": "Manage Examination Rooms",
  rooms: "Rooms",
  "add-room": "Add Room",
  "seating-plans": "Seating Plans",
};

function resolveTeacherView(rawId: string): TeacherViewId {
  if (rawId in VIEW_TITLES) {
    return rawId as TeacherViewId;
  }
  return "dashboard";
}

interface TeacherWorkspaceProps {
  onLogout: () => void;
  onSwitchRole: () => void;
}

export default function TeacherWorkspace({
  onLogout,
  onSwitchRole,
}: TeacherWorkspaceProps) {
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [seatingPlans, setSeatingPlans] = useState<SeatingPlan[]>([]);

  const [activeView, setActiveView] = useState<TeacherViewId>(() =>
    resolveTeacherView(window.location.hash.slice(1))
  );
  const [activeWorkspaceExamId, setActiveWorkspaceExamId] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  /* Examinations state */
  const [examinationSuccess, setExaminationSuccess] = useState("");
  const [examinationError, setExaminationError] = useState("");
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);

  /* Create examination form */
  const [examName, setExamName] = useState("");
  const [examSubject, setExamSubject] = useState("");
  const [examDate, setExamDate] = useState("");
  const [examStartTime, setExamStartTime] = useState("");
  const [examDuration, setExamDuration] = useState("");
  const [examDescription, setExamDescription] = useState("");
  const [examErrors, setExamErrors] = useState<Record<string, string>>({});
  const [examFormMessage, setExamFormMessage] = useState("");

  /* Students state */
  const [studentSearch, setStudentSearch] = useState("");
  const [studentBanner, setStudentBanner] = useState<{ text: string; isError: boolean }>({
    text: "",
    isError: false,
  });
  const studentJsonInputRef = useRef<HTMLInputElement>(null);

  /* Add student form */
  const [studentIdInput, setStudentIdInput] = useState("");
  const [studentNameInput, setStudentNameInput] = useState("");
  const [studentCourseInput, setStudentCourseInput] = useState("");
  const [studentSubjectInput, setStudentSubjectInput] = useState("");
  const [studentSectionInput, setStudentSectionInput] = useState("");
  const [studentErrors, setStudentErrors] = useState<Record<string, string>>({});
  const [studentFormMessage, setStudentFormMessage] = useState("");

  /* Rooms state */
  const [roomErrorBanner, setRoomErrorBanner] = useState("");

  /* Add room form */
  const [roomNameInput, setRoomNameInput] = useState("");
  const [roomTypeInput, setRoomTypeInput] = useState<"" | "standard" | "bench">("");
  const [roomRowsInput, setRoomRowsInput] = useState("");
  const [roomColumnsInput, setRoomColumnsInput] = useState("");
  const [benchRowsInput, setBenchRowsInput] = useState("");
  const [benchesPerRowInput, setBenchesPerRowInput] = useState("");
  const [roomErrors, setRoomErrors] = useState<Record<string, string>>({});
  const [roomFormMessage, setRoomFormMessage] = useState("");

  useEffect(() => {
    document.body.className = "role-page teacher-page";
    document.title = "ExamSeat | Teacher workspace";
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadAll() {
      try {
        const [examData, studentData, roomData, planData] = await Promise.all([
          apiGet<{ examinations?: Examination[] }>("/api/examinations"),
          apiGet<{ students?: Student[] }>("/api/students"),
          apiGet<{ rooms?: Room[] }>("/api/rooms"),
          apiGet<{ seatingPlans?: SeatingPlan[] }>("/api/seating-plans"),
        ]);

        if (!mounted) return;
        setExaminations(
          Array.isArray(examData.examinations) ? examData.examinations.map(normaliseId) : []
        );
        setStudents(
          Array.isArray(studentData.students) ? studentData.students.map(normaliseId) : []
        );
        setRooms(Array.isArray(roomData.rooms) ? roomData.rooms.map(normaliseId) : []);
        setSeatingPlans(
          Array.isArray(planData.seatingPlans) ? planData.seatingPlans.map(normaliseId) : []
        );
      } catch (error) {
        console.error("Failed to load data:", error);
      }
    }

    loadAll();

    const handlePopState = () => {
      setActiveView(resolveTeacherView(window.location.hash.slice(1)));
      setSidebarOpen(false);
    };

    const handleScroll = () => {
      setShowBackToTop(window.scrollY >= 260);
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      mounted = false;
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  function showTeacherView(viewId: TeacherViewId, updateHash = true) {
    setActiveView(viewId);
    setSidebarOpen(false);
    setConfirmDeleteExamId(null);
    if (updateHash) {
      window.history.pushState({ view: viewId }, "", `#${viewId}`);
    }
  }

  /* Dashboard stats */
  const dashboardStats = useMemo(() => {
    let totalSeats = 0;
    rooms.forEach((room) => {
      if (room.type === "standard") {
        totalSeats += Number(room.rows || 0) * Number(room.columns || 0);
      } else if (room.type === "bench") {
        totalSeats +=
          Number(room.rows || 0) *
          Number(room.benchesPerRow || 0) *
          Number(room.studentsPerBench || 0);
      } else {
        totalSeats += Number(room.capacity || 0);
      }
    });

    let assignedSeats = 0;
    let conflictCount = 0;
    seatingPlans.forEach((plan) => {
      if (Array.isArray(plan.assignments)) {
        assignedSeats += plan.assignments.length;
      }
      if (Array.isArray(plan.conflicts)) {
        conflictCount += plan.conflicts.length;
      }
    });

    return {
      studentCount: students.length,
      roomCount: rooms.length,
      availableSeats: Math.max(totalSeats - assignedSeats, 0),
      conflictCount,
    };
  }, [students, rooms, seatingPlans]);

  /* Sorted examinations */
  const sortedExaminations = useMemo(() => {
    return examinations
      .slice()
      .sort((first, second) =>
        `${first.date}${first.startTime}`.localeCompare(`${second.date}${second.startTime}`)
      );
  }, [examinations]);

  const activeWorkspaceExam = useMemo(
    () => examinations.find((e) => e.id === activeWorkspaceExamId) || null,
    [examinations, activeWorkspaceExamId]
  );

  /* Filtered students */
  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        String(student.studentId || "").toLowerCase().includes(query) ||
        String(student.name || "").toLowerCase().includes(query) ||
        String(student.course || "").toLowerCase().includes(query) ||
        String(student.subject || "").toLowerCase().includes(query) ||
        String(student.section || "").toLowerCase().includes(query)
    );
  }, [students, studentSearch]);

  /* Live room capacity preview */
  const calculatedRoomCapacity = useMemo(() => {
    if (roomTypeInput === "standard") {
      const r = Number(roomRowsInput);
      const c = Number(roomColumnsInput);
      return r > 0 && c > 0 ? r * c : 0;
    }
    if (roomTypeInput === "bench") {
      const r = Number(benchRowsInput);
      const b = Number(benchesPerRowInput);
      return r > 0 && b > 0 ? r * b * 2 : 0;
    }
    return 0;
  }, [roomTypeInput, roomRowsInput, roomColumnsInput, benchRowsInput, benchesPerRowInput]);

  /* Examination CRUD */
  function resetExaminationForm() {
    setExamName("");
    setExamSubject("");
    setExamDate("");
    setExamStartTime("");
    setExamDuration("");
    setExamDescription("");
    setExamErrors({});
    setExamFormMessage("");
  }

  async function handleExaminationSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!examName.trim()) nextErrors.examName = "Examination name is required.";
    if (!examSubject.trim()) nextErrors.examSubject = "Subject is required.";
    if (!examDate.trim()) nextErrors.examDate = "Date is required.";
    if (!examStartTime.trim()) nextErrors.examStartTime = "Start time is required.";
    if (!examDuration.trim()) nextErrors.examDuration = "Duration is required.";

    setExamErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setExamFormMessage(
        "Please correct the highlighted fields before creating the examination."
      );
      return;
    }

    setExamFormMessage("");

    const body = {
      name: examName.trim(),
      subject: examSubject.trim(),
      date: examDate,
      startTime: examStartTime,
      duration: examDuration.trim(),
      description: examDescription.trim(),
    };

    try {
      const data = await apiPost<{ examination: Examination }>("/api/examinations", body);
      setExaminations((prev) => [...prev, normaliseId(data.examination)]);
      resetExaminationForm();
      setExaminationError("");
      setExaminationSuccess(`"${body.name}" was created as a draft.`);
      showTeacherView("examinations");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      setExamFormMessage(`Error: ${message}`);
    }
  }

  async function handleDeleteExamination(exam: Examination) {
    if (confirmDeleteExamId !== exam.id) {
      setConfirmDeleteExamId(exam.id);
      return;
    }

    try {
      await apiDelete(`/api/examinations/${exam.id}`);
      setExaminations((prev) => prev.filter((e) => e.id !== exam.id));
      setSeatingPlans((prev) => prev.filter((p) => p.examId !== exam.id));
      setConfirmDeleteExamId(null);
      setExaminationError("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Delete failed";
      setExaminationError(`Could not delete: ${message}`);
      setConfirmDeleteExamId(null);
    }
  }

  /* Student CRUD + Import */
  function resetStudentForm() {
    setStudentIdInput("");
    setStudentNameInput("");
    setStudentCourseInput("");
    setStudentSubjectInput("");
    setStudentSectionInput("");
    setStudentErrors({});
    setStudentFormMessage("");
  }

  async function handleStudentSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!studentIdInput.trim()) nextErrors.studentId = "Student ID is required.";
    if (!studentNameInput.trim()) nextErrors.studentName = "Student name is required.";
    if (!studentCourseInput.trim()) nextErrors.studentCourse = "Course / Class is required.";

    const duplicate = students.some(
      (student) =>
        student.studentId.toLowerCase() === studentIdInput.trim().toLowerCase()
    );
    if (duplicate) {
      nextErrors.studentId = "This Student ID already exists.";
    }

    setStudentErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStudentFormMessage("Please correct the highlighted fields.");
      return;
    }

    setStudentFormMessage("");

    const body = {
      studentId: studentIdInput.trim(),
      name: studentNameInput.trim(),
      course: studentCourseInput.trim(),
      subject: studentSubjectInput.trim(),
      section: studentSectionInput.trim(),
    };

    try {
      const data = await apiPost<{ student: Student }>("/api/students", body);
      setStudents((prev) => [...prev, normaliseId(data.student)]);
      resetStudentForm();
      setStudentBanner({ text: "", isError: false });
      showTeacherView("students");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      setStudentFormMessage(`Error: ${message}`);
    }
  }

  async function handleDeleteStudent(studentId: string) {
    try {
      await apiDelete(`/api/students/${studentId}`);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      setStudentBanner({ text: "", isError: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Delete failed";
      setStudentBanner({ text: `Could not delete student: ${message}`, isError: true });
    }
  }

  function handleStudentJsonImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const importedStudents = JSON.parse(String(reader.result || ""));
        if (!Array.isArray(importedStudents)) {
          setStudentBanner({
            text: "The JSON file must contain an array of students.",
            isError: true,
          });
          return;
        }

        const validStudents = importedStudents.filter(
          (s) => s && s.name && (s.rollNo || s.studentId) && s.subject && s.section
        );

        const skippedNotice =
          validStudents.length !== importedStudents.length
            ? " Some students were skipped because required fields are missing."
            : "";

        const data = await apiPost<{ students?: Student[] }>("/api/students/import", {
          students: validStudents,
        });

        const imported = Array.isArray(data.students) ? data.students.map(normaliseId) : [];
        setStudents((prev) => prev.concat(imported));
        setStudentBanner({
          text: `${imported.length} student${imported.length === 1 ? "" : "s"} imported successfully.${skippedNotice}`,
          isError: false,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Invalid JSON";
        setStudentBanner({ text: `Import failed: ${message}`, isError: true });
      } finally {
        if (studentJsonInputRef.current) {
          studentJsonInputRef.current.value = "";
        }
      }
    };

    reader.readAsText(file);
  }

  /* Room CRUD */
  function resetRoomForm() {
    setRoomNameInput("");
    setRoomTypeInput("");
    setRoomRowsInput("");
    setRoomColumnsInput("");
    setBenchRowsInput("");
    setBenchesPerRowInput("");
    setRoomErrors({});
    setRoomFormMessage("");
  }

  async function handleRoomSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!roomNameInput.trim()) nextErrors.roomName = "Room name is required.";
    if (!roomTypeInput) nextErrors.roomType = "Please select a room type.";

    if (roomTypeInput === "standard") {
      if (Number(roomRowsInput) <= 0) nextErrors.roomRows = "Enter a valid number of rows.";
      if (Number(roomColumnsInput) <= 0)
        nextErrors.roomColumns = "Enter a valid number of columns.";
    }

    if (roomTypeInput === "bench") {
      if (Number(benchRowsInput) <= 0) nextErrors.benchRows = "Enter a valid number of rows.";
      if (Number(benchesPerRowInput) <= 0)
        nextErrors.benchesPerRow = "Enter a valid number of benches.";
    }

    setRoomErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setRoomFormMessage("Please correct the highlighted fields.");
      return;
    }

    setRoomFormMessage("");

    const body: Record<string, unknown> = {
      name: roomNameInput.trim(),
      type: roomTypeInput,
    };

    if (roomTypeInput === "standard") {
      body.rows = Number(roomRowsInput);
      body.columns = Number(roomColumnsInput);
    } else {
      body.rows = Number(benchRowsInput);
      body.benchesPerRow = Number(benchesPerRowInput);
      body.studentsPerBench = 2;
    }

    try {
      const data = await apiPost<{ room: Room }>("/api/rooms", body);
      setRooms((prev) => [...prev, normaliseId(data.room)]);
      resetRoomForm();
      setRoomErrorBanner("");
      showTeacherView("rooms");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      setRoomFormMessage(`Error: ${message}`);
    }
  }

  async function handleDeleteRoom(roomId: string) {
    try {
      await apiDelete(`/api/rooms/${roomId}`);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      setExaminations((prev) =>
        prev.map((exam) => {
          if (!Array.isArray(exam.roomIds)) return exam;
          const newRoomIds = exam.roomIds.filter((id) => id !== roomId);
          return { ...exam, roomIds: newRoomIds, roomCount: newRoomIds.length };
        })
      );
      setRoomErrorBanner("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Delete failed";
      setRoomErrorBanner(`Could not delete room: ${message}`);
    }
  }

  const trimmedStudentQuery = studentSearch.trim();
  const studentCountLabel = trimmedStudentQuery
    ? `Showing ${filteredStudents.length} of ${students.length} ${students.length === 1 ? "student" : "students"}`
    : `${students.length} ${students.length === 1 ? "student" : "students"}`;

  return (
    <>
      <div className="app-shell">
        <aside
          className={`sidebar${sidebarOpen ? " open" : ""}`}
          id="teacherSidebar"
          aria-label="Teacher navigation"
        >
          <a
            className="brand"
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              showTeacherView("dashboard");
            }}
          >
            <span className="brand-mark" aria-hidden="true">
              <i />
              <b>✓</b>
            </span>
            <span>
              <strong>Exam</strong>Seat
            </span>
          </a>
          <div className="role-badge">Teacher workspace</div>
          <p className="nav-label">Workspace</p>
          <nav className="nav-links">
            {(
              [
                { id: "dashboard", icon: "▦", label: "Dashboard" },
                { id: "examinations", icon: "▤", label: "Examinations" },
                { id: "students", icon: "♙", label: "Students" },
                { id: "rooms", icon: "▥", label: "Rooms" },
                { id: "seating-plans", icon: "▧", label: "Seating Plans" },
              ] as const
            ).map((item) => (
              <a
                key={item.id}
                className={`nav-link${activeView === item.id ? " active" : ""}`}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  showTeacherView(item.id);
                }}
              >
                <span>{item.icon}</span>
                {item.label}
              </a>
            ))}
          </nav>
          <a
            className="switch-role"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onSwitchRole();
            }}
          >
            ⇄ Switch role
          </a>
          <div className="sidebar-footer">ExamSeat · Faculty</div>
        </aside>

        <div className="page-area">
          <header className="topbar">
            <button
              className="menu-button"
              id="menuButton"
              type="button"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((prev) => !prev)}
            >
              ☰
            </button>
            <div>
              <p className="eyebrow">Teacher workspace</p>
              <h1 id="pageTitle">{VIEW_TITLES[activeView]}</h1>
            </div>
            <span className="profile-button" aria-label="Teacher">
              T
            </span>
            <button type="button" className="button button-secondary" onClick={onLogout}>
              Logout
            </button>
          </header>

          <main className="main-content">
            {/* DASHBOARD */}
            <section
              className={`screen${activeView === "dashboard" ? " active" : ""}`}
              id="dashboard"
              data-title="Dashboard"
              hidden={activeView !== "dashboard"}
            >
              <div className="hero-row">
                <div>
                  <p className="eyebrow">Overview</p>
                  <h2>Plan every exam with confidence.</h2>
                  <p className="muted">
                    Create exams, prepare rooms, and review seating plans in one workspace.
                  </p>
                </div>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("create-examination")}
                >
                  + Create examination
                </button>
              </div>
              <div className="stats-grid">
                <article className="stat-card">
                  <span className="stat-icon blue">♙</span>
                  <div>
                    <p>Students</p>
                    <strong id="dashboardStudentCount">{dashboardStats.studentCount}</strong>
                    <small id="dashboardStudentMeta">Ready to assign</small>
                  </div>
                </article>
                <article className="stat-card">
                  <span className="stat-icon blue">▥</span>
                  <div>
                    <p>Rooms</p>
                    <strong id="dashboardRoomCount">{dashboardStats.roomCount}</strong>
                    <small id="dashboardRoomMeta">Not configured</small>
                  </div>
                </article>
                <article className="stat-card">
                  <span className="stat-icon green">✓</span>
                  <div>
                    <p>Available seats</p>
                    <strong id="dashboardAvailableSeats">{dashboardStats.availableSeats}</strong>
                    <small id="dashboardSeatMeta">Awaiting setup</small>
                  </div>
                </article>
                <article className="stat-card">
                  <span className="stat-icon red">!</span>
                  <div>
                    <p>Conflicts</p>
                    <strong id="dashboardConflictCount">{dashboardStats.conflictCount}</strong>
                    <small id="dashboardConflictMeta">No plan generated</small>
                  </div>
                </article>
              </div>
              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Getting started</h3>
                    <p>Complete the setup before generating a seating plan.</p>
                  </div>
                </div>
                <ol className="checklist">
                  <li>
                    <span className="step-number">1</span>
                    <span>
                      <strong>Create an examination</strong>
                      <small>Set the name, date, and duration.</small>
                    </span>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => showTeacherView("examinations")}
                    >
                      Open
                    </button>
                  </li>
                  <li>
                    <span className="step-number">2</span>
                    <span>
                      <strong>Add students and rooms</strong>
                      <small>Prepare candidates and capacity.</small>
                    </span>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => showTeacherView("students")}
                    >
                      Open
                    </button>
                  </li>
                  <li>
                    <span className="step-number">3</span>
                    <span>
                      <strong>Generate seating</strong>
                      <small>Review allocations and conflicts.</small>
                    </span>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => showTeacherView("seating-plans")}
                    >
                      Open
                    </button>
                  </li>
                </ol>
              </article>
            </section>

            {/* EXAMINATIONS */}
            <section
              className={`screen${activeView === "examinations" ? " active" : ""}`}
              id="examinations"
              data-title="Examinations"
              hidden={activeView !== "examinations"}
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Configuration</p>
                  <h2>Examinations</h2>
                  <p className="muted">
                    Create and manage the exam details used in your seating plans.
                  </p>
                </div>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("create-examination")}
                >
                  + Create Examination
                </button>
              </div>

              <p
                className="success-banner"
                id="examinationSuccess"
                hidden={!examinationSuccess}
                aria-live="polite"
              >
                {examinationSuccess}
              </p>

              {examinationError && (
                <p className="form-message form-message--error" aria-live="polite">
                  {examinationError}
                </p>
              )}

              <div className="examination-list" id="examinationList" aria-live="polite">
                {sortedExaminations.map((exam) => (
                  <article key={exam.id} className="examination-card panel">
                    <div className="examination-card-top">
                      <div>
                        <p className="eyebrow">{exam.subject}</p>
                        <h3>{exam.name}</h3>
                      </div>
                      <span className="status-badge">{exam.status}</span>
                    </div>

                    <div className="exam-meta">
                      <span>
                        <b>Date</b> {formatExamDate(exam.date)}
                      </span>
                      <span>
                        <b>Time</b> {formatExamTime(exam.startTime)}
                      </span>
                      <span>
                        <b>Duration</b> {exam.duration}
                      </span>
                      <span>
                        <b>Students</b> {exam.studentCount || (exam.studentIds || []).length}
                      </span>
                      <span>
                        <b>Rooms</b> {exam.roomCount || (exam.roomIds || []).length}
                      </span>
                    </div>

                    {exam.description && <p className="exam-description">{exam.description}</p>}

                    <div className="examination-card-actions">
                      <button
                        className="button button-secondary examination-manage-students"
                        type="button"
                        onClick={() => {
                          setActiveWorkspaceExamId(exam.id);
                          showTeacherView("examination-workspace");
                        }}
                      >
                        Manage Students
                      </button>
                      <button
                        className="button button-secondary examination-manage-rooms"
                        type="button"
                        onClick={() => {
                          setActiveWorkspaceExamId(exam.id);
                          showTeacherView("examination-room-workspace");
                        }}
                      >
                        Manage Rooms
                      </button>
                      <button
                        className="button button-secondary examination-delete-button"
                        type="button"
                        onClick={() => handleDeleteExamination(exam)}
                        onBlur={() => {
                          if (confirmDeleteExamId === exam.id) setConfirmDeleteExamId(null);
                        }}
                      >
                        {confirmDeleteExamId === exam.id
                          ? "Confirm Delete?"
                          : "Delete Examination"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <article
                className="panel empty-table"
                id="examinationEmpty"
                hidden={sortedExaminations.length > 0}
              >
                <span className="empty-icon">▤</span>
                <h3>No examinations yet</h3>
                <p>Create your first examination to start preparing the seating plan.</p>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("create-examination")}
                >
                  + Create Examination
                </button>
              </article>
            </section>

            {/* CREATE EXAMINATION */}
            <section
              className={`screen${activeView === "create-examination" ? " active" : ""}`}
              id="create-examination"
              data-title="Create Examination"
              hidden={activeView !== "create-examination"}
            >
              <div className="form-page-heading">
                <button
                  className="back-button"
                  id="cancelCreateTop"
                  type="button"
                  onClick={() => {
                    resetExaminationForm();
                    showTeacherView("examinations");
                  }}
                >
                  ← Back to examinations
                </button>
                <p className="eyebrow">New examination</p>
                <h2>Create examination</h2>
                <p className="muted">
                  Add the core details now. Students, rooms, rules, and seating plans can be
                  associated later.
                </p>
              </div>
              <form
                className="panel examination-form"
                id="examinationForm"
                noValidate
                onSubmit={handleExaminationSubmit}
              >
                <div className="form-grid">
                  <label htmlFor="examName">
                    Examination Name <span className="required-mark">*</span>
                    <input
                      id="examName"
                      name="name"
                      type="text"
                      placeholder="e.g. Mid-Term Examination"
                      required
                      aria-invalid={Boolean(examErrors.examName)}
                      value={examName}
                      onChange={(e) => setExamName(e.target.value)}
                    />
                    <small className="field-error" id="examNameError">
                      {examErrors.examName || ""}
                    </small>
                  </label>
                  <label htmlFor="examSubject">
                    Subject <span className="required-mark">*</span>
                    <input
                      id="examSubject"
                      name="subject"
                      type="text"
                      placeholder="e.g. Data Structures"
                      required
                      aria-invalid={Boolean(examErrors.examSubject)}
                      value={examSubject}
                      onChange={(e) => setExamSubject(e.target.value)}
                    />
                    <small className="field-error" id="examSubjectError">
                      {examErrors.examSubject || ""}
                    </small>
                  </label>
                  <label htmlFor="examDate">
                    Date <span className="required-mark">*</span>
                    <input
                      id="examDate"
                      name="date"
                      type="date"
                      required
                      aria-invalid={Boolean(examErrors.examDate)}
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                    />
                    <small className="field-error" id="examDateError">
                      {examErrors.examDate || ""}
                    </small>
                  </label>
                  <label htmlFor="examStartTime">
                    Start Time <span className="required-mark">*</span>
                    <input
                      id="examStartTime"
                      name="startTime"
                      type="time"
                      required
                      aria-invalid={Boolean(examErrors.examStartTime)}
                      value={examStartTime}
                      onChange={(e) => setExamStartTime(e.target.value)}
                    />
                    <small className="field-error" id="examStartTimeError">
                      {examErrors.examStartTime || ""}
                    </small>
                  </label>
                  <label htmlFor="examDuration">
                    Duration <span className="required-mark">*</span>
                    <input
                      id="examDuration"
                      name="duration"
                      type="text"
                      placeholder="e.g. 2 hours"
                      required
                      aria-invalid={Boolean(examErrors.examDuration)}
                      value={examDuration}
                      onChange={(e) => setExamDuration(e.target.value)}
                    />
                    <small className="field-error" id="examDurationError">
                      {examErrors.examDuration || ""}
                    </small>
                  </label>
                  <label className="form-full" htmlFor="examDescription">
                    Description <span className="optional-label">Optional</span>
                    <textarea
                      id="examDescription"
                      name="description"
                      rows={2}
                      placeholder="Add any instructions or notes for this examination."
                      value={examDescription}
                      onChange={(e) => setExamDescription(e.target.value)}
                    />
                  </label>
                </div>
                <p className="form-message" id="examFormMessage" aria-live="polite">
                  {examFormMessage}
                </p>
                <div className="form-actions">
                  <button
                    className="button button-secondary"
                    id="cancelCreate"
                    type="button"
                    onClick={() => {
                      resetExaminationForm();
                      showTeacherView("examinations");
                    }}
                  >
                    Cancel
                  </button>
                  <button className="button button-primary" type="submit">
                    Create Examination
                  </button>
                </div>
              </form>
            </section>

            {/* STUDENTS */}
            <section
              className={`screen${activeView === "students" ? " active" : ""}`}
              id="students"
              data-title="Students"
              hidden={activeView !== "students"}
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Candidate records</p>
                  <h2>Students</h2>
                  <p className="muted">
                    Add and manage students before creating the seating arrangement.
                  </p>
                </div>

                <div className="student-import-actions">
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => showTeacherView("add-student")}
                  >
                    + Add Student
                  </button>

                  <label className="button button-secondary" htmlFor="studentJsonFile">
                    Import JSON
                  </label>

                  <input
                    ref={studentJsonInputRef}
                    id="studentJsonFile"
                    type="file"
                    accept=".json,application/json"
                    hidden
                    onChange={handleStudentJsonImport}
                  />
                </div>
              </div>

              {studentBanner.text && (
                <p
                  className={
                    studentBanner.isError
                      ? "form-message form-message--error"
                      : "success-banner"
                  }
                  aria-live="polite"
                >
                  {studentBanner.text}
                </p>
              )}

              {/* SEARCH */}
              <div className="student-toolbar">
                <div className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input
                    id="studentSearch"
                    type="search"
                    placeholder="Search by ID, name, course, subject, or section..."
                    autoComplete="off"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>

                <span className="student-count" id="studentCount">
                  {studentCountLabel}
                </span>
              </div>

              {/* STUDENT LIST */}
              <div className="student-list" id="studentList" aria-live="polite">
                {students.length > 0 && filteredStudents.length > 0 && (
                  <div className="panel student-table-wrap">
                    <table className="student-table">
                      <thead>
                        <tr>
                          <th>Student ID</th>
                          <th>Name</th>
                          <th>Course / Class</th>
                          <th>Subject</th>
                          <th>Section</th>
                          <th className="student-col-action">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStudents.map((student) => (
                          <tr key={student.id}>
                            <td className="student-col-id">
                              <span className="student-id-badge">{student.studentId}</span>
                            </td>
                            <td className="student-col-name">
                              <strong>{student.name}</strong>
                            </td>
                            <td>{student.course || "—"}</td>
                            <td>{student.subject || "—"}</td>
                            <td>{student.section || "—"}</td>
                            <td className="student-col-action">
                              <button
                                className="text-button student-delete-button"
                                type="button"
                                onClick={() => handleDeleteStudent(student.id)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* EMPTY STATE */}
              <article
                className="panel empty-table"
                id="studentEmpty"
                hidden={students.length > 0}
              >
                <span className="empty-icon">♙</span>
                <h3>No students added yet</h3>
                <p>Add your first student to begin preparing the examination seating.</p>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("add-student")}
                >
                  + Add Student
                </button>
              </article>

              {/* NO SEARCH RESULTS */}
              <article
                className="panel empty-table"
                id="studentNoResults"
                hidden={students.length === 0 || filteredStudents.length > 0}
              >
                <span className="empty-icon">⌕</span>
                <h3>No students found</h3>
                <p>Try searching with a different student ID or name.</p>
              </article>
            </section>

            {/* ADD STUDENT */}
            <section
              className={`screen${activeView === "add-student" ? " active" : ""}`}
              id="add-student"
              data-title="Add Student"
              hidden={activeView !== "add-student"}
            >
              <div className="form-page-heading">
                <button
                  className="back-button"
                  id="cancelStudentTop"
                  type="button"
                  onClick={() => {
                    resetStudentForm();
                    showTeacherView("students");
                  }}
                >
                  ← Back to students
                </button>

                <p className="eyebrow">Candidate record</p>
                <h2>Add student</h2>
                <p className="muted">Add the student&apos;s basic academic information.</p>
              </div>

              <form
                className="panel student-form"
                id="studentForm"
                noValidate
                onSubmit={handleStudentSubmit}
              >
                <div className="form-grid">
                  <label htmlFor="studentId">
                    Student ID <span className="required-mark">*</span>
                    <input
                      id="studentId"
                      name="studentId"
                      type="text"
                      placeholder="e.g. 102"
                      required
                      aria-invalid={Boolean(studentErrors.studentId)}
                      value={studentIdInput}
                      onChange={(e) => setStudentIdInput(e.target.value)}
                    />
                    <small className="field-error" id="studentIdError">
                      {studentErrors.studentId || ""}
                    </small>
                  </label>

                  <label htmlFor="studentName">
                    Student Name <span className="required-mark">*</span>
                    <input
                      id="studentName"
                      name="studentName"
                      type="text"
                      placeholder="e.g. Rahul Singh"
                      required
                      aria-invalid={Boolean(studentErrors.studentName)}
                      value={studentNameInput}
                      onChange={(e) => setStudentNameInput(e.target.value)}
                    />
                    <small className="field-error" id="studentNameError">
                      {studentErrors.studentName || ""}
                    </small>
                  </label>

                  <label htmlFor="studentCourse">
                    Course / Class <span className="required-mark">*</span>
                    <input
                      id="studentCourse"
                      name="course"
                      type="text"
                      placeholder="e.g. CSE-AIML"
                      required
                      aria-invalid={Boolean(studentErrors.studentCourse)}
                      value={studentCourseInput}
                      onChange={(e) => setStudentCourseInput(e.target.value)}
                    />
                    <small className="field-error" id="studentCourseError">
                      {studentErrors.studentCourse || ""}
                    </small>
                  </label>

                  <label htmlFor="studentSubject">
                    Subject <span className="required-mark">*</span>
                    <input
                      id="studentSubject"
                      name="subject"
                      type="text"
                      placeholder="e.g. Mathematics"
                      required
                      value={studentSubjectInput}
                      onChange={(e) => setStudentSubjectInput(e.target.value)}
                    />
                    <small className="field-error" id="studentSubjectError" />
                  </label>

                  <label htmlFor="studentSection">
                    Section <span className="optional-label">Optional</span>
                    <input
                      id="studentSection"
                      name="section"
                      type="text"
                      placeholder="e.g. G10"
                      value={studentSectionInput}
                      onChange={(e) => setStudentSectionInput(e.target.value)}
                    />
                  </label>
                </div>

                <p className="form-message" id="studentFormMessage" aria-live="polite">
                  {studentFormMessage}
                </p>

                <div className="form-actions">
                  <button
                    className="button button-secondary"
                    id="cancelStudent"
                    type="button"
                    onClick={() => {
                      resetStudentForm();
                      showTeacherView("students");
                    }}
                  >
                    Cancel
                  </button>

                  <button className="button button-primary" type="submit">
                    Add Student
                  </button>
                </div>
              </form>
            </section>

            {/* EXAMINATION WORKSPACES */}
            <StudentAssignmentWorkspace
              active={activeView === "examination-workspace"}
              exam={activeWorkspaceExam}
              students={students}
              onBack={() => showTeacherView("examinations")}
              onGoToStudents={() => showTeacherView("students")}
              onSaved={(updatedExam) => {
                setExaminations((prev) =>
                  prev.map((e) => (e.id === updatedExam.id ? updatedExam : e))
                );
              }}
            />

            <RoomAssignmentWorkspace
              active={activeView === "examination-room-workspace"}
              exam={activeWorkspaceExam}
              rooms={rooms}
              onBack={() => showTeacherView("examinations")}
              onGoToRooms={() => showTeacherView("rooms")}
              onSaved={(updatedExam) => {
                setExaminations((prev) =>
                  prev.map((e) => (e.id === updatedExam.id ? updatedExam : e))
                );
              }}
            />

            {/* ROOMS */}
            <section
              className={`screen${activeView === "rooms" ? " active" : ""}`}
              id="rooms"
              data-title="Rooms"
              hidden={activeView !== "rooms"}
            >
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Capacity planning</p>
                  <h2>Rooms</h2>
                  <p className="muted">Configure the rooms available for your examinations.</p>
                </div>

                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("add-room")}
                >
                  + Add Room
                </button>
              </div>

              {roomErrorBanner && (
                <p className="form-message form-message--error" aria-live="polite">
                  {roomErrorBanner}
                </p>
              )}

              <div className="room-list" id="roomList" aria-live="polite">
                {rooms.map((room) => {
                  const roomTypeLabel =
                    room.type === "standard" ? "Standard Classroom" : "Bench Classroom";
                  const configurationText =
                    room.type === "standard"
                      ? `${room.rows} rows × ${room.columns} columns`
                      : `${room.rows} rows × ${room.benchesPerRow} benches`;

                  return (
                    <article key={room.id} className="room-card panel">
                      <div className="room-card-top">
                        <div>
                          <p className="eyebrow">{roomTypeLabel}</p>
                          <h3>{room.name}</h3>
                        </div>
                        <span className="status-badge">{room.capacity} seats</span>
                      </div>

                      <div className="room-meta">
                        <span>
                          <b>Configuration</b> {configurationText}
                        </span>
                        <span>
                          <b>Capacity</b> {room.capacity} students
                        </span>
                        {room.type === "bench" && (
                          <span>
                            <b>Students / Bench</b> 2
                          </span>
                        )}
                      </div>

                      <div className="room-card-actions">
                        <button
                          className="text-button room-delete-button"
                          type="button"
                          onClick={() => handleDeleteRoom(room.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <article className="panel empty-table" id="roomEmpty" hidden={rooms.length > 0}>
                <span className="empty-icon">▥</span>
                <h3>No rooms configured yet</h3>
                <p>Add your first examination room to begin planning seating.</p>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => showTeacherView("add-room")}
                >
                  + Add Room
                </button>
              </article>
            </section>

            {/* ADD ROOM */}
            <section
              className={`screen${activeView === "add-room" ? " active" : ""}`}
              id="add-room"
              data-title="Add Room"
              hidden={activeView !== "add-room"}
            >
              <div className="form-page-heading">
                <button
                  className="back-button"
                  id="cancelRoomTop"
                  type="button"
                  onClick={() => {
                    resetRoomForm();
                    showTeacherView("rooms");
                  }}
                >
                  ← Back to rooms
                </button>

                <p className="eyebrow">Room configuration</p>
                <h2>Add examination room</h2>
                <p className="muted">Choose a room type and define its seating capacity.</p>
              </div>

              <form
                className="panel room-form"
                id="roomForm"
                noValidate
                onSubmit={handleRoomSubmit}
              >
                <div className="form-grid">
                  <label htmlFor="roomName">
                    Room Name <span className="required-mark">*</span>
                    <input
                      id="roomName"
                      name="name"
                      type="text"
                      placeholder="e.g. Room 101"
                      required
                      aria-invalid={Boolean(roomErrors.roomName)}
                      value={roomNameInput}
                      onChange={(e) => setRoomNameInput(e.target.value)}
                    />
                    <small className="field-error" id="roomNameError">
                      {roomErrors.roomName || ""}
                    </small>
                  </label>

                  <label htmlFor="roomType">
                    Room Type <span className="required-mark">*</span>
                    <select
                      id="roomType"
                      name="type"
                      required
                      value={roomTypeInput}
                      onChange={(e) => {
                        setRoomTypeInput(e.target.value as "" | "standard" | "bench");
                        setRoomFormMessage("");
                      }}
                    >
                      <option value="">Select room type</option>
                      <option value="standard">Standard Classroom</option>
                      <option value="bench">Bench Classroom</option>
                    </select>
                    <small className="field-error" id="roomTypeError">
                      {roomErrors.roomType || ""}
                    </small>
                  </label>
                </div>

                {/* STANDARD CLASSROOM */}
                <div
                  className="room-config-panel"
                  id="standardRoomConfig"
                  hidden={roomTypeInput !== "standard"}
                >
                  <div className="room-config-heading">
                    <div>
                      <h3>Standard Classroom</h3>
                      <p>Individual seating arranged in rows and columns.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <label htmlFor="roomRows">
                      Rows <span className="required-mark">*</span>
                      <input
                        id="roomRows"
                        type="number"
                        min={1}
                        max={50}
                        placeholder="e.g. 5"
                        value={roomRowsInput}
                        onChange={(e) => setRoomRowsInput(e.target.value)}
                      />
                      <small className="field-error" id="roomRowsError">
                        {roomErrors.roomRows || ""}
                      </small>
                    </label>

                    <label htmlFor="roomColumns">
                      Columns <span className="required-mark">*</span>
                      <input
                        id="roomColumns"
                        type="number"
                        min={1}
                        max={50}
                        placeholder="e.g. 6"
                        value={roomColumnsInput}
                        onChange={(e) => setRoomColumnsInput(e.target.value)}
                      />
                      <small className="field-error" id="roomColumnsError">
                        {roomErrors.roomColumns || ""}
                      </small>
                    </label>
                  </div>
                </div>

                {/* BENCH CLASSROOM */}
                <div
                  className="room-config-panel"
                  id="benchRoomConfig"
                  hidden={roomTypeInput !== "bench"}
                >
                  <div className="room-config-heading">
                    <div>
                      <h3>Bench Classroom</h3>
                      <p>Each bench accommodates two students.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <label htmlFor="benchRows">
                      Rows <span className="required-mark">*</span>
                      <input
                        id="benchRows"
                        type="number"
                        min={1}
                        max={50}
                        placeholder="e.g. 5"
                        value={benchRowsInput}
                        onChange={(e) => setBenchRowsInput(e.target.value)}
                      />
                      <small className="field-error" id="benchRowsError">
                        {roomErrors.benchRows || ""}
                      </small>
                    </label>

                    <label htmlFor="benchesPerRow">
                      Benches per Row <span className="required-mark">*</span>
                      <input
                        id="benchesPerRow"
                        type="number"
                        min={1}
                        max={50}
                        placeholder="e.g. 4"
                        value={benchesPerRowInput}
                        onChange={(e) => setBenchesPerRowInput(e.target.value)}
                      />
                      <small className="field-error" id="benchesPerRowError">
                        {roomErrors.benchesPerRow || ""}
                      </small>
                    </label>
                  </div>

                  <div className="bench-capacity-info">
                    <span>Students per bench</span>
                    <strong>2</strong>
                  </div>
                </div>

                {/* CAPACITY PREVIEW */}
                <div
                  className="room-capacity-preview"
                  id="roomCapacityPreview"
                  hidden={calculatedRoomCapacity <= 0}
                >
                  <span>Calculated capacity</span>
                  <strong id="roomCapacity">{calculatedRoomCapacity}</strong>
                  <small>students</small>
                </div>

                <p className="form-message" id="roomFormMessage" aria-live="polite">
                  {roomFormMessage}
                </p>

                <div className="form-actions">
                  <button
                    className="button button-secondary"
                    id="cancelRoom"
                    type="button"
                    onClick={() => {
                      resetRoomForm();
                      showTeacherView("rooms");
                    }}
                  >
                    Cancel
                  </button>

                  <button className="button button-primary" type="submit">
                    Add Room
                  </button>
                </div>
              </form>
            </section>

            {/* SEATING PLANS */}
            <SeatingPlansSection
              active={activeView === "seating-plans"}
              examinations={examinations}
              students={students}
              rooms={rooms}
              seatingPlans={seatingPlans}
              onPlanSaved={(savedPlan) => {
                setSeatingPlans((prev) => [
                  ...prev.filter((p) => p.examId !== savedPlan.examId),
                  savedPlan,
                ]);
              }}
              onPlanFinalized={(examId, updatedPlan) => {
                setSeatingPlans((prev) =>
                  prev.map((p) => (p.examId === examId ? updatedPlan : p))
                );
                setExaminations((prev) =>
                  prev.map((e) =>
                    e.id === examId
                      ? { ...e, status: "Finalized", seatingPlanStatus: "Finalized" }
                      : e
                  )
                );
              }}
            />
          </main>
        </div>
      </div>

      <button
        className="back-to-top-button"
        id="backToTopButton"
        type="button"
        aria-label="Scroll back to top"
        hidden={!showBackToTop}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        ↑ Top
      </button>

      <div
        className="overlay"
        id="overlay"
        hidden={!sidebarOpen}
        onClick={() => setSidebarOpen(false)}
      />
    </>
  );
}
