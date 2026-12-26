import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FlashService } from './flash.service';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';
import { memoriserJetonCsrf } from '../interceptors/csrf-token';

/**
 * Le flux de génération contourne les intercepteurs : cookies, jeton CSRF et retour
 * à l'écran de connexion sont reproduits à la main. Ces tests fixent ces trois
 * reprises, parce que les oublier ne casse rien visiblement — on obtient un 403 ou
 * une session muette au lieu d'une erreur claire.
 */
describe('FlashService — flux de génération', () => {
  const base = environment.apiBaseUrl;
  let service: FlashService;
  let fetchInitial: typeof fetch;

  /** Réponse NDJSON, une ligne par événement. */
  function flux(lignes: string[]): Response {
    const encodeur = new TextEncoder();
    return new Response(new ReadableStream<Uint8Array>({
      start(controleur) {
        for (const ligne of lignes) {
          controleur.enqueue(encodeur.encode(ligne + '\n'));
        }
        controleur.close();
      },
    }), { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } });
  }

  function espionnerFetch(reponse: () => Response): jasmine.Spy {
    const espion = jasmine.createSpy('fetch').and.callFake(() => Promise.resolve(reponse()));
    (globalThis as { fetch: unknown }).fetch = espion;
    return espion;
  }

  /** Recueille les evenements, et l'erreur eventuelle. */
  async function derouler(): Promise<{ evenements: unknown[]; erreur: Error | null }> {
    const evenements: unknown[] = [];
    let erreur: Error | null = null;
    await new Promise<void>((resolve) => {
      service.generateStream({}).subscribe({
        next: (e) => evenements.push(e),
        error: (e) => { erreur = e; resolve(); },
        complete: () => resolve(),
      });
    });
    return { evenements, erreur };
  }

  /** Ouvre une session dont le filtre du compte est celui donné. */
  async function session(filtreMode: 'ZONE' | 'POSITION'): Promise<void> {
    const http = TestBed.inject(HttpTestingController);
    const restauration = TestBed.inject(AuthService).restore();
    http.expectOne(`${base}/auth/me`).flush({
      username: 'demo', role: 'CLIENT', perimeter: 'DIT', zone: null,
      lang: 'fr', admin: false, perimeterChosen: true, filtreMode, rayonKm: 10,
    });
    await restauration;
  }

  /** Geoposition simulée ; `refus` reproduit un utilisateur qui dit non. */
  function geolocalisation(refus = false): void {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback, ko: PositionErrorCallback) =>
          refus ? ko({ code: 1 } as GeolocationPositionError)
               : ok({ coords: { latitude: 45.5, longitude: 4.3 } } as GeolocationPosition),
      },
    });
  }

  beforeEach(() => {
    fetchInitial = globalThis.fetch;
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FlashService);
  });

  afterEach(() => {
    globalThis.fetch = fetchInitial;
  });

  it('n’envoie pas de position quand le compte filtre par zone', async () => {
    await session('ZONE');
    const espion = espionnerFetch(() => flux([]));

    await derouler();

    const options = espion.calls.mostRecent().args[1] as RequestInit;
    expect(JSON.parse(options.body as string)).toEqual({});
  });

  it('joint la position au flash quand le compte filtre par rayon', async () => {
    await session('POSITION');
    geolocalisation();
    const espion = espionnerFetch(() => flux([]));

    await derouler();

    const options = espion.calls.mostRecent().args[1] as RequestInit;
    expect(JSON.parse(options.body as string)).toEqual({ lat: 45.5, lon: 4.3 });
  });

  it('refuse le flash quand la position est indisponible en mode rayon', async () => {
    await session('POSITION');
    geolocalisation(true);
    const espion = espionnerFetch(() => flux([]));

    const { erreur } = await derouler();

    // Rien ne part : la zone ne doit pas se substituer au rayon.
    expect(espion.calls.count()).toBe(0);
    expect(erreur?.message).toContain('Localisation bloquée');
  });

  it('vise la route en flux', async () => {
    const espion = espionnerFetch(() => flux([]));
    await derouler();
    expect(espion.calls.mostRecent().args[0]).toBe(`${base}/flash/stream`);
  });

  it('envoie les cookies malgré une origine absolue', async () => {
    const espion = espionnerFetch(() => flux([]));
    await derouler();
    const options = espion.calls.mostRecent().args[1] as RequestInit;
    // `same-origin` laisserait la session de côté : l'API n'est pas sur l'origine
    // de la page en WebView Capacitor.
    expect(options.credentials).toBe('include');
  });

  it('rejoue le jeton mémorisé par l’intercepteur', async () => {
    memoriserJetonCsrf('jeton-123');
    const espion = espionnerFetch(() => flux([]));
    await derouler();
    const options = espion.calls.mostRecent().args[1] as RequestInit;
    expect((options.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('jeton-123');
  });

  it('décode les jalons, le flash et l’erreur du flux', async () => {
    espionnerFetch(() => flux([
      JSON.stringify({ etape: 'PREPARATION', libelle: 'Préparation…' }),
      JSON.stringify({ flash: { id: '1', text: 'Un flash' } }),
      JSON.stringify({ erreur: 'Plafond atteint' }),
    ]));

    const { evenements } = await derouler();

    expect(evenements).toEqual([
      { kind: 'etape', libelle: 'Préparation…' },
      { kind: 'flash', flash: { id: '1', text: 'Un flash' } },
      { kind: 'erreur', message: 'Plafond atteint' },
    ]);
  });

  it('ignore une ligne illisible sans rompre le flux', async () => {
    espionnerFetch(() => flux(['pas du json', JSON.stringify({ libelle: 'Suite' })]));
    const { evenements } = await derouler();
    expect(evenements).toEqual([{ kind: 'etape', libelle: 'Suite' }]);
  });

  it('remonte le message métier d’un échec HTTP', async () => {
    espionnerFetch(() => new Response(
      JSON.stringify({ detail: 'Périmètre sans événement' }),
      { status: 500, headers: { 'Content-Type': 'application/problem+json' } }));

    const { erreur } = await derouler();

    expect(erreur?.message).toBe('Périmètre sans événement');
  });
});
