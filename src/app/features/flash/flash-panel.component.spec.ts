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
 */
describe('FlashPanelComponent — plafond', () => {
  const base = environment.apiBaseUrl;
  let http: HttpTestingController;
  let quota: QuotaFlashService;
  let fixture: ComponentFixture<FlashPanelComponent>;

  const bulletin = {
    id: 1, text: 'Un flash', segments: [], createdAt: '2026-03-10T09:00:00Z',
  };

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

  it('réserve la place avant d’appeler l’API', async () => {
    await monter();

    generer();

    // À cet instant la requête est partie et le compteur doit déjà être à un.
    http.expectOne(`${base}/flash`).flush(bulletin);
    expect(quota.utilisees()).toBe(1);
  });

  it('n’appelle pas l’API quand le plafond est atteint', async () => {
    await monter();
    for (let i = 0; i < QuotaFlashService.PLAFOND; i++) {
      quota.reserver();
    }

    generer();

    http.expectNone(`${base}/flash`);
    expect(quota.utilisees()).toBe(QuotaFlashService.PLAFOND);
  });

  it('refuse la génération concurrente au-delà du plafond', async () => {
    await monter();
    quota.reserver();
    quota.reserver();

    // Deux générations parties avant que la première ne réponde : une seule doit
    // obtenir la dernière place.
    generer();
    generer();

    const requetes = http.match(`${base}/flash`);
    expect(requetes.length).toBe(1);
    requetes[0].flush(bulletin);
    expect(quota.utilisees()).toBe(3);
  });

  it('rend la place quand la génération échoue', async () => {
    await monter();

    generer();
    http.expectOne(`${base}/flash`).flush(
      { detail: 'panne' }, { status: 500, statusText: 'Server Error' });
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
