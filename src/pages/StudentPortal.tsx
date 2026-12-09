import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiGet, normaliseId } from "../lib/api";
import type { Examination, RoomPlan, SeatingPlan, Student } from "../types";

type StudentViewId = "home" | "find-my-seat" | "seat-visualisation" | "exam-information";

interface ActiveSeatRecord {
  studentId: string;
  studentName: string;
  exam: string;
  examLabel: string;
  room: string;
  seat: string;
  roomData: RoomPlan | null;
}

interface StudentPortalProps {
  onLogout: () => void;
  onSwitchRole: () => void;
}

function normalise(value: unknown): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const VALID_VIEWS: StudentViewId[] = [
  "home",
  "find-my-seat",
  "seat-visualisation",
  "exam-information",
];

function resolveStudentView(rawId: string, hasActiveRecord: boolean): StudentViewId {
  if (VALID_VIEWS.includes(rawId as StudentViewId)) {
    const view = rawId as StudentViewId;
    if (view === "seat-visualisation" && !hasActiveRecord) return "home";
    return view;
  }
  return "home";
}

export default function StudentPortal({ onLogout, onSwitchRole }: StudentPortalProps) {
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [seatingPlans, setSeatingPlans] = useState<SeatingPlan[]>([]);

  const [activeView, setActiveView] = useState<StudentViewId>("home");
  const [activeSeatRecord, setActiveSeatRecord] = useState<ActiveSeatRecord | null>(null);
  const activeSeatRecordRef = useRef<ActiveSeatRecord | null>(null);

  /* Seat finder form state */
  const [studentIdInput, setStudentIdInput] = useState("");
  const [studentNameInput, setStudentNameInput] = useState("");
  const [studentExamInput, setStudentExamInput] = useState("");
  const [formMessage, setFormMessage] = useState<{ text: string; isError: boolean }>({
    text: "",
    isError: false,
  });

  const seatFinderRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    activeSeatRecordRef.current = activeSeatRecord;
  }, [activeSeatRecord]);

  useEffect(() => {
    document.body.className = "role-page student-page";
    document.title = "ExamSeat | Student portal";
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadAll() {
      try {
        const [examData, studentData, planData] = await Promise.all([
          apiGet<{ examinations?: Examination[] }>("/api/examinations"),
          apiGet<{ students?: Student[] }>("/api/students"),
          apiGet<{ seatingPlans?: SeatingPlan[] }>("/api/seating-plans"),
        ]);

        if (!mounted) return;
        setExaminations(
          Array.isArray(examData.examinations) ? examData.examinations.map(normaliseId) : []
        );
        setStudents(
          Array.isArray(studentData.students) ? studentData.students.map(normaliseId) : []
        );
        setSeatingPlans(
          Array.isArray(planData.seatingPlans) ? planData.seatingPlans.map(normaliseId) : []
        );
      } catch (error) {
        console.error("Failed to load data:", error);
      }

      if (mounted) {
        setActiveView(
          resolveStudentView(window.location.hash.slice(1), Boolean(activeSeatRecordRef.current))
        );
      }
    }

    loadAll();

    const handlePopState = () => {
      setActiveView(
        resolveStudentView(window.location.hash.slice(1), Boolean(activeSeatRecordRef.current))
      );
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      mounted = false;
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const finalizedExaminations = useMemo(() => {
    return examinations.filter((exam) => {
      const plan = seatingPlans.find((item) => item.examId === exam.id);
      return Boolean(plan && plan.status === "Finalized");
    });
  }, [examinations, seatingPlans]);

  function showStudentView(viewId: StudentViewId, updateHash = true) {
    const resolved = resolveStudentView(viewId, Boolean(activeSeatRecord));
    setActiveView(resolved);
    if (updateHash) {
      window.history.pushState({ view: resolved }, "", `#${resolved}`);
    }
  }

  function handleSeatFinderSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (seatFinderRef.current && !seatFinderRef.current.checkValidity()) {
      setFormMessage({
        text: "Please complete your Student ID, name, and examination.",
        isError: true,
      });
      setActiveSeatRecord(null);
      seatFinderRef.current.reportValidity();
      return;
    }

    const studentId = normalise(studentIdInput);
    const studentName = normalise(studentNameInput);
    const examId = studentExamInput;

    const exam = examinations.find((item) => item.id === examId);
    if (!exam) {
      setActiveSeatRecord(null);
      setFormMessage({ text: "Please select a valid examination.", isError: true });
      return;
    }

    const plan = seatingPlans.find(
      (item) => item.examId === examId && item.status === "Finalized"
    );
    if (!plan) {
      setActiveSeatRecord(null);
      setFormMessage({
        text: "The seating plan for this examination has not been finalized yet.",
        isError: true,
      });
      return;
    }

    const student = students.find(
      (item) =>
        normalise(item.studentId) === studentId &&
        normalise(item.name || item.studentName) === studentName
    );
    if (!student) {
      setActiveSeatRecord(null);
      setFormMessage({
        text: "Student ID and full name do not match our records.",
        isError: true,
      });
      return;
    }

    const assignment = Array.isArray(plan.assignments)
      ? plan.assignments.find(
          (item) => item.studentId === student.id || item.studentId === student.studentId
        )
      : null;

    if (!assignment) {
      setActiveSeatRecord(null);
      setFormMessage({
        text: "No seat has been assigned to you for this examination.",
        isError: true,
      });
      return;
    }

    const roomPlan = Array.isArray(plan.rooms)
      ? plan.rooms.find((r) => r.roomId === assignment.roomId) || null
      : null;

    const roomName =
      roomPlan?.roomName || assignment.roomName || assignment.room || "Assigned room";
    const seat = assignment.seat || assignment.seatNumber || "—";

    setActiveSeatRecord({
      studentId: student.studentId || student.id,
      studentName: student.name || student.studentName || "",
      exam: exam.id,
      examLabel: exam.name || "Examination",
      room: roomName,
      seat,
      roomData: roomPlan,
    });
    setFormMessage({ text: "", isError: false });
  }

  function renderSeatMapTable() {
    if (!activeSeatRecord?.roomData) return null;
    const room = activeSeatRecord.roomData;
    const assignments = Array.isArray(room.assignments) ? room.assignments : [];

    if (room.type === "standard") {
      const cols = Array.from({ length: Number(room.columns) }, (_, i) => i + 1);
      const rows = Array.from({ length: Number(room.rows) }, (_, i) => i + 1);

      return (
        <table className="seating-table student-seating-table">
          <thead>
            <tr>
              <th>Row</th>
              {cols.map((col) => (
                <th key={col}>Seat {col}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th>Row {row}</th>
                {cols.map((col) => {
                  const assignment = assignments.find((a) => a.row === row && a.column === col);
                  const seat = `R${row}-C${col}`;
                  const isMySeat = seat === activeSeatRecord.seat;
                  const cellClass = isMySeat
                    ? "student-seat-cell my-seat"
                    : assignment
                      ? "student-seat-cell occupied-seat"
                      : "student-seat-cell available-seat";
                  const statusLabel = isMySeat
                    ? "YOUR SEAT"
                    : assignment
                      ? "Occupied"
                      : "Available";

                  return (
                    <td key={col} className={cellClass}>
                      <span className="student-seat-label">{seat}</span>
                      <span className="student-seat-status">{statusLabel}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    if (room.type === "bench") {
      const benches = Array.from({ length: Number(room.benchesPerRow) }, (_, i) => i + 1);
      const rows = Array.from({ length: Number(room.rows) }, (_, i) => i + 1);

      return (
        <table className="seating-table student-seating-table">
          <thead>
            <tr>
              <th>Row</th>
              {benches.map((bench) => (
                <th key={bench}>Bench {bench}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th>Row {row}</th>
                {benches.map((bench) => {
                  const first = assignments.find(
                    (a) => a.row === row && a.bench === bench && a.position === 1
                  );
                  const second = assignments.find(
                    (a) => a.row === row && a.bench === bench && a.position === 2
                  );
                  const firstSeat = `R${row}-B${bench}-P1`;
                  const secondSeat = `R${row}-B${bench}-P2`;
                  const firstMine = firstSeat === activeSeatRecord.seat;
                  const secondMine = secondSeat === activeSeatRecord.seat;

                  return (
                    <td key={bench} className="bench-seat-cell">
                      <div className="bench-seat student-bench-seat">
                        <span
                          className={
                            firstMine ? "my-seat" : first ? "occupied-seat" : "available-seat"
                          }
                        >
                          <strong>{firstSeat}</strong>
                          <small>
                            {firstMine ? "YOUR SEAT" : first ? "Occupied" : "Available"}
                          </small>
                        </span>
                        <span
                          className={
                            secondMine ? "my-seat" : second ? "occupied-seat" : "available-seat"
                          }
                        >
                          <strong>{secondSeat}</strong>
                          <small>
                            {secondMine ? "YOUR SEAT" : second ? "Occupied" : "Available"}
                          </small>
                        </span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }

    return null;
  }

  return (
    <>
      <header className="student-topbar">
        <a
          className="brand brand--dark"
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            showStudentView("home");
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
        <nav className="student-nav" aria-label="Student navigation">
          <a
            className={`student-nav-link${activeView === "home" ? " active" : ""}`}
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              showStudentView("home");
            }}
          >
            Home
          </a>
          <a
            className={`student-nav-link${activeView === "find-my-seat" ? " active" : ""}`}
            href="#find-my-seat"
            onClick={(e) => {
              e.preventDefault();
              showStudentView("find-my-seat");
            }}
          >
            Find My Seat
          </a>
          <a
            className={`student-nav-link${activeView === "exam-information" ? " active" : ""}`}
            href="#exam-information"
            onClick={(e) => {
              e.preventDefault();
              showStudentView("exam-information");
            }}
          >
            Exam Information
          </a>
          <a
            className="student-nav-link switch-link"
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onSwitchRole();
            }}
          >
            ⇄ Switch Role
          </a>
        </nav>
        <button type="button" className="button button-secondary" onClick={onLogout}>
          Logout
        </button>
      </header>

      <main className="student-main">
        <section
          className={`student-view${activeView === "home" ? " active" : ""}`}
          id="home"
          hidden={activeView !== "home"}
        >
          <div className="student-hero">
            <div>
              <p className="eyebrow">Student portal</p>
              <h1>Your exam seat, made clear.</h1>
              <p>
                Find your room and seat as soon as your teacher publishes the seating plan.
              </p>
              <button
                className="button button-primary"
                type="button"
                onClick={() => showStudentView("find-my-seat")}
              >
                Find my seat →
              </button>
            </div>
            <div className="student-hero-mark" aria-hidden="true">
              <span>✓</span>
            </div>
          </div>
          <article className="student-help">
            <span className="help-icon">i</span>
            <div>
              <h2>Ready when your plan is published</h2>
              <p>
                Keep your Student ID ready, then use Find My Seat to view your allocated room
                and seat.
              </p>
            </div>
          </article>
        </section>

        <section
          className={`student-view${activeView === "find-my-seat" ? " active" : ""}`}
          id="find-my-seat"
          hidden={activeView !== "find-my-seat"}
        >
          <div className="student-page-heading">
            <p className="eyebrow">Seat finder</p>
            <h1>Find my seat</h1>
            <p>Enter the details provided to your institution.</p>
          </div>
          <form
            ref={seatFinderRef}
            className="seat-finder panel"
            id="seatFinder"
            noValidate
            onSubmit={handleSeatFinderSubmit}
          >
            <div className="form-stack">
              <label htmlFor="studentId">
                Student ID
                <input
                  id="studentId"
                  name="studentId"
                  type="text"
                  placeholder="e.g. 2026-CS-014"
                  required
                  value={studentIdInput}
                  onChange={(e) => setStudentIdInput(e.target.value)}
                />
              </label>
              <label htmlFor="studentName">
                Full name
                <input
                  id="studentName"
                  name="studentName"
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  required
                  value={studentNameInput}
                  onChange={(e) => setStudentNameInput(e.target.value)}
                />
              </label>
              <label htmlFor="studentExam">
                Examination
                <select
                  id="studentExam"
                  name="studentExam"
                  required
                  value={studentExamInput}
                  onChange={(e) => setStudentExamInput(e.target.value)}
                >
                  <option value="">Select your examination</option>
                  {finalizedExaminations.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.name} · {exam.subject}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p
              className={`form-message${formMessage.isError ? " error-message" : ""}`}
              id="formMessage"
              aria-live="polite"
            >
              {formMessage.text}
            </p>
            <button className="button button-primary button-wide" type="submit">
              Find my seat →
            </button>
          </form>

          <section
            className="seat-result panel"
            id="seatResult"
            hidden={!activeSeatRecord}
            aria-live="polite"
          >
            <p className="eyebrow">Seat found</p>
            <h2>Your examination seat</h2>
            <div className="result-grid">
              <div>
                <span>Student</span>
                <strong id="resultStudent">{activeSeatRecord?.studentName || "—"}</strong>
              </div>
              <div>
                <span>Examination</span>
                <strong id="resultExam">{activeSeatRecord?.examLabel || "—"}</strong>
              </div>
              <div className="result-emphasis">
                <span>Room</span>
                <strong id="resultRoom">
                  {activeSeatRecord ? `Room ${activeSeatRecord.room}` : "—"}
                </strong>
              </div>
              <div className="result-emphasis">
                <span>Seat</span>
                <strong id="resultSeat">{activeSeatRecord?.seat || "—"}</strong>
              </div>
            </div>
            <p className="result-note">
              Your seat has been allocated. Please arrive at the room shown above.
            </p>
            <button
              className="button button-primary result-action"
              id="viewVisualisation"
              type="button"
              onClick={() => {
                if (!activeSeatRecord) return;
                showStudentView("seat-visualisation");
              }}
            >
              View Seat Visualisation
            </button>
          </section>
        </section>

        <section
          className={`student-view${activeView === "seat-visualisation" ? " active" : ""}`}
          id="seat-visualisation"
          hidden={activeView !== "seat-visualisation"}
        >
          <div className="visualisation-heading">
            <button
              className="back-button"
              id="backToResult"
              type="button"
              onClick={() => showStudentView("find-my-seat")}
            >
              ← Back to seating details
            </button>
            <div className="student-page-heading">
              <p className="eyebrow">Room visualisation</p>
              <h1>Your seat in the room</h1>
              <p id="visualisationSummary">
                {activeSeatRecord
                  ? `${activeSeatRecord.studentName}, your allocated seat is ${activeSeatRecord.seat} in Room ${activeSeatRecord.room}.`
                  : "Your allocated seat is highlighted below."}
              </p>
            </div>
          </div>

          <section className="seat-map panel" aria-labelledby="seatMapTitle">
            <div className="seat-map-heading">
              <div>
                <h2 id="seatMapTitle">
                  Room <span id="mapRoom">{activeSeatRecord?.room || "—"}</span>
                </h2>
                <p>Front of examination room</p>
              </div>
              <span className="seat-legend">
                <i />
                Your assigned seat
              </span>
            </div>
            <div className="exam-desk">Invigilator&apos;s desk / board</div>
            <div className="seat-grid" id="seatMap" aria-label="Examination room seat map">
              {renderSeatMapTable()}
            </div>
            <p className="map-note">
              Please take the highlighted seat when you enter the room.
            </p>
          </section>
        </section>

        <section
          className={`student-view${activeView === "exam-information" ? " active" : ""}`}
          id="exam-information"
          hidden={activeView !== "exam-information"}
        >
          <div className="student-page-heading">
            <p className="eyebrow">Your examination</p>
            <h1>Exam information</h1>
            <p>Important details will be published here by your teacher.</p>
          </div>
          <article className="panel empty-table">
            <span className="empty-icon">▤</span>
            <h3>No examination published yet</h3>
            <p>Check back once your teacher has created and published the seating plan.</p>
          </article>
        </section>
      </main>
    </>
  );
}
