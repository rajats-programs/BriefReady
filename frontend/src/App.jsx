
import { useState } from "react";
import "./App.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const MAX_LENGTH = 8000;

function App() {
  const [projectRequest, setProjectRequest] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const [analysis, setAnalysis] = useState(null);
  const [editedRequirements, setEditedRequirements] = useState([]);

  const [loading, setLoading] = useState(false);

  const [reportCopyMessage, setReportCopyMessage] = useState("");
  const [briefCopyMessage, setBriefCopyMessage] = useState("");

  const [projectBrief, setProjectBrief] = useState(null);
  const [deliverables, setDeliverables] = useState([]);

  function showMessage(text, type = "info") {
    setMessage(text);
    setMessageType(type);
  }

  function resetResults() {
    setAnalysis(null);
    setEditedRequirements([]);
    setProjectBrief(null);
    setDeliverables([]);
    setReportCopyMessage("");
    setBriefCopyMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedRequest = projectRequest.trim();

    if (!trimmedRequest) {
      showMessage("Please enter a project request first.", "error");
      return;
    }

    if (trimmedRequest.length > MAX_LENGTH) {
      showMessage(
        "Your project request cannot exceed 8,000 characters.",
        "error"
      );
      return;
    }

    setLoading(true);
    resetResults();

    showMessage(
      "Analysing your request. Gemini is reviewing requirements, evidence and missing decisions...",
      "info"
    );

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);

      let response;

      try {
        response = await fetch(`${API_URL}/api/analyze`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            projectDescription: trimmedRequest,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "The server returned an invalid response. Please try again."
        );
      }

      if (!response.ok) {
        throw new Error(
          data.message || `Analysis failed (HTTP ${response.status}).`
        );
      }

      if (!data.analysis || !Array.isArray(data.analysis.requirements)) {
        throw new Error("The server returned an incomplete analysis.");
      }

      setAnalysis(data.analysis);

      setEditedRequirements(
        data.analysis.requirements.map((item) => ({
          ...item,
          unresolved_details: [
            ...(item.unresolved_details || []),
          ],
        }))
      );

      showMessage(
        "Analysis completed successfully! Review the findings before creating your brief.",
        "success"
      );

      console.log("AI Analysis:", data.analysis);
    } catch (error) {
      console.error("Analysis error:", error);

      if (error.name === "AbortError") {
        showMessage(
          "The request timed out. Please try again.",
          "error"
        );
      } else if (error instanceof TypeError) {
        showMessage(
          "Unable to connect to the backend. Check that the server is running and the API URL is correct.",
          "error"
        );
      } else {
        showMessage(
          error.message || "Unable to analyse the request. Please try again.",
          "error"
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function handleRequestChange(value) {
    setProjectRequest(value);
    showMessage("");
    resetResults();
  }

  function updateRequirement(index, field, value) {
    setEditedRequirements((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      )
    );

    setProjectBrief(null);
    setDeliverables([]);
    setBriefCopyMessage("");
    setReportCopyMessage("");
  }

  function updateUnresolvedDetails(index, value) {
    const details = value
      .split("\n")
      .map((detail) => detail.trim())
      .filter(Boolean);

    updateRequirement(index, "unresolved_details", details);
  }

  function hasRequirementChanges() {
    if (!analysis) return false;

    return editedRequirements.some((item, index) => {
      const original = analysis.requirements[index];

      if (!original) return true;

      return (
        item.item !== original.item ||
        item.status !== original.status ||
        item.reason !== original.reason ||
        JSON.stringify(item.unresolved_details || []) !==
          JSON.stringify(original.unresolved_details || [])
      );
    });
  }

  function generateReportText() {
    if (!analysis) return "";

    let report = `BRIEFREADY - PROJECT ANALYSIS\n\n`;

    report += `ORIGINAL CLIENT REQUEST\n${projectRequest}\n\n`;
    report += `PROJECT SUMMARY\n${analysis.project_summary}\n\n`;
    report += `IDENTIFIED REQUIREMENTS\n`;

    editedRequirements.forEach((item, index) => {
      report += `\n${index + 1}. ${item.item}\n`;
      report += `Status: ${item.status}\n`;
      report += `Reason: ${item.reason}\n`;

      if (item.status === "Missing") {
        report += "Evidence: Not specified\n";
      } else if (item.evidence) {
        report += `Evidence: "${item.evidence}"\n`;
      }

      if (item.unresolved_details?.length) {
        report += "Details to clarify:\n";

        item.unresolved_details.forEach((detail) => {
          report += `- ${detail}\n`;
        });
      }
    });

    report += "\nVAGUE TERMS\n";

    (analysis.vague_terms || []).forEach((item) => {
      report += `\n${item.term}: ${item.reason}\n`;
    });

    report += "\nCLARIFICATION QUESTIONS\n";

    (analysis.clarification_questions || []).forEach((item, index) => {
      report += `\n${index + 1}. ${item.question}\n`;
      report += `Priority: ${item.priority}\n`;
      report += `Reason: ${item.reason}\n`;
    });

    report += "\nPOTENTIAL CONTRADICTIONS\n";

    (analysis.contradictions || []).forEach((item, index) => {
      if (typeof item === "string") {
        report += `\n${index + 1}. ${item}\n`;
        return;
      }

      report += `\n${index + 1}. ${item.statement_1 || "Statement 1"}\n`;
      report += `Conflicting statement: ${item.statement_2 || "Not provided"}\n`;
      report += `Explanation: ${item.explanation || "Not provided"}\n`;
      report += `Clarification: ${item.clarification_question || "Not provided"}\n`;
    });

    report += `\nHuman-reviewed requirements: ${
      hasRequirementChanges() ? "Yes" : "No changes made"
    }\n`;

    report += "\nAI-generated findings require human review.";

    return report;
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";

    document.body.appendChild(textarea);
    textarea.select();

    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);

    if (!copied) {
      throw new Error("Clipboard access is unavailable.");
    }
  }

  async function handleCopyReport() {
    try {
      await copyText(generateReportText());
      setReportCopyMessage("Reviewed report copied successfully!");
    } catch (error) {
      console.error("Copy error:", error);
      setReportCopyMessage("Unable to copy the report. Please try again.");
    }
  }

  function handleGenerateBrief() {
    if (!analysis || editedRequirements.length === 0) return;

    const brief = {
      originalRequest: projectRequest,
      summary: analysis.project_summary,

      confirmed: editedRequirements.filter(
        (item) => item.status === "Confirmed"
      ),

      unclear: editedRequirements.filter(
        (item) => item.status === "Unclear"
      ),

      missing: editedRequirements.filter(
        (item) => item.status === "Missing"
      ),

      vagueTerms: analysis.vague_terms || [],
      questions: analysis.clarification_questions || [],
      contradictions: analysis.contradictions || [],
    };

    setProjectBrief(brief);

    setDeliverables(
      brief.confirmed.map((item, index) => ({
        id: index,
        title: item.item,
        completed: false,
      }))
    );

    setBriefCopyMessage("");
    setReportCopyMessage("");
  }

  function toggleDeliverable(id) {
    setDeliverables((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  }

  function generateBriefText() {
    if (!projectBrief) return "";

    let text = "BRIEFREADY - PROJECT BRIEF\n\n";

    text += `PROJECT OVERVIEW\n${projectBrief.summary}\n\n`;
    text += `ORIGINAL CLIENT REQUEST\n${projectBrief.originalRequest}\n\n`;

    const sections = [
      ["CONFIRMED REQUIREMENTS", projectBrief.confirmed],
      ["UNCLEAR REQUIREMENTS", projectBrief.unclear],
      ["MISSING INFORMATION", projectBrief.missing],
    ];

    sections.forEach(([heading, items]) => {
      text += `${heading}\n`;

      items.forEach((item, index) => {
        text += `\n${index + 1}. ${item.item}\n`;
        text += `Reason: ${item.reason}\n`;

        if (item.evidence) {
          text += `Evidence: ${item.evidence}\n`;
        }

        (item.unresolved_details || []).forEach((detail) => {
          text += `Details to clarify: ${detail}\n`;
        });
      });

      text += "\n";
    });

    text += "VAGUE TERMS\n";

    projectBrief.vagueTerms.forEach((item) => {
      text += `\n${item.term}: ${item.reason}\n`;
    });

    text += "\nCLARIFICATION QUESTIONS\n";

    projectBrief.questions.forEach((item, index) => {
      text += `\n${index + 1}. ${item.question}\n`;
      text += `Priority: ${item.priority}\n`;
      text += `Reason: ${item.reason}\n`;
    });

    text += "\nPOTENTIAL CONTRADICTIONS\n";

    projectBrief.contradictions.forEach((item, index) => {
      if (typeof item === "string") {
        text += `\n${index + 1}. ${item}\n`;
      } else {
        text += `\n${index + 1}. ${item.statement_1 || "Statement 1"}\n`;
        text += `Conflicting statement: ${item.statement_2 || "Not provided"}\n`;
        text += `Explanation: ${item.explanation || "Not provided"}\n`;
        text += `Clarification: ${item.clarification_question || "Not provided"}\n`;
      }
    });

    text += "\nDELIVERABLES CHECKLIST\n";

    deliverables.forEach((item) => {
      text += `${item.completed ? "[x]" : "[ ]"} ${item.title}\n`;
    });

    text += "\nSTATUS: HUMAN REVIEW REQUIRED\n";

    return text;
  }

  async function handleCopyBrief() {
    try {
      await copyText(generateBriefText());
      setBriefCopyMessage("Project brief copied successfully!");
    } catch (error) {
      console.error("Copy error:", error);
      setBriefCopyMessage("Unable to copy the project brief.");
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <div className="brand">
          <span className="brand-icon">B</span>
          <span>BriefReady</span>
        </div>

        <span className="nav-label">Project Brief Review</span>
      </header>

      <main className="main-content">
        <section className="hero">
          <span className="eyebrow">REQUIREMENT CLARIFICATION</span>

          <h1>
            Turn unclear requests
            <br />
            into <span>clear project briefs.</span>
          </h1>

          <p>
            Understand what your client actually wants.
            Identify confirmed requirements, unclear wording
            and decisions that are still missing.
          </p>
        </section>

        <section className="workspace">
          <div className="section-heading">
            <div>
              <h2>Project request</h2>
              <p>Paste the original message from your client below.</p>
            </div>

            <span className="step-label">STEP 01</span>
          </div>

          <form onSubmit={handleSubmit}>
            <textarea
              value={projectRequest}
              onChange={(event) =>
                handleRequestChange(event.target.value)
              }
              placeholder="Example: Build a modern website quickly with login and a dashboard. It should work well on phones."
              rows={7}
              maxLength={MAX_LENGTH}
              disabled={loading}
            />

            <div className="form-footer">
              <span
                style={{
                  color:
                    projectRequest.length >= MAX_LENGTH
                      ? "#c13d4a"
                      : undefined,
                }}
              >
                {projectRequest.length.toLocaleString()} / 8,000 characters
              </span>

              <button
                type="submit"
                disabled={
                  !projectRequest.trim() ||
                  loading ||
                  projectRequest.trim().length > MAX_LENGTH
                }
              >
                {loading ? "Analysing..." : "Analyse request →"}
              </button>
            </div>
          </form>

          {message && (
            <p
              className="status-message"
              role="status"
              aria-live="polite"
              style={
                messageType === "error"
                  ? {
                      background: "#fff0f1",
                      color: "#c13d4a",
                      borderColor: "#f3d0d4",
                    }
                  : messageType === "success"
                  ? {
                      background: "#eaf8f0",
                      color: "#128353",
                      borderColor: "#ccebd9",
                    }
                  : undefined
              }
            >
              {message}
            </p>
          )}
        </section>

        {loading && (
          <section className="empty-workspace" aria-live="polite">
            <div className="empty-icon">✦</div>
            <h2>Reviewing your project request...</h2>
            <p>
              BriefReady is examining requirements, checking evidence
              and identifying decisions that need clarification.
            </p>
            <div
              style={{
                width: "100%",
                maxWidth: "280px",
                height: "5px",
                background: "#e5eaf5",
                borderRadius: "10px",
                overflow: "hidden",
                margin: "24px auto 0",
              }}
            >
              <div
                style={{
                  width: "65%",
                  height: "100%",
                  background: "#285bd7",
                  borderRadius: "10px",
                  animation: "loadingPulse 1.4s ease-in-out infinite alternate",
                }}
              />
            </div>
          </section>
        )}

        <section className="status-section">
          <h2>Requirement classification</h2>

          <p className="section-description">
            Every finding receives one primary status.
          </p>

          <div className="status-grid">
            <div className="status-card confirmed">
              <span className="status-dot" />
              <h3>Confirmed</h3>
              <p>Explicitly supported by the request.</p>
            </div>

            <div className="status-card unclear">
              <span className="status-dot" />
              <h3>Unclear</h3>
              <p>Mentioned, but open to interpretation.</p>
            </div>

            <div className="status-card missing">
              <span className="status-dot" />
              <h3>Missing</h3>
              <p>A relevant decision is not specified.</p>
            </div>
          </div>
        </section>

        {analysis && (
          <section className="results-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">AI GENERATED REPORT</span>
                <h2>Project analysis</h2>
                <p>Review and edit the findings before finalising your brief.</p>
              </div>

              <span className="step-label">STEP 02</span>
            </div>

            <div className="result-card">
              <h3>Original client request</h3>
              <p className="original-request">{projectRequest}</p>
            </div>

            <div className="result-card">
              <h3>Project summary</h3>
              <p>{analysis.project_summary}</p>
            </div>

            <div className="result-card">
              <div className="section-heading">
                <div>
                  <h3>Review and edit requirements</h3>
                  <p>
                    Correct the AI findings before generating your project brief.
                  </p>
                </div>

                <span className="step-label">STEP 03</span>
              </div>

              {hasRequirementChanges() && (
                <p className="status-message" role="status">
                  Your reviewed changes are applied to the report.
                  Original AI findings remain preserved separately.
                </p>
              )}

              {editedRequirements.length > 0 ? (
                editedRequirements.map((requirement, index) => (
                  <div className="requirement-item" key={index}>
                    <div className="requirement-header">
                      <h4>Requirement {index + 1}</h4>

                      <span
                        className={`requirement-status ${String(
                          requirement.status
                        ).toLowerCase()}`}
                      >
                        {requirement.status}
                      </span>
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      <label>
                        <strong>Requirement title</strong>
                      </label>

                      <textarea
                        value={requirement.item}
                        rows={2}
                        onChange={(event) =>
                          updateRequirement(index, "item", event.target.value)
                        }
                        style={{ marginTop: "8px" }}
                      />
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      <label>
                        <strong>Requirement status</strong>
                      </label>

                      <select
                        value={requirement.status}
                        onChange={(event) =>
                          updateRequirement(index, "status", event.target.value)
                        }
                        style={{
                          display: "block",
                          width: "100%",
                          marginTop: "8px",
                          padding: "12px",
                          border: "1px solid #d9deea",
                          borderRadius: "8px",
                          background: "white",
                        }}
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Unclear">Unclear</option>
                        <option value="Missing">Missing</option>
                      </select>
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      <label>
                        <strong>Reason / explanation</strong>
                      </label>

                      <textarea
                        value={requirement.reason}
                        rows={3}
                        onChange={(event) =>
                          updateRequirement(index, "reason", event.target.value)
                        }
                        style={{ marginTop: "8px" }}
                      />
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      <strong>Original evidence</strong>

                      {requirement.status === "Missing" ? (
                        <blockquote>
                          No supporting evidence — this finding is currently
                          marked as Missing.
                        </blockquote>
                      ) : requirement.evidence ? (
                        <blockquote>
                          Evidence: "{requirement.evidence}"
                        </blockquote>
                      ) : (
                        <blockquote>
                          No original evidence was provided by the AI.
                        </blockquote>
                      )}

                      <p>
                        <small>
                          Evidence is read-only to preserve traceability
                          to the original client request.
                          Original AI status: {analysis.requirements[index]?.status}
                        </small>
                      </p>
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      <label>
                        <strong>Details to clarify</strong>
                      </label>

                      <textarea
                        value={(requirement.unresolved_details || []).join("\n")}
                        rows={3}
                        placeholder="Enter one clarification detail per line."
                        onChange={(event) =>
                          updateUnresolvedDetails(index, event.target.value)
                        }
                        style={{ marginTop: "8px" }}
                      />

                      <p>
                        <small>Enter each detail on a separate line.</small>
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p>No requirements were returned.</p>
              )}
            </div>

            <div className="result-card">
              <h3>Vague terms detected</h3>

              {analysis.vague_terms?.length > 0 ? (
                analysis.vague_terms.map((item, index) => (
                  <div className="detail-item" key={index}>
                    <h4>"{item.term}"</h4>
                    <p>{item.reason}</p>
                  </div>
                ))
              ) : (
                <p>No vague terms identified.</p>
              )}
            </div>

            <div className="result-card">
              <h3>Questions to ask your client</h3>

              {analysis.clarification_questions?.length > 0 ? (
                analysis.clarification_questions.map((item, index) => (
                  <div className="detail-item" key={index}>
                    <div className="requirement-header">
                      <h4>{index + 1}. {item.question}</h4>

                      <span
                        className={`requirement-status ${String(
                          item.priority
                        ).toLowerCase()}`}
                      >
                        {item.priority} priority
                      </span>
                    </div>

                    <p>{item.reason}</p>
                  </div>
                ))
              ) : (
                <p>No clarification questions generated.</p>
              )}
            </div>

            <div className="result-card">
              <h3>Potential contradictions</h3>

              {analysis.contradictions?.length > 0 ? (
                analysis.contradictions.map((item, index) => (
                  <div className="contradiction-item" key={index}>
                    {typeof item === "string" ? (
                      <p>{item}</p>
                    ) : (
                      <>
                        <span className="eyebrow">CONFLICT {index + 1}</span>

                        <div className="contradiction-statements">
                          <div>
                            <strong>Statement 1</strong>
                            <p>{item.statement_1 || "Not provided"}</p>
                          </div>

                          <div>
                            <strong>Statement 2</strong>
                            <p>{item.statement_2 || "Not provided"}</p>
                          </div>
                        </div>

                        <div className="contradiction-explanation">
                          <strong>Why these statements conflict</strong>
                          <p>{item.explanation || "No explanation provided."}</p>
                        </div>

                        <div className="contradiction-question">
                          <strong>Question for the client</strong>
                          <p>
                            {item.clarification_question ||
                              "Further clarification is required."}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                ))
              ) : (
                <p>No contradictions identified.</p>
              )}
            </div>

            <div className="result-card">
              <h3>Ready to create your project brief?</h3>
              <p>
                Generate a structured project brief using your reviewed
                requirements and classifications.
              </p>

              <button
                type="button"
                onClick={handleGenerateBrief}
                disabled={editedRequirements.length === 0}
              >
                Generate Project Brief →
              </button>
            </div>

            {projectBrief && (
              <section className="result-card">
                <span className="eyebrow">HUMAN-REVIEWED DRAFT</span>
                <h2>Final Project Brief</h2>

                <p>
                  This draft is generated from the findings you reviewed.
                  Unresolved decisions remain open for clarification.
                </p>

                <div className="detail-item">
                  <h3>1. Project overview</h3>
                  <p>{projectBrief.summary}</p>
                </div>

                <div className="detail-item">
                  <h3>2. Confirmed scope</h3>

                  {projectBrief.confirmed.length > 0 ? (
                    <ul>
                      {projectBrief.confirmed.map((item, index) => (
                        <li key={index}>
                          <strong>{item.item}</strong>
                          <p>{item.reason}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No confirmed requirements available.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>3. Unclear requirements</h3>

                  {projectBrief.unclear.length > 0 ? (
                    <ul>
                      {projectBrief.unclear.map((item, index) => (
                        <li key={index}>
                          <strong>{item.item}</strong>
                          <p>{item.reason}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No unclear requirements.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>4. Missing information</h3>

                  {projectBrief.missing.length > 0 ? (
                    <ul>
                      {projectBrief.missing.map((item, index) => (
                        <li key={index}>
                          <strong>{item.item}</strong>
                          <p>{item.reason}</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No missing findings were identified.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>5. Constraints and vague terms</h3>

                  {projectBrief.vagueTerms.length > 0 ? (
                    <ul>
                      {projectBrief.vagueTerms.map((item, index) => (
                        <li key={index}>
                          <strong>{item.term}</strong>: {item.reason}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No vague terms identified.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>6. Clarification questions</h3>

                  {projectBrief.questions.length > 0 ? (
                    <ol>
                      {projectBrief.questions.map((item, index) => (
                        <li key={index}>
                          <strong>{item.question}</strong>
                          <p>Priority: {item.priority}</p>
                          <p>{item.reason}</p>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>No clarification questions generated.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>7. Potential contradictions</h3>

                  {projectBrief.contradictions.length > 0 ? (
                    projectBrief.contradictions.map((item, index) => (
                      <div key={index}>
                        {typeof item === "string" ? (
                          <p>{item}</p>
                        ) : (
                          <>
                            <p><strong>Statement 1:</strong> {item.statement_1}</p>
                            <p><strong>Statement 2:</strong> {item.statement_2}</p>
                            <p>{item.explanation}</p>
                            <p>
                              <strong>Clarification:</strong>{" "}
                              {item.clarification_question}
                            </p>
                          </>
                        )}
                      </div>
                    ))
                  ) : (
                    <p>No contradictions identified.</p>
                  )}
                </div>

                <div className="detail-item">
                  <h3>8. Deliverables checklist</h3>

                  <p>
                    Initial checklist derived from confirmed requirements.
                    Review it before treating it as the complete project scope.
                  </p>

                  {deliverables.length > 0 ? (
                    <div>
                      {deliverables.map((item) => (
                        <label
                          key={item.id}
                          style={{
                            display: "flex",
                            gap: "10px",
                            alignItems: "center",
                            margin: "12px 0",
                            cursor: "pointer",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => toggleDeliverable(item.id)}
                          />

                          <span
                            style={{
                              textDecoration: item.completed
                                ? "line-through"
                                : "none",
                            }}
                          >
                            {item.title}
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p>No confirmed requirements available for the checklist.</p>
                  )}
                </div>

                <div className="report-actions">
                  <button type="button" onClick={handleCopyBrief}>
                    Copy Project Brief
                  </button>
                </div>

                {briefCopyMessage && (
                  <p role="status" aria-live="polite">
                    {briefCopyMessage}
                  </p>
                )}

                <p className="review-note">
                  This is a human-reviewed draft, not a client-approved
                  final specification. Confirm unresolved requirements
                  and deliverables before development begins.
                </p>
              </section>
            )}

            <div className="report-actions">
              <button type="button" onClick={handleCopyReport}>
                Copy reviewed report
              </button>
            </div>

            {reportCopyMessage && (
              <p role="status" aria-live="polite">
                {reportCopyMessage}
              </p>
            )}

            <p className="review-note">
              AI-generated findings require human review.
              Verify evidence and classifications before treating
              them as confirmed requirements.
            </p>
          </section>
        )}

        {!analysis && !loading && (
          <section className="empty-workspace">
            <div className="empty-icon">✦</div>
            <h2>Your project brief will appear here</h2>
            <p>
              Submit a project request to begin the review.
              Your findings, evidence and clarification questions
              will appear here after analysis.
            </p>
          </section>
        )}

        <footer>
          BriefReady · Evidence-backed project clarification
        </footer>
      </main>
    </div>
  );
}

export default App;
