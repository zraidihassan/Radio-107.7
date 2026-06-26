// Modèles de l'API de mapping (configuration des sources d'ingestion VMS).

export interface FieldRule {
  target: string;                       // champ canonique (cf. /target-fields)
  sourcePath: string;                   // chemin JSON source (ex. "message.text")
  valueMap: Record<string, string>;     // correspondances de valeurs (peut être vide)
  defaultValue: string | null;          // valeur par défaut si absent
}

export interface MappingProfile {
  name: string;
  recordsPath: string | null;           // chemin vers un tableau (1 message -> N panneaux)
  fields: FieldRule[];
}

export interface VmsMessage {
  informationType: string | null;
  situationReference: string | null;
  text: string | null;
  pictograms: string[];
}

export interface Vms {
  id: string;
  location: string;
  operatingStatus: string | null;
  fault: boolean;
  messages: VmsMessage[];
}

export interface MappingPreview {
  results: Vms[];
  errors: string[];
}
