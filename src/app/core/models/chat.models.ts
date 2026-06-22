export type Role = 'user' | 'assistant';

export interface Source {
  index: number;
  documentId: string;
  score: number;
  text: string;
}

export interface ChatMessage {
  role: Role;
  content: string;
  timestamp: number;
  sources?: Source[];
}

export interface ChatRequest {
  message: string;
  useRag: boolean;
}

export interface ChatResponse {
  sessionId: string;
  reply: string;
  sources: Source[];
}
