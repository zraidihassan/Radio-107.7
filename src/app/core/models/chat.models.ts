export type Role = 'user' | 'assistant';

export interface Source {
  index: number;
  documentId: string;
  score: number;
  text: string;
  /** Nom d'icône du type d'événement ; null pour une source documentaire. */
  icon?: string | null;
  /** Couleur hexadécimale liée à la gravité de l'événement. */
  color?: string | null;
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
