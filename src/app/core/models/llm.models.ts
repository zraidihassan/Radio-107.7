/** Configuration du LLM de génération (chat/flash/rapport), paramétrable via l'IHM. */

export type LlmProvider = 'OLLAMA' | 'OLLAMA_CLOUD' | 'GROQ' | 'OPENROUTER' | 'NVIDIA' | 'CUSTOM';

export interface LlmConfig {
  provider: LlmProvider;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;    // -1 = illimité
  numCtx: number;       // Ollama : fenêtre de contexte
  keepAlive: string;    // Ollama : maintien en mémoire ("30m", "-1")
  timeoutSeconds: number;
  apiKeySet: boolean;   // une clé d'API est enregistrée (jamais renvoyée en clair)
}

export interface LlmConfigRequest {
  provider: LlmProvider;
  baseUrl: string;
  apiKey?: string;      // vide ⇒ on conserve l'existante
  model: string;
  temperature: number;
  maxTokens: number;
  numCtx: number;
  keepAlive: string;
  timeoutSeconds: number;
}

export interface LlmTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  sampleReply: string | null;
}

/** URL de base par défaut par provider (préremplissage). */
export const LLM_DEFAULT_BASE_URL: Record<LlmProvider, string> = {
  OLLAMA: 'http://localhost:11434',
  OLLAMA_CLOUD: 'https://ollama.com/v1',
  GROQ: 'https://api.groq.com/openai/v1',
  OPENROUTER: 'https://openrouter.ai/api/v1',
  NVIDIA: 'https://integrate.api.nvidia.com/v1',
  CUSTOM: '',
};
