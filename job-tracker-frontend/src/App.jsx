import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Eye,
  EyeOff,
  BriefcaseBusiness,
  CheckCircle2,
  LayoutDashboard,
  ClipboardList,
  Plus,
  Search,
  Globe2,
  MapPin,
  CalendarDays,
  ExternalLink,
  Trash2,
  Building2,
  XCircle,
  Bookmark,
  Filter,
  RefreshCw,
  Menu,
  X,
  Bell,
  LogOut,
  Trophy,
  Zap,
  BarChart3,
  Clock,
  Lightbulb,
  ArrowRight,
  UserRound,
  Mail,
  Lock,
  Banknote,
  Code2,
  CalendarClock,
  BellRing,
  Link2,
  Unlink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import "./App.css";

const API_URL = "http://localhost:8000";

const STATUSES = ["Wishlist", "Saved", "Applied", "Interview", "Selected", "Rejected"];

const REMINDER_OPTIONS = [
  { value: 10, label: "10 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
];

const DURATION_OPTIONS = [
  { value: 30, label: "30 minutes" },
  { value: 45, label: "45 minutes" },
  { value: 60, label: "1 hour" },
  { value: 90, label: "1.5 hours" },
];

function formatTime12h(value) {
  if (!value) return "";
  const [hStr, mStr] = value.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return value;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatCountdown(minutesUntil) {
  if (minutesUntil <= 0) return "Starting now";
  if (minutesUntil < 60) return `In ${minutesUntil}m`;
  const hours = Math.floor(minutesUntil / 60);
  const mins = minutesUntil % 60;
  if (hours < 24) return mins > 0 ? `In ${hours}h ${mins}m` : `In ${hours}h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

function formatReminderLabel(minutes) {
  const match = REMINDER_OPTIONS.find((opt) => opt.value === Number(minutes));
  if (match) return match.label;
  return `${minutes} min before`;
}

function formatShortDate(value) {
  if (!value) return "—";
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function MiniSparkline({ color = "#10b981", points = "0,18 14,15 28,17 42,10 56,12 72,4" }) {
  return (
    <svg width="72" height="22" viewBox="0 0 72 22" fill="none" aria-hidden="true">
      <polyline
        points={points}
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Smooth SVG Area + Line Chart from real jobs grouped by last 6 months */
function ApplicationsChart({ jobs }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const series = useMemo(() => {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleDateString("en-US", { month: "short" }),
        count: 0,
      });
    }

    jobs.forEach((job) => {
      const raw = job.applied_date || "";
      const key = raw.slice(0, 7);
      const match = months.find((m) => m.key === key);
      if (match) match.count += 1;
    });

    return months;
  }, [jobs]);

  const width = 420;
  const height = 175;
  const padL = 28;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(4, ...series.map((s) => s.count));
  const yStep = Math.ceil(maxVal / 4);
  const yMax = yStep * 4;

  const pts = series.map((item, i) => ({
    ...item,
    x: padL + (i / Math.max(series.length - 1, 1)) * innerW,
    y: padT + innerH - (item.count / yMax) * innerH,
  }));

  const buildPath = () => {
    if (pts.length === 0) return "";
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev.x + curr.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    return d;
  };

  const linePath = buildPath();
  const areaPath =
    pts.length > 0
      ? `${linePath} L ${pts[pts.length - 1].x} ${padT + innerH} L ${pts[0].x} ${padT + innerH} Z`
      : "";

  const activePoint = hoveredIdx !== null ? pts[hoveredIdx] : pts[pts.length - 1];

  return (
    <div className="chart-wrap">
      {activePoint && (
        <div className="chart-tooltip">
          {activePoint.label}: {activePoint.count}{" "}
          {activePoint.count === 1 ? "Application" : "Applications"}
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} className="stats-chart-svg">
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="strokeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#9333ea" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((step) => {
          const val = yStep * step;
          const y = padT + innerH - (val / yMax) * innerH;
          return (
            <g key={step}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#ece9f7"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10.5"
                fill="#8e8bad"
                fontWeight="500"
              >
                {val}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#areaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#strokeGrad)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {pts.map((pt, idx) => (
          <g
            key={pt.key}
            className="chart-point-group"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={hoveredIdx === idx ? 6 : 4.5}
              fill="#6d28d9"
              stroke="#ffffff"
              strokeWidth="2.5"
              className="chart-dot"
            />
            <text
              x={pt.x}
              y={height - 8}
              textAnchor="middle"
              fontSize="11"
              fill={hoveredIdx === idx ? "#4f46e5" : "#6e6c91"}
              fontWeight={hoveredIdx === idx ? "700" : "500"}
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

async function readApiResponse(response) {
  const responseText = await response.text();
  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error(
      `Invalid server response (HTTP ${response.status}). Please check the backend.`
    );
  }

  if (!response.ok) {
    const errorMessage =
      data.message ||
      data.detail ||
      data.error ||
      (typeof data === "object"
        ? Object.values(data).flat().join(" ")
        : "");

    throw new Error(
      errorMessage || `Request failed (HTTP ${response.status})`
    );
  }

  return data;
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // Authentication
  const [authMode, setAuthMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Add Job
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [location, setLocation] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [status, setStatus] = useState("Applied");
  const [appliedDate, setAppliedDate] = useState("");

  // My Jobs
  const [jobs, setJobs] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedJob, setSelectedJob] = useState(null);

  // Messages
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // External Jobs (Explore Jobs)
  const [externalJobs, setExternalJobs] = useState([]);
  const [externalSearch, setExternalSearch] = useState("python developer");
  const [externalSkills, setExternalSkills] = useState("");
  const [externalLocation, setExternalLocation] = useState("");
  const [externalPage, setExternalPage] = useState(1);
  const [externalTotalCount, setExternalTotalCount] = useState(0);
  const [externalLoading, setExternalLoading] = useState(false);
  const [externalError, setExternalError] = useState("");
  const [savingExternalId, setSavingExternalId] = useState(null);

  // Google Calendar & Interviews
  const [googleStatus, setGoogleStatus] = useState({
    configured: false,
    connected: false,
    email: "",
  });
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [interviews, setInterviews] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [interviewJobId, setInterviewJobId] = useState("");
  const [interviewCompany, setInterviewCompany] = useState("");
  const [interviewTitle, setInterviewTitle] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [interviewTime, setInterviewTime] = useState("10:00");
  const [interviewDuration, setInterviewDuration] = useState(60);
  const [interviewReminder, setInterviewReminder] = useState(30);
  const [interviewDetails, setInterviewDetails] = useState("");
  const [syncToGoogle, setSyncToGoogle] = useState(true);
  const [interviewSaving, setInterviewSaving] = useState(false);
  const [syncingInterviewId, setSyncingInterviewId] = useState(null);

  // UI
  const [activeSection, setActiveSection] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [addLoading, setAddLoading] = useState(false);

  // Fetch authenticated user's jobs
  const fetchJobs = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/jobs/`, {
        credentials: "include",
      });

      const data = await readApiResponse(response);
      setJobs(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error("Fetch jobs error:", err);
      setError(err.message || "Unable to fetch jobs");
    }
  }, []);

  const fetchGoogleStatus = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/calendar/google/status/`, {
        credentials: "include",
      });
      const data = await readApiResponse(response);
      setGoogleStatus(data);
    } catch (err) {
      console.error("Google status error:", err);
    }
  }, []);

  const fetchInterviews = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/calendar/interviews/`, {
        credentials: "include",
      });
      const data = await readApiResponse(response);
      setInterviews(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch interviews error:", err);
    }
  }, []);

  const fetchReminders = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/calendar/reminders/`, {
        credentials: "include",
      });
      const data = await readApiResponse(response);
      setReminders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch reminders error:", err);
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    await Promise.all([
      fetchJobs(),
      fetchGoogleStatus(),
      fetchInterviews(),
      fetchReminders(),
    ]);
  }, [fetchJobs, fetchGoogleStatus, fetchInterviews, fetchReminders]);

  // Restore session on mount & handle Google OAuth redirect feedback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const calendarResult = params.get("calendar");
    const calendarReason = params.get("reason");

    const restoreSession = async () => {
      try {
        const response = await fetch(`${API_URL}/me/`, {
          credentials: "include",
        });
        if (!response.ok) return;
        const data = await readApiResponse(response);
        if (data.username) {
          setUsername(data.username);
          setIsLoggedIn(true);
          await loadWorkspaceData();

          if (calendarResult === "connected") {
            setMessage("Google Calendar connected successfully!");
            setActiveSection("calendar");
            setTimeout(() => {
              document.getElementById("calendar")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }, 250);
          } else if (calendarResult === "error") {
            setError(
              calendarReason || "Unable to connect Google Calendar. Please try again."
            );
            setActiveSection("calendar");
            setTimeout(() => {
              document.getElementById("calendar")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }, 250);
          }
        }
      } catch {
        // Not logged in; stay on login screen
      } finally {
        if (calendarResult) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    };

    restoreSession();
  }, [loadWorkspaceData]);

  // Navigation
  const navigateTo = (section, nextFilter) => {
    if (nextFilter) {
      setStatusFilter(nextFilter);
    }
    setActiveSection(section);
    setSidebarOpen(false);

    document.getElementById(section)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/logout/`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // Clear local UI state even if request fails
    }
    setIsLoggedIn(false);
    setPassword("");
    setConfirmPassword("");
    setJobs([]);
    setInterviews([]);
    setReminders([]);
    setGoogleStatus({ configured: false, connected: false, email: "" });
    setSelectedJob(null);
    setMessage("");
    setError("");
    setAuthMode("login");
  };

  const switchAuthMode = (mode) => {
    setAuthMode(mode);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setMessage("");
    setError("");
  };

  // Register
  const handleRegister = async (event) => {
    event.preventDefault();
    if (authLoading) return;

    setMessage("");
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setAuthLoading(true);

    try {
      const response = await fetch(`${API_URL}/register/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          password,
        }),
      });

      await readApiResponse(response);

      setMessage("Account created successfully! Please sign in.");
      setPassword("");
      setConfirmPassword("");
      setAuthMode("login");
      setShowPassword(false);
      setShowConfirmPassword(false);
    } catch (err) {
      console.error("Registration error:", err);
      setError(err.message || "Unable to create your account");
    } finally {
      setAuthLoading(false);
    }
  };

  // Login
  const handleLogin = async (event) => {
    event.preventDefault();
    if (authLoading) return;

    setAuthLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = await readApiResponse(response);

      setUsername(data.username || username.trim());
      setIsLoggedIn(true);
      setPassword("");
      setError("");
      setMessage("");

      await loadWorkspaceData();
    } catch (err) {
      console.error("Login error:", err);
      setError(err.message || "Unable to log in");
    } finally {
      setAuthLoading(false);
    }
  };

  // Clear Add Job Form
  const resetJobForm = () => {
    setCompany("");
    setJobTitle("");
    setLocation("");
    setJobUrl("");
    setStatus("Applied");
    setAppliedDate("");
  };

  // Add manual job
  const handleAddJob = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setAddLoading(true);

    try {
      const response = await fetch(`${API_URL}/jobs/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          company,
          job_title: jobTitle,
          location,
          job_url: jobUrl,
          status,
          applied_date: appliedDate,
        }),
      });

      await readApiResponse(response);
      setMessage("Job application saved successfully!");
      resetJobForm();
      await loadWorkspaceData();
    } catch (err) {
      console.error("Add job error:", err);
      setError(err.message || "Unable to add job");
    } finally {
      setAddLoading(false);
    }
  };

  // Update job status
  const handleUpdateStatus = async (id, newStatus) => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/jobs/${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: newStatus }),
      });

      await readApiResponse(response);
      setMessage("Application status updated!");
      if (selectedJob && selectedJob.id === id) {
        setSelectedJob({ ...selectedJob, status: newStatus });
      }
      await loadWorkspaceData();
    } catch (err) {
      console.error("Update status error:", err);
      setError(err.message || "Unable to update status");
    }
  };

  // Delete job
  const handleDeleteJob = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this job?"
    );
    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/jobs/${id}/`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        await readApiResponse(response);
      }

      if (selectedJob && selectedJob.id === id) {
        setSelectedJob(null);
      }
      setMessage("Job deleted successfully!");
      await loadWorkspaceData();
    } catch (err) {
      console.error("Delete job error:", err);
      setError(err.message || "Unable to delete job");
    }
  };

  // Search external jobs through Adzuna (title, skills, location, pagination)
  const fetchExternalJobs = async (pageToLoad = 1) => {
    const queryTitle = externalSearch.trim();
    const querySkills = externalSkills.trim();
    const queryLocation = externalLocation.trim();
    if (!queryTitle && !querySkills) return;

    setExternalLoading(true);
    setExternalError("");

    const params = new URLSearchParams();
    if (queryTitle) params.set("search", queryTitle);
    if (querySkills) params.set("skills", querySkills);
    if (queryLocation) params.set("location", queryLocation);
    params.set("page", String(pageToLoad));

    try {
      const response = await fetch(
        `${API_URL}/jobs/external/?${params.toString()}`,
        { credentials: "include" }
      );

      const data = await readApiResponse(response);
      const results = Array.isArray(data) ? data : data.results || [];

      setExternalJobs(results);
      setExternalPage(data.page || pageToLoad);
      setExternalTotalCount(data.count || results.length);
      if (results.length === 0) {
        setExternalError("No jobs found for this search. Try different keywords or location.");
      }
    } catch (err) {
      console.error("External jobs error:", err);
      setExternalJobs([]);
      setExternalError(err.message || "Unable to fetch external jobs");
    } finally {
      setExternalLoading(false);
    }
  };

  // Save an external job into Job Tracker with default status "Wishlist"
  const handleSaveExternalJob = async (job, cardKey) => {
    setError("");
    setMessage("");
    setSavingExternalId(cardKey);

    const today = new Date().toISOString().split("T")[0];
    const savedJob = {
      company: (job.company?.display_name || "Unknown Company").slice(0, 100),
      job_title: (job.title || "Unknown Job").slice(0, 100),
      location: (job.location?.display_name || "Remote / India").slice(0, 100),
      job_url: job.redirect_url || "",
      status: "Wishlist",
      applied_date: today,
      salary:
        job.salary_display && job.salary_display !== "Not disclosed"
          ? job.salary_display.slice(0, 100)
          : "",
      notes: job.description ? job.description.slice(0, 500) : "",
    };

    try {
      const response = await fetch(`${API_URL}/jobs/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(savedJob),
      });

      await readApiResponse(response);
      setMessage("Job saved to your tracker with status Wishlist!");
      await fetchJobs();
    } catch (err) {
      console.error("Save external job error:", err);
      setError(err.message || "Unable to save job");
    } finally {
      setSavingExternalId(null);
    }
  };

  // Google Calendar OAuth connect / disconnect
  const handleConnectGoogle = async () => {
    setError("");
    setMessage("");
    setGoogleConnecting(true);

    try {
      const response = await fetch(`${API_URL}/calendar/google/connect/`, {
        credentials: "include",
      });
      const data = await readApiResponse(response);
      if (data.auth_url) {
        window.location.href = data.auth_url;
      } else {
        throw new Error("Google authorization URL was not returned.");
      }
    } catch (err) {
      console.error("Google connect error:", err);
      setError(err.message || "Unable to start Google Calendar connection.");
      setGoogleConnecting(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    const confirmed = window.confirm(
      "Disconnect Google Calendar from JobTracker Pro?"
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/calendar/google/disconnect/`, {
        method: "POST",
        credentials: "include",
      });
      await readApiResponse(response);
      setMessage("Google Calendar disconnected.");
      await fetchGoogleStatus();
    } catch (err) {
      setError(err.message || "Unable to disconnect Google Calendar.");
    }
  };

  const handleSelectJobForInterview = (jobIdValue) => {
    setInterviewJobId(jobIdValue);
    if (!jobIdValue) return;
    const match = jobs.find((j) => String(j.id) === String(jobIdValue));
    if (match) {
      setInterviewCompany(match.company || "");
      setInterviewTitle(match.job_title || "");
    }
  };

  const openCalendarForJob = (job) => {
    setInterviewJobId(String(job.id));
    setInterviewCompany(job.company || "");
    setInterviewTitle(job.job_title || "");
    setSelectedJob(null);
    navigateTo("calendar");
  };

  const handleCreateInterview = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setInterviewSaving(true);

    try {
      const response = await fetch(`${API_URL}/calendar/interviews/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          job: interviewJobId ? Number(interviewJobId) : null,
          company: interviewCompany.trim(),
          job_title: interviewTitle.trim(),
          interview_date: interviewDate,
          interview_time: interviewTime,
          duration_minutes: Number(interviewDuration),
          reminder_minutes: Number(interviewReminder),
          details: interviewDetails.trim(),
          sync_to_google: syncToGoogle && googleStatus.connected,
        }),
      });

      const data = await readApiResponse(response);

      if (data.sync_error) {
        setMessage("Interview saved locally, but Google Calendar sync failed.");
        setError(data.sync_error);
      } else if (data.synced_to_google) {
        setMessage("Interview scheduled and added to your Google Calendar!");
      } else {
        setMessage("Interview scheduled in Upcoming Interviews!");
      }

      setInterviewJobId("");
      setInterviewCompany("");
      setInterviewTitle("");
      setInterviewDate("");
      setInterviewTime("10:00");
      setInterviewDuration(60);
      setInterviewReminder(30);
      setInterviewDetails("");

      await Promise.all([fetchInterviews(), fetchReminders()]);
    } catch (err) {
      console.error("Schedule interview error:", err);
      setError(err.message || "Unable to schedule interview.");
    } finally {
      setInterviewSaving(false);
    }
  };

  const handleSyncInterview = async (id) => {
    setError("");
    setMessage("");
    setSyncingInterviewId(id);

    try {
      const response = await fetch(`${API_URL}/calendar/interviews/${id}/sync/`, {
        method: "POST",
        credentials: "include",
      });
      await readApiResponse(response);
      setMessage("Interview synced to Google Calendar!");
      await fetchInterviews();
    } catch (err) {
      setError(err.message || "Unable to sync interview to Google Calendar.");
    } finally {
      setSyncingInterviewId(null);
    }
  };

  const handleDeleteInterview = async (id) => {
    const confirmed = window.confirm(
      "Delete this interview schedule? If synced, it will also be removed from Google Calendar."
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/calendar/interviews/${id}/`, {
        method: "DELETE",
        credentials: "include",
      });
      await readApiResponse(response);
      setMessage("Interview removed.");
      await Promise.all([fetchInterviews(), fetchReminders()]);
    } catch (err) {
      setError(err.message || "Unable to delete interview.");
    }
  };

  // Filter jobs
  const filteredJobs = jobs.filter((job) => {
    const companyName = (job.company || "").toLowerCase();
    const title = (job.job_title || "").toLowerCase();
    const jobLocation = (job.location || "").toLowerCase();
    const query = search.toLowerCase();

    const matchesSearch =
      companyName.includes(query) ||
      title.includes(query) ||
      jobLocation.includes(query);

    const matchesStatus =
      statusFilter === "All" || job.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Recent 4 jobs sorted by date
  const recentJobs = [...jobs]
    .sort((a, b) => (b.applied_date || "").localeCompare(a.applied_date || ""))
    .slice(0, 4);

  // Dashboard counts
  const wishlistCount = jobs.filter((job) => job.status === "Wishlist").length;
  const savedCount = jobs.filter((job) => job.status === "Saved").length;
  const appliedCount = jobs.filter((job) => job.status === "Applied").length;
  const interviewCount = jobs.filter((job) => job.status === "Interview").length;
  const selectedCount = jobs.filter((job) => job.status === "Selected").length;
  const rejectedCount = jobs.filter((job) => job.status === "Rejected").length;
  const totalCount = jobs.length;

  const savedJobUrls = useMemo(
    () => new Set(jobs.map((job) => job.job_url).filter(Boolean)),
    [jobs]
  );

  const statusCounts = {
    All: totalCount,
    Wishlist: wishlistCount,
    Saved: savedCount,
    Applied: appliedCount,
    Interview: interviewCount,
    Selected: selectedCount,
    Rejected: rejectedCount,
  };

  const statusClass = (value) =>
    `status-badge status-${(value || "saved")
      .toLowerCase()
      .replace(/\s+/g, "-")}`;

  // ==================== AUTH SCREEN ====================
  if (!isLoggedIn) {
    const isRegister = authMode === "register";

    return (
      <div
        className={`auth-page ${isRegister ? "auth-register-mode" : "auth-login-mode"
          }`}
      >
        <section className="auth-visual">
          <div className="auth-brand">
            <span className="brand-badge">
              <BriefcaseBusiness size={20} />
            </span>
            <span>
              JobTracker
              <span className={`pro-tag ${isRegister ? "pro-tag-dark" : ""}`}>
                Pro
              </span>
            </span>
          </div>

          <div className="auth-hero-grid">
            <div className="auth-hero-copy">
              {isRegister ? (
                <>
                  <h1>
                    Start Your
                    <span>Career Journey.</span>
                  </h1>
                  <p>
                    Organize applications, track interview stages, and keep
                    every opportunity in one clean dashboard.
                  </p>
                  <div className="auth-checklist-pills">
                    <div className="checklist-pill">
                      <CheckCircle2 size={17} />
                      Dream Big
                    </div>
                    <div className="checklist-pill">
                      <CheckCircle2 size={17} />
                      Apply Smart
                    </div>
                    <div className="checklist-pill">
                      <CheckCircle2 size={17} />
                      Achieve More
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h1>
                    Track Your
                    <span>Dream Job Journey</span>
                  </h1>
                  <p>
                    Organize, track, and manage your job applications in one
                    powerful place. Get closer to your career goals!
                  </p>
                </>
              )}
            </div>

            <div className="auth-hero-illustration" aria-hidden="true">
              {/* Crisp bespoke SVG workspace graphic */}
              <svg width="260" height="220" viewBox="0 0 260 220" fill="none">
                <defs>
                  <linearGradient id="screenGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#9333ea" />
                  </linearGradient>
                  <linearGradient id="baseGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor={isRegister ? "#c4b5fd" : "#312e81"} />
                    <stop offset="100%" stopColor={isRegister ? "#a78bfa" : "#5b21b6"} />
                  </linearGradient>
                </defs>
                <ellipse
                  cx="130"
                  cy="192"
                  rx="98"
                  ry="16"
                  fill={isRegister ? "#7c3aed" : "#a855f7"}
                  opacity="0.18"
                />
                {/* Floating checklist card */}
                <rect x="26" y="22" width="76" height="58" rx="12" fill="#ffffff" />
                <circle cx="44" cy="40" r="6" fill="#10b981" />
                <rect x="56" y="37" width="34" height="6" rx="3" fill="#e2e8f0" />
                <circle cx="44" cy="58" r="6" fill="#8b5cf6" />
                <rect x="56" y="55" width="28" height="6" rx="3" fill="#e2e8f0" />
                {/* Laptop body */}
                <rect x="64" y="66" width="144" height="96" rx="14" fill="url(#screenGrad)" />
                <rect x="74" y="76" width="124" height="76" rx="8" fill="#15123d" />
                <rect x="86" y="92" width="60" height="8" rx="4" fill="#a78bfa" />
                <rect x="86" y="108" width="96" height="6" rx="3" fill="#4f46e5" opacity="0.65" />
                <rect x="86" y="122" width="76" height="6" rx="3" fill="#4f46e5" opacity="0.45" />
                <rect x="86" y="135" width="44" height="10" rx="5" fill="#10b981" />
                {/* Magnifying badge */}
                <circle cx="192" cy="108" r="24" fill="#ffffff" opacity="0.96" />
                <circle cx="190" cy="106" r="10" stroke="#7c3aed" strokeWidth="4" />
                <line x1="197" y1="113" x2="205" y2="121" stroke="#7c3aed" strokeWidth="4" strokeLinecap="round" />
                {/* Keyboard base */}
                <path d="M46 164 H226 L212 184 H60 Z" fill="url(#baseGrad)" />
                <rect x="116" y="170" width="40" height="5" rx="2.5" fill="#ffffff" opacity="0.35" />
                {/* Floating trophy chip */}
                <rect x="176" y="20" width="54" height="44" rx="12" fill="#fde68a" />
                <path
                  d="M196 34 H210 V42 C210 46 207 49 203 49 C199 49 196 46 196 42 Z"
                  fill="#d97706"
                />
                <rect x="200" y="49" width="6" height="5" fill="#b45309" />
                <rect x="195" y="54" width="16" height="3" rx="1.5" fill="#b45309" />
              </svg>
            </div>
          </div>

          <div className="auth-features-row">
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Zap size={17} />
              </span>
              <span>Track Applications</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <BarChart3 size={17} />
              </span>
              <span>View Statistics</span>
            </div>
            <div className="auth-feature-item">
              <span className="auth-feature-icon">
                <Trophy size={17} />
              </span>
              <span>Achieve Your Goals</span>
            </div>
          </div>

          <svg
            className="auth-wave-bg"
            viewBox="0 0 800 240"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 150 C200 70, 380 230, 620 120 C710 80, 760 110, 800 95 L800 240 L0 240 Z"
              fill={isRegister ? "#8b5cf6" : "#7c3aed"}
              opacity={isRegister ? "0.1" : "0.24"}
            />
            <path
              d="M0 190 C240 120, 460 250, 800 155 L800 240 L0 240 Z"
              fill={isRegister ? "#6366f1" : "#4f46e5"}
              opacity={isRegister ? "0.1" : "0.22"}
            />
          </svg>
        </section>

        <main className="auth-form-col">
          <div className="auth-card">
            <div className="auth-card-header">
              <span className="brand-badge brand-badge-lg">
                <BriefcaseBusiness size={23} />
              </span>
              <h2>{isRegister ? "Create Account" : "Welcome Back!"}</h2>
              <p>
                {isRegister
                  ? "Start your journey with JobTracker Pro"
                  : "Sign in to your account"}
              </p>
            </div>

            <div className="auth-tabs">
              <button
                type="button"
                className={!isRegister ? "active" : ""}
                onClick={() => switchAuthMode("login")}
              >
                Sign In
              </button>
              <button
                type="button"
                className={isRegister ? "active" : ""}
                onClick={() => switchAuthMode("register")}
              >
                Create Account
              </button>
            </div>

            <form
              key={authMode}
              className="auth-form"
              onSubmit={isRegister ? handleRegister : handleLogin}
            >
              <div className="auth-field">
                <label htmlFor="auth-username">Username</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <UserRound size={17} />
                  </span>
                  <input
                    id="auth-username"
                    type="text"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="Enter your username"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-email">
                    Email Address <span>(optional)</span>
                  </label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon">
                      <Mail size={17} />
                    </span>
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon">
                    <Lock size={17} />
                  </span>
                  <input
                    id="auth-password"
                    className="has-toggle"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {isRegister && (
                <div className="auth-field">
                  <label htmlFor="auth-confirm">Confirm Password</label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon">
                      <Lock size={17} />
                    </span>
                    <input
                      id="auth-confirm"
                      className="has-toggle"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Re-enter your password"
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle-button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {isRegister && (
                <p className="password-hint">
                  Use at least 8 characters for your password.
                </p>
              )}

              <button
                type="submit"
                className="auth-submit-button"
                disabled={authLoading}
              >
                {authLoading
                  ? isRegister
                    ? "Creating account..."
                    : "Signing in..."
                  : isRegister
                    ? "Sign Up"
                    : "Sign In"}
                {!authLoading && <ArrowRight size={17} />}
              </button>
            </form>

            {message && <p className="success-message">{message}</p>}
            {error && <p className="error-message">{error}</p>}

            <p className="auth-switch-text">
              {isRegister
                ? "Already have an account?"
                : "Don't have an account?"}{" "}
              <button
                type="button"
                onClick={() =>
                  switchAuthMode(isRegister ? "login" : "register")
                }
              >
                {isRegister ? "Sign In" : "Sign Up"}
              </button>
            </p>
          </div>
        </main>
      </div>
    );
  }

  // ==================== MAIN DASHBOARD ====================
  return (
    <div className="app-layout">
      {/* Midnight Navy Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <span className="brand-badge">
            <BriefcaseBusiness size={19} />
          </span>
          <span>
            JobTracker
            <span className="pro-tag">Pro</span>
          </span>
        </div>

        <nav className="sidebar-nav">
          <button
            className={activeSection === "overview" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("overview")}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </button>

          <button
            className={activeSection === "add-job" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("add-job")}
          >
            <Plus size={18} />
            <span>Add Job</span>
          </button>

          <button
            className={activeSection === "my-jobs" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("my-jobs")}
          >
            <ClipboardList size={18} />
            <span>My Applications</span>
            <span className="nav-count">{totalCount}</span>
          </button>

          <button
            className={activeSection === "external-jobs" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("external-jobs")}
          >
            <Globe2 size={18} />
            <span>Explore Jobs</span>
          </button>

          <button
            className={activeSection === "calendar" ? "nav-item active" : "nav-item"}
            onClick={() => navigateTo("calendar")}
          >
            <CalendarClock size={18} />
            <span>Calendar</span>
            {interviews.length > 0 && (
              <span className="nav-count">{interviews.length}</span>
            )}
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button type="button" className="logout-button" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle menu"
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            <form
              className="topbar-search"
              onSubmit={(event) => {
                event.preventDefault();
                navigateTo("my-jobs");
              }}
            >
              <Search size={16} />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search jobs..."
              />
            </form>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-bell"
              onClick={() => navigateTo("calendar")}
              title="Upcoming interview reminders"
              aria-label="View interview reminders"
            >
              <Bell size={18} />
              {(reminders.length || interviewCount) > 0 && (
                <span className="bell-badge">
                  {reminders.length || interviewCount}
                </span>
              )}
            </button>

            <div className="topbar-profile">
              <div className="profile-avatar">
                {(username || "U").charAt(0).toUpperCase()}
              </div>
              <span className="topbar-user-name">{username}</span>
            </div>
          </div>
        </header>

        <main className="dashboard-main">
          {message && (
            <div className="alert alert-success">
              <CheckCircle2 size={17} />
              <span>{message}</span>
              <button onClick={() => setMessage("")} aria-label="Dismiss">
                <X size={16} />
              </button>
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              <XCircle size={17} />
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Dismiss">
                <X size={16} />
              </button>
            </div>
          )}

          {/* Overview Section */}
          <section id="overview" className="overview-section">
            <div className="welcome-banner">
              <svg
                className="welcome-wave"
                viewBox="0 0 600 160"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M0 160 C160 60, 320 145, 480 45 C530 15, 570 30, 600 18 L600 160 Z"
                  fill="#8b5cf6"
                  opacity="0.16"
                />
                <path
                  d="M120 160 C270 90, 420 165, 600 72 L600 160 Z"
                  fill="#6366f1"
                  opacity="0.18"
                />
              </svg>

              <div className="welcome-copy">
                <h1>Welcome back, {username}!</h1>
                <p>
                  Track your job applications and move closer to your dream career.
                </p>
              </div>

              <div className="welcome-right">
                <div className="welcome-motto">
                  Dream Big...
                  <br />
                  Achieve More...
                </div>
                <div className="trophy-circle" aria-hidden="true">
                  <Trophy size={30} />
                </div>
              </div>
            </div>

            {/* 4 Primary KPI Cards with Sparklines */}
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-icon purple">
                  <BriefcaseBusiness size={22} />
                </span>
                <div className="stat-info">
                  <span>Total Applications</span>
                  <strong>{totalCount}</strong>
                </div>
                <div className="stat-spark">
                  <span className="stat-pill muted">{savedCount} saved</span>
                  <MiniSparkline color="#7c3aed" points="0,19 14,14 28,16 42,9 56,11 72,3" />
                </div>
              </div>

              <div className="stat-card">
                <span className="stat-icon green">
                  <CheckCircle2 size={22} />
                </span>
                <div className="stat-info">
                  <span>Interviews</span>
                  <strong>{interviewCount}</strong>
                </div>
                <div className="stat-spark">
                  <span className="stat-pill">Active</span>
                  <MiniSparkline color="#10b981" points="0,18 16,15 30,12 45,14 58,7 72,4" />
                </div>
              </div>

              <div className="stat-card">
                <span className="stat-icon amber">
                  <Clock size={22} />
                </span>
                <div className="stat-info">
                  <span>Pending / Applied</span>
                  <strong>{appliedCount + savedCount}</strong>
                </div>
                <div className="stat-spark">
                  <span className="stat-pill muted">{appliedCount} sent</span>
                  <MiniSparkline color="#f59e0b" points="0,17 15,18 30,11 45,13 60,8 72,5" />
                </div>
              </div>

              <div className="stat-card">
                <span className="stat-icon blue">
                  <Trophy size={22} />
                </span>
                <div className="stat-info">
                  <span>Offers / Selected</span>
                  <strong>{selectedCount}</strong>
                </div>
                <div className="stat-spark">
                  <span className="stat-pill">{rejectedCount} closed</span>
                  <MiniSparkline color="#2563eb" points="0,19 18,16 34,13 48,9 60,10 72,3" />
                </div>
              </div>
            </div>

            {/* Chart + Recent Applications + Purple Action Card */}
            <div className="overview-grid">
              <div className="panel-card">
                <div className="panel-header">
                  <h3>Application Statistics</h3>
                  <span className="period-chip">Last 6 Months</span>
                </div>
                <ApplicationsChart jobs={jobs} />
              </div>

              <div className="panel-card">
                <div className="panel-header">
                  <h3>Recent Applications</h3>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => navigateTo("my-jobs", "All")}
                  >
                    View All <ArrowRight size={14} />
                  </button>
                </div>

                {recentJobs.length === 0 ? (
                  <div className="recent-empty">
                    <ClipboardList size={28} />
                    <span>No applications tracked yet.</span>
                    <button
                      type="button"
                      className="mini-view-btn"
                      onClick={() => navigateTo("add-job")}
                    >
                      Add your first job
                    </button>
                  </div>
                ) : (
                  <div className="recent-table-wrap">
                    <table className="recent-table">
                      <thead>
                        <tr>
                          <th>Company</th>
                          <th>Position</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentJobs.map((job) => (
                          <tr key={job.id}>
                            <td className="recent-company">{job.company}</td>
                            <td>{job.job_title}</td>
                            <td>
                              <span className={statusClass(job.status)}>
                                {job.status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="mini-view-btn"
                                onClick={() => setSelectedJob(job)}
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="promo-card">
                <div>
                  <h3>You're doing great!</h3>
                  <p>
                    Keep going towards your dream job — stay consistent and
                    track every step.
                  </p>
                </div>

                <div className="promo-actions">
                  <button
                    type="button"
                    className="promo-btn"
                    onClick={() => navigateTo("add-job")}
                  >
                    <Plus size={16} />
                    Add New Job
                  </button>
                  <button
                    type="button"
                    className="promo-btn"
                    onClick={() => navigateTo("my-jobs", "All")}
                  >
                    <BarChart3 size={16} />
                    View Applications
                  </button>
                  <button
                    type="button"
                    className="promo-btn"
                    onClick={() => navigateTo("external-jobs")}
                  >
                    <Globe2 size={16} />
                    Explore Jobs
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Add New Job Section */}
          <section id="add-job" className="content-section">
            <div className="section-heading">
              <div>
                <h2>Add New Job</h2>
                <p>Save details about a job application you want to track.</p>
              </div>
            </div>

            <div className="add-job-card">
              <div className="add-job-side">
                <svg width="110" height="110" viewBox="0 0 110 110" fill="none" aria-hidden="true">
                  <rect x="20" y="14" width="66" height="84" rx="12" fill="#ffffff" />
                  <rect x="38" y="8" width="30" height="12" rx="6" fill="#6d28d9" />
                  <circle cx="36" cy="40" r="6" fill="#8b5cf6" />
                  <rect x="48" y="37" width="26" height="6" rx="3" fill="#ddd6fe" />
                  <circle cx="36" cy="58" r="6" fill="#10b981" />
                  <rect x="48" y="55" width="26" height="6" rx="3" fill="#ddd6fe" />
                  <circle cx="36" cy="76" r="6" fill="#f59e0b" />
                  <rect x="48" y="73" width="22" height="6" rx="3" fill="#ddd6fe" />
                  <circle cx="78" cy="74" r="14" fill="#4f46e5" />
                  <path d="M78 68 V80 M72 74 H84" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
                </svg>
                <h3>Track every detail</h3>
                <p>
                  Keep company links, dates, and status neatly organized in one
                  place.
                </p>
              </div>

              <div className="add-job-form-wrap">
                <form onSubmit={handleAddJob}>
                  <div className="form-grid">
                    <div className="form-field">
                      <label>Company Name *</label>
                      <div className="field-with-icon">
                        <Building2 size={16} />
                        <input
                          type="text"
                          value={company}
                          onChange={(event) => setCompany(event.target.value)}
                          placeholder="e.g. Google"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Position / Job Title *</label>
                      <div className="field-with-icon">
                        <BriefcaseBusiness size={16} />
                        <input
                          type="text"
                          value={jobTitle}
                          onChange={(event) => setJobTitle(event.target.value)}
                          placeholder="e.g. Software Engineer"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Location *</label>
                      <div className="field-with-icon">
                        <MapPin size={16} />
                        <input
                          type="text"
                          value={location}
                          onChange={(event) => setLocation(event.target.value)}
                          placeholder="e.g. Hyderabad / Remote"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Job URL *</label>
                      <div className="field-with-icon">
                        <ExternalLink size={16} />
                        <input
                          type="url"
                          value={jobUrl}
                          onChange={(event) => setJobUrl(event.target.value)}
                          placeholder="https://..."
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Application Date *</label>
                      <div className="field-with-icon">
                        <CalendarDays size={16} />
                        <input
                          type="date"
                          value={appliedDate}
                          onChange={(event) =>
                            setAppliedDate(event.target.value)
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Status *</label>
                      <select
                        value={status}
                        onChange={(event) => setStatus(event.target.value)}
                      >
                        {STATUSES.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-footer">
                    <button
                      type="button"
                      className="outline-button"
                      onClick={resetJobForm}
                    >
                      Clear
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={addLoading}
                    >
                      <Plus size={16} />
                      {addLoading ? "Saving..." : "Save Job"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </section>

          {/* My Applications Section */}
          <section id="my-jobs" className="content-section">
            <div className="section-heading">
              <div>
                <h2>My Applications</h2>
                <p>Search, filter, update status, or view full job details.</p>
              </div>

              <button className="outline-button" onClick={fetchJobs}>
                <RefreshCw size={15} />
                Refresh
              </button>
            </div>

            <div className="content-card jobs-table-card">
              <div className="table-toolbar">
                <div className="table-search">
                  <Search size={16} />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search company, position, or location..."
                  />
                </div>

                <div className="filter-control">
                  <Filter size={15} />
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="All">All statuses</option>
                    {STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="filter-tabs-row">
                <div className="filter-tabs">
                  {["All", ...STATUSES].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className={
                        statusFilter === tab ? "filter-tab active" : "filter-tab"
                      }
                      onClick={() => setStatusFilter(tab)}
                    >
                      <span>{tab}</span>
                      <span className="filter-tab-count">
                        {statusCounts[tab] ?? 0}
                      </span>
                    </button>
                  ))}
                </div>

                <span className="table-summary">
                  Showing <strong>{filteredJobs.length}</strong> of{" "}
                  <strong>{totalCount}</strong>
                </span>
              </div>

              {filteredJobs.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <ClipboardList size={26} />
                  </div>
                  <h3>No applications found</h3>
                  <p>
                    Add a job above or adjust your search and filter selection.
                  </p>
                  <button
                    className="primary-button"
                    onClick={() => navigateTo("add-job")}
                  >
                    <Plus size={16} />
                    Add Your First Job
                  </button>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="jobs-table">
                    <thead>
                      <tr>
                        <th>Company &amp; Position</th>
                        <th>Location</th>
                        <th>Applied Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredJobs.map((job) => (
                        <tr key={job.id}>
                          <td>
                            <div className="job-company-cell">
                              <div className="company-icon">
                                {(job.company || "?").charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <strong>{job.job_title}</strong>
                                <span>{job.company}</span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className="table-location">
                              <MapPin size={14} />
                              {job.location}
                            </span>
                          </td>

                          <td>
                            <span className="table-date">
                              {formatShortDate(job.applied_date)}
                            </span>
                          </td>

                          <td>
                            <select
                              className={statusClass(job.status)}
                              value={job.status}
                              onChange={(event) =>
                                handleUpdateStatus(job.id, event.target.value)
                              }
                              aria-label={`Update status for ${job.job_title}`}
                            >
                              {STATUSES.map((item) => (
                                <option key={item} value={item}>
                                  {item}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="mini-view-btn"
                                onClick={() => setSelectedJob(job)}
                              >
                                View
                              </button>

                              {job.job_url && (
                                <a
                                  className="icon-action view-action"
                                  href={job.job_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Open job link"
                                  aria-label="Open job link"
                                >
                                  <ExternalLink size={15} />
                                </a>
                              )}

                              <button
                                className="icon-action delete-action"
                                type="button"
                                onClick={() => handleDeleteJob(job.id)}
                                title="Delete job"
                                aria-label="Delete job"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Explore Jobs (Adzuna API) */}
          <section id="external-jobs" className="content-section">
            <div className="section-heading">
              <div>
                <h2>Explore Jobs</h2>
                <p>
                  Search real job openings by title, skills, and location via
                  Adzuna. Saved jobs go straight to your tracker as{" "}
                  <strong>Wishlist</strong>.
                </p>
              </div>
            </div>

            <div className="content-card">
              <form
                className="explore-search-grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  fetchExternalJobs(1);
                }}
              >
                <div className="explore-input-field">
                  <Search size={16} />
                  <input
                    type="text"
                    value={externalSearch}
                    onChange={(event) => setExternalSearch(event.target.value)}
                    placeholder="Job title (e.g. Software Engineer)"
                    aria-label="Job title"
                  />
                </div>

                <div className="explore-input-field">
                  <Code2 size={16} />
                  <input
                    type="text"
                    value={externalSkills}
                    onChange={(event) => setExternalSkills(event.target.value)}
                    placeholder="Skills (e.g. React, Python, SQL)"
                    aria-label="Skills"
                  />
                </div>

                <div className="explore-input-field">
                  <MapPin size={16} />
                  <input
                    type="text"
                    value={externalLocation}
                    onChange={(event) => setExternalLocation(event.target.value)}
                    placeholder="Location (e.g. Pune, Bengaluru)"
                    aria-label="Location"
                  />
                </div>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={externalLoading}
                >
                  <Search size={15} />
                  {externalLoading ? "Searching..." : "Search Jobs"}
                </button>
              </form>

              {externalError && (
                <div className="external-empty-message">{externalError}</div>
              )}

              {externalLoading && (
                <div className="loading-state">
                  <RefreshCw size={20} className="spin-icon" />
                  <span>Fetching live job listings...</span>
                </div>
              )}

              {!externalLoading && externalJobs.length > 0 && (
                <>
                  <div className="external-results-heading">
                    <strong>Search Results</strong>
                    <span>
                      Page {externalPage} · {externalTotalCount.toLocaleString()}{" "}
                      jobs matched
                    </span>
                  </div>

                  <div className="external-jobs-grid">
                    {externalJobs.map((job, index) => {
                      const cardKey = job.id || `${job.redirect_url}-${index}`;
                      const alreadySaved =
                        job.redirect_url && savedJobUrls.has(job.redirect_url);
                      const isSaving = savingExternalId === cardKey;
                      const salaryText = job.salary_display || "Not disclosed";
                      const hasSalary = salaryText !== "Not disclosed";

                      return (
                        <article
                          className="external-job-card"
                          key={cardKey}
                          style={{
                            animationDelay: `${Math.min(index * 45, 280)}ms`,
                          }}
                        >
                          <div className="external-job-top">
                            <div className="company-icon">
                              {(job.company?.display_name || "?")
                                .charAt(0)
                                .toUpperCase()}
                            </div>
                            <span className="source-label">ADZUNA</span>
                          </div>

                          <h3>{job.title}</h3>
                          <p className="external-company">
                            {job.company?.display_name || "Unknown Company"}
                          </p>

                          <div
                            className={`salary-chip ${hasSalary ? "" : "muted"}`}
                          >
                            <Banknote size={14} />
                            <span>{salaryText}</span>
                          </div>

                          <div className="external-job-meta">
                            <span>
                              <MapPin size={13} />
                              {job.location?.display_name ||
                                "Location not specified"}
                            </span>
                            <span>
                              <BriefcaseBusiness size={13} />
                              {job.category?.label || "General"}
                            </span>
                          </div>

                          <p className="external-description">
                            {job.description
                              ? `${job.description.substring(0, 175)}...`
                              : "No description available."}
                          </p>

                          <div className="external-job-actions">
                            <a
                              href={job.redirect_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Apply Now <ExternalLink size={14} />
                            </a>
                            <button
                              type="button"
                              disabled={alreadySaved || isSaving}
                              onClick={() => handleSaveExternalJob(job, cardKey)}
                            >
                              {alreadySaved ? (
                                <>
                                  <CheckCircle2 size={14} />
                                  Saved
                                </>
                              ) : (
                                <>
                                  <Bookmark size={14} />
                                  {isSaving ? "Saving..." : "Save Job"}
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="explore-pagination">
                    <button
                      type="button"
                      className="outline-button"
                      disabled={externalPage <= 1 || externalLoading}
                      onClick={() => fetchExternalJobs(externalPage - 1)}
                    >
                      <ChevronLeft size={15} />
                      Previous
                    </button>
                    <span>Page {externalPage}</span>
                    <button
                      type="button"
                      className="outline-button"
                      disabled={externalJobs.length < 12 || externalLoading}
                      onClick={() => fetchExternalJobs(externalPage + 1)}
                    >
                      Next
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </>
              )}

              {!externalLoading &&
                !externalError &&
                externalJobs.length === 0 && (
                  <div className="external-placeholder">
                    <div className="empty-state-icon">
                      <Globe2 size={26} />
                    </div>
                    <h3>Discover your next opportunity</h3>
                    <p>
                      Enter a job title, skills, or location above to fetch real
                      job listings from Adzuna.
                    </p>
                  </div>
                )}

              <p className="adzuna-note">Job listings provided by Adzuna.</p>
            </div>
          </section>

          {/* Google Calendar & Interviews Section */}
          <section id="calendar" className="content-section">
            <div className="section-heading">
              <div>
                <h2>Interview Calendar</h2>
                <p>
                  Connect Google Calendar, schedule upcoming interviews, and get
                  reminders before each round.
                </p>
              </div>
              <button
                type="button"
                className="outline-button"
                onClick={() =>
                  Promise.all([
                    fetchGoogleStatus(),
                    fetchInterviews(),
                    fetchReminders(),
                  ])
                }
              >
                <RefreshCw size={15} />
                Refresh
              </button>
            </div>

            {/* Google OAuth Connection Bar */}
            <div className="google-connect-bar">
              <div className="google-connect-info">
                <div
                  className={`google-icon-box ${
                    googleStatus.connected ? "connected" : ""
                  }`}
                >
                  <CalendarClock size={22} />
                </div>
                <div>
                  <strong>
                    {googleStatus.connected
                      ? "Google Calendar Connected"
                      : "Connect Google Calendar"}
                  </strong>
                  <span>
                    {googleStatus.connected
                      ? `Synced with ${googleStatus.email || "your Google account"}`
                      : googleStatus.configured
                        ? "Authorize with Google OAuth to add interviews and reminders directly to your calendar."
                        : "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in job-tracker/.env to enable Google OAuth."}
                  </span>
                </div>
              </div>

              <div className="google-connect-actions">
                {googleStatus.connected ? (
                  <>
                    <span className="status-dot-pill">
                      <CheckCircle2 size={14} />
                      Connected
                    </span>
                    <button
                      type="button"
                      className="outline-button"
                      onClick={handleDisconnectGoogle}
                    >
                      <Unlink size={15} />
                      Disconnect
                    </button>
                  </>
                ) : (
                  <>
                    {!googleStatus.configured && (
                      <span className="status-dot-pill warn">
                        Setup Required
                      </span>
                    )}
                    <button
                      type="button"
                      className="primary-button"
                      disabled={googleConnecting}
                      onClick={handleConnectGoogle}
                    >
                      <Link2 size={15} />
                      {googleConnecting
                        ? "Redirecting..."
                        : "Connect Google Calendar"}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Upcoming Reminders Banner */}
            {reminders.length > 0 && (
              <div className="reminders-banner">
                <div className="reminders-banner-head">
                  <BellRing size={17} />
                  <span>
                    Upcoming Interview Reminders ({reminders.length})
                  </span>
                </div>
                <div className="reminders-list">
                  {reminders.map((rem) => (
                    <div className="reminder-item" key={rem.id}>
                      <div>
                        <strong>
                          {rem.company}
                          {rem.job_title ? ` — ${rem.job_title}` : ""}
                        </strong>
                        <span>
                          {formatShortDate(rem.interview_date)} at{" "}
                          {formatTime12h(rem.interview_time)} · Reminder:{" "}
                          {formatReminderLabel(rem.reminder_minutes)}
                        </span>
                      </div>
                      <span
                        className={`reminder-countdown ${
                          rem.is_urgent ? "urgent" : ""
                        }`}
                      >
                        {formatCountdown(rem.minutes_until)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="calendar-grid">
              {/* Schedule Interview Form */}
              <div className="calendar-form-card">
                <h3>Schedule Interview</h3>
                <p className="calendar-card-sub">
                  Add interview details and set an automatic reminder.
                </p>

                <form onSubmit={handleCreateInterview}>
                  <div className="form-grid">
                    {jobs.length > 0 && (
                      <div className="form-field form-field-full">
                        <label>Link to Tracked Job (optional)</label>
                        <select
                          value={interviewJobId}
                          onChange={(event) =>
                            handleSelectJobForInterview(event.target.value)
                          }
                        >
                          <option value="">-- Select a saved job --</option>
                          {jobs.map((job) => (
                            <option key={job.id} value={job.id}>
                              {job.company} — {job.job_title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="form-field">
                      <label>Company Name *</label>
                      <div className="field-with-icon">
                        <Building2 size={16} />
                        <input
                          type="text"
                          value={interviewCompany}
                          onChange={(event) =>
                            setInterviewCompany(event.target.value)
                          }
                          placeholder="e.g. Google"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Role / Position</label>
                      <div className="field-with-icon">
                        <BriefcaseBusiness size={16} />
                        <input
                          type="text"
                          value={interviewTitle}
                          onChange={(event) =>
                            setInterviewTitle(event.target.value)
                          }
                          placeholder="e.g. Software Engineer"
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Interview Date *</label>
                      <div className="field-with-icon">
                        <CalendarDays size={16} />
                        <input
                          type="date"
                          value={interviewDate}
                          onChange={(event) =>
                            setInterviewDate(event.target.value)
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Interview Time *</label>
                      <div className="field-with-icon">
                        <Clock size={16} />
                        <input
                          type="time"
                          value={interviewTime}
                          onChange={(event) =>
                            setInterviewTime(event.target.value)
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Duration</label>
                      <select
                        value={interviewDuration}
                        onChange={(event) =>
                          setInterviewDuration(Number(event.target.value))
                        }
                      >
                        {DURATION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field">
                      <label>Reminder</label>
                      <select
                        value={interviewReminder}
                        onChange={(event) =>
                          setInterviewReminder(Number(event.target.value))
                        }
                      >
                        {REMINDER_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-field form-field-full">
                      <label>Interview Details</label>
                      <textarea
                        className="calendar-textarea"
                        value={interviewDetails}
                        onChange={(event) =>
                          setInterviewDetails(event.target.value)
                        }
                        placeholder="Round name, meeting link (Google Meet / Zoom), interviewer name, topics to prepare..."
                      />
                    </div>
                  </div>

                  {googleStatus.connected && (
                    <label className="sync-checkbox-row">
                      <input
                        type="checkbox"
                        checked={syncToGoogle}
                        onChange={(event) =>
                          setSyncToGoogle(event.target.checked)
                        }
                      />
                      Also add this event &amp; reminder to my Google Calendar
                    </label>
                  )}

                  <div className="form-footer">
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={interviewSaving}
                    >
                      <CalendarClock size={16} />
                      {interviewSaving
                        ? "Scheduling..."
                        : googleStatus.connected && syncToGoogle
                          ? "Add to Google Calendar"
                          : "Schedule Interview"}
                    </button>
                  </div>
                </form>
              </div>

              {/* Upcoming Interviews List */}
              <div className="interviews-list-card">
                <div className="interviews-head">
                  <div>
                    <h3>Upcoming Interviews</h3>
                    <p className="calendar-card-sub" style={{ marginBottom: 0 }}>
                      {interviews.length} scheduled{" "}
                      {interviews.length === 1 ? "interview" : "interviews"}
                    </p>
                  </div>
                </div>

                {interviews.length === 0 ? (
                  <div className="empty-state" style={{ padding: "36px 16px" }}>
                    <div className="empty-state-icon">
                      <CalendarDays size={24} />
                    </div>
                    <h3>No upcoming interviews</h3>
                    <p>
                      Use the form to schedule an interview and sync it to
                      Google Calendar.
                    </p>
                  </div>
                ) : (
                  <div className="interviews-stack">
                    {interviews.map((iv) => (
                      <article className="interview-item-card" key={iv.id}>
                        <div className="interview-item-top">
                          <div>
                            <strong>{iv.company}</strong>
                            <span>{iv.job_title || "Interview Session"}</span>
                          </div>
                          <button
                            type="button"
                            className="icon-action delete-action"
                            onClick={() => handleDeleteInterview(iv.id)}
                            title="Delete interview"
                            aria-label="Delete interview"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="interview-meta-row">
                          <span>
                            <CalendarDays size={13} />
                            {formatShortDate(iv.interview_date)}
                          </span>
                          <span>
                            <Clock size={13} />
                            {formatTime12h(iv.interview_time)} (
                            {iv.duration_minutes}m)
                          </span>
                          <span>
                            <BellRing size={13} />
                            {formatReminderLabel(iv.reminder_minutes)}
                          </span>
                        </div>

                        {iv.details && (
                          <p className="interview-details-text">{iv.details}</p>
                        )}

                        <div className="interview-item-footer">
                          {iv.google_event_id ? (
                            <a
                              className="interview-sync-badge synced"
                              href={
                                iv.google_event_link ||
                                "https://calendar.google.com"
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              <CheckCircle2 size={13} />
                              Synced to Google Calendar
                              <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="interview-sync-badge local">
                              Saved locally
                            </span>
                          )}

                          {!iv.google_event_id && googleStatus.connected && (
                            <div className="interview-footer-actions">
                              <button
                                type="button"
                                className="mini-view-btn"
                                disabled={syncingInterviewId === iv.id}
                                onClick={() => handleSyncInterview(iv.id)}
                              >
                                {syncingInterviewId === iv.id
                                  ? "Syncing..."
                                  : "Sync to Google"}
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          <footer className="dashboard-footer">
            <strong>JobTracker Pro</strong>
            <span>Organize your search. Move your career forward.</span>
          </footer>
        </main>
      </div>

      {/* Job Details Modal */}
      {selectedJob && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedJob(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Job details"
        >
          <div className="job-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top">
              <h3>Job Details</h3>
              <button
                type="button"
                className="icon-action"
                onClick={() => setSelectedJob(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-grid">
              <div>
                <div className="modal-company-head">
                  <div className="modal-company-avatar">
                    {(selectedJob.company || "?").charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4>{selectedJob.company}</h4>
                    <p>{selectedJob.job_title}</p>
                  </div>
                </div>

                <div className="modal-meta-list">
                  <div className="modal-meta-row">
                    <MapPin size={16} />
                    <span>{selectedJob.location || "Not specified"}</span>
                  </div>
                  {selectedJob.salary && (
                    <div className="modal-meta-row">
                      <Banknote size={16} />
                      <span>Salary: {selectedJob.salary}</span>
                    </div>
                  )}
                  <div className="modal-meta-row">
                    <CalendarDays size={16} />
                    <span>
                      Applied Date: {formatShortDate(selectedJob.applied_date)}
                    </span>
                  </div>
                  <div className="modal-meta-row">
                    <CheckCircle2 size={16} />
                    <span>Status:</span>
                    <select
                      className={statusClass(selectedJob.status)}
                      value={selectedJob.status}
                      onChange={(e) =>
                        handleUpdateStatus(selectedJob.id, e.target.value)
                      }
                    >
                      {STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="modal-steps">
                <h5>Next Steps</h5>
                <ul>
                  <li>
                    <CheckCircle2 size={15} />
                    Prepare for technical interview
                  </li>
                  <li>
                    <CheckCircle2 size={15} />
                    Review company culture &amp; role
                  </li>
                  <li>
                    <CheckCircle2 size={15} />
                    Keep checking email for updates
                  </li>
                </ul>

                <div className="modal-tip">
                  <Lightbulb size={16} />
                  <span>
                    Tip: Keep your resume tailored to this position before your
                    interview round.
                  </span>
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => openCalendarForJob(selectedJob)}
              >
                <CalendarClock size={15} />
                Schedule Interview
              </button>
              <button
                type="button"
                className="outline-button"
                onClick={() => handleDeleteJob(selectedJob.id)}
              >
                <Trash2 size={15} />
                Delete
              </button>
              {selectedJob.job_url && (
                <a
                  href={selectedJob.job_url}
                  target="_blank"
                  rel="noreferrer"
                  className="primary-button"
                  style={{ textDecoration: "none" }}
                >
                  Open Job Link <ExternalLink size={15} />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
