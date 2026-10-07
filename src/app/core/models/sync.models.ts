/** Synchronisation des fichiers DATEX d'entrée depuis une source distante (SFTP ou HTTP). */

export type SyncSourceType = 'SFTP' | 'HTTP';

export interface SyncConfig {
  name: string;            // plateforme : rec / dev / prod
  sourceType: SyncSourceType; // SFTP (SSH distant) ou HTTP (ex. Bison Futé ouvert)
  host: string;            // SFTP
  port: number;            // SFTP
  user: string;            // SFTP
  remoteDir: string;       // SFTP
  baseUrl: string;         // HTTP : URL de base (index.txt / content.xml / <seq>.xml)
  startSequence: number;   // ex. 1000 (pour 1000.xml)
  lastSequence: number | null;
  enabled: boolean;
  pollSeconds: number;
  passwordSet: boolean;    // un mot de passe est enregistré (jamais renvoyé en clair)
  /** Dernière TENTATIVE de synchro (la plupart ne trouvent rien de neuf). */
  lastSyncAt: string | null;
  /** Dernière donnée effectivement reçue : l'âge réel de l'information diffusée. */
  lastDataAt: string | null;
  lastKeepAliveAt: string | null;
  lastStatus: string | null;
  lastOk: boolean;
  lastFile: string | null;
  /** Société de la source SFTP (vide pour le flux national DIT). */
  sca: string | null;
  /** Zone de diffusion retenue ; vide = aucun filtrage. */
  radioZone: string | null;
  /** Filtrage par zone actif ? */
  perimeterEnabled: boolean;
  /** Réseau annoncé dans le flash : ALL | AUTOROUTE | NATIONALE. */
  roadFilter: string | null;
  /** Pictogrammes dans le texte du flash affiché (sans effet sur l'audio). */
  flashIcons: boolean;
}

export interface SyncConfigRequest {
  name: string;
  sourceType: SyncSourceType;
  host: string;
  port: number;
  user: string;
  password?: string;       // vide ⇒ on conserve l'existant
  remoteDir: string;
  baseUrl: string;
  startSequence: number;
  enabled: boolean;
  pollSeconds: number;
  sca: string;
  radioZone: string;
  perimeterEnabled: boolean;
  roadFilter: string;
  flashIcons: boolean;
}

export interface SyncResult {
  ok: boolean;
  message: string;
  lastSequence: number | null;
  ingestedCount: number;
  snapshotIngested: boolean;
  keepAliveAt: string | null;
}
