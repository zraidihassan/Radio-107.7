import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ConcessionSegment, ConcessionZone } from '../models/network.models';

/** Accès au référentiel des concessions autoroutières (/api/v1/network). */
@Injectable({ providedIn: 'root' })
export class NetworkService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/network';

  listSegments(): Observable<ConcessionSegment[]> {
    return this.http.get<ConcessionSegment[]>(`${this.base}/segments`);
  }

  networks(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/networks`);
  }

  zonesOf(network: string): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/zones`, { params: { network } });
  }

  /** Zones de diffusion (réseau + départements couverts). */
  listZones(): Observable<ConcessionZone[]> {
    return this.http.get<ConcessionZone[]>(`${this.base}/radio-zones`);
  }

  saveZone(zone: ConcessionZone): Observable<ConcessionZone> {
    return zone.id === null
      ? this.http.post<ConcessionZone>(`${this.base}/radio-zones`, zone)
      : this.http.put<ConcessionZone>(`${this.base}/radio-zones/${zone.id}`, zone);
  }

  create(segment: ConcessionSegment): Observable<ConcessionSegment> {
    return this.http.post<ConcessionSegment>(`${this.base}/segments`, segment);
  }

  update(id: number, segment: ConcessionSegment): Observable<ConcessionSegment> {
    return this.http.put<ConcessionSegment>(`${this.base}/segments/${id}`, segment);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/segments/${id}`);
  }
}
