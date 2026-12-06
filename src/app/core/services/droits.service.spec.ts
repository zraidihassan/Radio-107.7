import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DroitsService } from './droits.service';
import { AuthService, Me } from './auth.service';
import { environment } from '../../../environments/environment';
import { MODE_NATIF } from '../platform';

/**
 * Règles d'accès, éprouvées sur le service lui-même.
 *
 * <p>La session est installée par le vrai chemin (`/auth/me`) et non par un double :
 * les règles lisent le signal de AuthService, et c'est cette lecture qu'on veut
 * vérifier. Un double aurait pu s'accorder avec le service sur une convention que
 * l'API ne tient pas.
 */
describe('DroitsService', () => {
  const base = environment.apiBaseUrl;

  const compte = (champs: Partial<Me> = {}): Me => ({
    username: 'demo',
    role: 'CLIENT',
    perimeter: 'VINCI',
    zone: 'VINCI 107.7',
    lang: 'fr',
    admin: false,
    perimeterChosen: true,
    ...champs,
  });

  interface Monte {
    auth: AuthService;
    droits: DroitsService;
    http: HttpTestingController;
  }

  /**
   * Monte un service neuf, session fermée puis ouverte si un compte est fourni.
   *
   * <p>Un module de test par cas : le service garde les `computed` mémoïsés sur le
   * signal de AuthService, et réutiliser l'instance d'un cas précédent ferait porter
   * au suivant un état qu'il n'a pas demandé.
   *
   * <p>`restore()` est attendu : la réponse est servie aussitôt, mais le signal
   * n'est posé qu'au tour de boucle suivant. Sans l'attente, les règles se liraient
   * sur une session encore vide.
   *
   * <p>`mobile` simule l'application installée en fournissant `MODE_NATIF`, le même
   * jeton que lit le service en production. Réécrire la propriété après montage
   * aurait laissé passer une rupture du câblage : un `mobile` codé en dur à `false`
   * satisfaisait tous les cas, puisque le test écrasait justement cette valeur.
   */
  async function monter(
    champs: Partial<Me> | null = {},
    options: { mobile?: boolean } = {},
  ): Promise<Monte> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ...(options.mobile === undefined
          ? []
          : [{ provide: MODE_NATIF, useValue: options.mobile }]),
      ],
    });

    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const droits = TestBed.inject(DroitsService);

    const restauration = auth.restore();
    const requete = http.expectOne(`${base}/auth/me`);
    if (champs === null) {
      requete.flush({ detail: 'non authentifié' }, { status: 401, statusText: 'Unauthorized' });
    } else {
      requete.flush(compte(champs));
    }
    await restauration;
    http.verify();

    return { auth, droits, http };
  }

  describe('sans session', () => {
    it('ferme le RAG et le changement de zone', async () => {
      const { droits } = await monter(null);
      expect(droits.rag()).toBeFalse();
      expect(droits.zoneModifiable()).toBeFalse();
    });
  });

  describe('assistant documentaire (RAG)', () => {
    it('est ouvert au compte professionnel', async () => {
      const { droits } = await monter({ perimeter: 'VINCI', professionnelAutoroute: true });
      expect(droits.rag()).toBeTrue();
    });

    it("l'ouvre à l'administrateur quel que soit son périmètre", async () => {
      const { droits } = await monter({ perimeter: 'AUTRES', admin: true, professionnelAutoroute: true });
      expect(droits.rag()).toBeTrue();
    });

    it('le ferme aux sociétés dont le métier n’est pas l’autoroute', async () => {
      const { droits } = await monter({ perimeter: 'AUTRES', professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();
    });

    it('le ferme à un compte sans périmètre', async () => {
      const { droits } = await monter({ perimeter: '', perimeterChosen: false, professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();
    });

    it('suit l’attribut du serveur plutôt que le périmètre', async () => {
      const { droits } = await monter({ perimeter: 'SANEF', professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();
    });

    it('suit un changement de périmètre sans être reconstruit', async () => {
      const { auth, droits, http } = await monter({ perimeter: 'AUTRES', professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();

      const changement = auth.setPerimeter('SANEF');
      http.expectOne(`${base}/auth/me/perimeter`).flush(compte({ perimeter: 'SANEF', professionnelAutoroute: true }));
      await changement;

      expect(droits.rag()).toBeTrue();
    });

    it('reste fermé à un compte qui n’est pas professionnel', async () => {
      const { droits } = await monter({ perimeter: 'VINCI', professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();
    });

    it('ne s’ouvre pas à l’administrateur quand le serveur dit le métier étranger', async () => {
      const { droits } = await monter(
        { perimeter: 'AUTRES', admin: true, professionnelAutoroute: false });
      expect(droits.rag()).toBeFalse();
    });

    it('ne s’ouvre pas à l’administrateur non professionnel, même dans l’application installée', async () => {
      const { droits } = await monter(
        { perimeter: 'AUTRES', admin: true, professionnelAutoroute: false },
        { mobile: true });
      expect(droits.rag()).toBeFalse();
    });

    describe('dans l’application installée', () => {
      it("reste ouvert à l'administrateur", async () => {
        const { droits } = await monter(
          { perimeter: 'AUTRES', admin: true, professionnelAutoroute: true },
          { mobile: true });
        expect(droits.rag()).toBeTrue();
      });

      for (const perimeter of ['VINCI', 'SANEF', 'DIT']) {
        it(`se ferme au périmètre ${perimeter}, pourtant indexé sur le web`, async () => {
          const { droits } = await monter(
            { perimeter, professionnelAutoroute: true },
            { mobile: true });
          expect(droits.rag()).toBeFalse();
        });
      }

      it('laisse l’onglet DATEX ouvert au compte professionnel', async () => {
        const { droits } = await monter(
          { perimeter: 'VINCI', professionnelAutoroute: true },
          { mobile: true });
        expect(droits.ongletDatex()).toBeTrue();
      });
    });
  });

  describe('onglet DATEX du paramétrage', () => {
    for (const perimeter of ['VINCI', 'SANEF', 'DIT']) {
      it(`reste ouvert au périmètre ${perimeter}`, async () => {
        const { droits } = await monter({ perimeter, professionnelAutoroute: true });
        expect(droits.ongletDatex()).toBeTrue();
      });
    }

    it("reste ouvert à l'administrateur quel que soit son périmètre", async () => {
      const { droits } = await monter({ perimeter: 'AUTRES', admin: true, professionnelAutoroute: true });
      expect(droits.ongletDatex()).toBeTrue();
    });

    it('se ferme aux autres sociétés, y compris depuis un navigateur', async () => {
      const { droits } = await monter({ perimeter: 'AUTRES', professionnelAutoroute: false });
      expect(droits.ongletDatex()).toBeFalse();
    });

    it("suit l'attribut du serveur plutôt que le périmètre", async () => {
      const { droits } = await monter({ perimeter: 'VINCI', professionnelAutoroute: false });
      expect(droits.ongletDatex()).toBeFalse();
    });

    it("se ferme sans session", async () => {
      const { droits } = await monter(null);
      expect(droits.ongletDatex()).toBeFalse();
    });

    describe("avant que l'API ne renvoie l'attribut", () => {
      it('retombe sur les trois réseaux et l’administrateur', async () => {
        const { droits } = await monter({ perimeter: 'SANEF', admin: false });
        expect(droits.ongletDatex()).toBeTrue();
      });

      it('ferme l’onglet aux autres sociétés', async () => {
        const { droits } = await monter({ perimeter: 'AUTRES', admin: false });
        expect(droits.ongletDatex()).toBeFalse();
      });
    });
  });

  describe('changement de zone', () => {
    it('est ouvert aux sociétés du réseau', async () => {
      const { droits } = await monter({ perimeter: 'VINCI' });
      expect(droits.zoneModifiable()).toBeTrue();
    });

    it('est ouvert aux autres sociétés', async () => {
      const { droits } = await monter({ perimeter: 'AUTRES' });
      expect(droits.zoneModifiable()).toBeTrue();
    });

    it("est fermé aux comptes DIT : leur zone est l'antenne d'une radio locale", async () => {
      const { droits } = await monter({ perimeter: 'DIT', admin: false });
      expect(droits.zoneModifiable()).toBeFalse();
    });

    it("reste ouvert à l'administrateur DIT", async () => {
      const { droits } = await monter({ perimeter: 'DIT', admin: true });
      expect(droits.zoneModifiable()).toBeTrue();
    });
  });
});
