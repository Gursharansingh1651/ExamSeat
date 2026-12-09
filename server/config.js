"use strict";

const crypto = require("crypto");

const JWT_SECRET =
  process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

const TEACHER_REGISTRATION_CODE =
  process.env.TEACHER_REGISTRATION_CODE || "EXAMSEAT-TEACHER";

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  TEACHER_REGISTRATION_CODE,
};
