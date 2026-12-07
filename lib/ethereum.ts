import {
  BrowserProvider,
  Contract,
  Interface,
  isAddress,
  type ContractTransactionResponse,
  type Eip1193Provider,
  type TransactionReceipt,
} from "ethers";

export const SEPOLIA_CHAIN_ID = BigInt(11155111);
export const SEPOLIA_CHAIN_NAME = "Sepolia";
export const assignmentAbi = [
  "function nextTaskId() view returns (uint256)",
  "function getAssignment(uint256 taskId) view returns (tuple(uint256 taskId, address teacherWallet, address studentWallet, string title, string description, uint64 deadline, uint8 progress, uint8 status, uint64 createdAt, uint64 updatedAt))",
  "function getStudentAssignmentIds(address studentWallet) view returns (uint256[])",
  "function getTeacherAssignmentIds(address teacherWallet) view returns (uint256[])",
  "function teachers(address teacherWallet) view returns (bool)",
  "function createAssignment(address studentWallet, string title, string description, uint64 deadline) returns (uint256 taskId)",
  "function updateProgress(uint256 taskId, uint8 progress)",
  "function submitAssignment(uint256 taskId)",
  "function reviewAssignment(uint256 taskId)",
  "event AssignmentCreated(uint256 indexed taskId, address indexed teacherWallet, address indexed studentWallet, string title, uint64 deadline, uint64 timestamp)",
  "event ProgressUpdated(uint256 indexed taskId, address indexed studentWallet, uint8 progress, uint64 timestamp)",
  "event AssignmentSubmitted(uint256 indexed taskId, address indexed studentWallet, uint64 timestamp)",
  "event AssignmentReviewed(uint256 indexed taskId, address indexed teacherWallet, uint64 timestamp)",
] as const;

const assignmentInterface = new Interface(assignmentAbi);

type WalletEthereum = Eip1193Provider & {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (
    event: string,
    listener: (...args: unknown[]) => void,
  ) => void;
};

declare global {
  interface Window {
    ethereum?: WalletEthereum;
  }
}

export function getInjectedProvider(): BrowserProvider {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error(
      "No browser wallet found. Install or enable MetaMask to continue.",
    );
  }
  return new BrowserProvider(window.ethereum);
}

function getConfiguredContractAddress(): string {
  const address = process.env.NEXT_PUBLIC_ASSIGNMENT_CONTRACT_ADDRESS;
  if (!address || !isAddress(address)) {
    throw new Error(
      "Contract is not configured. Set NEXT_PUBLIC_ASSIGNMENT_CONTRACT_ADDRESS to the deployed contract address.",
    );
  }
  return address;
}

export async function connectSepoliaWallet() {
  const provider = getInjectedProvider();
  await provider.send("eth_requestAccounts", []);
  const network = await provider.getNetwork();

  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error("Switch MetaMask to the Sepolia test network, then try again.");
  }

  const signer = await provider.getSigner();
  return { address: await signer.getAddress(), signer };
}

export async function getAssignmentContract(write = false): Promise<Contract> {
  const address = getConfiguredContractAddress();
  const provider = getInjectedProvider();
  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    throw new Error("Switch MetaMask to the Sepolia test network, then try again.");
  }

  return new Contract(
    address,
    assignmentAbi,
    write ? await provider.getSigner() : provider,
  );
}

export type BlockchainAssignment = {
  id: string;
  teacherWallet: string;
  studentWallet: string;
  title: string;
  description: string;
  deadline: string;
  progress: number;
  status: "Pending" | "In Progress" | "Submitted" | "Reviewed";
  createdAt: string;
  updatedAt: string;
};

function timestampToIso(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toISOString();
}

function statusFromContract(status: bigint): BlockchainAssignment["status"] {
  switch (Number(status)) {
    case 0:
      return "Pending";
    case 1:
      return "In Progress";
    case 2:
      return "Submitted";
    case 3:
      return "Reviewed";
    default:
      throw new Error(`Contract returned an unknown assignment status: ${status}.`);
  }
}

