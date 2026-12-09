/*
 * ExamSeat — Express Server Entry Point
 *
 * Connects to MongoDB, mounts all API routes, and serves the
 * existing static frontend files (index.html, teacher.html, etc.)
 * from the project root.
 *
 * Start with:  node server/index.js
 *   or via:    npm start
 */

"use strict";

const path    = require("path");
const express = require("express");
const cors    = require("cors");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const app  = express();
const PORT = 3000;


/* =========================================================
   MIDDLEWARE
   ========================================================= */

/* Allow the frontend (same origin when served statically,
   or localhost:5500 if opened with Live Server) to call the API */
app.use(cors());

/* Parse JSON request bodies */
app.use(express.json());

/* Parse URL-encoded bodies (form submissions) */
app.use(express.urlencoded({ extended: true }));


/* =========================================================
   API ROUTES
   ========================================================= */

const authRoutes        = require("./routes/authRoutes");
const studentRoutes     = require("./routes/studentRoutes");
const roomRoutes        = require("./routes/roomRoutes");
const examinationRoutes = require("./routes/examinationRoutes");
const seatingPlanRoutes = require("./routes/seatingPlanRoutes");

app.use("/api/auth",          authRoutes);
app.use("/api/students",      studentRoutes);
app.use("/api/rooms",         roomRoutes);
app.use("/api/examinations",  examinationRoutes);
app.use("/api/seating-plans", seatingPlanRoutes);


/* =========================================================
   START SERVER, FRONTEND (VITE / DIST) & OPTIONAL MONGODB
   ========================================================= */

mongoose.set("bufferCommands", false);

async function startServer() {
  if (process.env.NODE_ENV === "production") {
    const distDir = path.join(__dirname, "..", "dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, function (_req, res) {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({
      root: path.join(__dirname, ".."),
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  /* =========================================================
     GLOBAL ERROR HANDLER
     ========================================================= */

  app.use(function (err, req, res, next) {
    if (
      err &&
      (err.name === "MongooseError" ||
        err.name === "MongoNetworkError" ||
        (err.message && err.message.includes("buffering timed out")))
    ) {
      console.warn("[AI Studio] Database offline — returning fallback response");
      if (req.method === "GET") {
        return res.json(req.path.endsWith("s") || req.path.endsWith("s/") ? [] : {});
      }
      return res.status(503).json({ message: "Service temporarily unavailable (database offline)." });
    }
    next(err);
  });

  app.use(function (err, req, res, _next) {
    console.error("Unhandled error:", err);
    res.status(500).json({ message: "Internal server error." });
  });

  app.listen(PORT, "0.0.0.0", function () {
    console.log(`ExamSeat server running at http://0.0.0.0:${PORT}`);
  });

  if (process.env.MONGODB_URI) {
    mongoose
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
      .then(function () {
        console.log("Connected to MongoDB");
      })
      .catch(function (error) {
        console.warn(
          "MongoDB not connected — running with in-memory fallback store:",
          error.message
        );
      });
  } else {
    console.warn(
      "MONGODB_URI not set — running with in-memory fallback store."
    );
  }
}

startServer().catch(function (error) {
  console.error("Failed to start ExamSeat server:", error);
  process.exit(1);
});
