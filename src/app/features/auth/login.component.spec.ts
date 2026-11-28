import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LoginComponent } from './login.component';
import { environment } from '../../../environments/environment';

/**
 * Écran d'entrée : deux parcours distincts dans une même carte.
 *
 * <p>C'est le point du ticket — un titulaire de compte et un nouvel arrivant ne
 * doivent pas se tromper de chemin. On vérifie donc que chaque mode appelle la
 * route qui lui correspond, et que les refus se disent sans trahir l'existence
 * d'un identifiant.
 *
 * <p>Le composant attend ses réponses par `await firstValueFrom(...)`. Ces
 * promesses ne sont pas zonées : `whenStable()` ne les draine pas. Chaque
 * interaction rend donc la main à une macrotâche, ce qui laisse la boucle
 * d'événements résoudre les promesses en attente avant la vérification.
 */
describe('LoginComponent', () => {
  const base = environment.apiBaseUrl;

  let fixture: ComponentFixture<LoginComponent>;
  let http: HttpTestingController;

  const noeud = (selecteur: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(selecteur) as HTMLElement | null;

  const texte = (selecteur: string): string =>
    (noeud(selecteur)?.textContent ?? '').trim();

  const boutonSoumettre = (): HTMLButtonElement =>
    noeud('button[type="submit"]') as HTMLButtonElement;

  /** Laisse les promesses du composant se résoudre, puis rafraîchit la vue. */
  async function laisserFaire(): Promise<void> {
    await new Promise((resoudre) => setTimeout(resoudre, 0));
    fixture.detectChanges();
  }

  /** Saisit une valeur et laisse Angular la relayer au modèle. */
  async function saisir(id: string, valeur: string): Promise<void> {
    const el = noeud(`#${id}`) as HTMLInputElement;
    el.value = valeur;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await laisserFaire();
  }

  async function valider(): Promise<void> {
    (noeud('form') as HTMLFormElement)
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await laisserFaire();
  }

  async function soumettre(identifiant: string, motDePasse: string): Promise<void> {
    await saisir('u', identifiant);
    await saisir('p', motDePasse);
    await valider();
  }

  /** Répond au refus du serveur, puis laisse le message atteindre l'écran. */
  async function refuser(statut: number, motif: string, corps: object): Promise<void> {
    http.expectOne((r) => r.url.startsWith(`${base}/auth/`)).flush(
      corps, { status: statut, statusText: motif });
    await laisserFaire();
  }

  async function basculerVers(texteLien: string): Promise<void> {
    const lien = Array.from(noeud('.bascule')!.querySelectorAll('a'))
      .find((a) => (a.textContent ?? '').includes(texteLien)) as HTMLAnchorElement;
    lien.click();
    await laisserFaire();
  }

  /** Monte l'écran ; la liste des modes de connexion arrive dans la foulée. */
  async function monter(
    modes: { entra?: boolean; google?: boolean; facebook?: boolean } = {},
  ): Promise<void> {
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    http.expectOne(`${base}/auth/methods`).flush({
      password: true,
      entra: modes.entra ?? false,
      google: modes.google ?? false,
      facebook: modes.facebook ?? false,
    });
    await laisserFaire();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('compte existant', () => {
    it('ouvre sur la connexion, sans champ e-mail', async () => {
      await monter();

      expect(fixture.nativeElement.textContent).toContain('accédez à votre compte');
      expect(boutonSoumettre().textContent?.trim()).toBe('Se connecter');
      expect(noeud('#e')).toBeNull();
    });

    it('annonce au gestionnaire un mot de passe existant', async () => {
      await monter();

      expect((noeud('#p') as HTMLInputElement).getAttribute('autocomplete'))
        .toBe('current-password');
    });

    it('poste sur /auth/login, et non sur /auth/register', async () => {
      await monter();
      await soumettre('demo', 'secret');

      const requete = http.expectOne(`${base}/auth/login`);
      expect(requete.request.method).toBe('POST');
      expect(requete.request.body).toEqual({ username: 'demo', password: 'secret' });
      requete.flush({ username: 'demo', perimeterChosen: true });
    });

    it('ne révèle pas qu’un identifiant existe quand le mot de passe est faux', async () => {
      await monter();
      await soumettre('demo', 'faux');

      await refuser(401, 'Unauthorized', { detail: 'Non autorisé' });

      expect(texte('.err')).toBe('Identifiant ou mot de passe incorrect.');
    });

    it('n’accuse pas les identifiants quand la panne est technique', async () => {
      await monter();
      await soumettre('demo', 'secret');

      await refuser(503, 'Service Unavailable', { detail: 'base indisponible' });

      expect(texte('.err')).not.toContain('mot de passe');
      expect(texte('.err')).toContain('Réessayez');
    });
  });

  describe('inscription', () => {
    it('s’annonce comme un nouveau compte, et non comme une connexion', async () => {
      await monter();
      await basculerVers('Créer un compte');

      expect(fixture.nativeElement.textContent).toContain('créez votre compte gratuit');
      expect(boutonSoumettre().textContent?.trim()).toBe('Créer mon compte');
    });

    it('prévient que le réseau sera demandé juste après', async () => {
      await monter();
      await basculerVers('Créer un compte');

      expect(texte('.note')).toContain('Votre réseau vous sera demandé');
    });

    it('propose une adresse e-mail sans l’imposer', async () => {
      await monter();
      await basculerVers('Créer un compte');

      const email = noeud('#e') as HTMLInputElement;
      expect(email).not.toBeNull();
      expect(email.required).toBeFalse();
    });

    it('annonce au gestionnaire un mot de passe à créer', async () => {
      await monter();
      await basculerVers('Créer un compte');

      expect((noeud('#p') as HTMLInputElement).getAttribute('autocomplete'))
        .toBe('new-password');
    });

    it('poste sur /auth/register, et non sur /auth/login', async () => {
      await monter();
      await basculerVers('Créer un compte');
      await soumettre('nouveau', 'secret');

      const requete = http.expectOne(`${base}/auth/register`);
      expect(requete.request.body).toEqual({
        username: 'nouveau', password: 'secret', email: null,
      });
      requete.flush({ username: 'nouveau', perimeter: '', perimeterChosen: false });
    });

    it('transmet l’adresse quand elle est renseignée', async () => {
      await monter();
      await basculerVers('Créer un compte');
      await saisir('e', 'contact@exemple.fr');
      await soumettre('nouveau', 'secret');

      const requete = http.expectOne(`${base}/auth/register`);
      expect((requete.request.body as { email: string }).email).toBe('contact@exemple.fr');
      requete.flush({ username: 'nouveau', perimeter: '', perimeterChosen: false });
    });

    it('dit que l’identifiant est déjà pris : c’est l’utilisateur qui l’a choisi', async () => {
      await monter();
      await basculerVers('Créer un compte');
      await soumettre('demo', 'secret');

      await refuser(409, 'Conflict', { error: 'Identifiant déjà utilisé.' });

      expect(texte('.err')).toBe('Identifiant déjà utilisé.');
    });

    it('revient à la connexion en effaçant l’erreur affichée', async () => {
      await monter();
      await basculerVers('Créer un compte');
      await soumettre('demo', 'secret');
      await refuser(409, 'Conflict', { error: 'Identifiant déjà utilisé.' });

      await basculerVers('Se connecter');

      expect(noeud('.err')).toBeNull();
      expect(boutonSoumettre().textContent?.trim()).toBe('Se connecter');
    });
  });

  describe('fournisseurs d’identité', () => {
    it('ne propose que ceux que le déploiement a configurés', async () => {
      await monter({ google: true });

      const federation = fixture.nativeElement.querySelectorAll('.federation');
      expect(federation.length).toBe(1);
      expect(federation[0].textContent).toContain('Google');
    });

    it('n’affiche aucun séparateur quand aucun n’est configuré', async () => {
      await monter();

      expect(noeud('.ou')).toBeNull();
    });

    it('offre les trois quand le déploiement les a tous configurés', async () => {
      await monter({ entra: true, google: true, facebook: true });

      expect(fixture.nativeElement.querySelectorAll('.federation').length).toBe(3);
    });
  });
});
