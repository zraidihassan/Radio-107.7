import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ChatbotWidgetComponent } from './features/chatbot/chatbot-widget.component';
import { FlashPanelComponent } from './features/flash/flash-panel.component';
import { FlashQueueComponent } from './features/flash/flash-queue.component';
import { ToolsPanelComponent } from './features/tools/tools-panel.component';
import { SyncStatusComponent } from './features/tools/sync-status.component';
import { MappingEditorComponent } from './features/mapping/mapping-editor.component';
import { ZoneEditorComponent } from './features/network/zone-editor.component';
import { VmsWallComponent } from './features/vms/vms-wall.component';
import { ThemeService } from './core/services/theme.service';
import { AuthService } from './core/services/auth.service';
import { LoginComponent } from './features/auth/login.component';

@Component({
  selector: 'woody-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChatbotWidgetComponent, FlashPanelComponent, FlashQueueComponent,
    ToolsPanelComponent, SyncStatusComponent, MappingEditorComponent, ZoneEditorComponent,
    VmsWallComponent, LoginComponent],
  template: `
    @if (!auth.checked()) {
      <p class="boot">Chargement…</p>
    } @else if (!auth.isAuthenticated()) {
      <woody-login />
    } @else {
    <!-- Les écrans de configuration ne sont pas seulement masqués : l'API les
         refuse aussi (403). Le masquage évite d'exposer des boutons inopérants,
         il ne constitue pas la protection. -->
    @if (auth.isAdmin()) {
    <button type="button" class="corner-btn vms-btn" (click)="vmsOpen.set(true)"
            title="Mur PMV — panneaux à message variable" aria-label="Mur PMV">📟</button>
    <button type="button" class="corner-btn zones-btn" (click)="zonesOpen.set(true)"
            title="Concessions et zones radio" aria-label="Zones">🗺️</button>
    <button type="button" class="corner-btn mapping-btn" (click)="mappingOpen.set(true)"
            title="Mapping des sources d'ingestion" aria-label="Mapping">🔀</button>
    <button type="button" class="corner-btn tools-btn" (click)="toolsOpen.set(true)"
            title="Outils — synchronisation des données DATEX" aria-label="Outils">🛠️</button>
    }

    <button type="button" class="corner-btn logout-btn" (click)="auth.logout()"
            [title]="'Connecté : ' + (auth.me()?.username ?? '') + ' — ' + (auth.me()?.perimeter ?? '')"
            aria-label="Se déconnecter">⏻</button>

    <main class="demo">
      <h1>Radio 107.7</h1>
      <p>Assistant d'information trafic. Cliquez sur la bulle en bas à droite pour discuter avec l'assistant.</p>
      @if (auth.isAdmin()) {
        <woody-sync-status (open)="toolsOpen.set(true)" />
      }
      <woody-flash-panel />
      <woody-flash-queue />
    </main>
    <woody-chatbot-widget />

    @if (toolsOpen()) {
      <woody-tools-panel (close)="toolsOpen.set(false)" />
    }
    @if (mappingOpen()) {
      <woody-mapping-editor (close)="mappingOpen.set(false)" />
    }
    @if (zonesOpen()) {
      <woody-zone-editor (close)="zonesOpen.set(false)" />
    }
    @if (vmsOpen()) {
      <woody-vms-wall (close)="vmsOpen.set(false)" />
    }
    }
  `,
  styles: [
    `
      .demo { max-width: 720px; margin: 12vh auto; padding: 0 24px; text-align: center; }
      .demo h1 { font-size: 2.4rem; color: var(--woody-accent); margin-bottom: 8px; }
      .demo p { color: var(--woody-muted); line-height: 1.6; }
      .corner-btn {
        position: fixed; top: 16px; z-index: 40;
        width: 42px; height: 42px; border-radius: 50%; border: none; cursor: pointer;
        background: var(--woody-accent); color: #fff; font-size: 1.1rem;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
      }
      .corner-btn:hover { filter: brightness(1.08); }
      .tools-btn { right: 66px; }
      .mapping-btn { right: 116px; }
      .zones-btn { right: 166px; }
      .vms-btn { right: 216px; }
      .logout-btn { right: 16px; background: #64748b; }
      .boot { text-align: center; margin-top: 40vh; color: var(--woody-muted); }
    `,
  ],
})
export class AppComponent {
  protected readonly auth = inject(AuthService);
  protected readonly toolsOpen = signal(false);
  protected readonly mappingOpen = signal(false);
  protected readonly zonesOpen = signal(false);
  protected readonly vmsOpen = signal(false);
  // Initialise le thème dès le démarrage.
  private readonly theme = inject(ThemeService);

  constructor() {
    // Rétablit la session au chargement. Le même appel récupère le cookie CSRF,
    // sans lequel la toute première connexion serait rejetée en 403.
    void this.auth.restore();
  }
}
