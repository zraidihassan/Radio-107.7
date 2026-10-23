/**
 * Une action consignée au journal d'activité, telle que la renvoie
 * `/api/v1/admin/activity`.
 *
 * <p>Aucun corps de requête n'est transmis : on sait qu'une question a été posée au
 * chatbot, pas laquelle. Un envoi RAG transporte un fichier entier et une connexion
 * un mot de passe — la trace s'arrête donc à l'action.
 */
export interface UserActivity {
  /** `null` pour une requête non authentifiée : une connexion refusée, notamment. */
  username: string | null;
  perimeter: string | null;
  method: string;
  path: string;
  /** Code HTTP : distingue une action réussie d'un refus. */
  status: number;
  durationMs: number;
  timestamp: string;
}

/**
 * Traduit `POST /api/v1/chat/abc/messages` en « Question au chatbot ».
 *
 * <p>Le journal stocke la requête HTTP, qui est exacte mais illisible pour qui
 * regarde l'écran. La correspondance est tenue ici, côté affichage, et non en base :
 * elle change au rythme des endpoints, alors que les lignes déjà écrites, elles, ne
 * se réécrivent pas.
 *
 * <p>Premier motif correspondant retenu, donc l'ordre compte : la diffusion d'un
 * flash doit être reconnue avant le `POST /flash` générique.
 */
const LIBELLES: ReadonlyArray<readonly [RegExp, string]> = [
  [/^POST \/api\/v1\/flash\/[^/]+\/broadcast$/, 'Diffusion du flash à l’antenne'],
  [/^POST \/api\/v1\/flash$/, 'Génération d’un flash'],
  [/^DELETE \/api\/v1\/flash\/pending$/, 'Purge des flashs en attente'],
  [/^POST \/api\/v1\/chat\/.*\/messages$/, 'Question au chatbot'],
  [/^POST \/api\/v1\/rag\/ingest$/, 'Envoi d’un document au RAG'],
  [/^POST \/api\/v1\/rag\/query$/, 'Interrogation du RAG'],
  [/^DELETE \/api\/v1\/rag\/documents/, 'Suppression de documents RAG'],
  [/^POST \/api\/v1\/media\/pdf$/, 'Export PDF'],
  [/^POST \/api\/v1\/media\/audio$/, 'Synthèse audio'],
  [/^POST \/api\/v1\/media\/video$/, 'Génération vidéo'],
  [/^POST \/api\/v1\/auth\/login$/, 'Connexion'],
  [/^POST \/api\/v1\/auth\/logout$/, 'Déconnexion'],
  [/^PUT \/api\/v1\/auth\/me\/zone$/, 'Changement de zone de diffusion'],
  [/^PUT \/api\/v1\/auth\/me\/lang$/, 'Changement de langue'],
  [/^POST \/api\/v1\/admin\/users$/, 'Création d’un compte'],
  [/^POST \/api\/v1\/events$/, 'Ingestion d’événements'],
  [/^DELETE \/api\/v1\/events$/, 'Purge des événements'],
  [/^(PUT|POST) \/api\/v1\/llm\//, 'Réglage du moteur de génération'],
  [/^(PUT|POST) \/api\/v1\/tts\//, 'Réglage de la voix'],
  [/^(PUT|POST) \/api\/v1\/sync\/datex\//, 'Synchronisation DATEX'],
  [/^(PUT|POST|DELETE) \/api\/v1\/network\//, 'Référentiel des concessions'],
  [/^(PUT|POST) \/api\/v1\/mapping\//, 'Mapping des sources'],
  [/^(PUT|POST) \/api\/v1\/vms\//, 'Panneaux à message variable'],
];

/** Libellé lisible d'une action ; à défaut, la requête brute, qui reste exacte. */
export function libelle(a: UserActivity): string {
  const requete = `${a.method} ${a.path}`;
  return LIBELLES.find(([motif]) => motif.test(requete))?.[1] ?? requete;
}
