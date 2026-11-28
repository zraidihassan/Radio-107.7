import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from './auth.service';
import { NATIF } from '../platform';

/**
 * Ce que le compte connecté a le droit d'ouvrir, selon l'endroit d'où il vient.
 *
 * <p>Ces règles étaient éparpillées dans les gabarits, chacune sous sa condition.
 * Elles se lisent ici d'un seul tenant, ce qui évite qu'un panneau perde sa
 * restriction au fil d'une refonte — le cas s'était déjà produit pour la bascule
 * de langue.
 *
 * <p>L'IHM ne protège rien : les mêmes règles sont tenues par l'API, qui refuse de
 * toute façon les écritures d'administration à un compte client. Masquer un bouton
 * évite seulement de proposer une action vouée au refus.
 */
@Injectable({ providedIn: 'root' })
export class DroitsService {
  private readonly auth = inject(AuthService);

  /** Périmètres autorisés à interroger l'assistant documentaire. */
  private static readonly RAG_WEB = ['ADMIN', 'SANEF', 'VINCI', 'DIT'];

  /**
   * Vrai dans l'application installée sur téléphone (Capacitor), faux dans un
   * navigateur — y compris celui d'un téléphone.
   *
   * <p>La distinction porte sur le mode d'exécution, non sur la taille de l'écran :
   * un téléphone qui ouvre le site se comporte comme le web, et garde donc les
   * droits du web.
   */
  readonly mobile = NATIF;

  /**
   * Onglet DATEX du paramétrage : source distante, identifiants SFTP, lancement
   * des synchronisations.
   *
   * <p>Fermé aux comptes mobiles, sauf à l'administrateur : c'est un réglage
   * d'exploitation, pas une préférence, et l'application installée n'a pas à
   * exposer une source de fichiers à un utilisateur de terrain.
   */
  readonly ongletDatex = computed(() => this.auth.isAdmin() || !this.mobile);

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
   * <p>Sur mobile, réservé à l'administrateur. Sur le web, ouvert aux quatre
   * réseaux qui alimentent la base documentaire — VINCI, SANEF, DIT et
   * l'administrateur. {@code AUTRES} n'y figure pas : ce périmètre regroupe des
   * sociétés dont les documents ne sont pas indexés, et le modèle répondrait
   * depuis la base des autres.
   *
   * <p>Le changement de périmètre, lui, reste possible : la règle se réévalue
   * d'elle-même, puisqu'elle lit un signal.
   */
  readonly rag = computed(() => {
    const me = this.auth.me();
    if (me === null) {
      return false;
    }
    if (me.admin) {
      return true;
    }
    if (this.mobile) {
      return false;
    }
    return DroitsService.RAG_WEB.includes((me.perimeter ?? '').toUpperCase());
  });
}
