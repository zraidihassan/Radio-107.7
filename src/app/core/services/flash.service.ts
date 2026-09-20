import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Flash, FlashModel, FlashRequest } from '../models/flash.models';

/** Appels HTTP aux endpoints de flash info radio. */
@Injectable({ providedIn: 'root' })
export class FlashService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** Demande la génération d'un flash (texte imposé, ou rédigé depuis les événements). */
  generate(request: FlashRequest): Observable<Flash> {
    return this.http.post<Flash>(`${this.base}/flash`, request);
  }

  /** Modèles de style disponibles (liste déroulante). */
  models(): Observable<FlashModel[]> {
    return this.http.get<FlashModel[]>(`${this.base}/flash/models`);
  }

  /** Flashs prêts à passer à l'antenne. */
  pending(): Observable<Flash[]> {
    return this.http.get<Flash[]>(`${this.base}/flash/pending`);
  }

  /** URL de l'audio WAV broadcast-ready, à mettre dans un <audio src>. */
  audioUrl(id: string): string {
    return `${this.base}/flash/${id}/audio`;
  }

  /** Acquittement : marque le flash comme diffusé. */
  /** Vide la file d'attente côté serveur (changement de compte). */
  discardPending(): Observable<{ discarded: number }> {
    return this.http.delete<{ discarded: number }>(`${this.base}/flash/pending`);
  }

  markBroadcast(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/flash/${id}/broadcast`, {});
  }
}
