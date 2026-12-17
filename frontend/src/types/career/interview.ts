import type { MockReason } from "../api";

export type QuestionType = "technical" | "behavioural" | "hr" | "role";

export type InterviewQuestion = { id: string; type: QuestionType; text: string; whyAsked: string; idealPoints: string[] };

export type StarCheck = { situation: boolean; task: boolean; action: boolean; result: boolean };

export type AnswerFeedback = {
  score: number;
  star: StarCheck | null;
  strengths: string[];
  improvements: string[];
  missingPoints: string[];
  sampleAnswer: string;
};

export type InterviewAnswer = {
  questionId: string;
  answer: string;
  feedback: AnswerFeedback;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  answeredAt: string;
};

export type InterviewSession = {
  id: string;
  analysisId: string | null;
  jobTitle: string;
  jobDescription: string;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  status: "active" | "completed";
  readiness: number;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  createdAt: string;
  updatedAt: string;
};

export type InterviewSummary = {
  id: string;
  jobTitle: string;
  status: "active" | "completed";
  readiness: number;
  analysisId: string | null;
  questionCount: number;
  answeredCount: number;
  source: "gemini" | "mock";
  mockReason: MockReason | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateInterviewInput =
  | { analysisId: string; count: number; mix?: QuestionType[] }
  | { jobDescription: string; jobTitle?: string; resumeText?: string; count: number; mix?: QuestionType[] };
