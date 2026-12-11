# BriefReady — AI-Powered Project Brief Review

**Turn unclear client requests into structured, actionable project briefs.**

BriefReady is an AI-powered project requirement analysis tool that helps developers, project managers, and teams understand client requests before starting development.

It identifies confirmed requirements, unclear expectations, missing information, vague terminology, and conflicting statements — then generates clarification questions and a structured project analysis.

## The Problem

Client requirements are often incomplete, ambiguous, or contradictory.

Starting development without understanding these details can lead to:
- Scope creep
- Incorrect assumptions
- Missed requirements
- Repeated revisions
- Delays and unnecessary development costs

## Our Solution

BriefReady analyses the original client request and organizes its findings into an evidence-backed report.

**Core principle: Never silently convert an assumption into a confirmed requirement.**

## Key Features

### 1. AI-Powered Requirement Analysis
Extracts important project requirements from natural-language client requests.

### 2. Requirement Classification
Classifies requirements into three categories:

- **Confirmed:** Explicitly stated by the client.
- **Unclear:** Mentioned but ambiguous or insufficiently defined.
- **Missing:** Relevant information that has not been specified.

### 3. Evidence-Based Findings
Links requirements to exact supporting quotes from the original client request.

### 4. Vague Term Detection
Identifies subjective expressions such as "fast", "cheap", "modern", and "secure" that need clarification.

### 5. Contradiction Detection
Highlights conflicting client statements without silently choosing one interpretation.

### 6. Prioritized Clarification Questions
Generates actionable questions categorized by High, Medium, and Low priority.

### 7. Structured Project Analysis
Organizes findings into an editable project analysis and helps teams prepare a clearer project brief.

## How It Works

1. Paste the original client request.
2. Submit it for AI analysis.
3. Review extracted project requirements.
4. Check Confirmed, Unclear, and Missing classifications.
5. Examine supporting evidence and vague terms.
6. Review contradictions and clarification questions.
7. Edit and finalize the project brief.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React |
| Build Tool | Vite |
| Styling | CSS |
| Backend | Node.js |
| API Framework | Express.js |
| AI Integration | Google Gemini API |
| Validation | Zod |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

## Project Structure

```text
BriefReady/
│
├── backend/
│   ├── routes/
│   ├── services/
│   │   └── aiService.js
│   ├── validators/
│   │   └── analysisSchema.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- Google Gemini API key
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/rajats-programs/BriefReady.git
cd BriefReady
```

### 2. Set Up the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
GEMINI_API_KEY=your_gemini_api_key
FRONTEND_URL=http://localhost:5173
GEMINI_MODEL=gemini-3.5-flash-lite
```

Start the backend:

```bash
npm start
```

The backend runs on:

```text
http://localhost:5000
```

### 3. Set Up the Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:5000
```

Start the development server:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend information |
| GET | `/api/health` | Backend health check |
| POST | `/api/analyze` | Analyse a project request |

### Example API Request

```json
{
  "projectDescription": "We need a student attendance management system..."
}
```

## Security and Reliability

- Gemini API credentials remain on the backend.
- Input validation and request size limits.
- Rate limiting on the analysis endpoint.
- CORS configuration for authorized frontend origins.
- Structured AI response validation using Zod.
- Evidence verification against the original client request.
- Retry handling for temporary AI service failures.

## Important Design Principle

AI-generated findings are not automatically treated as confirmed facts.

Every requirement must be classified according to the original client request. Missing information must remain explicitly missing, and contradictory statements must be presented for human clarification.

BriefReady supports human review rather than replacing human decision-making.

## Current Scope

BriefReady is an MVP focused on the core requirement-analysis workflow.

Features such as user authentication, persistent project history, team collaboration, and third-party integrations are outside the current MVP scope.

## Future Improvements

- User accounts and project history.
- Team collaboration and shared briefs.
- Export to PDF and other document formats.
- Improved evidence traceability.
- Advanced project planning integrations.
- Support for additional AI providers.

## Team

**Team AKATSUKI**

Built for the BuildX TryHackingMe Hackathon 2026.

## License

This project is developed as a hackathon project. Add an appropriate open-source license before permitting external reuse.