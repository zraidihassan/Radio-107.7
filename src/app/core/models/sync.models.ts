/** Synchronisation des fichiers DATEX d'entrée depuis un host distant (rsync). */

export interface SyncConfig {
  name: string;            // plateforme : rec / dev / prod
  host: string;
  port: number;
  user: string;
  remoteDir: string;
  startSequence: number;   // ex. 1000 (pour 1000.xml)
  lastSequence: number | null;
  enabled: boolean;
  pollSeconds: number;
  passwordSet: boolean;    // un mot de passe est enregistré (jamais renvoyé en clair)
  lastSyncAt: string | null;
  lastKeepAliveAt: string | null;
  lastStatus: string | null;
  lastOk: boolean;
  lastFile: string | null;
}

export interface SyncConfigRequest {
  name: string;
  host: string;
  port: number;
  user: string;
  password?: string;       // vide ⇒ on conserve l'existant
  remoteDir: string;
  startSequence: number;
  enabled: boolean;
  pollSeconds: number;
}

export interface SyncResult {
  ok: boolean;
  message: string;
  lastSequence: number | null;
  ingestedCount: number;
  snapshotIngested: boolean;
  keepAliveAt: string | null;
}