export async function getAssignmentsForWallet(
  address: string,
  role: "teacher" | "student",
): Promise<BlockchainAssignment[]> {
  const contract = await getAssignmentContract();
  const ids = role === "teacher"
    ? await contract.getTeacherAssignmentIds(address) as bigint[]
    : await contract.getStudentAssignmentIds(address) as bigint[];

  return Promise.all(ids.map(async (id) => {
    const record = await contract.getAssignment(id);
    const deadline = BigInt(record.deadline);
    return {
      id: BigInt(record.taskId).toString(),
      teacherWallet: String(record.teacherWallet),
      studentWallet: String(record.studentWallet),
      title: String(record.title),
      description: String(record.description),
      deadline: new Date(Number(deadline) * 1000).toISOString().slice(0, 10),
      progress: Number(record.progress),
      status: statusFromContract(BigInt(record.status)),
      createdAt: timestampToIso(BigInt(record.createdAt)),
      updatedAt: timestampToIso(BigInt(record.updatedAt)),
    };
  }));
}

export async function isAuthorizedTeacher(address: string): Promise<boolean> {
  const contract = await getAssignmentContract();
  return Boolean(await contract.teachers(address));
}

async function waitForTransaction(
  transaction: ContractTransactionResponse,
): Promise<TransactionReceipt> {
  const receipt = await transaction.wait();
  if (!receipt || receipt.status !== 1) {
    throw new Error(`Transaction ${transaction.hash} was not confirmed successfully.`);
  }
  return receipt;
}

export async function createAssignmentOnChain(input: {
  studentWallet: string;
  title: string;
  description: string;
  deadline: string;
}): Promise<{ taskId: string; transactionHash: string }> {
  if (!isAddress(input.studentWallet)) {
    throw new Error("Enter a valid Ethereum wallet address.");
  }
  if (!input.title.trim() || !input.description.trim()) {
    throw new Error("Assignment title and description are required.");
  }
  const deadlineSeconds = Math.floor(
    Date.parse(`${input.deadline}T23:59:59.000Z`) / 1000,
  );
  if (!Number.isFinite(deadlineSeconds) || deadlineSeconds <= Date.now() / 1000) {
    throw new Error("Choose a future date for the deadline.");
  }

  const contract = await getAssignmentContract(true);
  const transaction = await contract.createAssignment(
    input.studentWallet,
    input.title.trim(),
    input.description.trim(),
    deadlineSeconds,
  ) as ContractTransactionResponse;
  const receipt = await waitForTransaction(transaction);
  const creationEventTopic = assignmentInterface.getEvent("AssignmentCreated")?.topicHash;
  for (const log of receipt.logs) {
    if (log.topics[0] !== creationEventTopic) continue;
    const event = assignmentInterface.parseLog(log);
    if (event?.name === "AssignmentCreated") {
      return {
        taskId: BigInt(event.args.taskId).toString(),
        transactionHash: transaction.hash,
      };
    }
  }
  throw new Error(
    `Assignment transaction ${transaction.hash} was confirmed, but its creation event was not found.`,
  );
}

export async function updateProgressOnChain(
  taskId: string,
  progress: number,
): Promise<string> {
  if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
    throw new Error("Progress must be a whole number between 0 and 100.");
  }
  const contract = await getAssignmentContract(true);
  const transaction = await contract.updateProgress(taskId, progress) as ContractTransactionResponse;
  await waitForTransaction(transaction);
  return transaction.hash;
}

export async function submitAssignmentOnChain(taskId: string): Promise<string> {
  const contract = await getAssignmentContract(true);
  const transaction = await contract.submitAssignment(taskId) as ContractTransactionResponse;
  await waitForTransaction(transaction);
  return transaction.hash;
}

export async function reviewAssignmentOnChain(taskId: string): Promise<string> {
  const contract = await getAssignmentContract(true);
  const transaction = await contract.reviewAssignment(taskId) as ContractTransactionResponse;
  await waitForTransaction(transaction);
  return transaction.hash;
}

export function getSepoliaTransactionUrl(transactionHash: string): string {
  return `https://sepolia.etherscan.io/tx/${transactionHash}`;
}
