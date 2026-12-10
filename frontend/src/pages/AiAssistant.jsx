import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BarChart3,
  Bot,
  Check,
  Copy,
  Database,
  Edit3,
  Eraser,
  Info,
  MessageSquare,
  PanelLeft,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  User as UserIcon,
} from "lucide-react";
import {
  createAssistantConversation,
  deleteAssistantConversation,
  getAssistantConversation,
  getAssistantStatus,
  listAssistantConversations,
  renameAssistantConversation,
  streamAssistantMessage,
} from "../api/client";
import { useAuth } from "../context/AuthContext";
import AssistantChart from "../components/AssistantChart";

const SUGGESTED_PROMPTS = [
  "Give me an overview of my dataset.",
  "What are the most important churn patterns?",
  "Which customer segment has the highest churn?",
  "Show me the distribution of customer contracts.",
  "Recommend strategies to improve retention.",
];

function renderFormattedLine(text) {
  // Bold **...** and inline code `...` safely via React nodes
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "0.9em",
            background: "var(--bg-soft-blue)",
            color: "var(--navy)",
            padding: "1px 5px",
            borderRadius: 4,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedMarkdown({ text }) {
  const lines = (text || "").split("\n");
  return (
    <div className="assistant-markdown">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} style={{ height: 6 }} />;
        if (trimmed.startsWith("### ") || trimmed.startsWith("## ") || trimmed.startsWith("# ")) {
          const clean = trimmed.replace(/^#{1,3}\s+/, "");
          return (
            <div key={idx} style={{ fontWeight: 700, color: "var(--navy)", fontSize: 14, marginTop: 6, marginBottom: 2 }}>
              {renderFormattedLine(clean)}
            </div>
          );
        }
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={idx} style={{ display: "flex", gap: 8, paddingLeft: 4 }}>
              <span style={{ color: "var(--royal)", fontWeight: 700 }}>•</span>
              <span>{renderFormattedLine(trimmed.replace(/^[-*]\s+/, ""))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const m = trimmed.match(/^(\d+\.)\s+(.*)$/);
          return (
            <div key={idx} style={{ display: "flex", gap: 8, paddingLeft: 4 }}>
              <span style={{ color: "var(--navy)", fontWeight: 700 }}>{m[1]}</span>
              <span>{renderFormattedLine(m[2])}</span>
            </div>
          );
        }
        return <p key={idx} style={{ margin: 0 }}>{renderFormattedLine(trimmed)}</p>;
      })}
    </div>
  );
}

