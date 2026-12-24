import { Injectable } from '@angular/core';

/**
 * Position de l'appareil, pour le filtre par rayon.
 *
 * <p>Le service ne rejette jamais : une position refusée, indisponible ou trop
 * lente rend `null`, et l'appelant retombe alors sur le filtre par zone. Une
 * permission refusée ne doit pas empêcher de produire un flash.
 */
@Injectable({ providedIn: 'root' })
export class PositionService {
  /**
   * Position courante, ou `null` si elle ne peut pas être obtenue.
   *
   * <p>Une position vieille de deux minutes est acceptée : à l'échelle d'un
   * trajet, elle décrit encore le secteur, et elle évite d'attendre le GPS à
   * chaque flash.
   */
  actuelle(): Promise<{ lat: number; lon: number } | null> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 120_000 },
      );
    });
  }
}
