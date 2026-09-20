import { DestroyRef, Injectable, computed, signal } from '@angular/core';

/**
 * Compte les panneaux modaux ouverts (Configuration, Mapping, Zones…).
 *
 * <p>La bulle du chatbot est en position fixe au-dessus de tout (z-index 1000) :
 * sur un téléphone elle recouvre le coin bas-droit d'une modale, donc son bouton
 * « Enregistrer ». Plutôt que d'empiler les z-index — la bulle DOIT rester
 * au-dessus du contenu de la page — on l'efface tant qu'une modale est ouverte.
 *
 * <p>Un compteur et non un booléen : deux panneaux peuvent se superposer, et la
 * fermeture du second ne doit pas faire réapparaître la bulle sous le premier.
 */
@Injectable({ providedIn: 'root' })
export class OverlayService {
  private readonly count = signal(0);

  /** Vrai dès qu'au moins un panneau modal est affiché. */
  readonly any = computed(() => this.count() > 0);

  /**
   * À appeler depuis un composant modal en lui passant son {@code DestroyRef} :
   * le panneau se déclare ouvert et se retire tout seul à sa destruction, y
   * compris s'il disparaît sans passer par son bouton de fermeture
   * (déconnexion, changement de compte).
   */
  registerOpen(destroyRef: DestroyRef): void {
    this.count.update((n) => n + 1);
    destroyRef.onDestroy(() => this.count.update((n) => Math.max(0, n - 1)));
  }
}
