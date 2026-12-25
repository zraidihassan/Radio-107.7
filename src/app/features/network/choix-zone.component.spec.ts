import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChoixZoneComponent } from './choix-zone.component';
import { environment } from '../../../environments/environment';
import { ConcessionZone } from '../../core/models/network.models';
import { AuthService, Me } from '../../core/services/auth.service';

/**
 * Choix de la zone de diffusion — la seconde étape du parcours d'un nouvel
 * inscrit, une fois son réseau retenu.
 *
 * <p>Les zones proposées sont celles du périmètre du compte ; le référentiel est
 * donc filtré. L'absence de zone n'est pas une erreur : « tout le réseau » reste
 * alors enregistrable.
 */
describe('ChoixZoneComponent', () => {
  const base = environment.apiBaseUrl;

  let http: HttpTestingController;

  const zones: ConcessionZone[] = [
    { id: 1, network: 'VINCI', name: 'ASF', departments: ['44'] },
    { id: 2, network: 'VINCI', name: 'Escota', departments: ['83'] },
    { id: 3, network: 'SANEF', name: 'SANEF', departments: ['59'] },
    { id: 4, network: 'DIT', name: 'Ouest', departments: ['35'] },
  ];

  /**
   * Monte le panneau pour un compte du périmètre donné.
   *
   * <p>La session est ouverte par le vrai chemin (`/auth/me`) : le panneau lit le
   * périmètre et la zone du compte dès sa construction, et c'est cette lecture
   * qu'on vérifie.
   */
  async function monter(
    perimetre: string,
    options: { liste?: ConcessionZone[]; zone?: string | null; filtreMode?: Me['filtreMode']; rayonKm?: number } = {},
  ): Promise<ComponentFixture<ChoixZoneComponent>> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);

    const restauration = TestBed.inject(AuthService).restore();
    http.expectOne(`${base}/auth/me`).flush(compte({
      perimeter: perimetre,
      zone: options.zone ?? null,
      filtreMode: options.filtreMode,
      rayonKm: options.rayonKm,
    }));
    await restauration;

    const fixture = TestBed.createComponent(ChoixZoneComponent);
    fixture.detectChanges();

    http.expectOne(`${base}/network/radio-zones`).flush(options.liste ?? zones);
    fixture.detectChanges();
    return fixture;
  }

  const options = (fixture: ComponentFixture<ChoixZoneComponent>): string[] =>
    Array.from(fixture.nativeElement.querySelectorAll('option'))
      .map((o) => (o as HTMLOptionElement).textContent?.trim() ?? '');

  const selection = (fixture: ComponentFixture<ChoixZoneComponent>): HTMLSelectElement =>
    fixture.nativeElement.querySelector('select') as HTMLSelectElement;

  const rayon = (fixture: ComponentFixture<ChoixZoneComponent>, km: number): HTMLButtonElement =>
    (Array.from(fixture.nativeElement.querySelectorAll('.rayons button')) as HTMLButtonElement[])
      .find((b) => (b.textContent ?? '').trim() === `${km} km`)!;

  const mode = (fixture: ComponentFixture<ChoixZoneComponent>, valeur: string): HTMLInputElement =>
    fixture.nativeElement.querySelector(`input[value="${valeur}"]`) as HTMLInputElement;

  const bouton = (fixture: ComponentFixture<ChoixZoneComponent>, texte: string): HTMLButtonElement =>
    (Array.from(fixture.nativeElement.querySelectorAll('.foot button')) as HTMLButtonElement[])
      .find((b) => (b.textContent ?? '').includes(texte))!;

  it('ne propose que les zones du réseau du compte', async () => {
    const fixture = await monter('VINCI');

    expect(options(fixture)).toEqual(['— tout le réseau —', 'ASF', 'Escota']);
    http.verify();
  });

  it('présente toutes les zones à un compte DIT, dont le découpage est départemental', async () => {
    const fixture = await monter('DIT');

    expect(options(fixture)).toEqual([
      '— tout le réseau —', 'ASF', 'Escota', 'Ouest', 'SANEF',
    ]);
    http.verify();
  });

  it('ne répète pas une zone portée par deux entrées du référentiel', async () => {
    const fixture = await monter('VINCI', {
      liste: [
        { id: 1, network: 'VINCI', name: 'ASF', departments: ['44'] },
        { id: 2, network: 'VINCI', name: 'ASF', departments: ['49'] },
      ],
    });

    expect(options(fixture)).toEqual(['— tout le réseau —', 'ASF']);
  });

  it('apparie le périmètre et le référentiel sans tenir compte de la casse ni des espaces', async () => {
    const fixture = await monter(' vinci ', {
      liste: [
        { id: 1, network: 'Vinci', name: 'ASF', departments: ['44'] },
        { id: 2, network: ' VINCI  ', name: 'Escota', departments: ['83'] },
        { id: 3, network: 'SANEF', name: 'SANEF', departments: ['59'] },
      ],
    });

    expect(options(fixture)).toEqual(['— tout le réseau —', 'ASF', 'Escota']);
  });

  it('présente à un compte AUTRES les zones hors VINCI et SANEF', async () => {
    const fixture = await monter('AUTRES', {
      liste: [
        { id: 1, network: 'VINCI', name: 'ASF', departments: ['44'] },
        { id: 2, network: 'SANEF', name: 'SANEF', departments: ['59'] },
        { id: 3, network: 'APRR', name: 'APRR', departments: ['21'] },
        { id: 4, network: 'COFIROUTE', name: 'Cofiroute', departments: ['37'] },
      ],
    });

    expect(options(fixture)).toEqual(['— tout le réseau —', 'APRR', 'Cofiroute']);
  });

  it('ne propose rien à un compte sans périmètre choisi', async () => {
    const fixture = await monter('AUCUN');

    expect(options(fixture)).toEqual(['— tout le réseau —']);
  });

  it('laisse « tout le réseau » choisi par défaut', async () => {
    const fixture = await monter('VINCI');

    expect(selection(fixture).value).toBe('');
  });

  it('repart de la zone déjà enregistrée par le compte', async () => {
    const fixture = await monter('VINCI', { zone: 'Escota' });

    expect(selection(fixture).value).toBe('Escota');
  });

  it('enregistre la zone retenue', async () => {
    const fixture = await monter('VINCI');
    const select = selection(fixture);
    select.value = 'ASF';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    bouton(fixture, 'Enregistrer').click();

    const requete = http.expectOne(`${base}/auth/me/zone`);
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ zone: 'ASF' });
    requete.flush(compte({ zone: 'ASF' }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.err')).toBeNull();
  });

  it('traduit « tout le réseau » par une zone nulle', async () => {
    const fixture = await monter('VINCI', { zone: 'ASF' });
    const select = selection(fixture);
    select.value = '';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    bouton(fixture, 'Enregistrer').click();

    const requete = http.expectOne(`${base}/auth/me/zone`);
    expect(requete.request.body).toEqual({ zone: null });
    requete.flush(compte({ zone: null }));
    await fixture.whenStable();
  });

  it('annonce la zone retenue pour que l’appelant poursuive son parcours', async () => {
    const fixture = await monter('VINCI');
    const retenues: Array<string | null> = [];
    fixture.componentInstance.choisi.subscribe((z) => retenues.push(z));

    bouton(fixture, 'Enregistrer').click();
    await fixture.whenStable();

    // Rien n'a changé : aucun aller-retour inutile, et l'appelant est prévenu.
    http.expectNone(`${base}/auth/me/zone`);
    http.expectNone(`${base}/auth/me/filtre`);
    expect(retenues).toEqual([null]);
  });

  it('reste utilisable quand le référentiel ne répond pas', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);

    const restauration = TestBed.inject(AuthService).restore();
    http.expectOne(`${base}/auth/me`).flush(compte({ perimeter: 'VINCI' }));
    await restauration;

    const fixture = TestBed.createComponent(ChoixZoneComponent);
    fixture.detectChanges();
    http.expectOne(`${base}/network/radio-zones`).flush(
      { detail: 'indisponible' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();

    expect(options(fixture)).toEqual(['— tout le réseau —']);
    expect(fixture.nativeElement.textContent).toContain('Aucune zone n\'est définie');
    http.verify();
  });

  it('dit que l’enregistrement a échoué, sans fermer le panneau', async () => {
    const fixture = await monter('VINCI');
    let ferme = false;
    fixture.componentInstance.close.subscribe(() => (ferme = true));

    const select = selection(fixture);
    select.value = 'ASF';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    bouton(fixture, 'Enregistrer').click();
    http.expectOne(`${base}/auth/me/zone`).flush(
      { detail: 'refus' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.err').textContent).toContain('Réessayez');
    expect(ferme).toBeFalse();
  });

  it('enregistre le rayon autour de la position', async () => {
    const fixture = await monter('VINCI');

    mode(fixture, 'position').dispatchEvent(new Event('change'));
    fixture.detectChanges();
    rayon(fixture, 15).click();
    fixture.detectChanges();
    bouton(fixture, 'Enregistrer').click();

    const requete = http.expectOne(`${base}/auth/me/filtre`);
    expect(requete.request.method).toBe('PUT');
    expect(requete.request.body).toEqual({ mode: 'POSITION', rayonKm: 15 });
    requete.flush(compte({ filtreMode: 'POSITION', rayonKm: 15 }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.err')).toBeNull();
  });

  it('cache la zone quand le compte filtre par position', async () => {
    const fixture = await monter('VINCI', { filtreMode: 'POSITION', rayonKm: 20 });

    expect(mode(fixture, 'position').checked).toBeTrue();
    expect(selection(fixture)).toBeNull();
    expect(rayon(fixture, 20).classList).toContain('actif');
  });

  it('annonce que le rayon complète la zone d’un professionnel', async () => {
    const fixture = await monter('VINCI', { filtreMode: 'POSITION', rayonKm: 10 });

    const texte = fixture.nativeElement.textContent as string;
    expect(texte).toContain('Autour de ma position, dans ma zone');
    expect(texte).toContain('Votre zone reste appliquée');
  });

  it('annonce que le rayon remplace la zone d’un auditeur', async () => {
    const fixture = await monter('AUTRES', { filtreMode: 'POSITION', rayonKm: 10 });

    const texte = fixture.nativeElement.textContent as string;
    expect(texte).not.toContain('dans ma zone');
    expect(texte).toContain('Le rayon remplace votre zone');
  });

  it('propose les grands rayons', async () => {
    const fixture = await monter('VINCI');

    mode(fixture, 'position').dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(rayon(fixture, 50)).toBeTruthy();
  });

  it('retrouve le rayon mémorisé, même hors des valeurs courantes', async () => {
    const fixture = await monter('VINCI', { filtreMode: 'POSITION', rayonKm: 35 });

    expect(rayon(fixture, 35).classList).toContain('actif');
  });
});

/** Compte minimal tel que le renvoie l'API. */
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
