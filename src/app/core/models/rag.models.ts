/** Modèles de la base documentaire (RAG). */

export type IngestionStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

/** Un document indexé dans la base documentaire. */
export interface RagDocument {
  id: string;
  filename: string;
  chunkCount: number;
  status: IngestionStatus;
  createdAt: string;
}

/** Réponse de l'endpoint d'ingestion. */
export interface IngestResponse {
  documentId: string;
  chunkCount: number;
  status: IngestionStatus;
}
