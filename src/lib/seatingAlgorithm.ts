import type {
  Examination,
  Room,
  RoomPlan,
  SeatAssignment,
  SeatingConflict,
  SeatingPlan,
  Student,
} from "../types";

interface SeatPosition {
  roomId: string;
  row: number;
  column?: number;
  bench?: number;
  position?: number;
  seat: string;
}

interface InternalAssignment extends SeatPosition {
  studentId: string;
  studentName: string;
  studentNumber: string;
  subject: string;
  student?: Student;
}

export function getRoomCapacity(room: Room): number {
  if (Number(room.capacity) > 0) return Number(room.capacity);
  if (room.type === "standard") return Number(room.rows) * Number(room.columns || 0);
  return Number(room.rows) * Number(room.benchesPerRow || 0) * Number(room.studentsPerBench || 2);
}

function buildRoomSeats(room: Room): SeatPosition[] {
  const seats: SeatPosition[] = [];
  if (room.type === "standard") {
    for (let row = 1; row <= Number(room.rows); row += 1) {
      for (let column = 1; column <= Number(room.columns || 0); column += 1) {
        seats.push({ roomId: room.id, row, column, seat: `R${row}-C${column}` });
      }
    }
  } else {
    for (let row = 1; row <= Number(room.rows); row += 1) {
      for (let bench = 1; bench <= Number(room.benchesPerRow || 0); bench += 1) {
        for (let position = 1; position <= Number(room.studentsPerBench || 2); position += 1) {
          seats.push({
            roomId: room.id,
            row,
            bench,
            position,
            seat: `R${row}-B${bench}-P${position}`,
          });
        }
      }
    }
  }
  return seats;
}

function areSeatsAdjacent(first: SeatPosition, second: SeatPosition, room?: Room): boolean {
  if (!room || first.roomId !== second.roomId) return false;
  if (room.type === "standard") {
    return (
      Math.abs(first.row - second.row) +
        Math.abs((first.column || 0) - (second.column || 0)) ===
      1
    );
  }
  const sameBench =
    first.row === second.row &&
    first.bench === second.bench &&
    first.position !== second.position;
  const neighbouringBench =
    first.row === second.row &&
    Math.abs((first.bench || 0) - (second.bench || 0)) === 1 &&
    first.position === second.position;
  const seatInRowAheadOrBehind =
    Math.abs(first.row - second.row) === 1 &&
    first.bench === second.bench &&
    first.position === second.position;
  return sameBench || neighbouringBench || seatInRowAheadOrBehind;
}

function sameSection(firstStudent?: Partial<Student>, secondStudent?: Partial<Student>): boolean {
  return Boolean(
    firstStudent?.section &&
      secondStudent?.section &&
      firstStudent.section.trim().toLowerCase() === secondStudent.section.trim().toLowerCase()
  );
}

function sameSubject(firstStudent?: Partial<Student>, secondStudent?: Partial<Student>): boolean {
  return Boolean(
    firstStudent?.subject &&
      secondStudent?.subject &&
      firstStudent.subject.trim().toLowerCase() === secondStudent.subject.trim().toLowerCase()
  );
}

