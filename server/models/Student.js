/*
 * Student model
 *
 * Mirrors the student shape used by teacher.js localStorage students.
 *
 * Shape in localStorage (ST1):
 *   { id, name, studentId, subject, section, course }
 */

"use strict";

const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    /* Display name */
    name: {
      type:     String,
      required: true,
      trim:     true
    },

    /*
     * Roll number / student ID.
     * Used by the student portal to find their seat.
     */
    studentId: {
      type:     String,
      required: true,
      trim:     true
    },

    subject: {
      type:     String,
      required: true,
      trim:     true
    },

    section: {
      type:     String,
      required: true,
      trim:     true
    },

    course: {
      type:  String,
      trim:  true,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

const createModel = require("../lib/createModel");

module.exports = createModel(mongoose.model("Student", studentSchema), {
  defaults: { course: "" },
  normalize(doc) {
    if (typeof doc.name === "string") doc.name = doc.name.trim();
    if (typeof doc.studentId === "string") doc.studentId = doc.studentId.trim();
    if (typeof doc.subject === "string") doc.subject = doc.subject.trim();
    if (typeof doc.section === "string") doc.section = doc.section.trim();
    if (typeof doc.course === "string") doc.course = doc.course.trim();
  },
});
