"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  CircleAlert,
  ClipboardList,
  Clock3,
  Plus,
  UsersRound,
} from "lucide-react";
import { getAddress, isAddress } from "ethers";
import DashboardShell from "@/app/components/DashboardShell";
import { useWallet } from "@/app/components/WalletProvider";
import {
  Assignment,
  AssignmentStatus,
  formatDeadline,
  formatUpdatedAt,
} from "@/lib/assignments";
import {
  createAssignmentOnChain,
  getAssignmentsForWallet,
  getSepoliaTransactionUrl,
  isAuthorizedTeacher,
  reviewAssignmentOnChain,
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

export default function TeacherPage() {
  const { address } = useWallet();
  const [storedAssignments, setStoredAssignments] = useState<Assignment[]>([]);
  const [assignmentWallet, setAssignmentWallet] = useState<string | null>(null);
  const [teacherAuthorization, setTeacherAuthorization] = useState<{
    wallet: string;
    authorized: boolean;
  } | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [studentWallet, setStudentWallet] = useState("");
  const [deadline, setDeadline] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formMessageIsError, setFormMessageIsError] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadErrorWallet, setLoadErrorWallet] = useState<string | null>(null);
  const [transactionHash, setTransactionHash] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"All" | "Submitted" | "Reviewed">("All");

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
  const isTeacherAuthorized = Boolean(
    address &&
    teacherAuthorization?.wallet.toLowerCase() === address.toLowerCase() &&
    teacherAuthorization.authorized,
  );

  useEffect(() => {
    let active = true;
    if (!address) return () => { active = false; };
    Promise.all([
      getAssignmentsForWallet(address, "teacher"),
      isAuthorizedTeacher(address),
    ])
      .then(([records, authorized]) => {
        if (active) {
          setStoredAssignments(records);
          setAssignmentWallet(address);
          setTeacherAuthorization({ wallet: address, authorized });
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

  const pendingReviews = assignments.filter((item) => item.status === "Submitted").length;
  const visibleAssignments = useMemo(
    () => filter === "All" ? assignments : assignments.filter((item) => item.status === filter),
    [assignments, filter],
  );

  async function createAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormMessage("");
    setFormMessageIsError(false);
    setTransactionHash("");
    if (!address) {
      setFormMessage("Connect a Sepolia wallet before creating assignments.");
      setFormMessageIsError(true);
      return;
    }
    if (!isTeacherAuthorized) {
      setFormMessage("This wallet is not authorized to create assignments. Contact the contract owner.");
      setFormMessageIsError(true);
      return;
    }
    if (!title.trim() || !description.trim()) {
      setFormMessage("Enter an assignment title and description.");
      setFormMessageIsError(true);
      return;
    }

    const studentWallets = [...new Set(
      studentWallet.split(/[,\s]+/)
        .map((wallet) => wallet.trim())
        .filter(Boolean)
        .map((wallet) => wallet.toLowerCase()),
    )];
    if (studentWallets.length === 0 || studentWallets.some((wallet) => !isAddress(wallet))) {
      setFormMessage("Enter one or more valid Ethereum wallet addresses.");
      setFormMessageIsError(true);
      return;
    }
    setIsCreating(true);
    const created: Array<{ taskId: string; transactionHash: string }> = [];
    let creationError = "";
    try {
      for (const wallet of studentWallets) {
        try {
          created.push(await createAssignmentOnChain({
            studentWallet: getAddress(wallet),
            title,
            description,
            deadline,
          }));
        } catch (error) {
          creationError = errorText(error);
          break;
        }
      }

      if (created.length > 0) {
        const lastCreated = created[created.length - 1];
        setTransactionHash(lastCreated.transactionHash);
        setTitle("");
        setDescription("");
        setStudentWallet("");
        setDeadline("");
        const records = await getAssignmentsForWallet(address, "teacher");
        const hashesByTaskId = new Map(created.map((item) => [item.taskId, item.transactionHash]));
        setStoredAssignments(records.map((record) => ({
          ...record,
          transactionHash: hashesByTaskId.get(record.id),
        })));
        setAssignmentWallet(address);
      }

      if (creationError) {
        setFormMessage(
          created.length > 0
            ? `${created.length} assignment transaction(s) confirmed. The next transaction failed: ${creationError}`
            : creationError,
        );
        setFormMessageIsError(true);
      } else {
        setFormMessage(
          `Confirmed ${created.length} assignment transaction${created.length === 1 ? "" : "s"} on Sepolia.`,
        );
      }
    } catch (error) {
      setFormMessage(
        created.length > 0
          ? `${created.length} assignment transaction(s) confirmed, but refreshing the on-chain list failed: ${errorText(error)}`
          : errorText(error),
      );
      setFormMessageIsError(true);
    } finally {
      setIsCreating(false);
    }
  }

  async function markReviewed(id: string) {
    const assignment = assignments.find((item) => item.id === id);
    if (!assignment || !address || assignment.teacherWallet.toLowerCase() !== address.toLowerCase()) {
      setLoadError("Only the wallet that created this assignment can review it.");
      setLoadErrorWallet(address);
      return;
    }

    setReviewingId(id);
    setLoadError("");
    setLoadErrorWallet(null);
    let hash: string;
    try {
      hash = await reviewAssignmentOnChain(id);
    } catch (error) {
      setLoadError(errorText(error));
      setLoadErrorWallet(address);
      setReviewingId(null);
      return;
    }

    setTransactionHash(hash);
    try {
      const records = await getAssignmentsForWallet(address, "teacher");
      setStoredAssignments(records.map((record) => ({
        ...record,
        transactionHash: record.id === id
          ? hash
          : storedAssignments.find((item) => item.id === record.id)?.transactionHash,
      })));
      setAssignmentWallet(address);
    } catch (error) {
      setLoadError(`Review transaction ${hash} confirmed, but refreshing the assignment list failed: ${errorText(error)}`);
      setLoadErrorWallet(address);
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <DashboardShell role="teacher" active="overview">
      <div className="page-heading">
        <div>
          <div className="page-kicker">YOUR CLASSROOM <span className="kicker-line" /> TEACHER VIEW</div>
          <h1>Good morning, Teacher <span className="heading-wave">✳</span></h1>
          <p>Here&apos;s what&apos;s happening with your assignments today.</p>
        </div>
        <a className="button button-dark" href="#new-assignment"><Plus size={17} /> New assignment</a>
      </div>

      <div className="preview-notice">
        <CircleAlert size={18} />
        <p><strong>Live Sepolia data.</strong> Connect the creating teacher wallet to load its assignments. Every create and review action requires a confirmed on-chain transaction.</p>
      </div>

      {activeLoadError && <p aria-live="polite" className="form-error" role="alert">{activeLoadError}</p>}
      {address && teacherAuthorization?.wallet.toLowerCase() === address.toLowerCase() && !teacherAuthorization.authorized && (
        <p aria-live="polite" className="form-error" role="alert">
          This wallet is not authorized to create assignments. Contact the contract owner to request access.
        </p>
      )}
      {transactionHash && (
        <p className="inline-notice">
          Latest confirmed transaction:{" "}
          <a className="transaction-link" href={getSepoliaTransactionUrl(transactionHash)} rel="noreferrer" target="_blank">
            {transactionHash}
          </a>
        </p>
      )}

      <section aria-label="Assignment summary" className="stats-grid">
        <article className="stat-card"><div className="stat-top"><span>Total assignments</span><span className="stat-icon stat-violet"><ClipboardList size={17} /></span></div><strong>{assignments.length.toString().padStart(2, "0")}</strong><small>Created by this wallet</small></article>
        <article className="stat-card"><div className="stat-top"><span>Students assigned</span><span className="stat-icon stat-blue"><UsersRound size={17} /></span></div><strong>{new Set(assignments.map((item) => item.studentWallet.toLowerCase())).size}</strong><small>Unique wallet addresses</small></article>
        <article className="stat-card"><div className="stat-top"><span>Awaiting review</span><span className="stat-icon stat-amber"><Clock3 size={17} /></span></div><strong>{pendingReviews.toString().padStart(2, "0")}</strong><small>Submitted by students</small></article>
        <article className="stat-card"><div className="stat-top"><span>Reviewed</span><span className="stat-icon stat-green"><CheckCheck size={17} /></span></div><strong>{assignments.filter((item) => item.status === "Reviewed").length.toString().padStart(2, "0")}</strong><small>Completed reviews</small></article>
      </section>

      <section className="dashboard-columns">
        <div className="panel assignment-panel" id="assignments">
          <div className="panel-heading">
            <div><span className="section-eyebrow">YOUR CLASSROOM</span><h2>Assignments</h2></div>
            <div className="filter-tabs" aria-label="Filter assignments">
              {(["All", "Submitted", "Reviewed"] as const).map((value) => (
                <button aria-pressed={filter === value} className={filter === value ? "filter-tab selected" : "filter-tab"} key={value} onClick={() => setFilter(value)} type="button">{value}</button>
              ))}
            </div>
          </div>
          <div className="assignment-list">
            {isLoading && <div className="empty-state">Loading assignments from Sepolia…</div>}
            {!isLoading && !address && <div className="empty-state">Connect your Sepolia wallet to view assignments.</div>}
            {!isLoading && address && !activeLoadError && visibleAssignments.length === 0 && <div className="empty-state">No {filter.toLowerCase()} assignments for this wallet.</div>}
            {visibleAssignments.map((assignment) => (
              <article className="teacher-assignment" key={assignment.id}>
                <div className="assignment-card-top">
                  <div className="assignment-title-wrap"><span className="assignment-dot" /><div><h3>{assignment.title}</h3><span className="assignment-id">On-chain task #{assignment.id}</span></div></div>
                  <span className={`status-pill ${statusClass[assignment.status]}`}>{assignment.status}</span>
                </div>
                <p className="assignment-description">{assignment.description}</p>
                <div className="assignment-meta">
                  <span><CalendarDays size={14} /> Due {formatDeadline(assignment.deadline)}</span>
                  <span><Clock3 size={14} /> Updated {formatUpdatedAt(assignment.updatedAt)}</span>
                  <span>{assignment.studentWallet.slice(0, 6)}…{assignment.studentWallet.slice(-4)}</span>
                </div>
                <div className="teacher-progress-row"><span>Student progress</span><strong>{assignment.progress}%</strong></div>
                <div className="progress-track teacher-track"><span style={{ width: `${assignment.progress}%` }} /></div>
                {assignment.transactionHash && (
                  <p className="assignment-tx">
                    Latest transaction: <a className="transaction-link" href={getSepoliaTransactionUrl(assignment.transactionHash)} rel="noreferrer" target="_blank">View on Etherscan</a>
                  </p>
                )}
                {assignment.status === "Submitted" && (
                  <button
                    className="review-button"
                    disabled={reviewingId !== null || !address || assignment.teacherWallet.toLowerCase() !== address.toLowerCase()}
                    onClick={() => void markReviewed(assignment.id)}
                    type="button"
                  >
                    <Check size={15} /> {reviewingId === assignment.id ? "Confirming…" : "Review on-chain"}
                  </button>
                )}
              </article>
            ))}
          </div>
        </div>

        <aside className="panel create-panel" id="new-assignment">
          <div className="panel-heading">
            <div><span className="section-eyebrow">GET STARTED</span><h2>Create assignment</h2></div>
            <span className="panel-icon"><Plus size={18} /></span>
          </div>
          <p className="form-intro">Each student wallet gets a separate on-chain assignment.</p>
          <form className="assignment-form" onSubmit={(event) => void createAssignment(event)}>
            <label htmlFor="assignment-title">Assignment title</label>
            <input id="assignment-title" maxLength={100} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Research proposal" required value={title} />
            <label htmlFor="assignment-description">Description</label>
            <textarea id="assignment-description" maxLength={1000} onChange={(event) => setDescription(event.target.value)} placeholder="Add instructions or expectations…" required rows={3} value={description} />
            <label htmlFor="student-wallet">Student wallet address(es)</label>
            <textarea autoCapitalize="off" autoCorrect="off" id="student-wallet" onChange={(event) => setStudentWallet(event.target.value)} placeholder="One address per line, or comma-separated" required rows={2} spellCheck={false} value={studentWallet} />
            <label htmlFor="assignment-deadline">Deadline</label>
            <input id="assignment-deadline" onChange={(event) => setDeadline(event.target.value)} required type="date" value={deadline} />
            {formMessage && <p aria-live="polite" className={formMessageIsError ? "form-error" : "form-success"}>{formMessage}</p>}
            <button className="button button-dark form-submit" disabled={!address || !isTeacherAuthorized || isCreating} type="submit">
              {isCreating ? "Waiting for confirmation…" : "Create on Sepolia"} <ArrowRight size={16} />
            </button>
            <p className="form-footnote">MetaMask will ask you to confirm each transaction. Network fees apply.</p>
          </form>
        </aside>
      </section>

      <div className="dashboard-footer-note"><span className="footer-note-icon"><Check size={14} /></span> Contract rules allow only the assigned student to update or submit and only the creating teacher to review.</div>
    </DashboardShell>
  );
}
