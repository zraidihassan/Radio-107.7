import { Injectable } from '@angular/core';

/** Ce que l'appareil a répondu à la demande de position. */
export type ResultatPosition =
  | { etat: 'ok'; lat: number; lon: number; precision: number }
  | { etat: 'refusee' }
  | { etat: 'indisponible' }
  | { etat: 'echec' };

/**
 * Position de l'appareil, pour le filtre par rayon.
 *
 * <p>Le service ne rejette jamais : il dit pourquoi la position manque, pour que
 * l'appelant distingue une autorisation refusée — que l'utilisateur peut lever —
 * d'un appareil incapable de la fournir. Sans position, le rayon ne s'applique
 * pas, et le flash doit le dire plutôt que de répondre depuis la zone.
 */
@Injectable({ providedIn: 'root' })
export class PositionService {
  /**
   * Position courante, ou la raison de son absence.
   *
   * <p>Une position vieille de deux minutes est acceptée : à l'échelle d'un
   * trajet, elle décrit encore le secteur, et elle évite d'attendre le GPS à
   * chaque flash.
   */
  async actuelle(): Promise<ResultatPosition> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return { etat: 'indisponible' };
    }
    if (await this.refusee()) {
      return { etat: 'refusee' };
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({
          etat: 'ok',
          lat: p.coords.latitude,
          lon: p.coords.longitude,
          precision: p.coords.accuracy ?? 0,
        }),
        (e) => resolve(e?.code === 1 ? { etat: 'refusee' } : { etat: 'echec' }),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
      );
    });
  }

  /** Phrase à montrer à l'utilisateur, avec le geste qui débloque chaque cas. */
  message(r: ResultatPosition): string {
    switch (r.etat) {
      case 'ok':
        return `Position obtenue : ${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}`
          + (r.precision > 0 ? ` (± ${Math.round(r.precision)} m).` : '.');
      case 'refusee':
        return 'Localisation bloquée pour ce site. Ouvrez les réglages du navigateur '
          + '(icône cadenas → Autorisations), autorisez la localisation, puis réessayez.';
      case 'indisponible':
        return 'La localisation n’est pas disponible dans cette application. '
          + 'Mettez-la à jour, ou utilisez le filtre par zone.';
      case 'echec':
        return 'Position introuvable : vérifiez que la localisation du téléphone est '
          + 'activée, puis réessayez.';
    }
  }

  /** Vrai si le navigateur a déjà enregistré un refus pour cette origine. */
  private async refusee(): Promise<boolean> {
    try {
      const permissions = (navigator as Navigator & {
        permissions?: { query(d: { name: string }): Promise<{ state: string }> };
      }).permissions;
      if (!permissions?.query) {
        return false;
      }
      const etat = await permissions.query({ name: 'geolocation' });
      return etat?.state === 'denied';
    } catch {
      // Permissions API absente ou requête refusée : la tentative réelle tranchera.
      return false;
    }
  }
}
