/** Un fragment du texte affiché, suivi ou non d'un panneau (AK31, AK30…). */
export interface FlashSegment {
  text: string;
  icon: string | null;
}

export interface Flash {
  id: string;
  /** Texte d'antenne : celui que la voix lit et que la régie reprend. */
  text: string;
  /**
   * Le même texte découpé pour l'affichage, chaque fragment suivi du panneau qui lui
   * revient. Absent ou vide quand l'option est coupée : on affiche alors `text`.
   */
  segments?: FlashSegment[];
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
  /** COMPLET (défaut) ou DIFFERENTIEL : seulement ce qui a changé depuis la dernière diffusion. */
  mode?: 'COMPLET' | 'DIFFERENTIEL';
  /** Position de l'appareil, quand le compte filtre par rayon ; omise sinon. */
  lat?: number;
  lon?: number;
}

export interface FlashModel {
  id: string;
  label: string;
  description: string;
  /** Langue du style (« fr », « en »…), pour présélectionner celui du compte. */
  lang?: string;
  /** Voix déclarée par le style ; absente = voix configurée dans l'onglet « Voix ». */
  voice?: string;
}

/** Événement du flux de génération, tel que le serveur l'émet (NDJSON, une ligne chacun). */
export type FlashStreamEvent =
  | { kind: 'etape'; libelle: string }
  | { kind: 'flash'; flash: Flash }
  | { kind: 'erreur'; message: string };
