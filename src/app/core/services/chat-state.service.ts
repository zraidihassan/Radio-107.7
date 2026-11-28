import { Injectable, computed, inject, signal } from '@angular/core';
import { ChatMessage } from '../models/chat.models';
import { ChatService } from './chat.service';
import { EventService } from './event.service';
import { RagService } from './rag.service';
import { ReportService } from './report.service';
import { randomUuid } from '../utils/uuid';

/** État réactif du chat, basé sur les Angular Signals. */
@Injectable({ providedIn: 'root' })
export class ChatStateService {
  private readonly chatService = inject(ChatService);
  private readonly eventService = inject(EventService);
  private readonly ragService = inject(RagService);
  private readonly reportService = inject(ReportService);

  /** Non « readonly » : le changement de compte en réclame un neuf (cf. reset()). */
  private sessionId = randomUuid();

  // État privé
  private readonly _messages = signal<ChatMessage[]>([]);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _useRag = signal<boolean>(true);
  /** Fixé par DroitsService au démarrage et au changement de compte. */
  private ragAutorise = true;
  private readonly _error = signal<string | null>(null);

  // État public (lecture seule)
  readonly messages = this._messages.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly useRag = this._useRag.asReadonly();
  readonly error = this._error.asReadonly();

  // Computed
  readonly messageCount = computed(() => this._messages().length);
  readonly hasMessages = computed(() => this._messages().length > 0);

  toggleRag(): void {
    if (!this.ragAutorise) {
      return;
    }
    this._useRag.update((v) => !v);
  }

  /**
   * Ouvre ou ferme l'assistant documentaire au compte courant.
   *
   * <p>Quand il est fermé, le drapeau est FORCÉ à faux : la requête part sans
   * `useRag`, et le serveur répond depuis les seuls événements trafic. Sans cela,
   * un compte non autorisé héritait du `true` initial et interrogeait la base
   * commune — le bouton masqué n'aurait caché que l'aspect.
   */
  setRagAutorise(autorise: boolean): void {
    const etait = this.ragAutorise;
    this.ragAutorise = autorise;
    if (!autorise) {
      this._useRag.set(false);
    } else if (!etait) {
      // On rouvre : sans cette remise à vrai, le compte autorisé garderait le
      // drapeau éteint par la première évaluation — celle du démarrage, faite
      // avant que /auth/me n'ait répondu — et n'interrogerait jamais la base.
      this._useRag.set(true);
    }
  }

  send(text: string): void {
    const content = text.trim();
    if (!content || this._isLoading()) {
      return;
    }
    this._error.set(null);

    // Commandes slash : interceptées avant l'envoi au LLM.
    if (content.startsWith('/')) {
      this.handleCommand(content);
      return;
    }

    // Demande de rapport en langage libre : ex. « fais un rapport des accidents sur l'A10 ».
    const report = this.detectReport(content);
    if (report) {
      this.append({ role: 'user', content, timestamp: Date.now() });
      this.runReport(report.road, report.type);
      return;
    }

    this.append({ role: 'user', content, timestamp: Date.now() });
    this._isLoading.set(true);

    this.chatService.sendMessage(this.sessionId, { message: content, useRag: this._useRag() }).subscribe({
      next: (res) => {
        this.append({
          role: 'assistant',
          content: res.reply,
          timestamp: Date.now(),
          sources: res.sources,
        });
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(err?.error?.detail ?? 'Une erreur est survenue. Réessayez.');
        this._isLoading.set(false);
      },
    });
  }

  clear(): void {
    this._messages.set([]);
    this._error.set(null);
  }

  /**
   * Remise à zéro au changement de compte.
   *
   * <p>Ce service est un singleton applicatif : sans cela, la société suivante
   * retrouverait la conversation de la précédente à l'écran. Un nouvel identifiant
   * de session est tiré en plus du vidage, sinon le serveur continuerait d'alimenter
   * le modèle avec l'historique de l'autre société — invisible à l'écran, et bien
   * plus gênant.
   */
  reset(): void {
    this.clear();
    this._isLoading.set(false);
    this.sessionId = randomUuid();
  }

