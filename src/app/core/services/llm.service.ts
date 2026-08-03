import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LlmConfig, LlmConfigRequest, LlmTestResult } from '../models/llm.models';

/** Configuration du LLM de génération (provider, URL, clé, modèle, paramètres). */
@Injectable({ providedIn: 'root' })
export class LlmService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/llm`;

  getConfig(): Observable<LlmConfig> {
    return this.http.get<LlmConfig>(`${this.base}/config`);
  }

  saveConfig(config: LlmConfigRequest): Observable<LlmConfig> {
    return this.http.put<LlmConfig>(`${this.base}/config`, config);
  }

  /** Teste la configuration (génération de contrôle) sans l'enregistrer. */
  test(config: LlmConfigRequest): Observable<LlmTestResult> {
    return this.http.post<LlmTestResult>(`${this.base}/test`, config);
  }

  /** Modèles disponibles chez le provider (Ollama installés / OpenRouter gratuits / /models). */
  listModels(config: LlmConfigRequest): Observable<{ models: string[] }> {
    return this.http.post<{ models: string[] }>(`${this.base}/models`, config);
  }
}
