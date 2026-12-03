"use client";

import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Upload,
  RotateCcw,
  ArrowUp,
  FileText,
  Trash2,
  Plus,
  MessageSquare,
  Check,
  Copy,
  ExternalLink,
  AlertCircle,
  Settings,
  Sun,
  Moon,
  PanelLeft,
  X,
  Loader2,
  Cloud,
  Database,
  Sparkles,
  User,
  CheckCircle2,
  Triangle,
} from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  pdfContextUrl?: string;
  pdfName?: string;
  error?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  timestamp: string;
  messages: Message[];
  pdfUrl?: string;
  pdfName?: string;
}

export default function NexentiaRAGApp() {
  // Theme state (Vercel White + Shiny Black default)
  const [theme, setTheme] = useState<"dark" | "light">("light");

  // Backend configuration state
  const [backendUrl, setBackendUrl] = useState<string>("https://ques-api-s0eg.onrender.com");
  const [cloudName, setCloudName] = useState<string>("drxliiejo");
  const [uploadPreset, setUploadPreset] = useState<string>("nexentia");
  const [backendHealth, setBackendHealth] = useState<"online" | "offline" | "checking">("checking");

  // App UI state
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [inputQuery, setInputQuery] = useState<string>("");
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [isAsking, setIsAsking] = useState<boolean>(false);

  // Active document state
  const [activePdfName, setActivePdfName] = useState<string | null>(null);
  const [activePdfUrl, setActivePdfUrl] = useState<string | null>(null);
  const [activePdfSize, setActivePdfSize] = useState<string | null>(null);

  // Chat sessions & active messages
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);

  // Notifications / Toast state
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isDark = theme === "dark";

  // Helper to trigger toast
  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  // Check backend health
  const checkBackendHealth = async () => {
    setBackendHealth("checking");
    try {
      const res = await fetch(`${backendUrl}/health`, { method: "GET" });
      if (res.ok) {
        setBackendHealth("online");
      } else {
        setBackendHealth("offline");
      }
    } catch {
      setBackendHealth("offline");
    }
  };

  useEffect(() => {
    checkBackendHealth();
    const interval = setInterval(checkBackendHealth, 15000);
    return () => clearInterval(interval);
  }, [backendUrl]);

  // Create new chat session
  const createNewChat = () => {
    const newId = "session_" + Date.now();
    const newSession: ChatSession = {
      id: newId,
      title: "New Chat",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      messages: [],
    };
    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setMessages([]);
  };

  // Load chat history & settings from localStorage
  useEffect(() => {
    const savedBackend = localStorage.getItem("rag_backend_url");
    if (savedBackend && savedBackend !== "http://localhost:5000") setBackendUrl(savedBackend);

    const savedCloud = localStorage.getItem("rag_cloud_name");
    if (savedCloud) setCloudName(savedCloud);

    const savedSessions = localStorage.getItem("rag_sessions");
    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions);
        setSessions(parsed);
        if (parsed.length > 0) {
          setCurrentSessionId(parsed[0].id);
          setMessages(parsed[0].messages || []);
          if (parsed[0].pdfUrl) {
            setActivePdfUrl(parsed[0].pdfUrl);
            setActivePdfName(parsed[0].pdfName || "Uploaded Document.pdf");
          }
        } else {
          createNewChat();
        }
      } catch {
        createNewChat();
      }
    } else {
      createNewChat();
    }
  }, []);

  // Save sessions to local storage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem("rag_sessions", JSON.stringify(sessions));
    }
  }, [sessions]);

  // Update current session's messages
  useEffect(() => {
    if (!currentSessionId) return;

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id === currentSessionId) {
          const firstUserMsg = messages.find((m) => m.sender === "user");
          let title = s.title;
          if (firstUserMsg && s.title === "New Chat") {
            title = firstUserMsg.text.slice(0, 30) + (firstUserMsg.text.length > 30 ? "..." : "");
          }
          return {
            ...s,
            title,
            messages,
            pdfUrl: activePdfUrl || s.pdfUrl,
            pdfName: activePdfName || s.pdfName,
          };
        }
        return s;
      })
    );
  }, [messages, activePdfUrl, activePdfName]);

  // Auto scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isAsking]);

  // Select existing session
  const selectSession = (session: ChatSession) => {
    setCurrentSessionId(session.id);
    setMessages(session.messages || []);
    if (session.pdfUrl) {
      setActivePdfUrl(session.pdfUrl);
      setActivePdfName(session.pdfName || "Uploaded PDF");
    }
  };

  // Delete chat session
  const deleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = sessions.filter((s) => s.id !== sessionId);
    setSessions(remaining);
    localStorage.setItem("rag_sessions", JSON.stringify(remaining));

    if (currentSessionId === sessionId) {
      if (remaining.length > 0) {
        setCurrentSessionId(remaining[0].id);
        setMessages(remaining[0].messages || []);
      } else {
        createNewChat();
      }
    }
    showToast("Chat session deleted", "info");
  };

  // Auto adjust textarea height
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputQuery(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  // Handle PDF Upload to Cloudinary and backend
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      showToast("Please select a valid PDF file.", "error");
      return;
    }

    setIsUploading(true);
    setUploadProgress("Step 1/2: Uploading PDF to Cloudinary (Cloud: " + cloudName + ")...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", uploadPreset);
      formData.append("cloud_name", cloudName);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadRes.json();

      if (!uploadRes.ok || !uploadData.url) {
        throw new Error(uploadData.error || "Failed to upload file to Cloudinary.");
      }

      const cloudinaryUrl = uploadData.url;
      const formattedSize = (file.size / (1024 * 1024)).toFixed(2) + " MB";

      setActivePdfName(file.name);
      setActivePdfUrl(cloudinaryUrl);
      setActivePdfSize(formattedSize);

      setUploadProgress("Step 2/2: Ingesting into Flask RAG & vector index...");

      const pdfBackendRes = await fetch(`${backendUrl}/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: cloudinaryUrl }),
      });

      const pdfBackendData = await pdfBackendRes.json();

      if (!pdfBackendRes.ok) {
        throw new Error(pdfBackendData.message || pdfBackendData.error || "Backend failed to process PDF");
      }

      const systemNotice: Message = {
        id: "msg_" + Date.now(),
        sender: "ai",
        text: `**Document Indexed Successfully**\n\n- **File Name**: \`${file.name}\`\n- **Cloudinary URL**: [View PDF](${cloudinaryUrl})\n- **Status**: Extracted text, computed embeddings, and indexed vectors into Pinecone.\n\nAsk any question about this document below.`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        pdfContextUrl: cloudinaryUrl,
        pdfName: file.name,
      };

      setMessages((prev) => [...prev, systemNotice]);
      showToast("PDF uploaded and indexed into vector database!", "success");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to process PDF file.";
      console.error("Upload error:", err);
      showToast(errorMessage, "error");

      const errorMsg: Message = {
        id: "msg_" + Date.now(),
        sender: "ai",
        text: `**Upload Failed**: ${errorMessage}\n\nPlease verify that your Flask backend is running on \`${backendUrl}\` and Cloudinary cloud name is \`${cloudName}\`.`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        error: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsUploading(false);
      setUploadProgress("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Handle Reset action
  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset all data? This will clear all chat messages, active PDF data, and backend vector index.")) {
      return;
    }

    const clearFrontendState = () => {
      setActivePdfName(null);
      setActivePdfUrl(null);
      setActivePdfSize(null);
      setInputQuery("");
      localStorage.removeItem("rag_sessions");
      const newId = "session_" + Date.now();
      const freshSession: ChatSession = {
        id: newId,
        title: "New Chat",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        messages: [],
      };
      setSessions([freshSession]);
      setCurrentSessionId(newId);
      setMessages([]);
    };

    try {
      showToast("Resetting vector index and clearing all data...", "info");
      const res = await fetch(`${backendUrl}/reset`, {
        method: "POST",
      });

      const data = await res.json();
      clearFrontendState();

      if (res.ok) {
        showToast("System reset complete! All chat history and PDF data cleared.", "success");
      } else {
        showToast("Frontend data cleared. Backend note: " + (data.message || "Reset done"), "info");
      }
    } catch {
      clearFrontendState();
      showToast("Frontend data cleared successfully.", "success");
    }
  };

  // Submit Question to Flask Backend /question
  const handleSendQuestion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const query = inputQuery.trim();
    if (!query || isAsking) return;

    const userMsg: Message = {
      id: "user_" + Date.now(),
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setIsAsking(true);

    try {
      const res = await fetch(`${backendUrl}/question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ques: query }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || "Error generating response from RAG system");
      }

      const aiResponseText = data.responce || data.response || data.ans || "No response content received.";

      const aiMsg: Message = {
        id: "ai_" + Date.now(),
        sender: "ai",
        text: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch response.";
      console.error("Error asking question:", err);
      const errorMsg: Message = {
        id: "ai_" + Date.now(),
        sender: "ai",
        text: `**Error querying RAG system**: ${errorMessage}\n\nPlease check if your Flask API server is active on \`${backendUrl}\`.`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        error: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
      showToast(errorMessage, "error");
    } finally {
      setIsAsking(false);
    }
  };

  // Copy text helper
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast("Copied to clipboard!", "success");
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Save Settings
  const handleSaveSettings = () => {
    localStorage.setItem("rag_backend_url", backendUrl);
    localStorage.setItem("rag_cloud_name", cloudName);
    setSettingsOpen(false);
    showToast("Settings saved successfully!", "success");
    checkBackendHealth();
  };

  // Vercel-style reusable button classes (Shiny Black & Crisp White)
  const btnPrimary = isDark
    ? "bg-gradient-to-b from-white to-neutral-200 text-black border border-white/90 hover:from-neutral-100 hover:to-neutral-300 shadow-[0_1px_12px_rgba(255,255,255,0.16),inset_0_1px_0_rgba(255,255,255,1)]"
    : "bg-gradient-to-b from-neutral-800 to-black text-white border border-black hover:from-neutral-700 hover:to-neutral-950 shadow-[0_2px_6px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.22)]";

  const btnSecondary = isDark
    ? "bg-gradient-to-b from-[#141414] to-[#0a0a0a] text-neutral-200 border border-neutral-800 hover:border-neutral-600 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
    : "bg-white text-neutral-800 border border-[#eaeaea] hover:border-neutral-400 hover:bg-[#fafafa] hover:text-black shadow-[0_1px_2px_rgba(0,0,0,0.04)]";

  const btnDangerGhost = isDark
    ? "bg-gradient-to-b from-[#141414] to-[#0a0a0a] text-neutral-400 border border-neutral-800 hover:bg-red-950/40 hover:border-red-900/70 hover:text-red-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
    : "bg-white text-neutral-600 border border-[#eaeaea] hover:bg-red-50 hover:border-red-200 hover:text-red-600 shadow-[0_1px_2px_rgba(0,0,0,0.04)]";

  return (
    <div
      className={`flex h-screen w-screen overflow-hidden transition-colors duration-200 ${
        isDark ? "dark bg-black text-neutral-100" : "bg-white text-neutral-950"
      }`}
    >
      {/* Toast Notification (Vercel-style pill) */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg shadow-2xl border text-sm font-medium transition-all duration-200 animate-scale-in ${
            toast.type === "success"
              ? isDark
                ? "bg-[#0a0a0a] border-emerald-500/40 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.12)]"
                : "bg-white border-emerald-200 text-emerald-700"
              : toast.type === "error"
              ? isDark
                ? "bg-[#0a0a0a] border-red-500/40 text-red-300 shadow-[0_0_24px_rgba(239,68,68,0.12)]"
                : "bg-white border-red-200 text-red-700"
              : isDark
              ? "bg-[#0a0a0a] border-neutral-800 text-neutral-200"
              : "bg-white border-neutral-200 text-neutral-800"
          }`}
        >
          {toast.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
          {toast.type === "error" && <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />}
          {toast.type === "info" && <Sparkles className="w-4 h-4 text-neutral-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Hidden File Input for PDF */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="application/pdf,.pdf"
        className="hidden"
      />

      {/* LEFT SIDEBAR */}
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-0 -translate-x-full md:w-0"
        } transition-all duration-200 flex flex-col h-full border-r ${
          isDark ? "bg-[#050505] border-neutral-900" : "bg-[#fafafa] border-[#eaeaea]"
        } relative z-20 shrink-0 overflow-hidden`}
      >
        {/* Sidebar Header */}
        <div
          className={`h-14 px-4 flex items-center justify-between border-b shrink-0 ${
            isDark ? "border-neutral-900" : "border-[#eaeaea]"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`w-7 h-7 rounded-md flex items-center justify-center ${
                isDark
                  ? "bg-gradient-to-b from-white to-neutral-200 text-black shadow-[0_0_12px_rgba(255,255,255,0.2)]"
                  : "bg-gradient-to-b from-neutral-800 to-black text-white shadow-[0_2px_6px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.2)]"
              }`}
            >
              <Triangle className="w-3.5 h-3.5 fill-current" />
            </div>
            <div>
              <h1 className="font-semibold text-base tracking-tight leading-none">Nexentia</h1>
              <p className="text-xs font-mono tracking-wider mt-0.5 text-neutral-500">
                PDF INTELLIGENCE
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isDark ? "hover:bg-neutral-900 text-neutral-400 hover:text-white" : "hover:bg-neutral-200/70 text-neutral-500 hover:text-black"
            }`}
            title="Collapse Sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* New Chat Button (Vercel Primary Shiny Black / White CTA) */}
        <div className="p-3">
          <button
            onClick={createNewChat}
            className={`w-full h-10 flex items-center justify-center gap-2 px-3 rounded-md font-medium text-sm transition-all duration-150 active:scale-[0.98] cursor-pointer ${btnPrimary}`}
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Active PDF Card */}
        {activePdfName && (
          <div
            className={`mx-3 mb-2 p-3 rounded-lg border text-sm flex flex-col gap-1.5 animate-scale-in ${
              isDark
                ? "bg-[#0a0a0a] border-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "bg-white border-[#eaeaea] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            }`}
          >
            <div className="flex items-center justify-between font-medium">
              <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-neutral-500">
                <FileText className="w-3.5 h-3.5" />
                Active Document
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </div>
            <p className="font-medium truncate">{activePdfName}</p>
            {activePdfSize && (
              <p className="text-xs font-mono text-neutral-500">{activePdfSize}</p>
            )}
          </div>
        )}

        {/* Recent Conversations */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
          <div className="px-2.5 py-1.5 text-xs font-semibold font-mono tracking-wider uppercase text-neutral-500">
            Conversations
          </div>
          {sessions.length === 0 ? (
            <div className={`px-3 py-4 text-center text-sm ${isDark ? "text-neutral-600" : "text-neutral-400"}`}>
              No chats yet
            </div>
          ) : (
            sessions.map((s) => {
              const isActive = s.id === currentSessionId;
              return (
                <div
                  key={s.id}
                  onClick={() => selectSession(s)}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-md text-sm font-medium cursor-pointer transition-all ${
                    isActive
                      ? isDark
                        ? "bg-neutral-900 text-white border border-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                        : "bg-white text-black border border-[#eaeaea] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      : isDark
                      ? "text-neutral-400 hover:text-neutral-100 hover:bg-neutral-900/50 border border-transparent"
                      : "text-neutral-600 hover:text-black hover:bg-neutral-200/50 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{s.title || "Untitled Chat"}</span>
                  </div>
                  <button
                    onClick={(e) => deleteSession(s.id, e)}
                    className={`opacity-0 group-hover:opacity-100 p-1 rounded transition-opacity cursor-pointer ${
                      isDark ? "hover:text-red-400" : "hover:text-red-600"
                    }`}
                    title="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer */}
        <div
          className={`p-3 border-t flex items-center justify-between ${
            isDark ? "border-neutral-900 bg-[#050505]" : "border-[#eaeaea] bg-[#fafafa]"
          }`}
        >
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                backendHealth === "online"
                  ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                  : backendHealth === "checking"
                  ? "bg-amber-500 animate-pulse"
                  : "bg-red-500"
              }`}
            />
            <span className={`text-xs font-mono ${isDark ? "text-neutral-400" : "text-neutral-600"}`}>
              {backendHealth === "online"
                ? "API Ready"
                : backendHealth === "checking"
                ? "Checking..."
                : "API Offline"}
            </span>
          </div>
          <button
            onClick={() => setSettingsOpen(true)}
            className={`p-1.5 rounded-md border transition-colors cursor-pointer ${btnSecondary}`}
            title="Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <div className={`flex-1 flex flex-col h-full relative overflow-hidden ${isDark ? "vercel-grid-dark" : "vercel-grid-light"}`}>
        {/* TOP BAR / NAVIGATION */}
        <header
          className={`h-14 border-b backdrop-blur-md px-4 flex items-center justify-between z-10 shrink-0 ${
            isDark ? "bg-black/85 border-neutral-900" : "bg-white/85 border-[#eaeaea]"
          }`}
        >
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className={`h-8 w-8 flex items-center justify-center rounded-md transition-colors cursor-pointer ${btnSecondary}`}
                title="Open Sidebar"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <span className="text-base font-semibold tracking-tight">Nexentia AI Workspace</span>
              {activePdfName && (
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-mono border truncate max-w-[200px] ${
                    isDark
                      ? "bg-neutral-900 text-neutral-300 border-neutral-800"
                      : "bg-[#fafafa] text-neutral-700 border-[#eaeaea]"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="truncate">{activePdfName}</span>
                </span>
              )}
            </div>
          </div>

          {/* TOP RIGHT VERCEL-STYLE ACTION BUTTONS */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className={`h-9 flex items-center gap-1.5 px-3.5 rounded-md font-medium text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-50 cursor-pointer ${btnPrimary}`}
            >
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{isUploading ? "Uploading..." : "Upload PDF"}</span>
            </button>

            <button
              onClick={handleReset}
              className={`h-9 flex items-center gap-1.5 px-3 rounded-md text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${btnDangerGhost}`}
              title="Reset backend vector database and clear context"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className={`h-9 w-9 flex items-center justify-center rounded-md transition-all active:scale-[0.98] cursor-pointer ${btnSecondary}`}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* UPLOADING STATUS BANNER */}
        {isUploading && (
          <div
            className={`px-4 py-2 text-sm font-medium flex items-center justify-between border-b ${
              isDark
                ? "bg-neutral-950 border-neutral-800 text-neutral-200"
                : "bg-[#fafafa] border-[#eaeaea] text-neutral-800"
            }`}
          >
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{uploadProgress}</span>
            </div>
            <span className="text-xs font-mono text-neutral-500">Cloud: {cloudName}</span>
          </div>
        )}

        {/* CHAT MESSAGES / WORKSPACE AREA */}
        <div className="flex-1 overflow-y-auto px-4 py-6 flex justify-center">
          <div className="w-full max-w-3xl flex flex-col justify-between min-h-full">
            {messages.length === 0 ? (
              /* VERCEL-STYLE HERO EMPTY STATE */
              <div className="my-auto flex flex-col items-center text-center space-y-6 py-12 animate-scale-in">
                <div
                  className={`w-14 h-14 rounded-xl border flex items-center justify-center animate-float ${
                    isDark
                      ? "bg-[#0a0a0a] border-neutral-800 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_30px_rgba(0,0,0,0.8)]"
                      : "bg-gradient-to-b from-neutral-800 to-black border-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.18)]"
                  }`}
                >
                  <Triangle className="w-6 h-6 fill-current" />
                </div>

                <div className="space-y-2.5 max-w-xl">
                  <h2 className="text-3xl font-semibold tracking-tight">
                    Analyze your PDFs with precision.
                  </h2>
                  <p className={`text-base leading-relaxed ${isDark ? "text-neutral-400" : "text-neutral-600"}`}>
                    Upload any PDF document to index vectors in Pinecone and extract instant, grounded answers.
                  </p>
                </div>

                {/* VERCEL-STYLE ACTION CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full max-w-2xl pt-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-4 rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 cursor-pointer group ${
                      isDark
                        ? "bg-[#0a0a0a] border-neutral-800 hover:border-neutral-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "bg-white border-[#eaeaea] hover:border-black shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-md"
                    }`}
                  >
                    <Upload className={`w-4 h-4 mb-3 transition-transform group-hover:scale-110 ${isDark ? "text-white" : "text-black"}`} />
                    <h3 className="font-semibold text-base mb-1">Upload PDF</h3>
                    <p className="text-sm text-neutral-500">Index document for Q&amp;A</p>
                  </button>

                  <button
                    onClick={() => {
                      setInputQuery("Summarize the key findings and main insights in this document.");
                      textareaRef.current?.focus();
                    }}
                    className={`p-4 rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 cursor-pointer group ${
                      isDark
                        ? "bg-[#0a0a0a] border-neutral-800 hover:border-neutral-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "bg-white border-[#eaeaea] hover:border-black shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-md"
                    }`}
                  >
                    <Sparkles className={`w-4 h-4 mb-3 transition-transform group-hover:scale-110 ${isDark ? "text-white" : "text-black"}`} />
                    <h3 className="font-semibold text-base mb-1">Summarize</h3>
                    <p className="text-sm text-neutral-500">Get executive summary</p>
                  </button>

                  <button
                    onClick={() => {
                      setInputQuery("List all important numbers, statistics, and dates mentioned in the text.");
                      textareaRef.current?.focus();
                    }}
                    className={`p-4 rounded-xl border text-left transition-all duration-150 hover:-translate-y-0.5 cursor-pointer group ${
                      isDark
                        ? "bg-[#0a0a0a] border-neutral-800 hover:border-neutral-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                        : "bg-white border-[#eaeaea] hover:border-black shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-md"
                    }`}
                  >
                    <Database className={`w-4 h-4 mb-3 transition-transform group-hover:scale-110 ${isDark ? "text-white" : "text-black"}`} />
                    <h3 className="font-semibold text-base mb-1">Extract Data</h3>
                    <p className="text-sm text-neutral-500">Find key metrics &amp; dates</p>
                  </button>
                </div>
              </div>
            ) : (
              /* ACTIVE MESSAGES LIST */
              <div className="space-y-6 pb-28">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col animate-scale-in ${msg.sender === "user" ? "items-end" : "items-start"}`}
                  >
                    <div className="flex items-center gap-2 mb-1.5 px-1">
                      {msg.sender === "ai" ? (
                        <>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center ${
                              isDark ? "bg-white text-black" : "bg-gradient-to-b from-neutral-800 to-black text-white"
                            }`}
                          >
                            <Triangle className="w-2.5 h-2.5 fill-current" />
                          </div>
                          <span className="font-medium text-sm">Nexentia AI</span>
                        </>
                      ) : (
                        <>
                          <span className={`font-medium text-sm ${isDark ? "text-neutral-400" : "text-neutral-600"}`}>
                            You
                          </span>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                              isDark ? "bg-neutral-900 border-neutral-800 text-neutral-300" : "bg-neutral-100 border-[#eaeaea] text-neutral-700"
                            }`}
                          >
                            <User className="w-3 h-3" />
                          </div>
                        </>
                      )}
                      <span className={`text-xs font-mono ${isDark ? "text-neutral-600" : "text-neutral-400"}`}>
                        {msg.timestamp}
                      </span>
                    </div>

                    {/* Message Bubble */}
                    <div
                      className={`relative group max-w-2xl rounded-xl p-4 transition-all ${
                        msg.sender === "user"
                          ? isDark
                            ? "bg-[#141414] border border-neutral-800 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                            : "bg-gradient-to-b from-neutral-800 to-black text-white border border-black shadow-[0_2px_8px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.16)]"
                          : msg.error
                          ? isDark
                            ? "bg-red-950/30 border border-red-900/50 text-red-200"
                            : "bg-red-50 border border-red-200 text-red-800"
                          : isDark
                          ? "bg-[#0a0a0a] border border-neutral-800 text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                          : "bg-white border border-[#eaeaea] text-neutral-900 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
                      }`}
                    >
                      <div className="prose">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                      </div>

                      {/* PDF Context tag */}
                      {msg.pdfName && (
                        <div
                          className={`mt-3 pt-2.5 border-t flex items-center justify-between text-xs font-mono ${
                            isDark ? "border-neutral-800 text-neutral-400" : "border-[#eaeaea] text-neutral-600"
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            {msg.pdfName}
                          </span>
                          {msg.pdfContextUrl && (
                            <a
                              href={msg.pdfContextUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline flex items-center gap-1 text-xs"
                            >
                              View PDF <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}

                      {/* Action toolbar for AI messages */}
                      {msg.sender === "ai" && (
                        <div
                          className={`mt-3 flex items-center justify-end gap-2 pt-2 border-t opacity-75 group-hover:opacity-100 transition-opacity ${
                            isDark ? "border-neutral-800/80" : "border-[#eaeaea]"
                          }`}
                        >
                          <button
                            onClick={() => copyToClipboard(msg.text, msg.id)}
                            className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                              isDark
                                ? "hover:bg-neutral-900 text-neutral-400 hover:text-white"
                                : "hover:bg-neutral-100 text-neutral-500 hover:text-black"
                            }`}
                            title="Copy message"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-xs text-emerald-500">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span className="text-xs">Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* IS ASKING / LOADING INDICATOR */}
                {isAsking && (
                  <div className="flex flex-col items-start space-y-1.5">
                    <div className="flex items-center gap-2 px-1">
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center animate-pulse ${
                          isDark ? "bg-white text-black" : "bg-gradient-to-b from-neutral-800 to-black text-white"
                        }`}
                      >
                        <Triangle className="w-2.5 h-2.5 fill-current" />
                      </div>
                      <span className="font-medium text-sm">Nexentia AI</span>
                    </div>
                    <div
                      className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                        isDark
                          ? "bg-[#0a0a0a] border-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                          : "bg-white border-[#eaeaea] shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
                      }`}
                    >
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className={`text-sm font-mono ${isDark ? "text-neutral-400" : "text-neutral-600"}`}>
                        Searching Pinecone vectors &amp; generating response...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* INPUT FORM CONTAINER (Fixed at bottom) */}
        <div
          className={`absolute bottom-0 left-0 right-0 p-4 flex justify-center z-20 ${
            isDark
              ? "bg-gradient-to-t from-black via-black/95 to-transparent"
              : "bg-gradient-to-t from-white via-white/95 to-transparent"
          }`}
        >
          <div className="w-full max-w-3xl">
            <form
              onSubmit={handleSendQuestion}
              className={`relative flex items-end gap-2 p-2 rounded-xl border transition-all ${
                isDark
                  ? "bg-[#0a0a0a] border-neutral-800 focus-within:border-neutral-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_32px_rgba(0,0,0,0.8)]"
                  : "bg-white border-[#eaeaea] focus-within:border-black shadow-[0_4px_20px_rgba(0,0,0,0.08)]"
              }`}
            >
              {/* Upload button inside input bar */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className={`h-9 w-9 flex items-center justify-center rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isDark
                    ? "text-neutral-400 hover:text-white hover:bg-neutral-900"
                    : "text-neutral-500 hover:text-black hover:bg-neutral-100"
                }`}
                title="Upload PDF to Cloudinary"
              >
                <Upload className="w-4 h-4" />
              </button>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={inputQuery}
                onChange={handleTextareaChange}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendQuestion();
                  }
                }}
                placeholder={
                  activePdfName
                    ? `Ask a question about ${activePdfName}...`
                    : "Upload a PDF or ask a question..."
                }
                rows={1}
                className={`flex-1 bg-transparent resize-none outline-none text-base px-1 py-2 max-h-48 ${
                  isDark ? "text-white placeholder:text-neutral-500" : "text-black placeholder:text-neutral-400"
                }`}
              />

              {/* Send Button (Vercel Primary Shiny Black / White) */}
              <button
                type="submit"
                disabled={!inputQuery.trim() || isAsking}
                className={`h-9 w-9 flex items-center justify-center rounded-lg transition-all duration-150 active:scale-95 disabled:opacity-30 cursor-pointer shrink-0 ${btnPrimary}`}
                title="Send Question"
              >
                {isAsking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4 stroke-[2.25]" />}
              </button>
            </form>

            <div className="flex items-center justify-between mt-2 px-2 text-xs font-mono text-neutral-500">
              <span className="flex items-center gap-1.5">
                <Cloud className="w-3 h-3" /> Cloudinary: {cloudName}
              </span>
              <span>Enter to send · Shift+Enter for new line</span>
            </div>
          </div>
        </div>
      </div>

      {/* SETTINGS MODAL */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`w-full max-w-md rounded-xl p-6 border shadow-2xl space-y-5 animate-scale-in ${
              isDark
                ? "bg-[#0a0a0a] border-neutral-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "bg-white border-[#eaeaea]"
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-3.5 ${isDark ? "border-neutral-800" : "border-[#eaeaea]"}`}>
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                <h3 className="font-semibold text-base tracking-tight">Backend &amp; Cloud Settings</h3>
              </div>
              <button
                onClick={() => setSettingsOpen(false)}
                className={`p-1 rounded-md transition-colors cursor-pointer ${
                  isDark ? "hover:bg-neutral-900 text-neutral-400 hover:text-white" : "hover:bg-neutral-100 text-neutral-500 hover:text-black"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div className="space-y-1.5">
                <label className="font-medium block">Flask RAG Backend URL</label>
                <input
                  type="text"
                  value={backendUrl}
                  onChange={(e) => setBackendUrl(e.target.value)}
                  placeholder="https://ques-api-s0eg.onrender.com"
                  className={`w-full px-3 py-2 rounded-md border outline-none font-mono transition-colors ${
                    isDark
                      ? "bg-black border-neutral-800 focus:border-white text-white"
                      : "bg-[#fafafa] border-[#eaeaea] focus:border-black text-black"
                  }`}
                />
                <p className="text-xs text-neutral-500">Endpoints: /pdf, /question, /reset, /health</p>
              </div>

              <div className="space-y-1.5">
                <label className="font-medium block">Cloudinary Cloud Name</label>
                <input
                  type="text"
                  value={cloudName}
                  onChange={(e) => setCloudName(e.target.value)}
                  placeholder="drxliiejo"
                  className={`w-full px-3 py-2 rounded-md border outline-none font-mono transition-colors ${
                    isDark
                      ? "bg-black border-neutral-800 focus:border-white text-white"
                      : "bg-[#fafafa] border-[#eaeaea] focus:border-black text-black"
                  }`}
                />
                <p className="text-xs text-neutral-500">
                  Target: api.cloudinary.com/v1_1/{cloudName}/auto/upload
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="font-medium block">Upload Preset (Unsigned)</label>
                <input
                  type="text"
                  value={uploadPreset}
                  onChange={(e) => setUploadPreset(e.target.value)}
                  placeholder="ml_default"
                  className={`w-full px-3 py-2 rounded-md border outline-none font-mono transition-colors ${
                    isDark
                      ? "bg-black border-neutral-800 focus:border-white text-white"
                      : "bg-[#fafafa] border-[#eaeaea] focus:border-black text-black"
                  }`}
                />
                <p className="text-xs text-neutral-500">Default is ml_default</p>
              </div>
            </div>

            <div className={`flex items-center justify-end gap-2.5 pt-3.5 border-t ${isDark ? "border-neutral-800" : "border-[#eaeaea]"}`}>
              <button
                onClick={() => setSettingsOpen(false)}
                className={`h-9 px-3.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${btnSecondary}`}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSettings}
                className={`h-9 px-3.5 rounded-md text-sm font-medium transition-all active:scale-[0.98] cursor-pointer ${btnPrimary}`}
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
