import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { UserActivity } from '../models/activity.models';

/** Journal d'activité, réservé à l'administrateur (/api/v1/admin/activity). */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/admin/activity';

  /**
   * Dernières actions, de la plus récente à la plus ancienne.
   *
   * @param username compte à isoler, vide pour tous les comptes
   * @param limit    nombre de lignes ; l'API borne à 500
   */
  recent(username: string, limit: number): Observable<UserActivity[]> {
    const params: Record<string, string> = { limit: String(limit) };
    if (username) {
      params['username'] = username;
    }
    return this.http.get<UserActivity[]>(this.base, { params });
  }
}
