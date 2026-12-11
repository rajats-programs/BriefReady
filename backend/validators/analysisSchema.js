
const { z } = require("zod");

// Allowed requirement statuses
const requirementStatus = z.enum([
  "Confirmed",
  "Unclear",
  "Missing",
]);

// Allowed question priorities
const questionPriority = z.enum([
  "High",
  "Medium",
  "Low",
]);

// Individual requirement structure
const requirementSchema = z.object({
  item: z.string().min(1),
  status: requirementStatus,
  evidence: z.string().nullable(),
  reason: z.string().min(1),
  unresolved_details: z.array(z.string()),
});

// Vague term structure
const vagueTermSchema = z.object({
  term: z.string().min(1),
  reason: z.string().min(1),
});

// Clarification question structure
const clarificationQuestionSchema = z.object({
  question: z.string().min(1),
  priority: questionPriority,
  reason: z.string().min(1),
});

// Contradiction structure
const contradictionSchema = z.object({
  statement_1: z.string().min(1),
  statement_2: z.string().min(1),
  explanation: z.string().min(1),
  clarification_question: z.string().min(1),
});

// Complete AI analysis structure
const analysisSchema = z.object({
  project_summary: z.string().min(1),
  requirements: z.array(requirementSchema),
  vague_terms: z.array(vagueTermSchema),
  clarification_questions: z.array(
    clarificationQuestionSchema
  ),
  contradictions: z.array(contradictionSchema),
});

module.exports = { analysisSchema };
