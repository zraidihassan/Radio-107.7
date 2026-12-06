import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FlashPanelComponent } from './flash-panel.component';
import { QuotaFlashService } from '../../core/services/quota-flash.service';
import { AuthService, Me } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';

/**
 * Génération de flash et plafond de la version gratuite.
 *
 * <p>Le point éprouvé ici est l'ordre : la place doit être prise AVANT l'appel, pas
 * après son succès. Sinon deux générations parties en parallèle — deux onglets, ou
 * deux clics rapprochés — lisent le même compteur libre et consomment la même
 * dernière place, ce qui laisse passer un quatrième flash.
 *
 * <p>La génération passe par `fetch` (flux NDJSON), donc hors de `HttpTestingController` :
 * c'est `fetch` qui est remplacé ci-dessous. Les autres appels du panneau — la liste des
 * modèles, l'identité — restent sur `HttpClient` et sont vus par le contrôleur de test.
 */
describe('FlashPanelComponent — plafond', () => {
  const base = environment.apiBaseUrl;
  let http: HttpTestingController;
  let quota: QuotaFlashService;
  let fixture: ComponentFixture<FlashPanelComponent>;
  let fetchInitial: typeof fetch;

  const bulletin = {
    id: '1', text: 'Un flash', segments: [], audioUrl: '/files/1.wav',
    sampleRateHz: 48000, durationMs: 1000, status: 'READY',
    createdAt: '2026-03-10T09:00:00Z',
  };

  /** Réponse en flux : les lignes NDJSON fournies, puis la fin. */
  function reponseFlux(lignes: string[]): Response {
    const encodeur = new TextEncoder();
    const corps = new ReadableStream<Uint8Array>({
      start(controleur) {
        for (const ligne of lignes) {
          controleur.enqueue(encodeur.encode(ligne + '\n'));
        }
        controleur.close();
      },
    });
    return new Response(corps, {
      status: 200,
      headers: { 'Content-Type': 'application/x-ndjson' },
    });
  }

  /** Remplace `fetch` et retient les appels, pour compter ce qui part réellement. */
  function espionnerFetch(reponse: () => Response): jasmine.Spy {
    const espion = jasmine.createSpy('fetch').and.callFake(() => Promise.resolve(reponse()));
    (globalThis as { fetch: unknown }).fetch = espion;
    return espion;
  }

  /** Monte le panneau pour un compte ordinaire, session déjà ouverte. */
  async function monter(): Promise<void> {
    // Le compteur est persisté : sans cette remise à zéro, un test hérite des
    // réservations du précédent et le panneau refuse de générer.
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    quota = TestBed.inject(QuotaFlashService);

    const restauration = TestBed.inject(AuthService).restore();
    http.expectOne(`${base}/auth/me`).flush(compte());
    await restauration;

    quota.basculerSur('demo');
    TestBed.flushEffects();

    fixture = TestBed.createComponent(FlashPanelComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/flash/models`).flush([]);
    fixture.detectChanges();
  }

  const generer = (): void => fixture.componentInstance.generate();

  /**
   * Attend que la génération soit terminée, en laissant tourner les tours de boucle.
   *
   * <p>Une attente fixe serait un pari sur le nombre de micro-tâches que prend la
   * lecture du flux ; on attend donc la condition réelle, avec une borne pour que le
   * test échoue au lieu de tourner indéfiniment si elle n'arrive jamais.
   */
  const attendreFin = async (): Promise<void> => {
    for (let i = 0; i < 200 && fixture.componentInstance.loading(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  };

  beforeEach(() => {
    fetchInitial = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = fetchInitial;
  });

  it('réserve la place avant d’appeler l’API', async () => {
    await monter();
    const fetchEspion = espionnerFetch(() => reponseFlux([]));

    generer();

    // À cet instant la requête est partie et le compteur doit déjà être à un.
    expect(fetchEspion).toHaveBeenCalledTimes(1);
    expect(quota.utilisees()).toBe(1);
  });

  it('appelle le flux et non l’ancienne route de génération', async () => {
    await monter();
    const fetchEspion = espionnerFetch(() => reponseFlux([]));

    generer();

    const url = fetchEspion.calls.mostRecent().args[0] as string;
    expect(url).toBe(`${base}/flash/stream`);
    // La route POST /api/v1/flash n'existe plus côté serveur : l'appeler donnait
    // un 500 opaque au lieu d'un flash.
    expect(url).not.toBe(`${base}/flash`);
  });

  it('n’appelle pas l’API quand le plafond est atteint', async () => {
    await monter();
    const fetchEspion = espionnerFetch(() => reponseFlux([]));
    for (let i = 0; i < QuotaFlashService.PLAFOND; i++) {
      quota.reserver();
    }

    generer();

    expect(fetchEspion).not.toHaveBeenCalled();
    expect(quota.utilisees()).toBe(QuotaFlashService.PLAFOND);
  });

  it('refuse la génération concurrente au-delà du plafond', async () => {
    await monter();
    const fetchEspion = espionnerFetch(() => reponseFlux([]));
    quota.reserver();
    quota.reserver();

    // Deux générations parties avant que la première ne réponde : une seule doit
    // obtenir la dernière place.
    generer();
    generer();

    expect(fetchEspion).toHaveBeenCalledTimes(1);
    expect(quota.utilisees()).toBe(3);
  });

  it('affiche le flash publié dans le flux', async () => {
    await monter();
    espionnerFetch(() => reponseFlux([JSON.stringify({ flash: bulletin })]));

    generer();
    await attendreFin();
    fixture.detectChanges();

    expect(fixture.componentInstance.flash()?.text).toBe('Un flash');
    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('affiche le jalon en cours pendant la génération', async () => {
    await monter();
    espionnerFetch(() => reponseFlux([
      JSON.stringify({ etape: 'PREPARATION', libelle: 'Préparation…' }),
      JSON.stringify({ flash: bulletin }),
    ]));

    generer();
    await attendreFin();
    fixture.detectChanges();

    // Le jalon est effacé dès le flash reçu : la génération est finie.
    expect(fixture.componentInstance.etape()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Un flash');
  });

  it('rend la place quand le flux publie une erreur', async () => {
    await monter();
    espionnerFetch(() => reponseFlux([
      JSON.stringify({ erreur: 'Périmètre sans événement' }),
    ]));

    generer();
    await attendreFin();
    fixture.detectChanges();

    expect(quota.utilisees()).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Périmètre sans événement');
  });

  it('rend la place quand la génération échoue en code HTTP', async () => {
    await monter();
    espionnerFetch(() => new Response(
      JSON.stringify({ detail: 'panne' }),
      { status: 500, headers: { 'Content-Type': 'application/problem+json' } }));

    generer();
    await attendreFin();
    fixture.detectChanges();

    expect(quota.utilisees()).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('panne');
  });
});

/** Compte client ordinaire, tel que le renvoie l'API. */
function compte(surcharge: Partial<Me> = {}): Me {
  return {
    username: 'demo',
    role: 'CLIENT',
    perimeter: 'VINCI',
    zone: null,
    lang: 'fr',
    admin: false,
    perimeterChosen: true,
    ...surcharge,
  };
}
