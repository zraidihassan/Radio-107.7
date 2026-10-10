import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TtsConfig, TtsEngine, TtsEngineRequest, TtsPreviewRequest, TtsVoices } from '../models/tts.models';

/** Configuration de la voix du flash radio (Edge TTS) + écoute d'un extrait. */
@Injectable({ providedIn: 'root' })
export class TtsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/tts`;

  getConfig(lang?: string): Observable<TtsConfig> {
    return this.http.get<TtsConfig>(`${this.base}/config`, { params: lang ? { lang } : {} });
  }

  saveConfig(config: TtsConfig): Observable<TtsConfig> {
    return this.http.put<TtsConfig>(`${this.base}/config`, config);
  }

  engine(): Observable<TtsEngine> {
    return this.http.get<TtsEngine>(`${this.base}/engine`);
  }

  saveEngine(req: TtsEngineRequest): Observable<TtsEngine> {
    return this.http.put<TtsEngine>(`${this.base}/engine`, req);
  }

  voices(): Observable<TtsVoices> {
    return this.http.get<TtsVoices>(`${this.base}/voices`);
  }

  /** Génère un extrait audio (WAV) pour écouter la voix choisie. */
  preview(req: TtsPreviewRequest): Observable<Blob> {
    return this.http.post(`${this.base}/preview`, req, { responseType: 'blob' });
  }
}
