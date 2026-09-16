export interface Flash {
  id: string;
  text: string;
  audioUrl: string;     // URL publique du WAV (servie par le backend, /files/...)
  sampleRateHz: number;
  durationMs: number;
  status: string;       // READY | BROADCAST
  createdAt: string;
}

export interface FlashRequest {
  text?: string;        // texte imposé ; sinon rédigé depuis les événements
  maxEvents?: number;
  /** Catégories d'axes retenues pour le bulletin ; omis = toutes. */
  roads?: string[];
  model?: string;       // id du modèle de style ; sinon style par défaut
}

export interface FlashModel {
  id: string;
  label: string;
  description: string;
}
