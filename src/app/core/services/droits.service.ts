import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';

/**
 * Ce que le compte connecté a le droit d'ouvrir.
 *
 * <p>Ces règles étaient éparpillées dans les gabarits, chacune sous sa condition.
 * Elles se lisent ici d'un seul tenant, ce qui évite qu'un panneau perde sa
 * restriction au fil d'une refonte — le cas s'était déjà produit pour la bascule
 * de langue.
 *
 * <p>Aucune ne dépend de l'endroit d'où l'on vient : un compte garde les mêmes
 * droits sur le web et dans l'application installée. Seul le métier, lu dans
 * l'attribut `professionnelAutoroute` du serveur, décide.
 *
 * <p>L'IHM ne protège rien : les mêmes règles sont tenues par l'API, qui refuse de
 * toute façon les écritures d'administration à un compte client. Masquer un bouton
 * évite seulement de proposer une action vouée au refus.
 */
@Injectable({ providedIn: 'root' })
export class DroitsService {
  private readonly auth = inject(AuthService);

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
   * Assistant documentaire (RAG) : même règle que l'onglet DATEX, et pour la même
   * raison. Les deux manipulent la base et le flux d'entrée COMMUNS à toutes les
   * sociétés ; seul le métier de l'autoroute les exploite.
   *
   * <p>Le mode d'exécution n'entre pas en jeu : un compte professionnel garde le
   * RAG sur téléphone comme sur le web. La règle antérieure distinguait les deux
   * — administrateur partout, réseaux VINCI/SANEF/DIT sur le web seulement — si
   * bien qu'un même compte perdait la base documentaire en ouvrant l'application
   * installée, sans qu'aucune règle métier n'explique cet écart.
   */
  readonly rag = computed(() => this.auth.estProfessionnelAutoroute());
}