export default function AiAssistant() {
  const { datasets, activeDatasetId, activeDataset, selectActiveDataset } = useAuth();

  if (!activeDatasetId) {
    return (
      <div className="page-content">
        <div className="card" style={{ maxWidth: 680, margin: "28px auto", textAlign: "center", padding: "42px 28px" }}>
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 16,
              background: "var(--bg-soft-blue)",
              color: "var(--royal)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Sparkles size={28} />
          </div>
          <h2 style={{ fontSize: 21, fontWeight: 800, color: "var(--navy)", marginBottom: 8 }}>
            Retainly AI Assistant
          </h2>
          <p style={{ fontSize: 14, color: "var(--text-secondary)", maxWidth: 480, margin: "0 auto 24px" }}>
            Upload a dataset to start analysing your data with Retainly AI.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
            <Link to="/app/dataset-studio" className="btn-primary">
              <UploadCloud size={16} /> Upload Dataset
            </Link>
          </div>

          {datasets.length > 0 && (
            <div style={{ marginTop: 26, paddingTop: 20, borderTop: "1px solid var(--border-light)", textAlign: "left" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", marginBottom: 10 }}>
                Or select one of your uploaded datasets:
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {datasets.slice(0, 5).map((ds) => (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => selectActiveDataset(ds.id)}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 14px",
                      background: "var(--bg-page)",
                      border: "1px solid var(--border-light)",
                      borderRadius: 8,
                      width: "100%",
                    }}
                  >
                    <span style={{ fontWeight: 700, color: "var(--navy)" }}>{ds.name}</span>
                    <span className="badge badge-blue">{ds.row_count.toLocaleString()} rows</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return <AiAssistantWorkspace key={activeDatasetId} activeDatasetId={activeDatasetId} activeDataset={activeDataset} />;
}

function AiAssistantWorkspace({ activeDatasetId, activeDataset }) {
  const [statusInfo, setStatusInfo] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [currentConvId, setCurrentConvId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [loadingConv, setLoadingConv] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const [editingConvId, setEditingConvId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);

  const feedEndRef = useRef(null);
  const tempSeqRef = useRef(0);

  const loadConversationsAndStatus = useCallback(async (dsId) => {
    try {
      const [sRes, cRes] = await Promise.all([
        getAssistantStatus(dsId),
        listAssistantConversations(dsId),
      ]);
      setStatusInfo(sRes.data);
      const convList = cRes.data || [];
      setConversations(convList);
      return convList;
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to initialize Retainly AI status.");
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAssistantStatus(activeDatasetId),
      listAssistantConversations(activeDatasetId),
    ])
      .then(([sRes, cRes]) => {
        if (!active) return;
        setStatusInfo(sRes.data);
        setConversations(cRes.data || []);
      })
      .catch((err) => {
        if (active) {
          setError(err.response?.data?.detail || "Unable to initialize Retainly AI status.");
        }
      });
    return () => {
      active = false;
    };
  }, [activeDatasetId]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText, sending]);

  const openConversation = async (convId) => {
    setLoadingConv(true);
    setError("");
    try {
      const res = await getAssistantConversation(convId);
      setCurrentConvId(res.data.id);
      setMessages(res.data.messages || []);
      setHistoryOpen(false);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load conversation history.");
    } finally {
      setLoadingConv(false);
    }
  };

  const handleNewConversation = () => {
    setCurrentConvId(null);
    setMessages([]);
    setStreamingText("");
    setError("");
    setHistoryOpen(false);
  };

  const handleClearCurrentConversation = async () => {
    if (!activeDatasetId) return;
    setError("");
    try {
      const res = await createAssistantConversation({
        dataset_id: activeDatasetId,
        title: `${activeDataset?.name || "Dataset"} Analysis`,
      });
      setCurrentConvId(res.data.id);
      setMessages([]);
      await loadConversationsAndStatus(activeDatasetId);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to create a fresh conversation.");
    }
  };

  const handleSend = async (overrideText = null) => {
    const text = (overrideText !== null ? overrideText : input).trim();
    if (!text || !activeDatasetId || sending) return;

    setError("");
    if (overrideText === null) setInput("");

    tempSeqRef.current += 1;
    const tempUserMsg = {
      id: `temp-u-${tempSeqRef.current}`,
      role: "user",
      content: text,
      charts: [],
      tool_calls: [],
      limitations: [],
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setSending(true);
    setStreamingText("");

    try {
      const finalPayload = await streamAssistantMessage(
        {
          dataset_id: activeDatasetId,
          conversation_id: currentConvId,
          message: text,
        },
        {
          onChunk: (chunk) => {
            setStreamingText((prev) => prev + chunk);
          },
        }
      );

      if (finalPayload) {
        setCurrentConvId(finalPayload.conversation.id);
        setMessages((prev) => {
          const withoutTemp = prev.filter((m) => m.id !== tempUserMsg.id);
          return [
            ...withoutTemp,
            finalPayload.user_message,
            finalPayload.assistant_message,
          ];
        });
        await loadConversationsAndStatus(activeDatasetId);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      if (overrideText === null) setInput(text);
      setError(err.message || "Unable to complete AI analysis request.");
    } finally {
      setSending(false);
      setStreamingText("");
    }
  };

  const handleRegenerate = async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser && !sending) {
      await handleSend(lastUser.content);
    }
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unsupported
    }
  };

  const handleRenameSubmit = async (convId) => {
    const clean = editingTitle.trim();
    if (!clean) {
      setEditingConvId(null);
      return;
    }
    try {
      await renameAssistantConversation(convId, { title: clean });
      setEditingConvId(null);
      await loadConversationsAndStatus(activeDatasetId);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to rename conversation.");
    }
  };

  const handleDeleteConv = async (convId) => {
    try {
      await deleteAssistantConversation(convId);
      if (currentConvId === convId) {
        setCurrentConvId(null);
        setMessages([]);
      }
      await loadConversationsAndStatus(activeDatasetId);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to delete conversation.");
    }
  };

  return (
    <div className="page-content" style={{ paddingBottom: 18 }}>
      <div className="assistant-shell">
        {/* Left Conversation History Panel */}
        <aside className={`assistant-sidebar ${historyOpen ? "open" : ""}`}>
          <div style={{ padding: 14, borderBottom: "1px solid var(--border-light)" }}>
            <button
              type="button"
              className="btn-primary"
              style={{ width: "100%" }}
              onClick={handleNewConversation}
            >
              <Plus size={16} /> New Conversation
            </button>
            <div
              style={{
                marginTop: 10,
                padding: "8px 10px",
                background: "var(--bg-soft-blue)",
                border: "1px solid #C8DEFF",
                borderRadius: 8,
                fontSize: 12,
              }}
            >
              <div style={{ fontWeight: 700, color: "var(--navy)", display: "flex", alignItems: "center", gap: 6 }}>
                <Database size={13} color="var(--royal)" /> Selected Dataset
              </div>
              <div style={{ color: "var(--text-primary)", marginTop: 2, fontWeight: 600 }}>
                {activeDataset?.name}
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                {activeDataset?.row_count?.toLocaleString()} rows &bull; {activeDataset?.column_count} cols
              </div>
            </div>
          </div>

          <div className="assistant-history-list">
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", padding: "6px 8px" }}>
              Conversations ({conversations.length})
            </div>

            {conversations.length === 0 ? (
              <div style={{ padding: "18px 10px", textAlign: "center", fontSize: 12.5, color: "var(--text-muted)" }}>
                No conversations yet for this dataset. Ask a question to begin.
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`assistant-conv-item ${currentConvId === conv.id ? "active" : ""}`}
                >
                  {editingConvId === conv.id ? (
                    <div style={{ display: "flex", gap: 4, width: "100%" }}>
                      <input
                        type="text"
                        className="form-input"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameSubmit(conv.id);
                          if (e.key === "Escape") setEditingConvId(null);
                        }}
                        style={{ padding: "4px 8px", fontSize: 12 }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: "4px 8px", fontSize: 11 }}
                        onClick={() => handleRenameSubmit(conv.id)}
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openConversation(conv.id)}
                        style={{ flex: 1, textAlign: "left", minWidth: 0 }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <MessageSquare size={13} color={currentConvId === conv.id ? "var(--royal)" : "var(--text-muted)"} />
                          <span
                            style={{
                              fontSize: 12.5,
                              fontWeight: 600,
                              color: "var(--navy)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {conv.title}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
                          {conv.dataset_name} &bull; {conv.message_count || 0} msgs
                        </div>
                      </button>
                      <div style={{ display: "flex", gap: 4 }}>
                        <button
                          type="button"
                          title="Rename conversation"
                          onClick={() => {
                            setEditingConvId(conv.id);
                            setEditingTitle(conv.title);
                          }}
                          style={{ color: "var(--text-muted)", padding: 4 }}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          title="Delete conversation"
                          onClick={() => handleDeleteConv(conv.id)}
                          style={{ color: "var(--danger)", padding: 4 }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Area */}
        <section className="assistant-main">
          <div className="assistant-header">
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <button
                type="button"
                className="btn-secondary assistant-mobile-history-btn"
                onClick={() => setHistoryOpen((v) => !v)}
                style={{ padding: "6px 10px" }}
              >
                <PanelLeft size={15} /> History
              </button>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "var(--bg-soft-blue)",
                  color: "var(--royal)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Sparkles size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: "var(--navy)" }}>
                  Retainly AI Assistant
                </div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Dataset: <strong>{activeDataset?.name}</strong>
                  {statusInfo?.dataset?.has_churn_target ? " • Churn target mapped" : " • Exploratory schema"}
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {statusInfo?.configured ? (
                <span className="badge badge-low">
                  AI Ready ({statusInfo.provider}: {statusInfo.model})
                </span>
              ) : (
                <span className="badge badge-high">LLM Key Required</span>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: "6px 10px", fontSize: 12 }}
                  onClick={handleClearCurrentConversation}
                  title="Start a clean conversation"
                >
                  <Eraser size={13} /> Clear
                </button>
              )}
            </div>
          </div>

          {statusInfo && !statusInfo.configured && (
            <div className="alert alert-info" style={{ margin: "14px 18px 0" }}>
              <Info size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <strong>LLM Provider Not Configured:</strong> Add <code>GEMINI_API_KEY</code> or{" "}
                <code>OPENAI_API_KEY</code> to your backend <code>.env</code> file and restart the API
                to enable live conversational analysis. Retainly never fabricates AI responses when unconfigured.
              </span>
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ margin: "12px 18px 0" }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="assistant-feed">
            {loadingConv ? (
              <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                Loading conversation history...
              </div>
            ) : messages.length === 0 && !sending ? (
              <div className="assistant-welcome">
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    background: "var(--bg-soft-blue)",
                    border: "1px solid #C8DEFF",
                    color: "var(--royal)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 14,
                  }}
                >
                  <Bot size={28} />
                </div>
                <span className="badge badge-gold" style={{ marginBottom: 12 }}>
                  Dataset-Grounded AI &bull; {activeDataset?.name}
                </span>
                <h2 style={{ fontSize: 24, fontWeight: 800, color: "var(--navy)", marginBottom: 10 }}>
                  Your data. Your questions. Intelligent answers.
                </h2>
                <p style={{ fontSize: 14, color: "var(--text-secondary)", maxWidth: 580, margin: "0 auto 24px" }}>
                  Ask Retainly anything about your customer data. Discover patterns, understand churn behaviour,
                  and make informed business decisions through natural conversation.
                </p>

                <div className="assistant-prompt-grid">
                  {SUGGESTED_PROMPTS.map((promptText, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="assistant-prompt-chip"
                      onClick={() => handleSend(promptText)}
                      disabled={sending}
                    >
                      <BarChart3 size={14} color="var(--royal)" style={{ flexShrink: 0 }} />
                      <span>{promptText}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "user";
                  const isLastAssistant = !isUser && idx === messages.length - 1;
                  return (
                    <div key={msg.id || idx} className={`assistant-msg-row ${isUser ? "user" : "assistant"}`}>
                      <div className={`assistant-avatar ${isUser ? "user" : "assistant"}`}>
                        {isUser ? <UserIcon size={15} /> : <Sparkles size={15} />}
                      </div>

                      <div className={`assistant-bubble ${isUser ? "user" : "assistant"}`}>
                        {isUser ? (
                          <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                        ) : (
                          <>
                            <FormattedMarkdown text={msg.content} />

                            {Array.isArray(msg.charts) &&
                              msg.charts.map((chart, cIdx) => (
                                <AssistantChart key={cIdx} chart={chart} />
                              ))}

                            {Array.isArray(msg.limitations) && msg.limitations.length > 0 && (
                              <div className="alert alert-info" style={{ marginTop: 10, marginBottom: 0, fontSize: 12 }}>
                                <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                                <span>{msg.limitations.join(" ")}</span>
                              </div>
                            )}

                            <div className="assistant-msg-footer">
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {Array.isArray(msg.tool_calls) &&
                                  msg.tool_calls.map((tc, tIdx) => (
                                    <span key={tIdx} className="badge badge-navy" style={{ fontSize: 10.5 }}>
                                      {tc.tool}
                                    </span>
                                  ))}
                              </div>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  className="assistant-action-btn"
                                  onClick={() => handleCopy(msg.id || idx, msg.content)}
                                >
                                  {copiedId === (msg.id || idx) ? <Check size={12} /> : <Copy size={12} />}
                                  {copiedId === (msg.id || idx) ? "Copied" : "Copy"}
                                </button>
                                {isLastAssistant && (
                                  <button
                                    type="button"
                                    className="assistant-action-btn"
                                    onClick={handleRegenerate}
                                    disabled={sending}
                                  >
                                    <RefreshCw size={12} /> Regenerate
                                  </button>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="assistant-msg-row assistant">
                    <div className="assistant-avatar assistant">
                      <Sparkles size={15} />
                    </div>
                    <div className="assistant-bubble assistant">
                      {streamingText ? (
                        <FormattedMarkdown text={streamingText} />
                      ) : (
                        <div className="assistant-typing">
                          <span />
                          <span />
                          <span />
                          <em style={{ fontStyle: "normal", fontSize: 12.5, color: "var(--text-muted)", marginLeft: 6 }}>
                            Running dataset calculations...
                          </em>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={feedEndRef} />
              </>
            )}
          </div>

          <form
            className="assistant-composer"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <textarea
              rows={2}
              className="assistant-textarea"
              placeholder="Ask anything about your uploaded data..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              disabled={sending}
            />
            <button
              type="submit"
              className="btn-primary"
              disabled={sending || !input.trim()}
              style={{ alignSelf: "flex-end", padding: "10px 16px" }}
            >
              <Send size={15} />
              {sending ? "Analyzing..." : "Send"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
