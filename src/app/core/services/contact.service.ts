import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Message adressé à l'exploitant depuis le formulaire « Contactez-nous ». */
export interface ContactRequest {
  subject: string;
  message: string;
}

/**
 * Envoi d'un message au support.
 *
 * <p>L'adresse du destinataire n'est pas un paramètre : elle est fixée par le
 * serveur. La laisser transiter par l'IHM en ferait un champ modifiable, donc un
 * moyen d'expédier du courrier depuis le domaine de l'exploitant vers n'importe
 * quelle adresse.
 *
 * <p>Le plafond de 2000 caractères est vérifié des deux côtés : ici pour arrêter
 * la saisie avant l'envoi, et par l'API qui reste seul juge.
 */
@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  /** Longueur maximale du message, imposée par la spécification du formulaire. */
  static readonly MAX_MESSAGE = 2000;

  envoyer(demande: ContactRequest, image: File | null): Observable<void> {
    const form = new FormData();
    form.append('subject', demande.subject);
    form.append('message', demande.message);
    if (image) {
      form.append('image', image, image.name);
    }
    return this.http.post<void>(`${this.base}/contact`, form);
  }
}
