import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Appels HTTP aux endpoints des événements de trafic. */
@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** Vide tous les événements en cours. @returns le nombre supprimé. */
  purgeAll(): Observable<{ purged: number }> {
    return this.http.delete<{ purged: number }>(`${this.base}/events`);
  }
}
