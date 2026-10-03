import { Injectable, computed, inject, signal } from '@angular/core';
import { FlashService } from './flash.service';
import { FlashModel } from '../models/flash.models';

/** Libellés connus ; une langue inattendue s'affiche par son code. */
const LIBELLES: Record<string, string> = {
  fr: 'Français',
  en: 'English',
  de: 'Deutsch',
  es: 'Español',
};

/** Une langue proposée à l'utilisateur. */
export interface Langue {
  code: string;
  label: string;
}

/**
 * Langues dans lesquelles le bulletin peut être écrit.
 *
 * <p>Déduites des styles installés, et non d'une liste écrite en dur : déposer un
 * skill allemand dans `skills/` suffit à le voir apparaître partout où l'on choisit
 * une langue. La déduction vivait dans le panneau de configuration ; l'écran
 * principal en a eu besoin à son tour, et deux copies de la même règle finissent
 * toujours par diverger.
 *
 * <p>Les styles ne sont demandés qu'une fois pour toute l'application.
 */
@Injectable({ providedIn: 'root' })
export class LanguesService {
  private readonly flash = inject(FlashService);
  private readonly modeles = signal<FlashModel[]>([]);

  constructor() {
    this.flash.models().subscribe({
      next: (list) => this.modeles.set(list),
      error: () => {
        /* styles indisponibles : seul le français reste proposé */
      },
    });
  }

  /** Le français en tête, puis les langues des styles installés. */
  readonly disponibles = computed<Langue[]>(() => {
    const vues = new Map<string, string>([['fr', LIBELLES['fr']]]);
    for (const m of this.modeles()) {
      const code = (m.lang ?? 'fr').toLowerCase();
      if (!vues.has(code)) {
        vues.set(code, LIBELLES[code] ?? code.toUpperCase());
      }
    }
    return [...vues].map(([code, label]) => ({ code, label }));
  });

  /** Vrai dès qu'une autre langue que le français est disponible. */
  readonly plusieurs = computed(() => this.disponibles().length > 1);

  label(code: string): string {
    const c = (code || 'fr').toLowerCase();
    return LIBELLES[c] ?? c.toUpperCase();
  }
}
