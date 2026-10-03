/** Configuration de la voix du flash radio (Edge TTS). */

export interface TtsConfig {
  /** Langue gouvernée par ces réglages (« fr », « en »…). */
  lang?: string;
  voice: string;
  rate: string; // ex. "+0%", "+8%"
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
