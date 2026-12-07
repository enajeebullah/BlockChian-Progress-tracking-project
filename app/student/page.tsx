"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  FileCheck2,
  Sparkles,
} from "lucide-react";
import DashboardShell from "@/app/components/DashboardShell";
import { useWallet } from "@/app/components/WalletProvider";
import {
  Assignment,
  AssignmentStatus,
  formatDeadline,
  formatUpdatedAt,
} from "@/lib/assignments";
import {
  getAssignmentsForWallet,
  getSepoliaTransactionUrl,
  submitAssignmentOnChain,
  updateProgressOnChain,
} from "@/lib/ethereum";

const statusClass: Record<AssignmentStatus, string> = {
  Pending: "status-pending",
  "In Progress": "status-progress",
  Submitted: "status-submitted",
  Reviewed: "status-reviewed",
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "The blockchain request failed.";
}

export default function StudentPage() {
  const { address } = useWallet();
  const [storedAssignments, setStoredAssignments] = useState<Assignment[]>([]);
  const [assignmentWallet, setAssignmentWallet] = useState<string | null>(null);
  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadErrorWallet, setLoadErrorWallet] = useState<string | null>(null);
  const [transactionHash, setTransactionHash] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"All" | "In Progress" | "Submitted">("All");

  const assignments = useMemo(
    () => address && assignmentWallet?.toLowerCase() === address.toLowerCase()
      ? storedAssignments
      : [],
    [address, assignmentWallet, storedAssignments],
  );
  const isLoading = Boolean(
    address &&
    assignmentWallet?.toLowerCase() !== address.toLowerCase() &&
    loadErrorWallet?.toLowerCase() !== address.toLowerCase(),
  );
  const activeLoadError = address && loadErrorWallet?.toLowerCase() === address.toLowerCase()
    ? loadError
    : "";

  useEffect(() => {
    let active = true;
    if (!address) return () => { active = false; };
    getAssignmentsForWallet(address, "student")
      .then((records) => {
        if (active) {
          setStoredAssignments(records);
          setAssignmentWallet(address);
          setLoadError("");
          setLoadErrorWallet(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(errorText(error));
          setLoadErrorWallet(address);
        }
      });

    return () => { active = false; };
  }, [address]);

  const visibleAssignments = useMemo(
    () => filter === "All" ? assignments : assignments.filter((item) => item.status === filter),
    [assignments, filter],
  );
  const inProgressCount = assignments.filter((item) => item.status === "In Progress").length;
  const notReviewed = assignments.filter((item) => item.status !== "Reviewed").length;

  async function updateProgress(id: string) {
    const assignment = assignments.find((item) => item.id === id);
    const progress = progressDrafts[id] ?? assignment?.progress;
    if (!assignment || progress === undefined || !address) return;
    if (assignment.studentWallet.toLowerCase() !== address.toLowerCase()) {
      setNotice("Only the wallet assigned to this task can update its progress.");
      setNoticeIsError(true);
      return;
    }
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
      setNotice("Progress must be a whole number between 0 and 100.");
      setNoticeIsError(true);
      return;
    }

    setBusyId(id);
    setNotice("");
    setNoticeIsError(false);
    let hash: string;
    try {
      hash = await updateProgressOnChain(id, progress);
    } catch (error) {
      setNotice(errorText(error));
      setNoticeIsError(true);
      setBusyId(null);
      return;
    }

    setTransactionHash(hash);
    try {
      const records = await getAssignmentsForWallet(address, "student");
      setStoredAssignments(records.map((record) => ({
        ...record,
        transactionHash: record.id === id
          ? hash
          : storedAssignments.find((item) => item.id === record.id)?.transactionHash,
      })));
      setAssignmentWallet(address);
      setNotice("Progress update confirmed on Sepolia.");
    } catch (error) {
      setNotice(`Progress transaction ${hash} confirmed, but refreshing the assignment list failed: ${errorText(error)}`);
      setNoticeIsError(true);
    } finally {
      setBusyId(null);
    }
  }

  async function submitAssignment(id: string) {
    const assignment = assignments.find((item) => item.id === id);
    if (!assignment || !address) return;
    if (assignment.studentWallet.toLowerCase() !== address.toLowerCase()) {
      setNotice("Only the wallet assigned to this task can submit it.");
      setNoticeIsError(true);
      return;
    }
    if (assignment.progress !== 100) {
      setNotice("Save progress at 100% on-chain before submitting.");
      setNoticeIsError(true);
      return;
    }

    setBusyId(id);
    setNotice("");
    setNoticeIsError(false);
    let hash: string;
    try {
      hash = await submitAssignmentOnChain(id);
    } catch (error) {
      setNotice(errorText(error));
      setNoticeIsError(true);
      setBusyId(null);
      return;
    }

    setTransactionHash(hash);
    try {
      const records = await getAssignmentsForWallet(address, "student");
      setStoredAssignments(records.map((record) => ({
        ...record,
        transactionHash: record.id === id
          ? hash
          : storedAssignments.find((item) => item.id === record.id)?.transactionHash,
      })));
      setAssignmentWallet(address);
      setNotice("Submission confirmed on Sepolia and is ready for teacher review.");
    } catch (error) {
      setNotice(`Submission transaction ${hash} confirmed, but refreshing the assignment list failed: ${errorText(error)}`);
      setNoticeIsError(true);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <DashboardShell role="student" active="overview">
      <div className="page-heading">
        <div>
          <div className="page-kicker">YOUR ASSIGNMENTS <span className="kicker-line" /> STUDENT VIEW</div>
          <h1>Your learning, in progress <span className="heading-wave">✳</span></h1>
          <p>Pick up where you left off and keep each assignment moving.</p>
        </div>
        <div className="student-streak"><span className="streak-icon"><Sparkles size={16} /></span><span><strong>One step at a time</strong><small>Your progress belongs to your wallet</small></span></div>
      </div>

      <div className="preview-notice">
        <CircleAlert size={18} />
        <p><strong>Live Sepolia data.</strong> Connect the assigned student wallet to load its assignments. Progress and submissions appear here only after their transactions are confirmed.</p>
      </div>
      {activeLoadError && <p aria-live="polite" className="form-error" role="alert">{activeLoadError}</p>}
      {notice && <p aria-live="polite" className={noticeIsError ? "form-error" : "inline-notice"}>{notice}</p>}
      {transactionHash && (
        <p className="inline-notice">
          Latest confirmed transaction:{" "}
          <a className="transaction-link" href={getSepoliaTransactionUrl(transactionHash)} rel="noreferrer" target="_blank">
            {transactionHash}
          </a>
        </p>
      )}

      <section aria-label="Your assignment summary" className="stats-grid student-stats">
        <article className="stat-card"><div className="stat-top"><span>Assigned to you</span><span className="stat-icon stat-violet"><FileCheck2 size={17} /></span></div><strong>{assignments.length.toString().padStart(2, "0")}</strong><small>On-chain assignments</small></article>
        <article className="stat-card"><div className="stat-top"><span>In progress</span><span className="stat-icon stat-blue"><Clock3 size={17} /></span></div><strong>{inProgressCount.toString().padStart(2, "0")}</strong><small>Keep the momentum</small></article>
        <article className="stat-card"><div className="stat-top"><span>Not reviewed</span><span className="stat-icon stat-amber"><CalendarDays size={17} /></span></div><strong>{notReviewed.toString().padStart(2, "0")}</strong><small>In progress or awaiting review</small></article>
        <article className="stat-card"><div className="stat-top"><span>Reviewed</span><span className="stat-icon stat-green"><Check size={17} /></span></div><strong>{assignments.filter((item) => item.status === "Reviewed").length.toString().padStart(2, "0")}</strong><small>Teacher feedback received</small></article>
      </section>

      <section className="panel student-assignment-panel" id="assignments">
        <div className="panel-heading">
          <div><span className="section-eyebrow">YOUR WORK</span><h2>My assignments</h2></div>
          <div className="filter-tabs" aria-label="Filter assignments">
            {(["All", "In Progress", "Submitted"] as const).map((value) => (
              <button aria-pressed={filter === value} className={filter === value ? "filter-tab selected" : "filter-tab"} key={value} onClick={() => setFilter(value)} type="button">{value}</button>
            ))}
          </div>
        </div>
        <div className="student-assignment-list">
          {isLoading && <div className="empty-state">Loading assignments from Sepolia…</div>}
          {!isLoading && !address && <div className="empty-state">Connect your Sepolia wallet to view assignments.</div>}
          {!isLoading && address && !activeLoadError && visibleAssignments.length === 0 && <div className="empty-state">No {filter.toLowerCase()} assignments for this wallet.</div>}
          {visibleAssignments.map((assignment) => {
            const progress = progressDrafts[assignment.id] ?? assignment.progress;
            const isAssignedStudent = assignment.studentWallet.toLowerCase() === address?.toLowerCase();
            const canEdit = isAssignedStudent && assignment.status !== "Submitted" && assignment.status !== "Reviewed";
            return (
              <article className="student-assignment" key={assignment.id}>
                <div className="student-assignment-main">
                  <div className="assignment-card-top">
                    <div className="assignment-title-wrap"><span className="assignment-dot" /><div><h3>{assignment.title}</h3><span className="assignment-id">On-chain task #{assignment.id} · Assigned by {assignment.teacherWallet.slice(0, 6)}…{assignment.teacherWallet.slice(-4)}</span></div></div>
                    <span className={`status-pill ${statusClass[assignment.status]}`}>{assignment.status}</span>
                  </div>
                  <p className="assignment-description">{assignment.description}</p>
                  <div className="assignment-meta"><span><CalendarDays size={14} /> Due {formatDeadline(assignment.deadline)}</span><span><Clock3 size={14} /> Updated {formatUpdatedAt(assignment.updatedAt)}</span></div>
                  <div className="student-progress-row"><label htmlFor={`progress-${assignment.id}`}>Your progress</label><strong>{progress}%</strong></div>
                  {canEdit ? (
                    <>
                      <input
                        aria-label={`Progress for ${assignment.title}`}
                        className="progress-slider"
                        id={`progress-${assignment.id}`}
                        max="100"
                        min="0"
                        onChange={(event) => setProgressDrafts((current) => ({ ...current, [assignment.id]: Number(event.target.value) }))}
                        type="range"
                        value={progress}
                      />
                      <div className="progress-range-labels"><span>Not started</span><span>Completed</span></div>
                      <div className="student-card-actions">
                        <button
                          className="button button-outline small-button"
                          disabled={busyId !== null}
                          onClick={() => void updateProgress(assignment.id)}
                          type="button"
                        >
                          {busyId === assignment.id ? "Confirming…" : "Save progress on-chain"}
                        </button>
                        <button
                          className="button button-dark small-button"
                          disabled={assignment.progress !== 100 || busyId !== null}
                          onClick={() => void submitAssignment(assignment.id)}
                          type="button"
                        >
                          Submit assignment <ArrowRight size={15} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="submitted-note"><Check size={15} /> {assignment.status === "Reviewed" ? "Reviewed by your teacher" : "Submitted for teacher review"}</div>
                  )}
                  {assignment.transactionHash && (
                    <p className="assignment-tx">
                      Latest transaction: <a className="transaction-link" href={getSepoliaTransactionUrl(assignment.transactionHash)} rel="noreferrer" target="_blank">View on Etherscan</a>
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <div className="dashboard-footer-note"><span className="footer-note-icon"><Check size={14} /></span> The contract permits progress updates and submissions only from the assigned student wallet.</div>
    </DashboardShell>
  );
}
