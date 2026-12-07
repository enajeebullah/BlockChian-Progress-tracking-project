export type AssignmentStatus =
  | "Pending"
  | "In Progress"
  | "Submitted"
  | "Reviewed";

export type Assignment = {
  id: string;
  teacherWallet: string;
  studentWallet: string;
  title: string;
  description: string;
  deadline: string;
  progress: number;
  status: AssignmentStatus;
  createdAt: string;
  updatedAt: string;
  transactionHash?: string;
};

export function formatDeadline(date: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

export function formatUpdatedAt(timestamp: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}
