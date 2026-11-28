import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal } from '@angular/core';
import { ContactService } from '../../core/services/contact.service';
import { IconeComponent } from '../../shared/icone.component';

/**
 * Formulaire « Contactez-nous » : un objet, un message de 2000 caractères au plus,
 * une image facultative.
 *
 * <p>Le destinataire — contact@woody-consulting.net — n'apparaît nulle part : le
 * serveur le fixe, et l'utilisateur n'a pas à le connaître. L'afficher en ferait
 * une donnée à recopier ; laisser le champ libre ouvrirait l'envoi de courrier
 * depuis le domaine de l'exploitant vers n'importe quelle adresse.
 *
 * <p>L'image est contrôlée ici sur son type et son poids avant l'envoi : inutile
 * de faire monter 20 Mo pour se voir refuser ensuite. L'API revalide.
 */
@Component({
  selector: 'woody-contact',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconeComponent],
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <div class="modal" role="dialog" aria-label="Contactez-nous">
      <header class="head">
        <span class="title"><woody-icone name="send" [size]="18" /> Contactez-nous</span>
        <button type="button" class="icon" (click)="close.emit()" aria-label="Fermer">
          <woody-icone name="close" [size]="16" />
        </button>
      </header>

      @if (envoye()) {
        <div class="body">
          <p class="ok" role="status">
            Votre message est parti. Nous répondons à l'adresse de votre compte.
          </p>
        </div>
        <footer class="foot">
          <button type="button" (click)="close.emit()">Fermer</button>
        </footer>
      } @else {
        <div class="body">
          <label class="full">Objet
            <input [value]="objet()" (input)="objet.set($any($event.target).value)"
                   maxlength="120" placeholder="Ex. Problème d'affichage sur le flash du matin" />
          </label>

          <label class="full">Message
            <textarea [value]="message()" (input)="message.set($any($event.target).value)"
                      [attr.maxlength]="MAX" rows="8"
                      placeholder="Décrivez votre demande…"></textarea>
            <small class="compteur">{{ message().length }} / {{ MAX }} caractères</small>
          </label>

          <label class="full">Image <span class="opt">(facultatif)</span>
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif"
                   (change)="choisirImage($event)" />
            @if (image(); as img) {
              <small class="fichier">{{ img.name }} — {{ poids(img.size) }}
                <button type="button" class="lien" (click)="retirerImage()">retirer</button>
              </small>
            }
          </label>

          @if (erreur(); as e) {
            <p class="err" role="alert">{{ e }}</p>
          }
        </div>

        <footer class="foot">
          <button type="button" class="ghost" [disabled]="busy()" (click)="close.emit()">Annuler</button>
          <button type="button" [disabled]="busy() || !valide()" (click)="envoyer()">
            {{ busy() ? 'Envoi…' : 'Envoyer' }}
          </button>
        </footer>
      }
    </div>
  `,
  styles: [`
    .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 1100; }
    .modal { position: fixed; z-index: 1101; left: 50%; top: 50%; transform: translate(-50%,-50%);
             width: min(520px, calc(100vw - 32px)); max-height: calc(100dvh - 32px);
             display: flex; flex-direction: column; background: var(--woody-bg);
             color: var(--woody-text); border-radius: 14px; overflow: hidden;
             box-shadow: 0 12px 40px rgba(0,0,0,.35); }
    .head { display: flex; align-items: center; gap: 8px; padding: 12px 14px;
            background: var(--woody-accent); color: #fff; }
    .title { display: flex; align-items: center; gap: 8px; font-weight: 600; flex: 1; }
    .icon { background: transparent; border: 0; color: #fff; cursor: pointer;
            display: inline-flex; padding: 4px; }
    .body { padding: 16px; display: flex; flex-direction: column; gap: 12px; overflow: auto; }
    .full { display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
    .opt { color: var(--woody-muted); }
    input, textarea { padding: 9px 10px; border-radius: 7px; border: 1px solid var(--woody-border);
                      background: var(--woody-surface); color: var(--woody-text); font-size: 14px;
                      font-family: inherit; }
    textarea { resize: vertical; min-height: 120px; line-height: 1.5; }
    .compteur { align-self: flex-end; color: var(--woody-muted); }
    .fichier { color: var(--woody-muted); }
    .lien { background: transparent; border: 0; color: var(--woody-accent); cursor: pointer;
            font-size: 12px; text-decoration: underline; padding: 0 4px; }
    .ok { margin: 0; color: var(--woody-text); font-size: 14px; line-height: 1.5; }
    .err { margin: 0; color: var(--woody-error); font-size: 13px; }
    .foot { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 14px;
            border-top: 1px solid var(--woody-border); }
    .foot button { padding: 9px 16px; border: 0; border-radius: 7px; background: var(--woody-accent);
                   color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
    .foot button:disabled { opacity: .6; cursor: default; }
    .foot .ghost { background: transparent; color: var(--woody-muted); }
    /* Téléphone : 16 px sur les champs, sinon iOS zoome au focus. */
    @media (max-width: 640px) {
      input, textarea { font-size: 16px; padding: 12px; }
      .foot button { font-size: 16px; padding: 12px 18px; }
    }
  `],
})
export class ContactComponent {
  private readonly contact = inject(ContactService);
  private readonly element = inject(ElementRef<HTMLElement>);

  readonly close = output<void>();

  protected readonly MAX = ContactService.MAX_MESSAGE;
  protected readonly objet = signal('');
  protected readonly message = signal('');
  protected readonly image = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly envoye = signal(false);
  protected readonly erreur = signal('');

  /** 5 Mo : assez pour une capture d'écran, assez peu pour passer partout. */
  private static readonly MAX_IMAGE = 5 * 1024 * 1024;
  private static readonly TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

  protected valide(): boolean {
    return this.objet().trim().length > 0
      && this.message().trim().length > 0
      && this.message().length <= this.MAX;
  }

  protected poids(octets: number): string {
    return octets >= 1024 * 1024
      ? `${(octets / 1024 / 1024).toFixed(1)} Mo`
      : `${Math.max(1, Math.round(octets / 1024))} Ko`;
  }

  protected choisirImage(e: Event): void {
    const input = e.target as HTMLInputElement;
    const fichier = input.files?.[0] ?? null;
    this.erreur.set('');
    if (fichier === null) {
      this.image.set(null);
      return;
    }
    if (!ContactComponent.TYPES.includes(fichier.type)) {
      this.erreur.set('Format non accepté : PNG, JPEG, WEBP ou GIF.');
      input.value = '';
      return;
    }
    if (fichier.size > ContactComponent.MAX_IMAGE) {
      this.erreur.set('Image trop lourde : 5 Mo au maximum.');
      input.value = '';
      return;
    }
    this.image.set(fichier);
  }

  protected retirerImage(): void {
    this.image.set(null);
    // Le champ fichier garde sa valeur : sans cette remise à zéro, reselectionner
    // le même fichier ne déclenche pas `change`, et le navigateur continue de
    // joindre un fichier que l'écran ne montre plus.
    const input = this.champImage();
    if (input !== null) {
      input.value = '';
    }
  }

  /** Champ fichier du gabarit, quand le panneau est monté. */
  private champImage(): HTMLInputElement | null {
    return this.element.nativeElement.querySelector('input[type=file]');
  }

  protected async envoyer(): Promise<void> {
    if (this.busy() || !this.valide()) {
      return;
    }
    this.busy.set(true);
    this.erreur.set('');
    try {
      await new Promise<void>((resolve, reject) => {
        this.contact.envoyer(
          { subject: this.objet().trim(), message: this.message().trim() },
          this.image(),
        ).subscribe({ next: () => resolve(), error: reject });
      });
      this.envoye.set(true);
    } catch {
      this.erreur.set('Envoi impossible pour le moment. Réessayez plus tard.');
    } finally {
      this.busy.set(false);
    }
  }
}
