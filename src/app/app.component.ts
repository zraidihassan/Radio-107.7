import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { ChatbotWidgetComponent } from './features/chatbot/chatbot-widget.component';
import { DrapeauComponent } from './shared/drapeau.component';
import { IconeComponent } from './shared/icone.component';
import { LanguesService } from './core/services/langues.service';
import { FlashPanelComponent } from './features/flash/flash-panel.component';
import { FlashQueueComponent } from './features/flash/flash-queue.component';
import { ToolsPanelComponent } from './features/tools/tools-panel.component';
import { SyncStatusComponent } from './features/tools/sync-status.component';
import { MappingEditorComponent } from './features/mapping/mapping-editor.component';
import { ZoneEditorComponent } from './features/network/zone-editor.component';
import { ChoixZoneComponent } from './features/network/choix-zone.component';
import { ContactComponent } from './features/contact/contact.component';
import { DroitsService } from './core/services/droits.service';
import { ChatStateService } from './core/services/chat-state.service';
import { QuotaFlashService } from './core/services/quota-flash.service';
import { ActivityPanelComponent } from './features/admin/activity-panel.component';
import { ThemeService } from './core/services/theme.service';
import { AuthService } from './core/services/auth.service';
import { LoginComponent } from './features/auth/login.component';
import { PerimetreComponent } from './features/auth/perimetre.component';
import { SupprimerCompteComponent } from './features/auth/supprimer-compte.component';
import { APP_VERSION } from '../environments/version';