export function createPlan(
  exam: Examination,
  students: Student[],
  rooms: Room[]
): SeatingPlan {
  const roomById: Record<string, Room> = {};
  const roomPlans: RoomPlan[] = rooms.map((room) => {
    roomById[room.id] = room;
    return {
      roomId: room.id,
      roomName: room.name,
      type: room.type,
      rows: Number(room.rows),
      columns: Number(room.columns || 0),
      benchesPerRow: Number(room.benchesPerRow || 0),
      studentsPerBench: Number(room.studentsPerBench || 2),
      capacity: getRoomCapacity(room),
      assignments: [],
    };
  });

  const roomPlanById: Record<string, RoomPlan> = {};
  roomPlans.forEach((roomPlan) => {
    roomPlanById[roomPlan.roomId] = roomPlan;
  });

  const internalAssignments: InternalAssignment[] = [];
  const allSeats: SeatPosition[] = [];

  rooms.forEach((room) => {
    buildRoomSeats(room).forEach((seat) => {
      allSeats.push({ ...seat });
    });
  });

  function conflictsWithAssignedStudent(
    seat: SeatPosition,
    student: Student,
    assignments: InternalAssignment[]
  ): boolean {
    for (let index = 0; index < assignments.length; index += 1) {
      const assignment = assignments[index];
      if (
        areSeatsAdjacent(seat, assignment, roomById[assignment.roomId]) &&
        sameSection(student, assignment.student) &&
        sameSubject(student, assignment.student)
      ) {
        return true;
      }
    }
    return false;
  }

  const studentsToPlace = students.slice();

  function tryAssignStudent(studentIndex: number): boolean {
    if (studentIndex >= studentsToPlace.length) {
      return true;
    }

    const student = studentsToPlace[studentIndex];

    for (let seatIndex = 0; seatIndex < allSeats.length; seatIndex += 1) {
      const seat = allSeats[seatIndex];

      const alreadyUsed = internalAssignments.some(
        (assignment) => assignment.roomId === seat.roomId && assignment.seat === seat.seat
      );

      if (alreadyUsed) {
        continue;
      }

      if (conflictsWithAssignedStudent(seat, student, internalAssignments)) {
        continue;
      }

      const assignment: InternalAssignment = {
        ...seat,
        studentId: student.id,
        studentName: student.name,
        studentNumber: student.studentId,
        subject: student.subject,
        student,
      };

      internalAssignments.push(assignment);

      if (tryAssignStudent(studentIndex + 1)) {
        return true;
      }

      internalAssignments.pop();
    }

    return false;
  }

  const seatingSuccessful = tryAssignStudent(0);

  if (seatingSuccessful) {
    internalAssignments.forEach((assignment) => {
      const roomPlan = roomPlanById[assignment.roomId];
      if (!roomPlan) return;
      const { student: _student, ...cleanAssignment } = assignment;
      roomPlan.assignments.push(cleanAssignment);
    });
  }

  const assignedStudentIds = internalAssignments.map((assignment) => assignment.studentId);

  const unassignedStudentIds = students
    .filter((student) => !assignedStudentIds.includes(student.id))
    .map((student) => student.id);

  const assignments: SeatAssignment[] = internalAssignments.map((assignment) => {
    const { student: _student, ...rest } = assignment;
    return {
      ...rest,
      roomName: roomPlanById[assignment.roomId]?.roomName,
    };
  });

  return {
    id: `plan-${exam.id}`,
    examId: exam.id,
    status: "Generated",
    generatedAt: new Date().toISOString(),
    studentCount: students.length,
    capacity: rooms.reduce((total, room) => total + getRoomCapacity(room), 0),
    constraints: {
      avoidSameSectionAdjacency: true,
      avoidSameSubjectAdjacency: true,
    },
    rooms: roomPlans,
    assignments,
    unassignedStudentIds,
  };
}

export function findSectionAdjacencyConflicts(
  plan: SeatingPlan | null,
  students: Student[],
  rooms: Room[]
): SeatingConflict[] {
  if (!plan || !plan.constraints || !plan.constraints.avoidSameSectionAdjacency) return [];
  const studentById: Record<string, Student> = {};
  const roomById: Record<string, Room> = {};
  students.forEach((student) => {
    studentById[student.id] = student;
  });
  rooms.forEach((room) => {
    roomById[room.id] = room;
  });
  const assignments = Array.isArray(plan.assignments) ? plan.assignments : [];
  const conflicts: SeatingConflict[] = [];

  for (let firstIndex = 0; firstIndex < assignments.length; firstIndex += 1) {
    for (let secondIndex = firstIndex + 1; secondIndex < assignments.length; secondIndex += 1) {
      const first = assignments[firstIndex];
      const second = assignments[secondIndex];
      const room = roomById[first.roomId];
      if (
        room &&
        areSeatsAdjacent(first, second, room) &&
        sameSection(studentById[first.studentId], studentById[second.studentId]) &&
        sameSubject(studentById[first.studentId], studentById[second.studentId])
      ) {
        conflicts.push({
          type: "section-adjacency",
          roomId: first.roomId,
          firstStudentId: first.studentId,
          secondStudentId: second.studentId,
          message: `${first.studentName} and ${second.studentName} from the same section and subject are seated next to each other.`,
        });
      }
    }
  }

  return conflicts;
}

