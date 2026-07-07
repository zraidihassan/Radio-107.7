/** Configuration de la voix du flash radio (Edge TTS). */

export interface TtsConfig {
  voice: string;
  rate: string; // ex. "+0%", "+8%"
}

export interface TtsVoice {
  id: string;
  label: string;
  gender: string;
}

export interface TtsVoices {
  voices: TtsVoice[];
}

export interface TtsPreviewRequest {
  voice: string;
  rate: string;
  text?: string;
}
