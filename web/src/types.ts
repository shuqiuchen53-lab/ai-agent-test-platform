// 前端类型（与后端对齐）

export interface User {
  id: number;
  username: string;
  realname: string;
  role: 'admin' | 'tester' | 'product' | 'viewer';
  status: 'enable' | 'disable';
  createdAt: string;
}

export interface ParsedPRD {
  businessModule: string;
  features: { name: string; points: string[] }[];
  constraints: string[];
  boundaries: string[];
  exceptions: string[];
  dependencies: string[];
}

export interface PRD {
  id: number;
  prdId: string;
  title: string;
  businessModule: string;
  platform: string;
  version: string;
  content: string;
  filename: string;
  parsedJson: string | null;
  ragStatus: string;
  createdAt: string;
  parsed?: ParsedPRD | null;
}

export interface GeneratedCase {
  caseId: string;
  name: string;
  module: string;
  platform: string;
  precondition: string;
  steps: string[];
  assertion: string;
}

export interface ChatMessage {
  role: 'user' | 'ai';
  content: string;
  time: string;
}

export interface IterationSession {
  id: number;
  prdRef: number;
  chatHistory: ChatMessage[];
  currentCases: GeneratedCase[];
  updatedAt: string;
}

export interface TestCase {
  id: number;
  caseId: string;
  prdRef: number;
  prdId: string;
  module: string;
  platform: string;
  execMode: string;
  status: 'pending' | 'approved';
  content: GeneratedCase;
  createdAt: string;
}

export interface Execution {
  id: number;
  taskId: string;
  env: string;
  mode: string;
  status: 'running' | 'done';
  log: string;
  createdAt: string;
  endedAt: string | null;
}

export interface ReportCase {
  caseId: string;
  name: string;
  platform: string;
  result: 'pass' | 'fail' | 'skip';
  log: string;
}

export interface Report {
  id: number;
  taskId: string;
  env: string;
  execTime: string;
  startTime: string;
  endTime: string;
  total: number;
  pass: number;
  fail: number;
  skip: number;
  rate: string;
  failLog: string;
  cases: ReportCase[];
  createdAt: string;
}

export interface PromptTemplate {
  id: number;
  name: string;
  content: string;
  sort: number;
}

export interface RagDoc {
  id: number;
  prdId: string;
  module: string;
  platform: string;
  version: string;
  keywords: string;
  status: 'enable' | 'disable';
  vectorizedAt: string;
}

export interface DashboardData {
  stats: {
    prdTotal: number;
    ragTotal: number;
    caseTotal: number;
    aiCases: number;
    execTotal: number;
    passRate: string;
  };
  recentExecutions: { taskId: string; env: string; execTime: string; rate: string }[];
  recentLogs: { type: string; time: string; description: string }[];
  alerts: string[];
}
