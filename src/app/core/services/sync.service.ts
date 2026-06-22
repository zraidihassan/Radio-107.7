import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SyncConfig, SyncConfigRequest, SyncResult } from '../models/sync.models';

/** Configuration et pilotage de la synchro DATEX distante (rsync). */
@Injectable({ providedIn: 'root' })
export class SyncService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/sync/datex`;

  getConfig(): Observable<SyncConfig> {
    return this.http.get<SyncConfig>(`${this.base}/config`);
  }

  saveConfig(config: SyncConfigRequest): Observable<SyncConfig> {
    return this.http.put<SyncConfig>(`${this.base}/config`, config);
  }

  /** Teste la connexion/accès au dossier distant sans rien ingérer. */
  test(): Observable<SyncResult> {
    return this.http.post<SyncResult>(`${this.base}/test`, {});
  }

  /** Lance immédiatement une synchronisation. */
  run(): Observable<SyncResult> {
    return this.http.post<SyncResult>(`${this.base}/run`, {});
  }
}
