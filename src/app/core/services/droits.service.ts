import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { MODE_NATIF } from '../platform';

/**
 * Ce que le compte connecté a le droit d'ouvrir.
 *
 * <p>Ces règles étaient éparpillées dans les gabarits, chacune sous sa condition.
 * Elles se lisent ici d'un seul tenant, ce qui évite qu'un panneau perde sa
 * restriction au fil d'une refonte — le cas s'était déjà produit pour la bascule
 * de langue.
 *
 * <p>Le métier, lu dans l'attribut `professionnelAutoroute` du serveur, décide
 * pour l'onglet DATEX. L'assistant documentaire y ajoute une seconde condition :
 * il reste réservé à l'administrateur dans l'application installée.
 *
 * <p>L'IHM ne protège rien : les mêmes règles sont tenues par l'API, qui refuse de
 * toute façon les écritures d'administration à un compte client. Masquer un bouton
 * évite seulement de proposer une action vouée au refus.
 */
@Injectable({ providedIn: 'root' })
export class DroitsService {
  private readonly auth = inject(AuthService);
  private readonly mobile = inject(MODE_NATIF);

  /**
   * Onglet DATEX du paramétrage : source distante, identifiants SFTP, lancement
   * des synchronisations.
   *
   * <p>Réservé aux comptes dont le métier est l'exploitation autoroutière, et
   * fermé aux autres quel que soit l'appareil : le serveur porte cette règle
   * dans l'attribut `professionnelAutoroute`, que l'on interroge plutôt que de
   * la déduire du périmètre ici.
   *
   * <p>Le mode natif n'entre plus en jeu. Il décidait seul auparavant, si bien
   * qu'un compte AUTRES ouvrait l'onglet depuis un navigateur et le perdait sur
   * téléphone, sans qu'aucune règle métier n'explique cet écart.
   */
  readonly ongletDatex = computed(() => this.auth.estProfessionnelAutoroute());

  /**
   * Bouton « changer de zone », après la première connexion.
   *
   * <p>Fermé aux comptes DIT non administrateurs : pour eux la zone n'est pas une
   * préférence mais l'antenne d'une radio locale, fixée à la création du compte.
   * La règle existait déjà dans le panneau de paramétrage ; elle se tient ici pour
   * que les deux écrans ne puissent pas diverger.
   */
  readonly zoneModifiable = computed(() => {
    const me = this.auth.me();
    if (me === null) {
      return false;
    }
    return me.admin || me.perimeter !== 'DIT';
  });

  /**
   * Assistant documentaire (RAG).
   *
   * <p>Dans l'application installée, réservé à l'administrateur. Sur le web,
   * ouvert aux réseaux qui alimentent la base documentaire — VINCI, SANEF, DIT —
   * en plus de l'administrateur. `AUTRES` n'y figure pas : ce périmètre regroupe
   * des sociétés dont les documents ne sont pas indexés, et le modèle répondrait
   * depuis la base des autres.
   *
   * <p>La restriction mobile est une décision produit, pas un effet de bord : la
   * base commune n'est pas consultable depuis un téléphone, où l'usage est de
   * suivre le trafic. Elle se cumule avec la règle de métier, elle ne la remplace
   * pas.
   */
  readonly rag = computed(() => {
    if (!this.auth.estProfessionnelAutoroute()) {
      return false;
    }
    return this.auth.isAdmin() || !this.mobile;
  });
}