@Component({
  selector: 'woody-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatbotWidgetComponent, FlashPanelComponent, FlashQueueComponent,
    ToolsPanelComponent, SyncStatusComponent, MappingEditorComponent, ZoneEditorComponent,
    ActivityPanelComponent, LoginComponent, PerimetreComponent, DrapeauComponent,
    IconeComponent, SupprimerCompteComponent, ChoixZoneComponent, ContactComponent],
  template: `
    @if (!auth.checked()) {
      <p class="boot">Chargement…</p>
    } @else if (!auth.isAuthenticated()) {
      <woody-login />
    } @else if (auth.perimeterAPreciser()) {
      <!-- Compte fraîchement créé : il choisit son réseau avant de voir quoi que
           ce soit. L'écran remplace toute l'application, faute de quoi il
           n'afficherait qu'un flux vide et passerait pour une panne. -->
      <woody-perimetre />
    } @else {
    <!-- Les écrans réservés ne sont pas seulement masqués : l'API les refuse aussi
         (403). Le masquage évite d'exposer des boutons inopérants, il ne constitue
         pas la protection. -->
    @if (auth.isAdmin()) {
    <button type="button" class="corner-btn journal-btn" (click)="journalOpen.set(true)"
            title="Journal d'activité — qui a fait quoi" aria-label="Journal d'activité"><woody-icone name="clipboard-list" [size]="20" /></button>
    <button type="button" class="corner-btn zones-btn" (click)="zonesOpen.set(true)"
            title="Concessions et zones radio" aria-label="Zones"><woody-icone name="map" [size]="20" /></button>
    <button type="button" class="corner-btn mapping-btn" (click)="mappingOpen.set(true)"
            title="Mapping des sources d'ingestion" aria-label="Mapping"><woody-icone name="shuffle" [size]="20" /></button>
    }

    <!-- Zone de diffusion et contact : deux actions de tous les jours, posées en
         bas à gauche pour ne pas disputer les places fixes du coin haut-droit.
         Changer de zone ne doit pas obliger à rouvrir la configuration DATEX. -->
    <div class="dock">
      @if (droits.zoneModifiable()) {
        <button type="button" class="corner-btn dock-btn" (click)="zoneOpen.set(true)"
                title="Changer de zone de diffusion" aria-label="Changer de zone"><woody-icone name="map" [size]="20" /></button>
      }
      <button type="button" class="corner-btn dock-btn" (click)="contactOpen.set(true)"
              title="Contactez-nous" aria-label="Contactez-nous"><woody-icone name="send" [size]="20" /></button>
    </div>

    <!-- Réglages ouverts à toutes les sociétés : voix des flashs et source DATEX.
         L'onglet LLM, lui, reste réservé à l'administrateur — c'est le seul qui
         expose une clé d'API. -->
    <button type="button" class="corner-btn tools-btn" (click)="toolsOpen.set(true)"
            title="Réglages — voix des flashs et source DATEX" aria-label="Réglages"><woody-icone name="tools" [size]="20" /></button>

    <!-- Bascule de langue. Le drapeau est la surface visible ; la liste native est
         posée dessus, transparente et à la même taille. On garde ainsi le sélecteur
         plein écran du téléphone et la navigation au clavier, qu'une liste réécrite
         en HTML aurait perdus — tout en n'occupant qu'une pastille d'angle.
         Toujours présente, même si la liste des styles n'a pas encore répondu : la
         masquer derrière « plusieurs langues » la faisait disparaître entièrement
         quand l'appel échouait, et l'utilisateur n'avait plus aucun moyen de changer
         de langue depuis l'écran principal. -->
    <span class="corner-btn langue-badge">
      <woody-drapeau [lang]="auth.me()?.lang ?? 'fr'" [size]="16" />
      <select class="langue-select" aria-label="Langue du bulletin"
              [title]="'Bulletin en ' + langues.label(auth.me()?.lang ?? 'fr') + ' — cliquez pour changer'"
              (change)="changerLangue($any($event.target).value)">
        @for (l of langues.disponibles(); track l.code) {
          <option [value]="l.code" [selected]="l.code === (auth.me()?.lang ?? 'fr')">{{ l.label }}</option>
        }
      </select>
    </span>

    <button type="button" class="corner-btn logout-btn" (click)="auth.logout()"
            [title]="'Connecté : ' + (auth.me()?.username ?? '') + ' — ' + (auth.me()?.perimeter ?? '')"
            aria-label="Se déconnecter"><woody-icone name="power" [size]="20" /></button>

    <!-- Suppression du compte : exigée par l'App Store (règle 5.1.1) dès lors que
         l'inscription est ouverte dans l'application. Le bouton est visible, pas
         enfoui dans un sous-menu : Apple vérifie qu'on y accède sans détour. -->
    <button type="button" class="corner-btn suppr-btn" (click)="supprOpen.set(true)"
            title="Supprimer mon compte" aria-label="Supprimer mon compte">
      <woody-icone name="trash" [size]="20" />
    </button>

    <main class="demo">
      <h1>Radio 107.7</h1>
      <p>Assistant d'information trafic. Cliquez sur la bulle en bas à droite pour discuter avec l'assistant.</p>
      <p class="version">v{{ version }}</p>
      <woody-sync-status (open)="toolsOpen.set(true)" />
      <woody-flash-panel />
      <woody-flash-queue />
    </main>
    <woody-chatbot-widget />

    @if (supprOpen()) {
      <woody-supprimer-compte (close)="supprOpen.set(false)" />
    }
    @if (toolsOpen()) {
      <woody-tools-panel (close)="toolsOpen.set(false)" />
    }
    @if (mappingOpen()) {
      <woody-mapping-editor (close)="mappingOpen.set(false)" />
    }
    @if (zonesOpen()) {
      <woody-zone-editor (close)="zonesOpen.set(false)" />
    }
    @if (zoneOpen()) {
      <woody-choix-zone (close)="zoneOpen.set(false)" (choisi)="zoneOpen.set(false)" />
    }
    @if (contactOpen()) {
      <woody-contact (close)="contactOpen.set(false)" />
    }
    @if (journalOpen()) {
      <woody-activity-panel (close)="journalOpen.set(false)" />
    }
    }
  `,
  styles: [
    `
      .demo { max-width: 720px; margin: 12vh auto; padding: 0 24px; text-align: center; }
      .demo h1 { font-size: 2.4rem; color: var(--woody-accent); margin-bottom: 8px; }
      .demo p { color: var(--woody-muted); line-height: 1.6; }
      .demo .version { margin-top: 20px; font-size: 12px; opacity: .65; }
      .corner-btn {
        position: fixed; top: calc(16px + env(safe-area-inset-top, 0px)); z-index: 40;
        width: 42px; height: 42px; border-radius: 50%; border: none; cursor: pointer;
        background: var(--woody-accent); color: #fff;
        display: inline-flex; align-items: center; justify-content: center;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
      }
      .corner-btn:hover { filter: brightness(1.08); }
      .tools-btn { right: 66px; }
      .mapping-btn { right: 116px; }
      .zones-btn { right: 166px; }
      .journal-btn { right: 216px; }
      .logout-btn { right: 16px; background: #64748b; }
      .suppr-btn { right: 66px; background: #b91c1c; }
      /* À GAUCHE, et non dans la grappe de droite : celle-ci compte deux boutons
         pour une société et cinq pour l'administrateur, si bien qu'aucune
         position fixe à droite ne convient aux deux. */
      .langue-badge {
        left: 16px; right: auto; background: var(--woody-surface);
        border: 1px solid var(--woody-border);
        display: inline-flex; align-items: center; justify-content: center;
      }
      /* Invisible mais bien là : c'est elle qui reçoit le clic, ouvre la liste
         native et prend le focus au clavier. Le drapeau, lui, ne fait que se
         montrer. */
      .langue-select {
        position: absolute; inset: 0; width: 100%; height: 100%;
        opacity: 0; cursor: pointer; border: none; padding: 0;
      }
      /* Posé en bas à gauche, à l'opposé de la bulle du chatbot. */
      .dock {
        position: fixed; left: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        display: flex; flex-direction: column; gap: 8px; z-index: 40;
      }
      .dock-btn { position: static; }
      .boot { text-align: center; margin-top: 40vh; color: var(--woody-muted); }

      /* Téléphone : les boutons d'angle sont resserrés pour tenir sous la
         barre d'URL sans chevaucher le titre, et l'en-tête remonte. */
      @media (max-width: 640px) {
        .demo { margin: 84px auto 96px; padding: 0 16px; }
        .demo h1 { font-size: 1.8rem; }
        .demo p { font-size: 0.92rem; }
        .corner-btn { top: calc(12px + env(safe-area-inset-top, 0px)); width: 38px; height: 38px; }
        .logout-btn { right: 12px; }
        .suppr-btn { right: 56px; }
        .langue-badge { left: 12px; }
        .tools-btn { right: 56px; }
        .mapping-btn { right: 100px; }
        .zones-btn { right: 144px; }
        .journal-btn { right: 188px; }
        .dock { left: 12px; }
      }
    `,
  ],
})
export class AppComponent {
  protected readonly version = APP_VERSION;
  protected readonly auth = inject(AuthService);
  protected readonly langues = inject(LanguesService);
  protected readonly droits = inject(DroitsService);
  private readonly chat = inject(ChatStateService);
  private readonly quotaFlash = inject(QuotaFlashService);
  protected readonly zoneOpen = signal(false);
  protected readonly contactOpen = signal(false);
  protected readonly toolsOpen = signal(false);
  protected readonly mappingOpen = signal(false);
  protected readonly zonesOpen = signal(false);
  protected readonly journalOpen = signal(false);
  protected readonly supprOpen = signal(false);
  // Initialise le thème dès le démarrage.
  private readonly theme = inject(ThemeService);

  constructor() {
    // Rétablit la session au chargement. Le même appel récupère le cookie CSRF,
    // sans lequel la toute première connexion serait rejetée en 403.
    void this.auth.restore();

    // Deux états qui dépendent du compte et doivent suivre ses changements :
    // l'accès à la base documentaire, et le compteur de flashs de la version
    // gratuite. Un effect les recale à chaque connexion, déconnexion ou
    // changement de périmètre, sans que chaque écran ait à y penser.
    effect(() => {
      const me = this.auth.me();
      this.chat.setRagAutorise(this.droits.rag());
      this.quotaFlash.basculerSur(me?.username ?? null);
    });
  }

  /**
   * Bascule la langue du bulletin depuis l'écran principal.
   *
   * <p>Le changement est enregistré sur le compte : on le retrouve à la prochaine
   * connexion, comme depuis la fenêtre de configuration. Un échec laisse la langue
   * précédente — le drapeau, qui suit le compte, ne bougera donc pas, et l'absence
   * de changement visible dit l'échec sans qu'on ait à l'annoncer.
   */
  protected changerLangue(code: string): void {
    void this.auth.setLang(code);
  }
}
