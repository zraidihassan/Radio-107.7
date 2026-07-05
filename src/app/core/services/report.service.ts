import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Téléchargement des rapports PDF générés par le backend. */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** Récupère le rapport trafic en PDF (blob), filtrable par axe et/ou type. */
  trafficReport(road?: string, type?: string): Observable<Blob> {
    let params = new HttpParams();
    if (road) params = params.set('road', road);
    if (type) params = params.set('type', type);
    return this.http.get(`${this.base}/reports/traffic`, { params, responseType: 'blob' });
  }

  /** Rapport détaillé PDF du cycle de vie d'un événement (frise + voies 2D). */
  eventReport(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/events/${encodeURIComponent(id)}/report`, {
      responseType: 'blob',
    });
  }

  /** Déclenche le téléchargement d'un blob dans le navigateur. */
  download(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
