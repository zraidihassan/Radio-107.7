import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { IngestResponse, RagDocument } from '../models/rag.models';

/** Gestion de la base documentaire RAG : ingestion, liste, suppression. */
@Injectable({ providedIn: 'root' })
export class RagService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** Indexe un document (multipart/form-data). */
  ingest(file: File): Observable<IngestResponse> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<IngestResponse>(`${this.base}/rag/ingest`, form);
  }

  /** Liste les documents indexés. */
  listDocuments(): Observable<RagDocument[]> {
    return this.http.get<RagDocument[]>(`${this.base}/rag/documents`);
  }

  /** Supprime un document et ses vecteurs. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/rag/documents/${id}`);
  }

  /** Purge TOUS les documents indexés (registre + vecteurs). @returns le nombre purgé. */
  purgeAll(): Observable<{ purged: number }> {
    return this.http.delete<{ purged: number }>(`${this.base}/rag/documents`);
  }
}
