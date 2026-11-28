import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ContactComponent } from './contact.component';

/**
 * Formulaire « Contactez-nous » : le retrait de l'image doit aussi vider le champ
 * fichier.
 *
 * <p>Le navigateur garde le fichier sélectionné sur l'élément `input`. Sans remise
 * à zéro explicite, reselectionner le même fichier ne déclenche pas `change` : le
 * formulaire partirait avec un fichier que l'écran ne montre plus, ou sans celui
 * qu'on croyait avoir joint.
 */
describe('ContactComponent', () => {
  let fixture: ComponentFixture<ContactComponent>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ContactComponent);
    fixture.detectChanges();
  });

  const champ = (): HTMLInputElement =>
    fixture.nativeElement.querySelector('input[type=file]') as HTMLInputElement;

  function joindre(nom: string): void {
    const input = champ();
    const fichier = new File(['x'], nom, { type: 'image/png' });
    const transfert = new DataTransfer();
    transfert.items.add(fichier);
    input.files = transfert.files;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('affiche le fichier joint', () => {
    joindre('capture.png');

    expect(fixture.nativeElement.querySelector('.fichier').textContent)
      .toContain('capture.png');
  });

  it('vide le champ fichier quand l’image est retirée', () => {
    joindre('capture.png');
    const input = champ();
    expect(input.files?.length).toBe(1);

    (fixture.nativeElement.querySelector('.fichier button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(input.value).toBe('');
    expect(fixture.nativeElement.querySelector('.fichier')).toBeNull();
  });

  it('permet de rejoindre le même fichier après l’avoir retiré', () => {
    joindre('capture.png');
    (fixture.nativeElement.querySelector('.fichier button') as HTMLButtonElement).click();
    fixture.detectChanges();

    // Le champ est vide : le navigateur signalera de nouveau `change`.
    joindre('capture.png');

    expect(fixture.nativeElement.querySelector('.fichier').textContent)
      .toContain('capture.png');
  });
});
