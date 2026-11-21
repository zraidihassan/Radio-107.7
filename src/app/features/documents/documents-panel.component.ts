import { ChangeDetectionStrategy, Component, EventEmitter, OnDestroy, OnInit, Output, inject, signal } from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';
import { RagService } from '../../core/services/rag.service';
import { RagDocument } from '../../core/models/rag.models';

/**
 * Panneau « Base documentaire » : dépôt de fichiers (drag & drop ou parcourir),
 * liste des documents indexés (nombre de chunks + statut) et suppression.
 * Branché sur les endpoints /api/v1/rag (ingest, documents, delete).
 */
@Component({
  selector: 'woody-documents-panel',
  standalone: true,
  imports: [IconeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay">
      <header class="head">
        <span class="title"><woody-icone name="books" [size]="18" /> Base documentaire</span>
        <button type="button" class="icon" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <div class="body">
        <label class="drop" [class.over]="dragOver()"
               (dragover)="onDragOver($event)" (dragleave)="dragOver.set(false)" (drop)="onDrop($event)">
          <input type="file" hidden multiple
                 (change)="onPick($event)"
                 accept=".pdf,.txt,.md,.html,.htm,.docx" />
          @if (uploading()) {
            <span><woody-icone name="hourglass" [size]="16" /> Indexation en cours…</span>
          } @else {
            <span><strong>Glissez vos documents ici</strong><br/>ou cliquez pour parcourir</span>
            <small>PDF, TXT, MD, HTML, DOCX</small>
          }
        </label>

        @if (error(); as err) {
          <div class="error">{{ err }}</div>
        }

        <div class="list-head">
          <span>Documents indexés</span>
          <button type="button" class="icon" (click)="refresh()" aria-label="Rafraîchir" title="Rafraîchir"><woody-icone name="refresh" [size]="16" /></button>
        </div>

        @if (loading()) {
          <div class="muted">Chargement…</div>
        } @else if (documents().length === 0) {
          <div class="muted">Aucun document. Déposez-en un pour activer le RAG.</div>
        } @else {
          <ul class="docs">
            @for (d of documents(); track d.id) {
              <li>
                <div class="doc-main">
                  <span class="name" [title]="d.filename">{{ d.filename }}</span>
                  <span class="meta">
                    <span class="badge" [class.ok]="d.status === 'COMPLETED'"
                          [class.ko]="d.status === 'FAILED'">{{ statusLabel(d.status) }}</span>
                    {{ d.chunkCount }} chunk(s)
                  </span>
                </div>
                <button type="button" class="icon" (click)="remove(d)" aria-label="Supprimer"
                        title="Supprimer"><woody-icone name="trash" [size]="16" /></button>
              </li>
            }
          </ul>
        }
      </div>
    </div>
  `,
  styles: [
    `
      :host { position: absolute; inset: 0; z-index: 5; display: block; }
      .overlay {
        display: flex; flex-direction: column; height: 100%;
        background: var(--woody-bg); color: var(--woody-text);
      }
      .head {
        display: flex; align-items: center; justify-content: space-between;
        padding: 12px 14px; background: var(--woody-accent); color: #fff; font-weight: 600;
      }
      .body { flex: 1; min-height: 0; overflow-y: auto; padding: 12px 14px; }
      .icon {
        background: rgba(255, 255, 255, 0.15); border: none; color: inherit;
        border-radius: 8px; padding: 4px 8px; cursor: pointer; font-size: 0.85rem;
      }
      .head .icon:hover { background: rgba(255, 255, 255, 0.28); }
      .drop {
        display: flex; flex-direction: column; align-items: center; gap: 4px;
        text-align: center; padding: 22px 12px; cursor: pointer;
        border: 2px dashed var(--woody-accent); border-radius: 12px;
        color: var(--woody-text); transition: background 0.15s;
      }
      .drop.over { background: var(--woody-error-soft); }
      .drop small { color: var(--woody-text); opacity: 0.6; font-size: 0.72rem; }
      .error {
        margin-top: 10px; padding: 8px 12px; border-radius: 8px;
        background: var(--woody-error-soft); color: var(--woody-error); font-size: 0.85rem;
      }
      .list-head {
        display: flex; align-items: center; justify-content: space-between;
        margin: 16px 0 8px; font-weight: 600; font-size: 0.9rem;
      }
      .list-head .icon { background: transparent; color: var(--woody-text); }
      .muted { color: var(--woody-text); opacity: 0.6; font-size: 0.85rem; padding: 8px 0; }
      .docs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .docs li {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 8px 10px; border: 1px solid var(--woody-accent); border-radius: 10px;
      }
      .doc-main { min-width: 0; }
      .name { display: block; font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .meta { display: flex; align-items: center; gap: 6px; font-size: 0.72rem; opacity: 0.7; }
      .badge { padding: 1px 6px; border-radius: 6px; background: var(--woody-error-soft); }
      .badge.ok { background: #d8f5e3; color: #08361c; }
      .badge.ko { background: var(--woody-error-soft); color: var(--woody-error); }
      .docs .icon { background: transparent; color: var(--woody-text); }
    `,
  ],
})
export class DocumentsPanelComponent implements OnInit, OnDestroy {
  private readonly rag = inject(RagService);
  @Output() close = new EventEmitter<void>();

  protected readonly documents = signal<RagDocument[]>([]);
  protected readonly loading = signal(false);
  protected readonly uploading = signal(false);
  protected readonly dragOver = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Sondage automatique tant qu'un document est en cours d'indexation. */
  private pollTimer?: ReturnType<typeof setTimeout>;
  private static readonly POLL_MS = 2000;

  ngOnInit(): void {
    this.refresh();
  }

  ngOnDestroy(): void {
    clearTimeout(this.pollTimer);
  }

  refresh(): void {
    this.loading.set(true);
    this.rag.listDocuments().subscribe({
      next: (docs) => {
        this.documents.set(docs);
        this.loading.set(false);
        this.schedulePollIfPending();
      },
      error: () => {
        this.error.set('Impossible de charger la liste des documents.');
        this.loading.set(false);
      },
    });
  }

  /** Re-sonde la liste dans quelques secondes si une indexation est en cours. */
  private schedulePollIfPending(): void {
    clearTimeout(this.pollTimer);
    if (this.documents().some((d) => d.status === 'PENDING')) {
      this.pollTimer = setTimeout(() => this.refresh(), DocumentsPanelComponent.POLL_MS);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const files = event.dataTransfer?.files;
    if (files?.length) this.upload(Array.from(files));
  }

  onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) this.upload(Array.from(input.files));
    input.value = '';
  }

  /** Indexe les fichiers un par un, puis rafraîchit la liste. */
  private upload(files: File[]): void {
    this.error.set(null);
    this.uploading.set(true);
    let remaining = files.length;
    for (const file of files) {
      this.rag.ingest(file).subscribe({
        next: () => {
          if (--remaining === 0) {
            this.uploading.set(false);
            this.refresh();
          }
        },
        error: () => {
          this.error.set(`Échec de l'indexation de « ${file.name} ».`);
          if (--remaining === 0) {
            this.uploading.set(false);
            this.refresh();
          }
        },
      });
    }
  }

  remove(doc: RagDocument): void {
    this.rag.delete(doc.id).subscribe({
      next: () => this.documents.update((list) => list.filter((d) => d.id !== doc.id)),
      error: () => this.error.set(`Suppression de « ${doc.filename} » impossible.`),
    });
  }

  protected statusLabel(status: RagDocument['status']): string {
    switch (status) {
      case 'COMPLETED': return 'indexé';
      case 'FAILED': return 'échec';
      default: return 'en cours';
    }
  }
}