export function checkSeatingPlanConflicts(
  plan: SeatingPlan | null,
  exam: Examination | null,
  allStudents: Student[],
  selectedRooms: Room[]
): SeatingConflict[] {
  const conflicts: SeatingConflict[] = [];
  if (!plan || !exam) return conflicts;

  const expectedStudentIds = Array.isArray(exam.studentIds) ? exam.studentIds : [];
  const selectedRoomIds = Array.isArray(exam.roomIds) ? exam.roomIds : [];
  const assignments = Array.isArray(plan.assignments) ? plan.assignments : [];

  /* 1. Duplicate students */
  const studentOccurrences = new Map<string, number>();
  assignments.forEach((a) => {
    if (!a.studentId) return;
    studentOccurrences.set(a.studentId, (studentOccurrences.get(a.studentId) || 0) + 1);
  });
  studentOccurrences.forEach((count, studentId) => {
    if (count > 1) {
      conflicts.push({
        type: "duplicate-student",
        studentId,
        message: `Student ${studentId} has been assigned to ${count} seats.`,
      });
    }
  });

  /* 2. Missing students */
  const assignedStudentIds = new Set(assignments.map((a) => a.studentId));
  expectedStudentIds.forEach((sid) => {
    if (!assignedStudentIds.has(sid)) {
      conflicts.push({
        type: "missing-student",
        studentId: sid,
        message: `Student ${sid} has not been assigned a seat.`,
      });
    }
  });

  /* 3. Invalid rooms */
  assignments.forEach((a) => {
    if (!selectedRoomIds.includes(a.roomId)) {
      conflicts.push({
        type: "invalid-room",
        roomId: a.roomId,
        studentId: a.studentId,
        message: `Student ${a.studentId} is assigned to a room not assigned to this examination.`,
      });
    }
  });

  /* 4. Duplicate seats */
  const seatOccurrences = new Map<string, number>();
  assignments.forEach((a) => {
    if (!a.roomId || !a.seat) return;
    const key = `${a.roomId}::${a.seat}`;
    seatOccurrences.set(key, (seatOccurrences.get(key) || 0) + 1);
  });
  seatOccurrences.forEach((count, key) => {
    if (count > 1) {
      const parts = key.split("::");
      conflicts.push({
        type: "duplicate-seat",
        roomId: parts[0],
        seat: parts[1],
        message: `Seat ${parts[1]} in room ${parts[0]} is assigned to multiple students.`,
      });
    }
  });

  /* 5. Room capacity */
  const roomAssignments = new Map<string, number>();
  assignments.forEach((a) => {
    if (!a.roomId) return;
    roomAssignments.set(a.roomId, (roomAssignments.get(a.roomId) || 0) + 1);
  });
  selectedRooms.forEach((room) => {
    const assigned = roomAssignments.get(room.id) || 0;
    const cap = getRoomCapacity(room);
    if (assigned > cap) {
      conflicts.push({
        type: "room-capacity",
        roomId: room.id,
        message: `${room.name} has ${assigned} students assigned but only ${cap} seats.`,
      });
    }
  });

  /* 6. Section adjacency */
  conflicts.push(...findSectionAdjacencyConflicts(plan, allStudents, selectedRooms));

  return conflicts;
}
