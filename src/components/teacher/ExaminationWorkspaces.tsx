import React, { useEffect, useMemo, useRef, useState } from "react";
import { apiPut, formatExamDate, normaliseId } from "../../lib/api";
import type { Examination, Room, Student } from "../../types";

interface StudentAssignmentWorkspaceProps {
  active: boolean;
  exam: Examination | null;
  students: Student[];
  onBack: () => void;
  onGoToStudents: () => void;
  onSaved: (updatedExam: Examination) => void;
}

export function StudentAssignmentWorkspace({
  active,
  exam,
  students,
  onBack,
  onGoToStudents,
  onSaved,
}: StudentAssignmentWorkspaceProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saveMessage, setSaveMessage] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (exam && active) {
      setSelectedIds(Array.isArray(exam.studentIds) ? [...exam.studentIds] : []);
      setSearchTerm("");
      setSaveMessage("");
    }
  }, [exam?.id, active]);

  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
      (student) =>
        String(student.studentId).toLowerCase().includes(query) ||
        String(student.name).toLowerCase().includes(query) ||
        String(student.course).toLowerCase().includes(query)
    );
  }, [students, searchTerm]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleSelectedCount = useMemo(
    () => filteredStudents.filter((s) => selectedSet.has(s.id)).length,
    [filteredStudents, selectedSet]
  );

  const allVisibleSelected =
    filteredStudents.length > 0 && visibleSelectedCount === filteredStudents.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < filteredStudents.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  function toggleStudent(studentId: string) {
    setSelectedIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  }

  function handleSelectAllChange(checked: boolean) {
    const visibleIds = new Set(filteredStudents.map((s) => s.id));
    if (checked) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        visibleIds.forEach((id) => next.add(id));
        return Array.from(next);
      });
    } else {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    }
  }

  async function handleSave() {
    if (!exam) return;
    try {
      const data = await apiPut<{ examination: Examination }>(
        `/api/examinations/${exam.id}/students`,
        { studentIds: selectedIds }
      );
      const updated = normaliseId(data.examination);
      onSaved(updated);
      setSaveMessage(
        `${selectedIds.length} ${selectedIds.length === 1 ? "student has" : "students have"} been assigned to this examination.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save";
      setSaveMessage(`Error: ${message}`);
    }
  }

  return (
    <section
      className={`screen${active ? " active" : ""}`}
      id="examination-workspace"
      data-title="Manage Examination Students"
      hidden={!active}
    >
      <div className="form-page-heading">
        <button className="back-button" type="button" onClick={onBack}>
          ← Back to examinations
        </button>
        <p className="eyebrow">Examination workspace</p>
        <h2 id="workspaceExamName">{exam ? exam.name : "Examination"}</h2>
        <p className="muted" id="workspaceExamMeta">
          {exam
            ? `${exam.subject} · ${formatExamDate(exam.date)} · ${exam.startTime ? formatExamTimeSafe(exam.startTime) : ""} · ${exam.duration}`
            : ""}
        </p>
      </div>

      <div className="workspace-summary-grid">
        <article className="stat-card">
          <span className="stat-icon blue">♙</span>
          <div>
            <p>Available students</p>
            <strong id="workspaceStudentCount">
              {students.length} {students.length === 1 ? "student" : "students"}
            </strong>
            <small>Student records</small>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-icon green">✓</span>
          <div>
            <p>Assigned students</p>
            <strong id="workspaceSelectedCount">{selectedIds.length} selected</strong>
            <small>For this examination</small>
          </div>
        </article>
      </div>

      <article className="panel workspace-panel">
        <div className="panel-heading workspace-panel-heading">
          <div>
            <h3>Select students</h3>
            <p>Choose the students who will take this examination.</p>
          </div>

          <label className="workspace-select-all">
            <input
              ref={selectAllRef}
              id="workspaceSelectAll"
              type="checkbox"
              disabled={students.length === 0}
              checked={allVisibleSelected}
              onChange={(e) => handleSelectAllChange(e.target.checked)}
            />
            Select all
          </label>
        </div>

        <div className="student-toolbar workspace-toolbar">
          <div className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              id="workspaceStudentSearch"
              type="search"
              placeholder="Search by student ID, name, or course..."
              autoComplete="off"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div
          className="workspace-student-list"
          id="workspaceStudentList"
          aria-live="polite"
          hidden={students.length === 0}
        >
          {students.length > 0 && filteredStudents.length === 0 ? (
            <div className="workspace-no-results">No students match your search.</div>
          ) : (
            filteredStudents.map((student) => (
              <label key={student.id} className="workspace-student-row">
                <input
                  className="workspace-student-checkbox"
                  type="checkbox"
                  value={student.id}
                  checked={selectedSet.has(student.id)}
                  onChange={() => toggleStudent(student.id)}
                />
                <span className="workspace-student-main">
                  <strong>{student.name}</strong>
                  <small>
                    {student.studentId} · {student.course} . {student.subject || "-"}
                    {student.section ? ` · ${student.section}` : ""}
                  </small>
                </span>
              </label>
            ))
          )}
        </div>

        <article
          className="panel empty-table workspace-empty"
          id="workspaceStudentEmpty"
          hidden={students.length > 0}
        >
          <span className="empty-icon">♙</span>
          <h3>No students available</h3>
          <p>
            Add students from the Students section before assigning them to an examination.
          </p>
          <button className="button button-secondary" type="button" onClick={onGoToStudents}>
            Open Students
          </button>
        </article>

        <div className="workspace-actions">
          <p className="form-message" id="workspaceSaveMessage" aria-live="polite">
            {saveMessage}
          </p>
          <button
            className="button button-primary"
            id="workspaceSaveStudents"
            type="button"
            disabled={students.length === 0}
            onClick={handleSave}
          >
            Save Student Assignment
          </button>
        </div>
      </article>
    </section>
  );
}

interface RoomAssignmentWorkspaceProps {
  active: boolean;
  exam: Examination | null;
  rooms: Room[];
  onBack: () => void;
  onGoToRooms: () => void;
  onSaved: (updatedExam: Examination) => void;
}

export function RoomAssignmentWorkspace({
  active,
  exam,
  rooms,
  onBack,
  onGoToRooms,
  onSaved,
}: RoomAssignmentWorkspaceProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saveMessage, setSaveMessage] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (exam && active) {
      setSelectedIds(Array.isArray(exam.roomIds) ? [...exam.roomIds] : []);
      setSearchTerm("");
      setSaveMessage("");
    }
  }, [exam?.id, active]);

  const filteredRooms = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return rooms;
    return rooms.filter(
      (room) =>
        String(room.name).toLowerCase().includes(query) ||
        String(room.type).toLowerCase().includes(query)
    );
  }, [rooms, searchTerm]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleSelectedCount = useMemo(
    () => filteredRooms.filter((r) => selectedSet.has(r.id)).length,
    [filteredRooms, selectedSet]
  );

  const allVisibleSelected =
    filteredRooms.length > 0 && visibleSelectedCount === filteredRooms.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < filteredRooms.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  function toggleRoom(roomId: string) {
    setSelectedIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  }

  function handleSelectAllChange(checked: boolean) {
    const visibleIds = new Set(filteredRooms.map((r) => r.id));
    if (checked) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        visibleIds.forEach((id) => next.add(id));
        return Array.from(next);
      });
    } else {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    }
  }

  async function handleSave() {
    if (!exam) return;
    try {
      const data = await apiPut<{ examination: Examination }>(
        `/api/examinations/${exam.id}/rooms`,
        { roomIds: selectedIds }
      );
      const updated = normaliseId(data.examination);
      onSaved(updated);
      setSaveMessage(
        selectedIds.length === 0
          ? "No rooms are assigned to this examination."
          : `${selectedIds.length} ${selectedIds.length === 1 ? "room has" : "rooms have"} been assigned to this examination.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save";
      setSaveMessage(`Cannot assign these rooms. ${message}`);
    }
  }

  return (
    <section
      className={`screen${active ? " active" : ""}`}
      id="examination-room-workspace"
      data-title="Manage Examination Rooms"
      hidden={!active}
    >
      <div className="form-page-heading">
        <button className="back-button" type="button" onClick={onBack}>
          ← Back to examinations
        </button>
        <p className="eyebrow">Examination workspace</p>
        <h2 id="workspaceRoomExamName">{exam ? exam.name : "Examination rooms"}</h2>
        <p className="muted" id="workspaceRoomExamMeta">
          {exam
            ? `${exam.subject} · ${formatExamDate(exam.date)} · ${exam.startTime ? formatExamTimeSafe(exam.startTime) : ""} · ${exam.duration}`
            : ""}
        </p>
      </div>

      <div className="workspace-summary-grid">
        <article className="stat-card">
          <span className="stat-icon blue">▥</span>
          <div>
            <p>Available rooms</p>
            <strong id="workspaceRoomCount">
              {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
            </strong>
            <small>Room records</small>
          </div>
        </article>

        <article className="stat-card">
          <span className="stat-icon green">✓</span>
          <div>
            <p>Assigned rooms</p>
            <strong id="workspaceSelectedRoomCount">{selectedIds.length} selected</strong>
            <small>For this examination</small>
          </div>
        </article>
      </div>

      <article className="panel workspace-panel workspace-room-panel">
        <div className="panel-heading workspace-panel-heading">
          <div>
            <h3>Select rooms</h3>
            <p>Choose the rooms that will be available for this examination.</p>
          </div>

          <label className="workspace-select-all">
            <input
              ref={selectAllRef}
              id="workspaceRoomSelectAll"
              type="checkbox"
              disabled={rooms.length === 0}
              checked={allVisibleSelected}
              onChange={(e) => handleSelectAllChange(e.target.checked)}
            />
            Select all
          </label>
        </div>

        <div className="student-toolbar workspace-toolbar">
          <div className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              id="workspaceRoomSearch"
              type="search"
              placeholder="Search by room name or type..."
              autoComplete="off"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div
          className="workspace-room-list"
          id="workspaceRoomList"
          aria-live="polite"
          hidden={rooms.length === 0}
        >
          {rooms.length > 0 && filteredRooms.length === 0 ? (
            <div className="workspace-no-results">No rooms match your search.</div>
          ) : (
            filteredRooms.map((room) => {
              const roomTypeLabel =
                room.type === "standard" ? "Standard Classroom" : "Bench Classroom";
              const configuration =
                room.type === "standard"
                  ? `${room.rows} rows × ${room.columns} columns`
                  : `${room.rows} rows × ${room.benchesPerRow} benches`;

              return (
                <label key={room.id} className="workspace-student-row">
                  <input
                    className="workspace-room-checkbox"
                    type="checkbox"
                    value={room.id}
                    checked={selectedSet.has(room.id)}
                    onChange={() => toggleRoom(room.id)}
                  />
                  <span className="workspace-student-main">
                    <strong>{room.name}</strong>
                    <small>
                      {roomTypeLabel} · {configuration} · {room.capacity} seats
                    </small>
                  </span>
                </label>
              );
            })
          )}
        </div>

        <article
          className="panel empty-table workspace-empty"
          id="workspaceRoomEmpty"
          hidden={rooms.length > 0}
        >
          <span className="empty-icon">▥</span>
          <h3>No rooms available</h3>
          <p>Add rooms from the Rooms section before assigning them to an examination.</p>
          <button className="button button-secondary" type="button" onClick={onGoToRooms}>
            Open Rooms
          </button>
        </article>

        <div className="workspace-actions">
          <p className="form-message" id="workspaceRoomSaveMessage" aria-live="polite">
            {saveMessage}
          </p>
          <button
            className="button button-primary"
            id="workspaceSaveRooms"
            type="button"
            disabled={rooms.length === 0}
            onClick={handleSave}
          >
            Save Room Assignment
          </button>
        </div>
      </article>
    </section>
  );
}

function formatExamTimeSafe(timeValue: string): string {
  const [hours, minutes] = timeValue.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
