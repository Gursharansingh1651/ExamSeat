import React, { useEffect, useMemo, useState } from "react";
import { apiPost, apiPut, formatExamDate, normaliseId } from "../../lib/api";
import {
  checkSeatingPlanConflicts,
  createPlan,
  getRoomCapacity,
} from "../../lib/seatingAlgorithm";
import type { Examination, Room, SeatingPlan, Student } from "../../types";

interface SeatingPlansSectionProps {
  active: boolean;
  examinations: Examination[];
  students: Student[];
  rooms: Room[];
  seatingPlans: SeatingPlan[];
  onPlanSaved: (savedPlan: SeatingPlan) => void;
  onPlanFinalized: (examId: string, updatedPlan: SeatingPlan) => void;
}

export default function SeatingPlansSection({
  active,
  examinations,
  students,
  rooms,
  seatingPlans,
  onPlanSaved,
  onPlanFinalized,
}: SeatingPlansSectionProps) {
  const [selectedExamId, setSelectedExamId] = useState("");
  const [planMessage, setPlanMessage] = useState("");
  const [customCapacityMessage, setCustomCapacityMessage] = useState<{
    text: string;
    type: "" | "success" | "error";
  } | null>(null);
  const [selectedRoomKey, setSelectedRoomKey] = useState<string>("all");
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);

  /* Auto-select latest saved plan's exam when opening seating-plans with no selection */
  useEffect(() => {
    if (!active) return;
    if (selectedExamId && examinations.some((e) => e.id === selectedExamId)) {
      return;
    }
    if (seatingPlans.length > 0) {
      const latest = seatingPlans[seatingPlans.length - 1];
      if (examinations.some((e) => e.id === latest.examId)) {
        setSelectedExamId(latest.examId);
        return;
      }
    }
    if (selectedExamId && !examinations.some((e) => e.id === selectedExamId)) {
      setSelectedExamId("");
    }
  }, [active, examinations, seatingPlans, selectedExamId]);

  const selectedExam = useMemo(
    () => examinations.find((e) => e.id === selectedExamId) || null,
    [examinations, selectedExamId]
  );

  const selectedPlan = useMemo(
    () => (selectedExam ? seatingPlans.find((p) => p.examId === selectedExam.id) || null : null),
    [selectedExam, seatingPlans]
  );

  /* Reset room tab filter when exam or plan changes */
  useEffect(() => {
    setSelectedRoomKey("all");
  }, [selectedExamId, selectedPlan?.id, selectedPlan?.generatedAt]);

  const selectedRooms = useMemo(() => {
    if (!selectedExam) return [];
    const roomIds = Array.isArray(selectedExam.roomIds) ? selectedExam.roomIds : [];
    return roomIds
      .map((id) => rooms.find((r) => r.id === id))
      .filter((r): r is Room => Boolean(r));
  }, [selectedExam, rooms]);

  const assignedExamStudentsCount = useMemo(
    () => (selectedExam && Array.isArray(selectedExam.studentIds) ? selectedExam.studentIds.length : 0),
    [selectedExam]
  );

  const totalCapacity = useMemo(
    () => selectedRooms.reduce((total, room) => total + getRoomCapacity(room), 0),
    [selectedRooms]
  );

  const defaultCapacityMessage = useMemo<{
    text: string;
    type: "" | "success" | "error";
  }>(() => {
    if (!selectedExam) {
      return { text: "Select an examination to check seating capacity.", type: "" };
    }
    if (assignedExamStudentsCount === 0) {
      return { text: "No students are assigned to this examination.", type: "error" };
    }
    if (selectedRooms.length === 0) {
      return { text: "No rooms are assigned to this examination.", type: "error" };
    }
    if (totalCapacity < assignedExamStudentsCount) {
      return {
        text: `Not enough seating capacity. ${assignedExamStudentsCount} students need seats, but only ${totalCapacity} seats are available.`,
        type: "error",
      };
    }
    return {
      text: `Capacity is sufficient. ${assignedExamStudentsCount} students can be seated across ${selectedRooms.length} room${selectedRooms.length === 1 ? "" : "s"}.`,
      type: "success",
    };
  }, [selectedExam, assignedExamStudentsCount, selectedRooms.length, totalCapacity]);

  const capacityMessage = customCapacityMessage ?? defaultCapacityMessage;

  const conflicts = useMemo(
    () => checkSeatingPlanConflicts(selectedPlan, selectedExam, students, selectedRooms),
    [selectedPlan, selectedExam, students, selectedRooms]
  );

  const assignedUniqueCount = useMemo(() => {
    if (!selectedPlan || !Array.isArray(selectedPlan.assignments)) return 0;
    return new Set(selectedPlan.assignments.map((a) => a.studentId).filter(Boolean)).size;
  }, [selectedPlan]);

  const expectedCount = assignedExamStudentsCount;
  const unassignedCount = Math.max(0, expectedCount - assignedUniqueCount);
  const roomsUsedCount = useMemo(() => {
    if (!selectedPlan || !Array.isArray(selectedPlan.rooms)) return 0;
    return selectedPlan.rooms.filter(
      (r) => Array.isArray(r.assignments) && r.assignments.length > 0
    ).length;
  }, [selectedPlan]);

  const conflictCount = conflicts.length;
  const hasProblems =
    conflictCount > 0 || unassignedCount > 0 || assignedUniqueCount < expectedCount;

  const canGenerate = Boolean(
    selectedExam &&
      assignedExamStudentsCount > 0 &&
      selectedRooms.length > 0 &&
      totalCapacity >= assignedExamStudentsCount
  );
  const hasPlan = Boolean(selectedPlan);
  const isFinalized = Boolean(selectedPlan && selectedPlan.status === "Finalized");
  const canFinalize = Boolean(
    selectedPlan && !isFinalized && conflicts.length === 0 && assignedUniqueCount >= expectedCount
  );

  const planStatus = selectedPlan ? selectedPlan.status : "Draft";

  async function handleGeneratePlan() {
    setCustomCapacityMessage(null);
    if (!selectedExam) {
      setPlanMessage("Please select an examination first.");
      return;
    }

    const examStudents = students.filter(
      (s) => Array.isArray(selectedExam.studentIds) && selectedExam.studentIds.includes(s.id)
    );

    if (examStudents.length === 0) {
      setCustomCapacityMessage({
        text: "Cannot generate the plan because no students are assigned.",
        type: "error",
      });
      return;
    }
    if (selectedRooms.length === 0) {
      setCustomCapacityMessage({
        text: "Cannot generate the plan because no rooms are assigned.",
        type: "error",
      });
      return;
    }
    if (totalCapacity < examStudents.length) {
      setCustomCapacityMessage({
        text: `Cannot generate the plan. ${examStudents.length} students need seats, but only ${totalCapacity} are available.`,
        type: "error",
      });
      return;
    }

    const plan = createPlan(selectedExam, examStudents, selectedRooms);

    if (plan.unassignedStudentIds.length > 0) {
      setCustomCapacityMessage({
        text: "The plan could not place every assigned student.",
        type: "error",
      });
      return;
    }

    try {
      const data = await apiPost<{ seatingPlan: SeatingPlan }>("/api/seating-plans", {
        ...plan,
        examId: selectedExam.id,
      });
      const saved = normaliseId(data.seatingPlan);
      onPlanSaved(saved);
      setPlanMessage("Seating plan generated successfully.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to save plan";
      setCustomCapacityMessage({ text: `Failed to save plan: ${message}`, type: "error" });
    }
  }

  function handleOpenFinalizeModal() {
    if (!selectedExam || !selectedPlan || !canFinalize) return;
    setFinalizeModalOpen(true);
  }

  async function handleConfirmFinalize() {
    if (!selectedExam || !selectedPlan || !canFinalize) {
      setFinalizeModalOpen(false);
      return;
    }

    try {
      const data = await apiPut<{ seatingPlan: SeatingPlan }>(
        `/api/seating-plans/${selectedPlan.id || selectedPlan._id}/finalize`,
        {}
      );
      const updated = normaliseId(data.seatingPlan);
      setFinalizeModalOpen(false);
      onPlanFinalized(selectedExam.id, updated);
    } catch (error) {
      setFinalizeModalOpen(false);
      const message = error instanceof Error ? error.message : "Finalization failed";
      setPlanMessage(`Finalization failed: ${message}`);
    }
  }

  function handlePrint() {
    if (!selectedPlan || !selectedExam) {
      setPlanMessage("Generate a seating plan before printing.");
      return;
    }
    window.print();
  }

  return (
    <>
      <section
        className={`screen${active ? " active" : ""}`}
        id="seating-plans"
        data-title="Seating Plans"
        hidden={!active}
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">Final review</p>
            <h2>Seating Plans</h2>
            <p className="muted">Generate, inspect, and finalize room-wise seating allocations.</p>
          </div>
        </div>

        <article className="panel seating-generator-panel">
          <div className="panel-heading">
            <div>
              <h3>Generate seating plan</h3>
              <p>Select an examination that already has students and rooms assigned.</p>
            </div>
            <span
              className={`seating-status-badge${planStatus === "Generated" ? " generated" : ""}${planStatus === "Finalized" ? " finalized" : ""}`}
              id="seatingPlanStatusBadge"
            >
              {planStatus}
            </span>
          </div>

          <div className="seating-controls">
            <label htmlFor="seatingExamSelect">
              Examination
              <select
                id="seatingExamSelect"
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  setPlanMessage("");
                  setCustomCapacityMessage(null);
                }}
              >
                <option value="">Select an examination</option>
                {examinations.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name} · {exam.subject}
                  </option>
                ))}
              </select>
            </label>

            <div className="seating-summary" id="seatingSummary">
              <div>
                <span>Students</span>
                <strong id="seatingStudentCount">{assignedExamStudentsCount}</strong>
              </div>
              <div>
                <span>Rooms</span>
                <strong id="seatingRoomCount">{selectedRooms.length}</strong>
              </div>
              <div>
                <span>Available seats</span>
                <strong id="seatingCapacity">{totalCapacity}</strong>
              </div>
            </div>
          </div>

          <div
            className={`seating-capacity-message${capacityMessage.type === "success" ? " success" : ""}${capacityMessage.type === "error" ? " error" : ""}`}
            id="seatingCapacityMessage"
            aria-live="polite"
          >
            {capacityMessage.text}
          </div>

          <div className="seating-actions">
            <button
              className="button button-secondary"
              id="seatingRegenerateButton"
              type="button"
              hidden={!hasPlan || isFinalized}
              onClick={handleGeneratePlan}
            >
              Regenerate
            </button>
            <button
              className="button button-primary"
              id="generateSeatingButton"
              type="button"
              hidden={hasPlan}
              disabled={!canGenerate || hasPlan}
              onClick={handleGeneratePlan}
            >
              Generate Seating Plan
            </button>
            <button
              className="button button-primary seating-finalize-button"
              id="finalizeSeatingButton"
              type="button"
              hidden={!hasPlan || isFinalized}
              disabled={!canFinalize}
              onClick={handleOpenFinalizeModal}
            >
              Finalize Plan
            </button>
          </div>

          <p className="form-message" id="seatingPlanMessage" aria-live="polite">
            {planMessage}
          </p>
        </article>

        <section id="seatingPlanPreview" hidden={!selectedPlan || !selectedExam}>
          <div className="section-heading seating-preview-heading">
            <div>
              <p className="eyebrow">Generated allocation</p>
              <h2 id="seatingPreviewTitle">{selectedExam ? selectedExam.name : "Seating Plan"}</h2>
              <p className="muted" id="seatingPreviewMeta">
                {selectedExam && selectedPlan
                  ? `${selectedExam.subject} · ${formatExamDate(selectedExam.date)} · ${assignedUniqueCount} / ${expectedCount} students assigned · ${selectedPlan.capacity} available seats`
                  : ""}
              </p>
            </div>

            <button
              className="button button-secondary"
              id="printSeatingButton"
              type="button"
              onClick={handlePrint}
            >
              🖨 Print Seating Plan
            </button>
          </div>

          {/* REVIEW SUMMARY */}
          <article className="panel seating-review-panel" id="seatingReviewPanel">
            <div className="seating-review-header">
              <div>
                <p className="eyebrow">Review</p>
                <h3>Seating plan review</h3>
              </div>

              <span
                className={`seating-review-status${hasProblems ? " warning" : ""}`}
                id="seatingReviewStatus"
              >
                {hasProblems ? "Conflicts detected" : "Ready for review"}
              </span>
            </div>

            <div className="seating-review-grid">
              <div className="seating-review-item">
                <span>Students assigned</span>
                <strong id="reviewAssignedStudents">
                  {assignedUniqueCount} / {expectedCount}
                </strong>
              </div>

              <div className="seating-review-item">
                <span>Rooms used</span>
                <strong id="reviewRoomsUsed">{roomsUsedCount}</strong>
              </div>

              <div className="seating-review-item">
                <span>Seats available</span>
                <strong id="reviewSeatsAvailable">{selectedPlan?.capacity || 0}</strong>
              </div>

              <div className="seating-review-item">
                <span>Unassigned students</span>
                <strong id="reviewUnassignedStudents">{unassignedCount}</strong>
              </div>

              <div className="seating-review-item">
                <span>Conflicts</span>
                <strong id="reviewConflictCount">{conflictCount}</strong>
              </div>
            </div>

            <div
              className={`seating-review-message${hasProblems ? " warning" : ""}`}
              id="seatingReviewMessage"
            >
              {hasProblems
                ? `⚠ ${conflictCount > 0 ? `${conflictCount} conflict${conflictCount === 1 ? "" : "s"} detected` : "No conflicts detected"}.${unassignedCount > 0 ? ` ${unassignedCount} student${unassignedCount === 1 ? "" : "s"} unassigned.` : ""} The plan cannot be finalized until it is valid.`
                : "✓ Seating plan is valid and ready for review."}
            </div>
          </article>

          {selectedPlan && selectedPlan.rooms.length > 1 && (
            <div
              className="seating-room-tabs"
              id="seatingRoomTabs"
              role="tablist"
              aria-label="Jump to room"
            >
              <button
                type="button"
                role="tab"
                className={`seating-room-tab${selectedRoomKey === "all" ? " is-active" : ""}`}
                aria-selected={selectedRoomKey === "all"}
                onClick={() => setSelectedRoomKey("all")}
              >
                All Rooms ({selectedPlan.rooms.length})
              </button>
              {selectedPlan.rooms.map((room, idx) => {
                const key = String(idx);
                const isActive = selectedRoomKey === key;
                return (
                  <button
                    key={room.roomId || idx}
                    type="button"
                    role="tab"
                    className={`seating-room-tab${isActive ? " is-active" : ""}`}
                    aria-selected={isActive}
                    onClick={() => setSelectedRoomKey(key)}
                  >
                    {room.roomName} ({room.assignments.length})
                  </button>
                );
              })}
            </div>
          )}

          <div className="seating-room-list" id="seatingRoomList">
            {selectedPlan?.rooms.map((room, idx) => {
              const typeLabel =
                room.type === "standard" ? "Standard Classroom" : "Bench Classroom";
              const isHidden = selectedRoomKey !== "all" && String(idx) !== selectedRoomKey;

              return (
                <article
                  key={room.roomId || idx}
                  className="panel seating-room-card"
                  hidden={isHidden}
                >
                  <div className="seating-room-header">
                    <div>
                      <p className="eyebrow">{typeLabel}</p>
                      <h3>{room.roomName}</h3>
                      <p>
                        {room.type === "standard"
                          ? `${room.rows} rows × ${room.columns} columns`
                          : `${room.rows} rows × ${room.benchesPerRow} benches · 2 students per bench`}
                      </p>
                    </div>
                    <span className="seating-room-count">
                      {room.assignments.length} students
                    </span>
                  </div>

                  <div className="seating-table-wrap">
                    {room.type === "standard" ? (
                      <table className="seating-table">
                        <thead>
                          <tr>
                            <th>Row</th>
                            {Array.from({ length: room.columns }, (_, i) => i + 1).map((col) => (
                              <th key={col}>Seat {col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: room.rows }, (_, i) => i + 1).map((row) => (
                            <tr key={row}>
                              <th>Row {row}</th>
                              {Array.from({ length: room.columns }, (_, i) => i + 1).map((col) => {
                                const assignment = room.assignments.find(
                                  (a) => a.row === row && a.column === col
                                );
                                if (assignment) {
                                  const subject = String(assignment.subject || "").trim();
                                  const subjectClass = subject
                                    ? `seat-subject-${subject.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
                                    : "seat-subject-unknown";
                                  return (
                                    <td key={col} className={subjectClass}>
                                      <span className="seat-assignment-name">
                                        {assignment.studentName}
                                      </span>
                                      <span className="seat-assignment-id">
                                        {assignment.studentNumber}
                                      </span>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={col}>
                                    <span className="seat-assignment-empty">Available</span>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="seating-table">
                        <thead>
                          <tr>
                            <th>Row</th>
                            {Array.from({ length: room.benchesPerRow }, (_, i) => i + 1).map(
                              (bench) => (
                                <th key={bench}>Bench {bench}</th>
                              )
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: room.rows }, (_, i) => i + 1).map((row) => (
                            <tr key={row}>
                              <th>Row {row}</th>
                              {Array.from({ length: room.benchesPerRow }, (_, i) => i + 1).map(
                                (bench) => {
                                  const first = room.assignments.find(
                                    (a) => a.row === row && a.bench === bench && a.position === 1
                                  );
                                  const second = room.assignments.find(
                                    (a) => a.row === row && a.bench === bench && a.position === 2
                                  );
                                  return (
                                    <td key={bench} className="bench-seat-cell">
                                      <div className="bench-seat">
                                        <span>
                                          {first ? (
                                            <>
                                              <span className="seat-assignment-name">
                                                {first.studentName}
                                              </span>
                                              <span className="seat-assignment-id">
                                                {first.studentNumber}
                                              </span>
                                            </>
                                          ) : (
                                            <span className="seat-assignment-empty">Available</span>
                                          )}
                                        </span>
                                        <span>
                                          {second ? (
                                            <>
                                              <span className="seat-assignment-name">
                                                {second.studentName}
                                              </span>
                                              <span className="seat-assignment-id">
                                                {second.studentNumber}
                                              </span>
                                            </>
                                          ) : (
                                            <span className="seat-assignment-empty">Available</span>
                                          )}
                                        </span>
                                      </div>
                                    </td>
                                  );
                                }
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  <p className="seating-plan-note">
                    Seats are assigned sequentially for this prototype. The final backend algorithm
                    can replace this allocation later.
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <article
          className="panel empty-table"
          id="seatingPlanEmpty"
          hidden={Boolean(selectedPlan && selectedExam)}
        >
          <span className="empty-icon">▧</span>
          <h3>No seating plan generated</h3>
          <p>Select an examination above and generate its seating allocation.</p>
        </article>
      </section>

      {/* FINALIZE SEATING PLAN MODAL */}
      <div
        className="finalize-modal-backdrop"
        id="finalizeModalBackdrop"
        hidden={!finalizeModalOpen}
        onClick={(e) => {
          if (e.target === e.currentTarget) setFinalizeModalOpen(false);
        }}
      >
        <div
          className="finalize-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finalizeModalTitle"
        >
          <div className="finalize-modal-icon" aria-hidden="true">
            ✓
          </div>

          <div className="finalize-modal-content">
            <p className="eyebrow">Final confirmation</p>
            <h2 id="finalizeModalTitle">Finalize Seating Plan?</h2>
            <p className="finalize-modal-description">
              This will lock the current seating arrangement for this examination.
            </p>

            <div className="finalize-modal-summary">
              <div>
                <span>Students</span>
                <strong id="finalizeModalStudents">
                  {assignedUniqueCount} / {expectedCount}
                </strong>
              </div>
              <div>
                <span>Rooms</span>
                <strong id="finalizeModalRooms">
                  {selectedPlan && Array.isArray(selectedPlan.rooms)
                    ? roomsUsedCount
                    : selectedRooms.length}
                </strong>
              </div>
              <div>
                <span>Conflicts</span>
                <strong id="finalizeModalConflicts">{conflictCount}</strong>
              </div>
            </div>

            <div className="finalize-modal-warning">
              <strong>⚠ This action will lock the plan.</strong>
              <span>
                You will not be able to regenerate this seating arrangement after finalization.
              </span>
            </div>

            <div className="finalize-modal-actions">
              <button
                className="button button-secondary"
                id="cancelFinalizeButton"
                type="button"
                onClick={() => setFinalizeModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="button button-primary"
                id="confirmFinalizeButton"
                type="button"
                onClick={handleConfirmFinalize}
              >
                Finalize Plan
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
