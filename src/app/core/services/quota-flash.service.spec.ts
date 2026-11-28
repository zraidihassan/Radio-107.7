import { TestBed } from '@angular/core/testing';
import { QuotaFlashService } from './quota-flash.service';

/**
 * Plafond de la version gratuite : trois flashs par heure et par compte.
 *
 * <p>L'horloge est simulée, sinon les tests de fenêtre glissante prendraient une
 * heure. `jasmine.clock()` avance à la fois `Date.now()` et les minuteurs, ce qui
 * permet d'éprouver le battement qui rallume le bouton sans action de
 * l'utilisateur.
 */
describe('QuotaFlashService', () => {
  const PLAFOND = QuotaFlashService.PLAFOND;
  const FENETRE = QuotaFlashService.FENETRE_MS;

  let quota: QuotaFlashService;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date('2026-03-10T09:00:00Z'));
    localStorage.clear();
    TestBed.resetTestingModule();
    quota = TestBed.inject(QuotaFlashService);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    localStorage.clear();
  });

  /** Rejoue le démarrage de l'application : le compteur suit le compte connecté. */
  function ouvrirSession(username: string | null): void {
    quota.basculerSur(username);
    TestBed.flushEffects();
  }

  it('autorise trois flashs, pas quatre', () => {
    ouvrirSession('demo');
    expect(quota.disponible()).toBeTrue();

    for (let i = 0; i < PLAFOND; i++) {
      quota.reserver();
    }

    expect(quota.utilisees()).toBe(3);
    expect(quota.disponible()).toBeFalse();
  });

  it('annonce le délai avant la prochaine génération', () => {
    ouvrirSession('demo');
    expect(quota.delai()).toBe('');

    for (let i = 0; i < PLAFOND; i++) {
      quota.reserver();
    }
    jasmine.clock().tick(6 * 60 * 1000);

    expect(quota.delai()).toBe('54 min');
  });

  it('rallume le bouton quand la fenêtre s’écoule, sans action de l’utilisateur', () => {
    ouvrirSession('demo');
    for (let i = 0; i < PLAFOND; i++) {
      quota.reserver();
    }
    expect(quota.disponible()).toBeFalse();

    jasmine.clock().tick(FENETRE + 1000);

    expect(quota.utilisees()).toBe(0);
    expect(quota.disponible()).toBeTrue();
  });

  it('ne retient que l’heure écoulée, pas les générations plus anciennes', () => {
    ouvrirSession('demo');
    for (let i = 0; i < PLAFOND; i++) {
      expect(quota.reserver()).toBeTrue();
    }

    // 45 min plus tard, les trois premières comptent encore : la quatrième est
    // refusée, et la fenêtre reste à trois.
    jasmine.clock().tick(45 * 60 * 1000);
    expect(quota.reserver()).toBeFalse();
    expect(quota.utilisees()).toBe(3);

    // 65 min après le début, les trois premières sont sorties de la fenêtre.
    jasmine.clock().tick(20 * 60 * 1000);
    expect(quota.utilisees()).toBe(0);
    expect(quota.reserver()).toBeTrue();
    expect(quota.utilisees()).toBe(1);
  });

  it('tient un compteur distinct par compte', () => {
    ouvrirSession('alice');
    for (let i = 0; i < PLAFOND; i++) {
      quota.reserver();
    }
    expect(quota.disponible()).toBeFalse();

    ouvrirSession('bob');
    expect(quota.utilisees()).toBe(0);
    expect(quota.disponible()).toBeTrue();

    ouvrirSession('alice');
    expect(quota.utilisees()).toBe(3);
  });

  it('repart de zéro pour un visiteur déconnecté', () => {
    ouvrirSession('alice');
    quota.reserver();
    expect(quota.utilisees()).toBe(1);

    ouvrirSession(null);
    expect(quota.utilisees()).toBe(0);
  });

  it('survit à un rechargement de page', () => {
    ouvrirSession('demo');
    for (let i = 0; i < 2; i++) {
      quota.reserver();
    }

    // Nouvelle instance : c'est ce que fait un rechargement, le service étant un
    // singleton recréé au démarrage.
    TestBed.resetTestingModule();
    quota = TestBed.inject(QuotaFlashService);
    ouvrirSession('demo');

    expect(quota.utilisees()).toBe(2);
  });

  it('ignore un stockage illisible plutôt que d’empêcher la génération', () => {
    localStorage.setItem('woody.flash.quota.demo', 'pas du JSON');

    ouvrirSession('demo');

    expect(quota.utilisees()).toBe(0);
    expect(quota.disponible()).toBeTrue();
  });

  it('refuse la quatrième réservation, et n’en consomme aucune', () => {
    ouvrirSession('demo');

    expect(quota.reserver()).toBeTrue();
    expect(quota.reserver()).toBeTrue();
    expect(quota.reserver()).toBeTrue();
    expect(quota.reserver()).toBeFalse();

    // Le refus ne doit rien ajouter : le compte reste à trois, pas à quatre.
    expect(quota.utilisees()).toBe(3);
  });

  it('ne consomme qu’une place pour deux réservations concurrentes', () => {
    ouvrirSession('demo');
    quota.reserver();
    quota.reserver();

    // Deux générations parties du même compteur, comme deux clics dans la même
    // milliseconde : la troisième place doit aller à une seule des deux.
    const a = quota.reserver();
    const b = quota.reserver();

    expect([a, b]).toEqual([true, false]);
    expect(quota.utilisees()).toBe(3);
  });

  it('rend la place quand la génération échoue', () => {
    ouvrirSession('demo');
    quota.reserver();
    expect(quota.utilisees()).toBe(1);

    quota.annuler();

    expect(quota.utilisees()).toBe(0);
    expect(quota.disponible()).toBeTrue();
  });

  it('rend la place réservée sans toucher aux plus anciennes', () => {
    ouvrirSession('demo');
    quota.reserver();
    jasmine.clock().tick(60 * 1000);
    quota.reserver();
    jasmine.clock().tick(60 * 1000);
    quota.reserver();

    quota.annuler();

    expect(quota.utilisees()).toBe(2);
  });

  it('n’écrit dans le stockage que les horodatages encore comptants', () => {
    ouvrirSession('demo');
    quota.reserver();
    quota.reserver();

    // Deux heures plus tard, une réservation : les deux premières sont périmées.
    jasmine.clock().tick(2 * 60 * 60 * 1000);
    quota.reserver();

    const brut = JSON.parse(localStorage.getItem('woody.flash.quota.demo')!);
    expect(brut.length).toBe(1);
  });

  it('supprime la clé du stockage quand plus rien ne compte', () => {
    ouvrirSession('demo');
    quota.reserver();
    expect(localStorage.getItem('woody.flash.quota.demo')).not.toBeNull();

    // La fenêtre s'écoule ; la réservation suivante réécrit une liste vide.
    jasmine.clock().tick(FENETRE + 1000);
    quota.reserver();
    quota.annuler();

    expect(localStorage.getItem('woody.flash.quota.demo')).toBeNull();
  });
});
