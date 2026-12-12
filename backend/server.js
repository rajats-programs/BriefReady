
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const { analyzeProject } = require("./services/aiService");

const app = express();
const PORT = process.env.PORT || 5000;

const MAX_DESCRIPTION_LENGTH = 8000;

// Allowed frontend origins
const allowedOrigins = [
  "http://localhost:5173",

  // Stable production frontend domain
  "https://brief-ready-bay.vercel.app",

  // Existing frontend URL from Render environment
  process.env.FRONTEND_URL,
].filter(Boolean);

// Allow known Vercel preview deployments for BriefReady
const isAllowedVercelOrigin = (origin) => {
  return /^https:\/\/brief-ready-[a-z0-9-]+-rajat-devadiga\.vercel\.app$/.test(
    origin
  );
};

// CORS configuration
app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        isAllowedVercelOrigin(origin)
      ) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204,
  })
);

// Rate limiter: protects the AI analysis endpoint
const analysisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many analysis requests. Please try again after 15 minutes.",
  },
});

// Middleware
app.use(express.json({ limit: "10kb" }));

// Welcome route
app.get("/", (req, res) => {
  res.send("Welcome to BriefReady Backend!");
});

// Health-check API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "BriefReady backend is running!",
  });
});

// AI analysis API
app.post("/api/analyze", analysisLimiter, async (req, res) => {
  try {
    const projectDescription = req.body?.projectDescription;

    if (
      typeof projectDescription !== "string" ||
      !projectDescription.trim()
    ) {
      return res.status(400).json({
        status: "error",
        message: "A valid project description is required.",
      });
    }

    const cleanedDescription = projectDescription.trim();

    if (cleanedDescription.length > MAX_DESCRIPTION_LENGTH) {
      return res.status(400).json({
        status: "error",
        message: `Project description must not exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        status: "error",
        message: "AI service is not configured.",
      });
    }

    console.log("Sending project request to Gemini...");

    const analysis = await analyzeProject(cleanedDescription);

    return res.status(200).json({
      status: "success",
      message: "Project analysed successfully!",
      analysis: analysis,
    });

  } catch (error) {
    console.error("Analysis error:", error.message);

    // Gemini request timeout
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError" ||
      error.code === "ETIMEDOUT"
    ) {
      return res.status(504).json({
        status: "error",
        message: "AI analysis timed out. Please try again.",
      });
    }

    // Gemini temporarily unavailable
    const status = Number(error.status || error.code);

    if (status === 503 || status === 429) {
      return res.status(503).json({
        status: "error",
        message: "AI service is temporarily busy. Please try again later.",
      });
    }

    // AI returned invalid or unexpected data
    if (
      error.message?.includes("invalid JSON") ||
      error.message?.includes("invalid analysis structure") ||
      error.message?.includes("Invalid evidence")
    ) {
      return res.status(502).json({
        status: "error",
        message: "AI returned an invalid analysis. Please try again.",
      });
    }

    // General server error
    return res.status(500).json({
      status: "error",
      message: "Unable to analyse the project right now. Please try again.",
    });
  }
});

// Handle malformed JSON, oversized requests and other errors
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      status: "error",
      message: "Request is too large. Please reduce the project description.",
    });
  }

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      status: "error",
      message: "Invalid JSON request. Please send valid JSON.",
    });
  }

  if (error.message === "Not allowed by CORS") {
    return res.status(403).json({
      status: "error",
      message: "This origin is not allowed to access the API.",
    });
  }

  console.error("Server error:", error.message);

  return res.status(500).json({
    status: "error",
    message: "An unexpected server error occurred.",
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`BriefReady backend running on port ${PORT}`);
});
