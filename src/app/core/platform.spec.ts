import { Capacitor } from '@capacitor/core';
import { Origine, detecterNatif, natureOrigine } from './platform';

/**
 * Détection du mode d'exécution.
 *
 * <p>Deux signaux : le pont Capacitor, qui ne dit vrai que dans l'application
 * installée, et à défaut la forme de l'origine. L'origine est passée en argument
 * plutôt que lue sur `window` — `replaceState` ne peut pas changer d'origine dans
 * un document déjà chargé, et simuler l'URL d'une WebView y est impossible.
 */
describe('plateforme', () => {
  const origine = (protocol: string, hostname: string, port: string): Origine =>
    ({ protocol, hostname, port });

  const ANDROID = origine('http:', 'localhost', '');
  const IOS = origine('capacitor:', 'localhost', '');
  const WEB = origine('https:', 'info-trafic.woody-ai.cloud', '');
  const DEV = origine('http:', 'localhost', '4200');

  afterEach(() => {
    (Capacitor.isNativePlatform as jasmine.Spy)?.and?.callThrough?.();
  });

  it('suit le pont Capacitor quand il dit « natif »', () => {
    spyOn(Capacitor, 'isNativePlatform').and.returnValue(true);

    expect(detecterNatif(DEV)).toBeTrue();
  });

  it('suit le pont Capacitor quand il dit « navigateur », quel que soit l’hôte', () => {
    spyOn(Capacitor, 'isNativePlatform').and.returnValue(false);

    expect(detecterNatif(IOS)).toBeFalse();
  });

  it('ne prend pas un localhost sans port pour du natif quand le pont répond « navigateur »', () => {
    spyOn(Capacitor, 'isNativePlatform').and.returnValue(false);

    expect(detecterNatif(origine('http:', 'localhost', ''))).toBeFalse();
  });

  it('retombe sur l’origine quand le pont ne répond pas', () => {
    spyOn(Capacitor, 'isNativePlatform').and.returnValue(undefined as unknown as boolean);

    expect(detecterNatif(ANDROID)).toBeTrue();
    expect(detecterNatif(IOS)).toBeTrue();
  });

  describe('repli sur l’origine', () => {
    it('reconnaît la WebView Android, servie sur localhost sans port', () => {
      expect(natureOrigine(ANDROID)).toBeTrue();
    });

    it('reconnaît la WebView iOS, servie sur le protocole capacitor:', () => {
      expect(natureOrigine(IOS)).toBeTrue();
    });

    it('reconnaît un serveur de développement sur un port explicite', () => {
      expect(natureOrigine(DEV)).toBeFalse();
    });

    it('reconnaît le site distant', () => {
      expect(natureOrigine(WEB)).toBeFalse();
    });

    it('ne conclut pas au natif hors navigateur', () => {
      expect(natureOrigine(null)).toBeFalse();
    });
  });
});
