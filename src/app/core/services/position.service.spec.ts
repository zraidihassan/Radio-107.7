import { TestBed } from '@angular/core/testing';
import { PositionService } from './position.service';

/**
 * Les quatre réponses possibles de l'appareil, et la phrase qui les accompagne :
 * c'est cette phrase que l'utilisateur lit quand le rayon ne peut pas s'appliquer.
 */
describe('PositionService', () => {
  let service: PositionService;
  const geolocationInitiale = Object.getOwnPropertyDescriptor(navigator, 'geolocation');
  const permissionsInitiales = Object.getOwnPropertyDescriptor(navigator, 'permissions');

  function geolocalisation(reponse: 'ok' | 'refus' | 'echec'): void {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback, ko: PositionErrorCallback) => {
          if (reponse === 'ok') {
            ok({ coords: { latitude: 48.5831, longitude: 7.7455, accuracy: 20 } } as GeolocationPosition);
          } else if (reponse === 'refus') {
            ko({ code: 1 } as GeolocationPositionError);
          } else {
            ko({ code: 2 } as GeolocationPositionError);
          }
        },
      },
    });
  }

  function permissions(etat: string): void {
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve({ state: etat }) },
    });
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [PositionService] });
    service = TestBed.inject(PositionService);
  });

  afterEach(() => {
    if (geolocationInitiale) {
      Object.defineProperty(navigator, 'geolocation', geolocationInitiale);
    } else {
      delete (navigator as { geolocation?: unknown }).geolocation;
    }
    if (permissionsInitiales) {
      Object.defineProperty(navigator, 'permissions', permissionsInitiales);
    } else {
      delete (navigator as { permissions?: unknown }).permissions;
    }
  });

  it('rend les coordonnées quand la position arrive', async () => {
    permissions('granted');
    geolocalisation('ok');

    const r = await service.actuelle();

    expect(r).toEqual({ etat: 'ok', lat: 48.5831, lon: 7.7455, precision: 20 });
    expect(service.message(r)).toContain('48.5831');
  });

  it('nomme le blocage quand le navigateur a enregistré un refus', async () => {
    permissions('denied');
    geolocalisation('ok');

    const r = await service.actuelle();

    expect(r.etat).toBe('refusee');
    expect(service.message(r)).toContain('cadenas');
  });

  it('distingue une position introuvable d’un refus', async () => {
    permissions('prompt');
    geolocalisation('echec');

    const r = await service.actuelle();

    expect(r.etat).toBe('echec');
    expect(service.message(r)).toContain('localisation du téléphone');
  });

  it('signale une application sans géolocalisation', async () => {
    // `delete` révélerait la géolocalisation du prototype : il faut la masquer.
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined });

    const r = await service.actuelle();

    expect(r.etat).toBe('indisponible');
    expect(service.message(r)).toContain('filtre par zone');
  });
});
