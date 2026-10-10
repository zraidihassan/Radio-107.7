/** Configuration de la voix du flash radio (Edge TTS). */

export interface TtsConfig {
  /** Langue gouvernée par ces réglages (« fr », « en »…). */
  lang?: string;
  voice: string;
  rate: string; // ex. "+0%", "+8%"
}

/** Moteur de synthèse, global (la voix, elle, est par langue). */
export interface TtsEngine {
  name: string;
  azureRegion: string;
  /** La clé n'est jamais renvoyée : le serveur dit seulement si elle est enregistrée. */
  azureKeySet: boolean;
  /** Moteurs que ce déploiement sait lancer. */
  available: string[];
}

/** `azureKey` vide ⇒ on conserve celle déjà enregistrée. */
export interface TtsEngineRequest {
  name: string;
  azureRegion: string;
  azureKey: string;
}

export interface TtsVoice {
  id: string;
  label: string;
  gender: string;
  /** Langue de la voix, déduite de son identifiant par le serveur. */
  lang: string;
}

export interface TtsVoices {
  voices: TtsVoice[];
}

export interface TtsPreviewRequest {
  voice: string;
  rate: string;
  text?: string;
  /** Langue de l'extrait : choisit la phrase lue et les réglages de repli. */
  lang?: string;
}
