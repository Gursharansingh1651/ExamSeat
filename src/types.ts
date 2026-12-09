export type AccountRole = "student" | "teacher";

export interface Session {
  accountId: string;
  name: string;
  identifier: string;
  role: AccountRole;
  loginAt: string;
}

export interface Student {
  id: string;
  _id?: string;
  studentId: string;
  name: string;
  studentName?: string;
  course: string;
  subject: string;
  section?: string;
}

export interface Room {
  id: string;
  _id?: string;
  name: string;
  type: "standard" | "bench";
  rows: number;
  columns?: number;
  benchesPerRow?: number;
  studentsPerBench?: number;
  capacity: number;
}

export interface Examination {
  id: string;
  _id?: string;
  name: string;
  subject: string;
  date: string;
  startTime: string;
  duration: string;
  description?: string;
  status: string;
  studentIds?: string[];
  roomIds?: string[];
  studentCount?: number;
  roomCount?: number;
  seatingPlanStatus?: string;
}

export interface SeatAssignment {
  roomId: string;
  roomName?: string;
  room?: string;
  row: number;
  column?: number;
  bench?: number;
  position?: number;
  seat: string;
  seatNumber?: string;
  studentId: string;
  studentName: string;
  studentNumber?: string;
  subject?: string;
}

export interface RoomPlan {
  roomId: string;
  roomName: string;
  type: "standard" | "bench";
  rows: number;
  columns: number;
  benchesPerRow: number;
  studentsPerBench: number;
  capacity: number;
  assignments: SeatAssignment[];
}

export interface SeatingConflict {
  type: string;
  roomId?: string;
  firstStudentId?: string;
  secondStudentId?: string;
  studentId?: string;
  seat?: string;
  message: string;
}

export interface SeatingPlan {
  id: string;
  _id?: string;
  examId: string;
  status: string;
  generatedAt?: string;
  studentCount: number;
  capacity: number;
  constraints?: {
    avoidSameSectionAdjacency?: boolean;
    avoidSameSubjectAdjacency?: boolean;
  };
  rooms: RoomPlan[];
  assignments: SeatAssignment[];
  unassignedStudentIds: string[];
  conflicts?: SeatingConflict[];
}