  /** Traite les commandes /purge et /rapport saisies dans le chat. */
  private handleCommand(raw: string): void {
    const cmd = raw.trim().toLowerCase().split(/\s+/)[0];
    this.append({ role: 'user', content: raw, timestamp: Date.now() });

    if (cmd === '/purge') {
      this._isLoading.set(true);
      this.eventService.purgeAll().subscribe({
        next: (r) => {
          this.append({
            role: 'assistant',
            content: `${r.purged} événement(s) en cours vidé(s). La base est désormais vide.`,
            timestamp: Date.now(),
          });
          this._isLoading.set(false);
        },
        error: () => {
          this._error.set('Opération non autorisée contacter votre administrateur');
          this._isLoading.set(false);
        },
      });
    } else if (cmd === '/purge-docs') {
      this._isLoading.set(true);
      this.ragService.purgeAll().subscribe({
        next: (r) => {
          this.append({
            role: 'assistant',
            content: `${r.purged} document(s) RAG purgé(s). La base documentaire est désormais vide.`,
            timestamp: Date.now(),
          });
          this._isLoading.set(false);
        },
        error: () => {
          this._error.set('Échec de la purge des documents RAG.');
          this._isLoading.set(false);
        },
      });
    } else if (cmd === '/rapport') {
      // Filtres optionnels en arguments : ex. « /rapport accidents A10 ».
      const f = this.extractFilters(raw);
      this.runReport(f.road, f.type);
    } else if (cmd === '/event') {
      // Rapport détaillé d'un événement : /event <ID>.
      const id = raw.trim().split(/\s+/)[1];
      if (!id) {
        this.append({
          role: 'assistant',
          content: 'Usage : /event <ID> — ex. /event SIT-A10-2026-0001',
          timestamp: Date.now(),
        });
        return;
      }
      this.runEventReport(id);
    } else {
      this.append({
        role: 'assistant',
        content:
          'Commandes disponibles :\n• /purge — vider tous les événements en cours\n• /purge-docs — vider la base documentaire RAG\n• /rapport [type] [axe] — rapport PDF (ex. /rapport accidents A10)\n• /event <ID> — rapport détaillé d’un événement (cycle de vie + voies)',
        timestamp: Date.now(),
      });
    }
  }

  /** Génère et télécharge le rapport détaillé PDF d'un événement (frise + voies 2D). */
  private runEventReport(id: string): void {
    this._isLoading.set(true);
    this.append({
      role: 'assistant',
      content: `Génération du rapport détaillé de l’événement ${id}…`,
      timestamp: Date.now(),
    });
    this.reportService.eventReport(id).subscribe({
      next: (blob) => {
        this.reportService.download(blob, `rapport-event-${id}.pdf`);
        this.append({
          role: 'assistant',
          content: `Rapport de l’événement ${id} généré et téléchargé.`,
          timestamp: Date.now(),
        });
        this._isLoading.set(false);
      },
      error: (err) => {
        this._error.set(
          err?.status === 404
            ? `Aucun historique trouvé pour l’événement ${id}.`
            : 'Échec de la génération du rapport de l’événement.',
        );
        this._isLoading.set(false);
      },
    });
  }

  /** Détecte une demande de rapport en langage libre et en extrait les filtres. */
  private detectReport(msg: string): { road?: string; type?: string } | null {
    if (!/\brapports?\b/i.test(msg)) {
      return null;
    }
    const f = this.extractFilters(msg);
    // On ne déclenche que si l'intention est claire (un filtre ou le mot « pdf »/« génère »).
    if (f.road || f.type || /\bpdf\b|g[ée]n[èe]re|cr[ée]e|fai[ts]/i.test(msg)) {
      return f;
    }
    return null;
  }

  /** Extrait l'axe (A10, N113…) et le type (accident, travaux…) d'un message. */
  private extractFilters(msg: string): { road?: string; type?: string } {
    const road = msg.match(/\b([AN]\s?\d{1,3})\b/i)?.[1].replace(/\s/g, '').toUpperCase();
    const m = msg.toLowerCase();
    let type: string | undefined;
    if (/accident/.test(m)) type = 'accident';
    else if (/travaux/.test(m)) type = 'travaux';
    else if (/bouchon|ralentiss|perturb/.test(m)) type = 'trafic';
    else if (/obstacle/.test(m)) type = 'obstacle';
    return { road, type };
  }

  /** Génère et télécharge un rapport PDF (filtré), à la volée depuis le chat. */
  private runReport(road?: string, type?: string): void {
    const scope = [type, road].filter(Boolean).join(' ') || 'tout le réseau';
    this._isLoading.set(true);
    this.append({
      role: 'assistant',
      content: `Génération du rapport PDF (${scope})…`,
      timestamp: Date.now(),
    });
    const name = `rapport-trafic${type ? '-' + type : ''}${road ? '-' + road : ''}.pdf`;
    this.reportService.trafficReport(road, type).subscribe({
      next: (blob) => {
        this.reportService.download(blob, name);
        this.append({
          role: 'assistant',
          content: `Rapport « ${scope} » généré et téléchargé.`,
          timestamp: Date.now(),
        });
        this._isLoading.set(false);
      },
      error: () => {
        this._error.set('Échec de la génération du rapport.');
        this._isLoading.set(false);
      },
    });
  }

  private append(message: ChatMessage): void {
    this._messages.update((list) => [...list, message]);
  }
}
