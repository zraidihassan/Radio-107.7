import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PerimetreComponent } from './perimetre.component';
import { environment } from '../../../environments/environment';
import { Me } from '../../core/services/auth.service';

/**
 * Choix du réseau, juste après la création du compte.
 *
 * <p>Le point du ticket : c'est ce que voit un nouvel inscrit, et non un compte
 * déjà installé. L'écran doit donc n'offrir que les réseaux du référentiel — ni
 * « tout », qui lèverait la restriction, ni « aucun », qui laisserait le compte
 * sans rien voir — et transmettre le choix retenu.
 */
describe('PerimetreComponent', () => {
  const base = environment.apiBaseUrl;

  let fixture: ComponentFixture<PerimetreComponent>;
  let http: HttpTestingController;

  const boutons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.reseau'));

  const bouton = (nom: string): HTMLButtonElement =>
    boutons().find((b) => (b.textContent ?? '').includes(nom))!;

  /** Laisse les promesses du composant se résoudre, puis rafraîchit la vue. */
  async function laisserFaire(): Promise<void> {
    await new Promise((resoudre) => setTimeout(resoudre, 0));
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(PerimetreComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('propose les quatre réseaux du référentiel', () => {
    const noms = boutons().map((b) => b.querySelector('.nom')?.textContent?.trim());

    expect(noms).toEqual(['VINCI', 'SANEF', 'Autres réseaux', 'Réseau national']);
  });

  it('n’offre ni « tout » ni « aucun » : le compte resterait sans périmètre', () => {
    const noms = boutons().map((b) => (b.textContent ?? '').toLowerCase());

    expect(noms.some((n) => n.includes('tout'))).toBeFalse();
    expect(noms.some((n) => n.includes('aucun'))).toBeFalse();
  });

  it('enregistre le réseau choisi', async () => {
    bouton('SANEF').click();

    const requete = http.expectOne(`${base}/auth/me/perimeter`);
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ perimeter: 'SANEF' });
    requete.flush(compte({ perimeter: 'SANEF', perimeterChosen: true }));
    await laisserFaire();

    expect(fixture.nativeElement.querySelector('.err')).toBeNull();
  });

  it('dit que le choix a échoué, et laisse réessayer', async () => {
    bouton('VINCI').click();

    http.expectOne(`${base}/auth/me/perimeter`).flush(
      { detail: 'refus' }, { status: 500, statusText: 'Server Error' });
    await laisserFaire();

    expect(fixture.nativeElement.querySelector('.err').textContent)
      .toContain('Réessayez');
    expect(bouton('VINCI').disabled).toBeFalse();
  });

  it('n’envoie qu’un appel quand on clique deux fois coup sur coup', async () => {
    const vinci = bouton('VINCI');
    vinci.click();
    vinci.click();

    http.expectOne(`${base}/auth/me/perimeter`).flush(
      compte({ perimeter: 'VINCI', perimeterChosen: true }));
    await laisserFaire();

    http.expectNone(`${base}/auth/me/perimeter`);
  });

  it('offre une sortie : un compte qui ne veut pas choisir doit pouvoir partir', () => {
    expect(fixture.nativeElement.querySelector('.quitter')).not.toBeNull();
  });
});

/** Compte minimal tel que le renvoie l'API. */
function compte(surcharge: Partial<Me> = {}): Me {
  return {
    username: 'demo',
    role: 'USER',
    perimeter: 'DIT',
    zone: null,
    lang: 'fr',
    admin: false,
    perimeterChosen: true,
    ...surcharge,
  };
}
