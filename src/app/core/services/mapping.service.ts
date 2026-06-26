import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { MappingPreview, MappingProfile } from '../models/mapping.models';

/** Accès à l'API de configuration du mapping (/api/v1/mapping). */
@Injectable({ providedIn: 'root' })
export class MappingService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/mapping';

  listProfiles(): Observable<MappingProfile[]> {
    return this.http.get<MappingProfile[]>(`${this.base}/profiles`);
  }

  getProfile(name: string): Observable<MappingProfile> {
    return this.http.get<MappingProfile>(`${this.base}/profiles/${encodeURIComponent(name)}`);
  }

  saveProfile(name: string, profile: MappingProfile): Observable<MappingProfile> {
    return this.http.put<MappingProfile>(`${this.base}/profiles/${encodeURIComponent(name)}`, profile);
  }

  targetFields(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/target-fields`);
  }

  preview(profile: MappingProfile, sample: string): Observable<MappingPreview> {
    return this.http.post<MappingPreview>(`${this.base}/preview`, { profile, sample });
  }
}
