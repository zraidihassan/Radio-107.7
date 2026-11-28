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
      quota.enregistrer();
    }

    expect(quota.utilisees()).toBe(3);
    expect(quota.disponible()).toBeFalse();
  });

  it('annonce le délai avant la prochaine génération', () => {
    ouvrirSession('demo');
    expect(quota.delai()).toBe('');

    for (let i = 0; i < PLAFOND; i++) {
      quota.enregistrer();
    }
    jasmine.clock().tick(6 * 60 * 1000);

    expect(quota.delai()).toBe('54 min');
  });

  it('rallume le bouton quand la fenêtre s’écoule, sans action de l’utilisateur', () => {
    ouvrirSession('demo');
    for (let i = 0; i < PLAFOND; i++) {
      quota.enregistrer();
    }
    expect(quota.disponible()).toBeFalse();

    jasmine.clock().tick(FENETRE + 1000);

    expect(quota.utilisees()).toBe(0);
    expect(quota.disponible()).toBeTrue();
  });

  it('ne retient que l’heure écoulée, pas les générations plus anciennes', () => {
    ouvrirSession('demo');
    for (let i = 0; i < PLAFOND; i++) {
      quota.enregistrer();
    }
    jasmine.clock().tick(45 * 60 * 1000);
    quota.enregistrer();
    expect(quota.utilisees()).toBe(4);
    expect(quota.disponible()).toBeFalse();

    // Les trois premières sortent de la fenêtre, la quatrième y reste seule.
    jasmine.clock().tick(20 * 60 * 1000);
    expect(quota.utilisees()).toBe(1);
    expect(quota.disponible()).toBeTrue();
  });

  it('tient un compteur distinct par compte', () => {
    ouvrirSession('alice');
    for (let i = 0; i < PLAFOND; i++) {
      quota.enregistrer();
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
    quota.enregistrer();
    expect(quota.utilisees()).toBe(1);

    ouvrirSession(null);
    expect(quota.utilisees()).toBe(0);
  });

  it('survit à un rechargement de page', () => {
    ouvrirSession('demo');
    for (let i = 0; i < 2; i++) {
      quota.enregistrer();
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
});
