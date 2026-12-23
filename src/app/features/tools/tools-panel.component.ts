import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, EventEmitter, OnDestroy, OnInit, Output, computed, inject, signal, viewChild } from '@angular/core';
import { IconeComponent } from '../../shared/icone.component';
import { DatePipe } from '@angular/common';
import { Observable } from 'rxjs';
import { SyncService } from '../../core/services/sync.service';
import { SyncConfig, SyncResult, SyncSourceType } from '../../core/models/sync.models';
import { NetworkService } from '../../core/services/network.service';
import { ConcessionZone } from '../../core/models/network.models';
import { LlmService } from '../../core/services/llm.service';
import { LlmConfig, LlmProvider, LlmTestResult, LLM_DEFAULT_BASE_URL } from '../../core/models/llm.models';
import { TtsService } from '../../core/services/tts.service';
import { TtsConfig, TtsEngine, TtsVoice } from '../../core/models/tts.models';
import { AuthService } from '../../core/services/auth.service';
import { DroitsService } from '../../core/services/droits.service';
import { OverlayService } from '../../core/services/overlay.service';
import { DrapeauComponent } from '../../shared/drapeau.component';
import { LanguesService } from '../../core/services/langues.service';

/** Libellés des langues connues ; une langue inattendue s'affiche par son code. */


interface SyncForm {
  name: string;
  sourceType: SyncSourceType;
  host: string;
  port: number;
  user: string;
  password: string;
  remoteDir: string;
  baseUrl: string;
  /** Périmètre de diffusion : société de la source, zone radio retenue. */
  sca: string;
  radioZone: string;
  /** Interrupteurs de filtrage (section « Filtrage des événements »). */
  perimeterEnabled: boolean;
  roadFilter: 'ALL' | 'AUTOROUTE' | 'NATIONALE';
  /** Pictogrammes dans le texte du flash affiché. */
  flashIcons: boolean;
  startSequence: number;
  enabled: boolean;
  pollSeconds: number;
}

interface LlmForm {
  provider: LlmProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  maxTokens: number;
  numCtx: number;
  keepAlive: string;
  timeoutSeconds: number;
}

/**
 * Panneau « Tools » à deux onglets : configuration du LLM de génération (provider Ollama
 * local / OpenRouter / NVIDIA / personnalisé, URL, clé, modèle, paramètres) et de la
 * synchronisation des fichiers DATEX d'entrée (SFTP ou HTTP).
 */
@Component({
  selector: 'woody-tools-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconeComponent, DatePipe, DrapeauComponent],
  template: `
    <div class="backdrop" (click)="close.emit()"></div>
    <div class="modal" role="dialog" aria-label="Configuration">
      <header class="head">
        <span class="title"><woody-icone name="tools" [size]="18" /> Configuration</span>
        <button type="button" class="icon" (click)="close.emit()" aria-label="Fermer"><woody-icone name="close" [size]="16" /></button>
      </header>

      <nav class="tabs">
        <!-- L'onglet LLM expose la clé d'API du fournisseur, payante et commune à
             tous les comptes : il reste réservé à l'administrateur. L'API refuse
             /api/v1/llm/** aux autres, le masquage n'est que du confort. -->
        @if (auth.isAdmin()) {
          <button type="button" [class.active]="tab() === 'llm'" (click)="switchTab('llm')">LLM</button>
        }
        <button type="button" [class.active]="tab() === 'voix'" (click)="switchTab('voix')">Voix</button>
        <!-- Source distante et identifiants SFTP : réglage d'exploitation, réservé
             au métier de l'autoroute (DroitsService). -->
        @if (droits.ongletDatex()) {
          <button type="button" [class.active]="tab() === 'datex'" (click)="switchTab('datex')">DATEX</button>
        }
      </nav>

      <div class="body">
        @if (tab() === 'llm') {
          <div class="grid">
            <label class="full">Fournisseur (provider)
              <select [value]="lf().provider" (change)="setProvider($any($event.target).value)">
                <option value="OLLAMA">Ollama (local, par défaut)</option>
                <option value="OLLAMA_CLOUD">Ollama Cloud (modèles gratuits)</option>
                <option value="GROQ">Groq (cloud, gratuit et rapide)</option>
                <option value="OPENROUTER">OpenRouter (cloud)</option>
                <option value="NVIDIA">NVIDIA (cloud)</option>
                <option value="CUSTOM">Personnalisé (OpenAI-compatible)</option>
              </select>
            </label>

            <label class="full">Modèle
              <span class="model-row">
                <input list="llm-models" [value]="lf().model" (input)="patchL('model', $any($event.target).value)"
                       [placeholder]="modelPlaceholder()" />
                <button type="button" class="ghost sm" (click)="loadModels()" [disabled]="modelsLoading()"
                        title="Charger les modèles disponibles">@if (modelsLoading()) { … } @else { <woody-icone name="refresh" [size]="15" /> }</button>
              </span>
              <datalist id="llm-models">
                @for (m of models(); track m) { <option [value]="m"></option> }
              </datalist>
              @if (models().length) {
                <small class="hint">{{ models().length }} modèle(s) proposé(s){{ lf().provider === 'OPENROUTER' ? ' (gratuits)' : '' }} — commencez à taper pour filtrer</small>
              }
            </label>

            <label class="full">URL de base
              <input [value]="lf().baseUrl" (input)="patchL('baseUrl', $any($event.target).value)"
                     placeholder="http://localhost:11434" />
            </label>

            @if (!isOllama()) {
              <label class="full">Clé d'API
                <input type="password" [value]="lf().apiKey"
                       (input)="patchL('apiKey', $any($event.target).value)"
                       [placeholder]="cleReutilisable() ? '•••••• (enregistrée)' : 'coller la clé du fournisseur'" />
                @if (!cleReutilisable() && apiKeySet()) {
                  <!-- La clé enregistrée appartient à l'ancien fournisseur : l'annoncer
                       comme disponible ferait tester avec une clé vouée au 401. -->
                  <small class="hint">La clé enregistrée est celle de {{ llmState()?.provider }} :
                    elle ne vaut pas pour {{ lf().provider }}. Collez celle du nouveau fournisseur.</small>
                }
              </label>
            }

            <label>Température
              <input type="number" step="0.1" min="0" max="2" [value]="lf().temperature"
                     (input)="patchL('temperature', +$any($event.target).value)" />
            </label>
            <label>Max tokens (-1 = illimité)
              <input type="number" [value]="lf().maxTokens"
                     (input)="patchL('maxTokens', +$any($event.target).value)" />
            </label>

            @if (isOllama()) {
              <label>Fenêtre de contexte (num_ctx)
                <input type="number" [value]="lf().numCtx"
                       (input)="patchL('numCtx', +$any($event.target).value)" />
              </label>
              <label>Maintien en mémoire (keep_alive)
                <input [value]="lf().keepAlive" (input)="patchL('keepAlive', $any($event.target).value)"
                       placeholder="30m" />
              </label>
            }

            <label>Timeout (s)
              <input type="number" [value]="lf().timeoutSeconds"
                     (input)="patchL('timeoutSeconds', +$any($event.target).value)" />
            </label>
          </div>

          <p class="note">
            Ollama = LLM <b>local</b> (aucune clé). <b>Ollama Cloud</b> = modèles hébergés
            (<code>ollama.com/v1</code>, gratuits) — clé sur <code>ollama.com</code> ›  Settings › Keys.
            OpenRouter / NVIDIA / Personnalisé = endpoints <b>OpenAI-compatible</b>
            (<code>/chat/completions</code> + clé <code>Bearer</code>). Les embeddings RAG restent gérés
            par Ollama local. « Tester » lance une génération de contrôle.
          </p>

          @if (llmState(); as l) {
            <div class="status">
              <div><span>Actif</span><b>{{ l.provider }} — {{ l.model }}</b></div>
              <div><span>Clé d'API</span><b>{{ l.apiKeySet ? 'enregistrée' : '—' }}</b></div>
            </div>
          }
        } @else if (tab() === 'datex' && droits.ongletDatex()) {
          <div class="grid">
            <!-- Réglages de la SOURCE : ouverts aux sociétés. Chacune paramètre
                 son flux et déclenche ses synchronisations pendant la démonstration.
                 La configuration reste unique pour l'instance : à plusieurs sociétés
                 sur la même, la dernière écriture l'emporte. Seule la ZONE échappe à
                 ce partage — elle est rangée sur le compte. -->
            <label>Plateforme
              <select [value]="f().name" (change)="patchS('name', $any($event.target).value)">
                <option value="rec">rec</option>
                <option value="dev">dev</option>
                <option value="prod">prod</option>
              </select>
            </label>
            <label class="sw">
              <input type="checkbox" [checked]="f().enabled"
                     (change)="patchS('enabled', $any($event.target).checked)" />
              Synchro activée
            </label>

            <label class="full">Source
              <select [value]="f().sourceType" (change)="patchS('sourceType', $any($event.target).value)">
                <option value="SFTP">SFTP (SSH distant)</option>
                <option value="HTTP">HTTP (flux XML, ex. Bison Futé ouvert)</option>
              </select>
            </label>

            <!-- Périmètre de diffusion, en cascade société -> zone. La société se choisit
                 quelle que soit la source : c'est le réseau radio dont on veut la zone.
                 Le critère de rattachement, lui, dépend de la source (axe + PR en SFTP,
                 département en DIT) — mais ça ne regarde pas l'utilisateur. -->
            <!-- [selected] par option, et non [value] sur le select : les options sont
                 rendues après l'application du binding, ce qui ferait retomber le select
                 sur le placeholder et perdrait visuellement la valeur enregistrée. -->
            <!-- Le choix de la société n'est offert qu'à l'administrateur : une société
                 cliente n'a pas à désigner le réseau dont elle veut les zones, c'est
                 celui de son compte. On l'impose au chargement plutôt que de l'afficher
                 grisé — un champ verrouillé invite à se demander comment le déverrouiller. -->
            @if (auth.isAdmin()) {
              <label>Société d'autoroute
                <select (change)="selectSca($any($event.target).value)">
                  <option value="" [selected]="!f().sca">— choisir —</option>
                  @for (n of networks(); track n) {
                    <option [value]="n" [selected]="n === f().sca">{{ n }}</option>
                  }
                </select>
              </label>
            }
            <label [class.full]="!auth.isAdmin()">Zone de diffusion
              <!-- Radio locale : sa zone EST son antenne, elle ne se choisit pas.
                   En texte plutôt qu'en liste grisée — un champ verrouillé invite à
                   chercher comment le déverrouiller, et l'API refuserait de toute
                   façon (403). -->
              @if (zoneFigee()) {
                <span class="fige" title="Zone fixée à la création du compte">
                  {{ f().radioZone || '— tout le réseau national —' }}
                </span>
              } @else {
                <select (change)="patchS('radioZone', $any($event.target).value)"
                        [disabled]="!f().sca || !zones().length">
                  @if (!zones().length) {
                    <option value="" selected>
                      — {{ f().sca ? 'aucune zone définie pour ce réseau' : 'choisir une société d’abord' }} —
                    </option>
                  } @else {
                    <option value="" [selected]="!f().radioZone">— toutes les zones —</option>
                    @for (z of zones(); track z) {
                      <option [value]="z" [selected]="z === f().radioZone">{{ z }}</option>
                    }
                  }
                </select>
              }
            </label>
            <!-- Interrupteur du repli GLOBAL, sans effet sur une société : sa zone,
                 portée par son compte, s'applique dès qu'elle est choisie. Un réglage
                 qui ne produit rien vaut moins que pas de réglage du tout. -->
            @if (auth.isAdmin()) {
            <label class="sw full">
              <input type="checkbox" [checked]="f().perimeterEnabled"
                     (change)="patchS('perimeterEnabled', $any($event.target).checked)" />
              Filtrer par zone de diffusion
            </label>
            }

            <label class="full">Réseau annoncé dans le flash
              <select [value]="f().roadFilter"
                      (change)="patchS('roadFilter', $any($event.target).value)">
                <option value="ALL" [selected]="f().roadFilter === 'ALL'">Autoroutes et nationales</option>
                <option value="AUTOROUTE" [selected]="f().roadFilter === 'AUTOROUTE'">Autoroutes uniquement</option>
                <option value="NATIONALE" [selected]="f().roadFilter === 'NATIONALE'">Nationales uniquement</option>
              </select>
            </label>

            <!-- Pictogrammes : réglage d'AFFICHAGE, offert aux sociétés comme le
                 réseau annoncé. Deux boutons radio plutôt qu'un interrupteur : les
                 deux états sont des choix de présentation également légitimes, aucun
                 n'est l'absence de l'autre. -->
            <fieldset class="radios full">
              <legend>Symboles dans le texte du flash</legend>
              <label class="rb">
                <input type="radio" name="flashIcons" [checked]="f().flashIcons"
                       (change)="patchS('flashIcons', true)" />
                Avec pictogrammes (accident, bouchon, travaux…)
              </label>
              <label class="rb">
                <input type="radio" name="flashIcons" [checked]="!f().flashIcons"
                       (change)="patchS('flashIcons', false)" />
                Texte seul
              </label>
              <p class="hint">
                Panneaux de la signalisation française (AK31 accident, AK30 bouchon,
                AK5 travaux…). Ils n'apparaissent qu'à l'écran, dans la synthèse
                affichée et dans la file d'attente : le texte lu à l'antenne et l'audio
                généré n'en portent jamais, la voix les prononcerait.
                <!-- CC BY-SA : le crédit doit être visible là où les images le sont. -->
                Images : Wikimedia Commons, CC BY-SA.
              </p>
            </fieldset>

            <p class="hint full">
              <!-- Pour une société, la zone du compte s'applique sans interrupteur :
                   l'avoir choisie suffit. L'interrupteur ne gouverne que le repli
                   global, celui de l'administrateur. -->
              @if (f().radioZone && (!auth.isAdmin() || f().perimeterEnabled)) {
                Flash et recherche restreints à « {{ f().radioZone }} ».
              } @else if (f().sca && !zones().length) {
                Aucune zone de diffusion n'est définie pour {{ f().sca }} : tout le
                périmètre du compte est annoncé.
              } @else {
                Aucune restriction de zone — tout le {{ auth.isAdmin() ? 'flux' : 'périmètre du compte' }} est visible.
              }
              @if (f().roadFilter !== 'ALL') {
                Le flash n'annonce que les {{ f().roadFilter === 'AUTOROUTE' ? 'autoroutes' : 'nationales' }} ;
                l'assistant, lui, voit tous les axes.
              }
            </p>

            @if (isHttp()) {
              <label class="full">URL de base (HTTP)
                <input [value]="f().baseUrl" (input)="patchS('baseUrl', $any($event.target).value)"
                       placeholder="https://tipi.bison-fute.gouv.fr/.../grt/RRN" />
              </label>
            } @else {
              <label>Host
                <input [value]="f().host" (input)="patchS('host', $any($event.target).value)"
                       placeholder="datex.exemple.fr" />
              </label>
              <label>Port SSH
                <input type="number" [value]="f().port" (input)="patchS('port', +$any($event.target).value)" />
              </label>

              <label>Utilisateur
                <input [value]="f().user" (input)="patchS('user', $any($event.target).value)" />
              </label>
              <label>Mot de passe
                <input type="password" [value]="f().password"
                       (input)="patchS('password', $any($event.target).value)"
                       [placeholder]="passwordSet() ? '•••••• (enregistré)' : '(clé SSH si vide)'" />
              </label>

              <label class="full">Dossier distant
                <input [value]="f().remoteDir" (input)="patchS('remoteDir', $any($event.target).value)"
                       placeholder="/data/datex/out" />
              </label>

              <label>Séquence de démarrage
                <input type="number" [value]="f().startSequence"
                       (input)="patchS('startSequence', +$any($event.target).value)" />
              </label>
            }

            <label>Période (s)
              <input type="number" [value]="f().pollSeconds"
                     (input)="patchS('pollSeconds', +$any($event.target).value)" />
            </label>
          </div>

          @if (cadenceCourte()) {
            <p class="note avert">
              Cadence courte ({{ f().pollSeconds }} s) : la base de données ne s'endort jamais
              et son quota s'épuise. Un flux DATEX ne change pas toutes les minutes —
              15 min à 2 h suffisent hors démonstration.
            </p>
          }

          @if (isHttp()) {
            <p class="note">
              Flux HTTP : <code>index.txt</code> (séquence courante), <code>content.xml</code> (snapshot complet)
              et deltas <code>&lt;seq&gt;.xml</code> (« coup par coup »). Au 1er passage on charge le snapshot puis
              on suit les deltas ; si un delta a disparu (fenêtre glissante), resynchronisation via le snapshot.
            </p>
          } @else {
            <p class="note">
              SFTP : les fichiers <code>NNNN.xml</code> (ex. <code>1000.xml</code>) sont consommés dans l'ordre ;
              <code>content.xml</code> = snapshot de resynchronisation, <code>KeepAlive.xml</code> = signal de vie.
            </p>
          }

          @if (state(); as s) {
            <div class="status">
              <div><span>Dernière séquence consommée</span><b>{{ s.lastSequence ?? '—' }}</b></div>
              <div><span>Dernière synchro</span><b>{{ s.lastSyncAt ? (s.lastSyncAt | date: 'short') : '—' }}</b></div>
              <div><span>Dernier KeepAlive</span><b>{{ s.lastKeepAliveAt ? (s.lastKeepAliveAt | date: 'short') : '—' }}</b></div>
              @if (s.lastStatus) { <div class="full"><span>État</span><b>{{ s.lastStatus }}</b></div> }
            </div>
          }
        } @else {
          <div class="grid">
            <!-- Préférence de COMPTE, pas configuration partagée : elle part aussitôt
                 sur /me/lang, sans attendre « Enregistrer », et se retrouve à la
                 prochaine connexion depuis n'importe quel poste. -->
            <!-- [selected] par option, et non [value] sur le select : les options
                 sont rendues APRÈS l'application du binding — et ici elles arrivent
                 même plus tard encore, les langues étant déduites des styles chargés
                 en asynchrone. Le select retombait donc sur sa première entrée, et la
                 préférence enregistrée semblait perdue à chaque réouverture. Même
                 cause et même remède que le sélecteur de zone, plus haut. -->
            <label class="full">Langue du bulletin
              <!-- Le drapeau est À CÔTÉ de la liste, pas dedans : un <option> HTML
                   ne peut contenir que du texte, aucune image. Le mettre dehors
                   garde la liste native — donc le sélecteur du téléphone et le
                   clavier — là où une liste réécrite les aurait perdus. -->
              <span class="avec-drapeau">
                <woody-drapeau [lang]="langueCompte()" [size]="15" />
                <select (change)="setLang($any($event.target).value)">
                  @for (l of langues.disponibles(); track l.code) {
                    <option [value]="l.code" [selected]="l.code === langueCompte()">{{ l.label }}</option>
                  }
                </select>
              </span>
            </label>
            <p class="hint full">
              Mémorisée sur votre compte : le style correspondant sera présélectionné
              à la génération. Le texte lu change de langue, pas l'interface.
            </p>

            <!-- Moteur réservé à l'administrateur : il est unique pour l'instance et peut
                 porter une clé Azure payante. Les sociétés règlent la voix, pas le moteur. -->
            @if (auth.isAdmin()) {
              <!-- Le moteur gouverne OÙ la voix est synthétisée ; la voix elle-même reste
                   par langue, juste en dessous. Seuls les moteurs réellement installés
                   sont proposés : offrir un moteur absent de l'image donnerait un réglage
                   qui fait échouer tous les flashs sans rien expliquer. -->
              <label class="full">Moteur de synthèse
                <select (change)="patchM('name', $any($event.target).value)">
                  @for (m of ef().available; track m) {
                    <option [value]="m" [selected]="m === ef().name">{{ moteurLabel(m) }}</option>
                  }
                </select>
              </label>
              @if (ef().name === 'azure') {
                <label>Région Azure
                  <input type="text" placeholder="francecentral"
                         [value]="ef().azureRegion"
                         (input)="patchM('azureRegion', $any($event.target).value)" />
                </label>
                <label>Clé d'abonnement
                  <input type="password" autocomplete="off"
                         [placeholder]="ef().azureKeySet ? '•••••••• enregistrée' : 'clé Azure Speech'"
                         (input)="patchM('azureKey', $any($event.target).value)" />
                </label>
                <p class="hint full">
                  Laisser la clé vide conserve celle déjà enregistrée. Elle n'est jamais
                  renvoyée par l'API — comme le mot de passe de l'onglet DATEX.
                </p>
              }
            }

            <label class="full">Voix (speaker)
              <!-- Même raison : les voix sont chargées en asynchrone. -->
              <select (change)="patchV('voice', $any($event.target).value)">
                @for (v of voixDeLaLangue(); track v.id) {
                  <option [value]="v.id" [selected]="v.id === vf().voice">{{ v.label }} — {{ v.gender }}</option>
                }
              </select>
            </label>
            <label>Débit
              <select [value]="vf().rate" (change)="patchV('rate', $any($event.target).value)">
                <option value="-10%">Lent (-10%)</option>
                <option value="-5%">Posé (-5%)</option>
                <option value="+0%">Normal</option>
                <option value="+8%">Info (+8%)</option>
                <option value="+15%">Rapide (+15%)</option>
              </select>
            </label>
            <label class="sw">
              <button type="button" class="ghost" (click)="playPreview()" [disabled]="previewing()">
                @if (previewing()) { <woody-icone name="hourglass" [size]="15" /> génération… } @else { <woody-icone name="play" [size]="15" /> Écouter un extrait }
              </button>
            </label>
          </div>
          <p class="hint">
            Voix et débit sont enregistrés <b>par langue</b> : ce réglage vaut pour le
            bulletin en {{ langueLabel() }}, les autres gardent le leur.
          </p>
          <p class="note">
            Moteur <b>Microsoft Edge TTS</b> (voix neuronales, gratuit, nécessite Internet). Les voix
            <b>Vivienne</b> / <b>Rémy</b> (Multilingual) sont les plus naturelles ; <b>Henri</b> a un côté
            présentateur JT. « Écouter » génère un court extrait avec la voix et le débit choisis.
          </p>
          <!-- Lecteur natif, TOUJOURS présent et SANS liaison [src].
               Deux raisons. D'abord la course : sous @if, l'élément et son attribut
               étaient posés par la détection de changements APRÈS notre appel à
               load(), qui chargeait donc un src vide — Chrome résout un src vide en
               l'URL de la page et refuse de lire un document HTML comme média
               (« Media load rejected by URL safety check », code 4). Ensuite la
               désinfection : une URL affectée en code échappe au filtrage d'Angular,
               qui n'a pas à juger une URL que la page vient de fabriquer.
               Le démarrage automatique restant refusé par certains navigateurs, le
               lecteur laisse toujours la main à l'utilisateur. -->
          <audio class="preview" #preview controls [class.vide]="!previewUrl()"></audio>
          @if (previewUrl(); as u) {
            <p class="note">
              Rien ne sort ? <a [href]="u" download="extrait-voix.wav">Télécharger l'extrait</a>
              et l'ouvrir avec le lecteur du système.
            </p>
          }
          @if (ttsState(); as t) {
            <div class="status"><div><span>Voix active</span><b>{{ t.voice }} ({{ t.rate }})</b></div></div>
          }
        }

        @if (message(); as m) {
          <p class="msg" [class.ko]="!ok()">{{ m }}</p>
        }
      </div>

      <footer class="foot">
        @if (tab() === 'llm') {
          <button type="button" class="ghost" (click)="testLlm()" [disabled]="busy()">Tester</button>
          <button type="button" (click)="saveLlm()" [disabled]="busy()">{{ busy() ? '…' : 'Enregistrer' }}</button>
        } @else if (tab() === 'voix') {
          <button type="button" class="ghost" (click)="playPreview()" [disabled]="previewing()"><woody-icone name="play" [size]="15" /> Écouter</button>
          <button type="button" (click)="saveTts()" [disabled]="busy()">{{ busy() ? '…' : 'Enregistrer' }}</button>
        } @else {
          <button type="button" class="ghost" (click)="test()" [disabled]="busy()">Tester</button>
          <button type="button" class="ghost" (click)="run()" [disabled]="busy()">Synchroniser maintenant</button>
          <button type="button" (click)="save()" [disabled]="busy()">{{ busy() ? '…' : 'Enregistrer' }}</button>
        }
      </footer>
    </div>
  `,
  styles: [
    `
      :host { position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; }
      .backdrop { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.45); }
      .modal {
        position: relative; width: min(620px, 94vw); max-height: 88vh; display: flex; flex-direction: column;
        background: var(--woody-bg); color: var(--woody-text); border-radius: 14px; overflow: hidden;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
      }
      .head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px;
        background: var(--woody-accent); color: #fff; font-weight: 600; }
      .icon { background: rgba(255,255,255,0.15); border: none; color: #fff; border-radius: 8px;
        padding: 4px 8px; cursor: pointer; }
      .tabs { display: flex; gap: 4px; padding: 8px 12px 0; border-bottom: 1px solid var(--woody-border); }
      .tabs button { background: transparent; border: none; border-bottom: 2px solid transparent;
        color: var(--woody-muted); padding: 8px 14px; cursor: pointer; font-size: 0.9rem; font-weight: 600; }
      .tabs button.active { color: var(--woody-accent); border-bottom-color: var(--woody-accent); }
      .body { padding: 16px; overflow-y: auto; }
      .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; }
      label { display: flex; flex-direction: column; gap: 4px; font-size: 0.8rem; color: var(--woody-muted); }
      /* Même gabarit qu'un champ, sans en être un : la ligne ne doit pas sauter
         selon que la zone est modifiable ou non. */
      .fige {
        padding: 7px 9px; border-radius: 8px; border: 1px dashed var(--woody-border);
        color: var(--woody-text); font-size: 0.86rem;
      }
      label.full { grid-column: 1 / -1; }
      label.sw { flex-direction: row; align-items: center; gap: 8px; align-self: end; color: var(--woody-text); }
      input, select { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--woody-border);
        background: var(--woody-surface); color: var(--woody-text); font-family: inherit; font-size: 0.9rem; }
      label.sw input { width: auto; }
      .model-row { display: flex; gap: 6px; align-items: stretch; }
      .model-row input { flex: 1; }
      button.sm { padding: 0 10px; font-size: 0.85rem; }
      .hint { font-size: 0.72rem; color: var(--woody-muted); margin-top: 2px; }
      .avec-drapeau { display: flex; align-items: center; gap: 8px; }
      .avec-drapeau select { flex: 1; }
      fieldset.radios { grid-column: 1 / -1; border: 1px solid var(--woody-border);
        border-radius: 8px; padding: 8px 12px 10px; margin: 0; }
      fieldset.radios legend { font-size: 0.8rem; color: var(--woody-muted); padding: 0 4px; }
      label.rb { flex-direction: row; align-items: center; gap: 8px; color: var(--woody-text);
        font-size: 0.85rem; padding: 2px 0; }
      label.rb input { width: auto; }
      .note { font-size: 0.75rem; color: var(--woody-muted); margin: 12px 0 0; line-height: 1.5; }
      /* Avertissement, pas un refus : la valeur reste acceptée. */
      .note.avert { color: #b45309; }
      .preview { width: 100%; margin-top: 10px; }
      .preview.vide { display: none; }
      .note code { background: var(--woody-surface); padding: 1px 5px; border-radius: 4px; }
      .status { margin-top: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px;
        border-top: 1px solid var(--woody-border); padding-top: 12px; }
      .status div { display: flex; flex-direction: column; font-size: 0.78rem; }
      .status .full { grid-column: 1 / -1; }
      .status span { color: var(--woody-muted); }
      .msg { margin-top: 12px; padding: 8px 12px; border-radius: 8px; font-size: 0.85rem;
        background: #d8f5e3; color: #08361c; }
      .msg.ko { background: var(--woody-error-soft); color: var(--woody-error); }
      .foot { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 16px;
        border-top: 1px solid var(--woody-border); }
      button { border: none; background: var(--woody-accent); color: #fff; border-radius: 8px;
        padding: 8px 14px; cursor: pointer; font-size: 0.85rem; }
      button.ghost { background: transparent; color: var(--woody-accent); border: 1px solid var(--woody-accent); }
      button:disabled { opacity: 0.5; cursor: not-allowed; }

      /* Téléphone : les sociétés règlent la voix et la source DATEX depuis leur
         mobile. Une seule colonne, onglets défilants, saisie à 16 px (sinon iOS
         zoome au focus), et la feuille occupe la hauteur visible (dvh). */
      @media (max-width: 640px) {
        :host { align-items: flex-end; }
        .modal {
          width: 100%; max-width: none; max-height: 92dvh;
          border-radius: 16px 16px 0 0;
        }
        .tabs { overflow-x: auto; scrollbar-width: none; }
        .tabs::-webkit-scrollbar { display: none; }
        .tabs button { flex: 0 0 auto; padding: 8px 12px; }
        .body { padding: 12px; }
        .grid, .status { grid-template-columns: 1fr; }
        input, select { font-size: 16px; }
        .foot { padding: 10px 12px calc(10px + env(safe-area-inset-bottom, 0px)); }
      }
    `,
  ],
})
export class ToolsPanelComponent implements OnInit, OnDestroy {
  private readonly overlay = inject(OverlayService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly sync = inject(SyncService);
  private readonly llm = inject(LlmService);
  private readonly tts = inject(TtsService);
  @Output() close = new EventEmitter<void>();

  protected readonly auth = inject(AuthService);

  /**
   * Zone non modifiable : compte client de périmètre DIT.
   *
   * <p>Chaque zone DIT est l'antenne d'une radio locale distincte, fixée à la
   * création du compte. L'administrateur, lui, garde la main sur toutes.
   */
  protected readonly zoneFigee = computed(
    () => !this.auth.isAdmin() && this.auth.me()?.perimeter === 'DIT');
  /** L'administrateur arrive sur le LLM ; une société sur la voix, son premier réglage. */
  readonly tab = signal<'llm' | 'datex' | 'voix'>(this.ongletInitial());

  /** Styles disponibles : ils portent les langues proposées ci-dessus. */
  /** Langues disponibles : déduites des styles, par un service partagé avec l'écran principal. */
  protected readonly langues = inject(LanguesService);
  protected readonly droits = inject(DroitsService);

  /**
   * Onglet ouvert au démarrage. DATEX pour qui n'a pas la clé du fournisseur mais
   * a le droit d'exploiter la source — c'est le réglage qu'il vient chercher ; les
   * autres arrivent sur la voix, le seul onglet qui leur soit ouvert.
   */
  private ongletInitial(): 'llm' | 'datex' | 'voix' {
    if (this.auth.isAdmin()) {
      return 'llm';
    }
    return this.droits.ongletDatex() ? 'datex' : 'voix';
  }

  // --- DATEX ---
  readonly f = signal<SyncForm>({
    name: 'rec', sourceType: 'SFTP', host: '', port: 22, user: '', password: '',
    remoteDir: '', baseUrl: '', startSequence: 1000, enabled: false, pollSeconds: 60,
    sca: '', radioZone: '', perimeterEnabled: false, roadFilter: 'ALL',
    flashIcons: true,
  });
  readonly isHttp = computed(() => this.f().sourceType === 'HTTP');

  /**
   * Cadence sous dix minutes : elle réveille la base plus souvent qu'un flux DATEX ne
   * change, et c'est ce qui épuise le quota de l'instance de démonstration. La valeur
   * reste acceptée — c'est le choix de l'exploitant, il doit juste en connaître le prix.
   */
  readonly cadenceCourte = computed(() => {
    const p = this.f().pollSeconds;
    return p > 0 && p < 600;
  });

  /**
   * Périmètre inscrit dans la configuration partagée (société, zone, interrupteur).
   *
   * <p>Le formulaire affiche, pour une société, la zone de son COMPTE. Sans cette
   * copie, enregistrer la source rangerait ce choix personnel dans la ligne
   * commune et le ferait subir aux autres.
   */
  private readonly globalPerimeter = signal({ sca: '', radioZone: '', perimeterEnabled: false });

  /** Référentiel des concessions : alimente la cascade société -> zone. */
  private readonly network = inject(NetworkService);
  readonly allZones = signal<ConcessionZone[]>([]);
  readonly networks = computed(() =>
    [...new Set(this.allZones().map((z) => z.network))].sort());
  /** Zones proposées : celles de la société choisie. Aucune société ⇒ aucune zone. */
  readonly zones = computed(() => {
    const sca = this.f().sca;
    return sca
      ? this.allZones().filter((z) => z.network === sca).map((z) => z.name).sort()
      : [];
  });

  private reloadZones(): void {
    this.network.listZones().subscribe({ next: (z) => this.allZones.set(z) });
  }

  /**
   * Changer de société invalide une zone qui ne lui appartient pas.
   *
   * Le garde-fou sur {@link allZones} est indispensable : tant que le référentiel n'est
   * pas chargé, {@link zones} est vide et TOUTE zone paraîtrait invalide — on effacerait
   * alors la zone enregistrée, qu'un enregistrement suivant persisterait à vide.
   */
  selectSca(value: string): void {
    this.patchS('sca', value);
    if (!this.allZones().length) {
      return;
    }
    if (this.f().radioZone && !this.zones().includes(this.f().radioZone)) {
      this.patchS('radioZone', '');
    }
  }
  readonly state = signal<SyncConfig | null>(null);
  readonly passwordSet = signal(false);

  // --- LLM ---
  readonly lf = signal<LlmForm>({
    provider: 'OLLAMA', baseUrl: 'http://localhost:11434', apiKey: '', model: '',
    temperature: 0.2, maxTokens: -1, numCtx: 4096, keepAlive: '30m', timeoutSeconds: 120,
  });
  readonly isOllama = computed(() => this.lf().provider === 'OLLAMA');
  readonly modelPlaceholder = computed(() => {
    switch (this.lf().provider) {
      case 'OLLAMA': return 'qwen2.5:1.5b-instruct';
      case 'OLLAMA_CLOUD': return 'ex. gpt-oss:120b';
      case 'GROQ': return 'ex. openai/gpt-oss-120b';
      default: return 'ex. meta-llama/llama-3.3-70b-instruct:free';
    }
  });
  readonly llmState = signal<LlmConfig | null>(null);
  readonly apiKeySet = signal(false);
  /** La clé enregistrée n'est utilisable que pour le fournisseur qui l'a délivrée. */
  readonly cleReutilisable = computed(() =>
    this.apiKeySet() && this.llmState()?.provider === this.lf().provider);
  readonly models = signal<string[]>([]);
  readonly modelsLoading = signal(false);

  // --- Voix (TTS) ---
  readonly vf = signal<TtsConfig>({ voice: 'fr-FR-DeniseNeural', rate: '+0%' });

  /**
   * Moteur de synthèse, global. `available` reste vide tant que le serveur n'a pas
   * répondu : la liste ne propose alors rien, ce qui vaut mieux qu'un choix inventé.
   */
  readonly ef = signal<TtsEngine>({ name: 'edge', azureRegion: '', azureKeySet: false, available: [] });
  /** Clé saisie ici seulement ; vide à l'envoi = on garde celle enregistrée. */
  private readonly cleAzure = signal('');
  readonly voices = signal<TtsVoice[]>([]);
  readonly ttsState = signal<TtsConfig | null>(null);
  readonly previewing = signal(false);
  /** Extrait courant, exposé au lecteur natif du gabarit. */
  readonly previewUrl = signal<string | null>(null);
  private previewObjectUrl: string | null = null;
  private readonly previewPlayer = viewChild<ElementRef<HTMLAudioElement>>('preview');

  // --- partagé ---
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);
  readonly ok = signal(true);

  constructor() {
    // La bulle du chatbot est au-dessus de tout : on la masque tant que ce
    // panneau est affiché, sinon elle recouvre les boutons du pied sur un
    // écran étroit.
    this.overlay.registerOpen(this.destroyRef);
  }

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      // Inutile de le demander sans le rôle : l'API répondrait 403, et le panneau
      // s'ouvrirait sur un message d'erreur alors que les onglets accessibles vont bien.
      this.llm.getConfig().subscribe({
        next: (c) => { this.applyLlm(c); this.loadModels(); },
        error: () => this.fail('Impossible de charger la configuration LLM.'),
      });
    }
    this.sync.getConfig().subscribe({
      next: (c) => this.applyConfig(c),
      error: () => { /* onglet DATEX : silencieux au chargement */ },
    });
    this.tts.voices().subscribe({ next: (r) => this.voices.set(r.voices ?? []) });
    this.tts.engine().subscribe({ next: (m) => this.ef.set(m) });
    this.tts.getConfig(this.langueCompte()).subscribe({ next: (c) => this.applyTts(c) });
  }

  /** Langue mémorisée sur le compte ; « fr » tant que rien n'est choisi. */
  readonly langueCompte = computed(() => (this.auth.me()?.lang ?? 'fr').toLowerCase());

  /** Libellé de cette langue, pour les messages. */
  readonly langueLabel = computed(() => this.langues.label(this.langueCompte()));

  setLang(lang: string): void {
    this.auth.setLang(lang)
      .then(() => {
        // Voix et débit sont propres à chaque langue : on recharge ceux de la
        // nouvelle, sinon le menu afficherait encore ceux de la précédente.
        this.tts.getConfig(this.langueCompte()).subscribe({ next: (c) => this.applyTts(c) });
      })
      .then(() => this.succeed('Langue du bulletin enregistrée.'))
      .catch((e) => this.failHttp(e, 'Échec de l\'enregistrement de la langue.'));
  }

  switchTab(t: 'llm' | 'datex' | 'voix'): void {
    // Le contenu est gardé séparément du bouton : un onglet atteint par un autre
    // chemin que son bouton — restauration d'état, évolution du gabarit — ne doit
    // pas s'ouvrir au-delà du droit.
    if ((t === 'datex' && !this.droits.ongletDatex()) || (t === 'llm' && !this.auth.isAdmin())) {
      return;
    }
    this.tab.set(t);
    this.message.set(null);
  }

  // --- DATEX ---
  patchS(key: keyof SyncForm, value: unknown): void {
    this.f.update((v) => ({ ...v, [key]: value }) as SyncForm);
  }

  save(): void {
    this.busy.set(true);
    this.message.set(null);
    // Une société enregistre deux choses de nature différente : la SOURCE, commune
    // à l'instance, et SA zone, portée par son compte. D'où deux écritures.
    //
    // Les champs de périmètre de la configuration sont remis à la valeur lue au
    // chargement : le formulaire affiche la zone du COMPTE, et l'envoyer telle
    // quelle réinscrirait ce choix personnel dans la ligne partagée — exactement
    // le mélange qu'on vient de défaire.
    const conf = this.auth.isAdmin()
      ? { ...this.f() }
      : { ...this.f(), ...this.globalPerimeter() };

    this.sync.saveConfig(conf).subscribe({
      next: (c) => {
        if (this.auth.isAdmin()) {
          this.applyConfig(c);
          this.succeed('Configuration DATEX enregistrée.');
          return;
        }
        const zone = this.f().radioZone || null;
        this.auth.setZone(zone)
          .then(() => { this.applyConfig(c); this.succeed('Configuration et zone enregistrées.'); })
          .catch((e) => this.failHttp(e, 'Source enregistrée, mais échec sur la zone.'));
      },
      error: (e) => this.failHttp(e, 'Échec de l\'enregistrement.'),
    });
  }

  test(): void { this.runAction(() => this.sync.test()); }
  run(): void { this.runAction(() => this.sync.run()); }

  private runAction(call: () => Observable<SyncResult>): void {
    this.busy.set(true);
    this.message.set(null);
    call().subscribe({
      next: (r) => {
        this.ok.set(r.ok);
        this.message.set(r.message);
        this.busy.set(false);
        this.sync.getConfig().subscribe({ next: (c) => this.applyConfig(c) });
      },
      error: (e) => this.failHttp(e, 'Action impossible.'),
    });
  }

  private applyConfig(c: SyncConfig): void {
    this.state.set(c);
    this.passwordSet.set(c.passwordSet);
    this.f.set({
      name: c.name || 'rec', sourceType: c.sourceType === 'HTTP' ? 'HTTP' : 'SFTP',
      host: c.host || '', port: c.port || 22, user: c.user || '',
      password: '', remoteDir: c.remoteDir || '', baseUrl: c.baseUrl || '',
      startSequence: c.startSequence || 1000,
      enabled: c.enabled, pollSeconds: c.pollSeconds || 60,
      sca: c.sca || '', radioZone: c.radioZone || '',
      perimeterEnabled: !!c.perimeterEnabled,
      roadFilter: (c.roadFilter as SyncForm['roadFilter']) || 'ALL',
      // Absent d'une réponse ancienne ⇒ activé, comme le choisit le backend.
      flashIcons: c.flashIcons !== false,
    });
    // Périmètre tel qu'il est enregistré dans la configuration partagée : conservé
    // à part pour être réécrit inchangé quand une société enregistre la source.
    this.globalPerimeter.set({
      sca: c.sca || '', radioZone: c.radioZone || '',
      perimeterEnabled: !!c.perimeterEnabled,
    });

    // Hors administration, réseau ET zone viennent du COMPTE, jamais de la
    // configuration : celle-ci est unique pour toute l'instance. En la recopiant,
    // une société héritait du réseau de la précédente et se voyait proposer ses
    // zones ; en enregistrant, elle écrasait son réglage.
    //
    // La valeur du compte est donc posée telle quelle, y compris vide : à défaut
    // de périmètre exploitable, on efface plutôt que d'hériter de celui du voisin.
    if (!this.auth.isAdmin()) {
      const compte = this.auth.me();
      this.patchS('sca', compte?.perimeter ?? '');
      this.patchS('radioZone', compte?.zone ?? '');
    }
    this.reloadZones();
  }

  // --- LLM ---
  patchL(key: keyof LlmForm, value: unknown): void {
    this.lf.update((v) => ({ ...v, [key]: value }) as LlmForm);
  }

  setProvider(provider: LlmProvider): void {
    this.lf.update((v) => {
      // Préremplit l'URL de base si vide ou si c'était l'URL par défaut d'un autre provider.
      const known = Object.values(LLM_DEFAULT_BASE_URL);
      const baseUrl = !v.baseUrl || known.includes(v.baseUrl)
        ? LLM_DEFAULT_BASE_URL[provider] : v.baseUrl;
      return { ...v, provider, baseUrl };
    });
    this.models.set([]);
    this.loadModels();
  }

  /** Charge la liste des modèles disponibles chez le provider courant (liste déroulante). */
  loadModels(): void {
    this.modelsLoading.set(true);
    this.llm.listModels({ ...this.lf() }).subscribe({
      next: (r) => { this.models.set(r.models ?? []); this.modelsLoading.set(false); },
      error: () => { this.models.set([]); this.modelsLoading.set(false); },
    });
  }

  saveLlm(): void {
    this.busy.set(true);
    this.message.set(null);
    this.llm.saveConfig({ ...this.lf() }).subscribe({
      next: (c) => { this.applyLlm(c); this.succeed('Configuration LLM enregistrée.'); },
      error: (e) => this.failHttp(e, 'Échec de l\'enregistrement LLM.'),
    });
  }

  testLlm(): void {
    this.busy.set(true);
    this.message.set(null);
    this.llm.test({ ...this.lf() }).subscribe({
      next: (r: LlmTestResult) => {
        this.ok.set(r.ok);
        this.message.set(r.sampleReply ? `${r.message} — réponse : « ${r.sampleReply} »` : r.message);
        this.busy.set(false);
      },
      error: (e) => this.failHttp(e, 'Test impossible.'),
    });
  }

  private applyLlm(c: LlmConfig): void {
    this.llmState.set(c);
    this.apiKeySet.set(c.apiKeySet);
    this.lf.set({
      provider: c.provider || 'OLLAMA', baseUrl: c.baseUrl || '', apiKey: '',
      model: c.model || '', temperature: c.temperature ?? 0.2, maxTokens: c.maxTokens ?? -1,
      numCtx: c.numCtx || 4096, keepAlive: c.keepAlive || '30m', timeoutSeconds: c.timeoutSeconds || 120,
    });
  }

  // --- Voix (TTS) ---
  patchV(key: keyof TtsConfig, value: unknown): void {
    this.vf.update((v) => ({ ...v, [key]: value }) as TtsConfig);
  }

  saveTts(): void {
    this.busy.set(true);
    this.message.set(null);
    // Le moteur est réservé à l'administrateur : l'API refuse la requête aux autres
    // comptes, et l'envoyer quand même ferait échouer l'enregistrement de la voix.
    if (!this.auth.isAdmin()) {
      this.tts.saveConfig({ ...this.vf(), lang: this.langueCompte() }).subscribe({
        next: (c) => { this.applyTts(c); this.succeed('Voix enregistrée.'); },
        error: (e) => this.failHttp(e, 'Échec de l\'enregistrement de la voix.'),
      });
      return;
    }
    // Moteur d'abord : la voix n'a de sens que synthétisée quelque part, et si le
    // moteur échoue on n'a pas enregistré une voix qui ne sera jamais prononcée.
    this.tts.saveEngine({
      name: this.ef().name,
      azureRegion: this.ef().azureRegion ?? '',
      azureKey: this.cleAzure(),
    }).subscribe({
      next: (m) => {
        this.ef.set(m);
        this.cleAzure.set('');
        this.tts.saveConfig({ ...this.vf(), lang: this.langueCompte() }).subscribe({
          next: (c) => { this.applyTts(c); this.succeed('Moteur et voix enregistrés.'); },
          error: (e) => this.failHttp(e, 'Moteur enregistré, mais échec sur la voix.'),
        });
      },
      error: (e) => this.failHttp(e, 'Échec de l\'enregistrement du moteur.'),
    });
  }

  /** Champ du moteur ; la clé vit à part, elle n'est jamais relue depuis le serveur. */
  patchM(key: 'name' | 'azureRegion' | 'azureKey', value: string): void {
    if (key === 'azureKey') {
      this.cleAzure.set(value);
      return;
    }
    this.ef.update((v) => ({ ...v, [key]: value }));
  }

  moteurLabel(nom: string): string {
    switch (nom) {
      case 'azure': return 'Azure Speech — mêmes voix, avec abonnement';
      case 'edge': return 'Edge TTS — gratuit, sans compte, refus aléatoires';
      case 'piper': return 'Piper — local, hors ligne, voix plus simple';
      default: return nom;
    }
  }

  /**
   * Voix proposées : celles de la langue retenue, et elles seules.
   *
   * <p>Le menu montrait des voix françaises à un compte réglé en anglais : rien de
   * ce qu'on y choisissait ne pouvait s'appliquer. La langue d'une voix se lit dans
   * son identifiant, le serveur la renvoie, on filtre dessus.
   */
  readonly voixDeLaLangue = computed(() =>
    this.voices().filter((v) => (v.lang ?? 'fr') === this.langueCompte()));

  /** Première voix de la langue, employée tant que rien n'est enregistré. */
  private voixParDefaut(): string {
    return this.voixDeLaLangue()[0]?.id ?? 'fr-FR-DeniseNeural';
  }

  playPreview(): void {
    this.previewing.set(true);
    this.message.set(null);
    this.tts.preview({ voice: this.vf().voice, rate: this.vf().rate,
                       lang: this.langueCompte() }).subscribe({
      next: (blob) => {
        this.previewing.set(false);
        this.showPreview(blob);
      },
      error: () => { this.previewing.set(false); this.fail('Extrait indisponible (Edge TTS/Internet ?).'); },
    });
  }

  /**
   * Publie l'extrait dans un lecteur natif, PUIS tente seulement de le démarrer.
   *
   * <p>La version précédente ne faisait qu'appeler play() et déclarait la lecture
   * impossible dès que la promesse était rejetée. Or un rejet n'a le plus souvent
   * rien à voir avec le fichier : la synthèse demande une à deux secondes, si bien
   * que le démarrage ne se produit plus dans la foulée du clic. Les navigateurs y
   * voient une lecture automatique et la refusent — Safari systématiquement.
   *
   * <p>Le lecteur affiché rend le refus sans conséquence : l'utilisateur appuie
   * lui-même sur lecture. Et si le rejet vient d'ailleurs, son nom est affiché,
   * au lieu d'un message qui accuse à tort le navigateur.
   */
  private showPreview(blob: Blob): void {
    this.releasePreview();
    // Type imposé, jamais celui de la réponse : un Blob au type absent ou inattendu
    // fait échouer le décodage sans que rien ne le signale.
    this.previewObjectUrl = URL.createObjectURL(new Blob([blob], { type: 'audio/wav' }));
    this.previewUrl.set(this.previewObjectUrl);

    const el = this.previewPlayer()?.nativeElement;
    if (!el) {
      this.fail('Lecteur audio introuvable.');
      return;
    }
    el.onerror = () => this.reportMediaError(el);
    // src affecté ICI, avant load() : c'est tout l'objet du correctif.
    el.src = this.previewObjectUrl;
    el.load();
    el.play().then(
      () => this.succeed('Lecture de l\'extrait…'),
      (e: DOMException) => {
        // Un rejet de play() ne dit pas d'où vient le problème. L'élément, lui, le
        // sait : s'il porte une erreur, le fichier est en cause ; sinon c'est le
        // navigateur qui a refusé un démarrage qu'il juge automatique.
        if (el.error) {
          this.reportMediaError(el);
          return;
        }
        this.ok.set(true);
        this.busy.set(false);
        this.message.set(e && e.name === 'NotAllowedError'
          ? 'Extrait prêt : appuyez sur lecture ci-dessous (le navigateur refuse le démarrage automatique).'
          : 'Extrait prêt : appuyez sur lecture ci-dessous.');
      });
  }

  /** Rapporte l'erreur du lecteur lui-même : c'est elle qui nomme la vraie cause. */
  private reportMediaError(el: HTMLAudioElement): void {
    const err = el.error;
    const cause = err
      ? 'code ' + err.code + (err.message ? ' — ' + err.message : '')
      : 'cause inconnue';
    this.fail('Le navigateur ne parvient pas à lire l\'extrait (' + cause
      + '). Le téléchargement reste possible.');
  }

  /** Libère l'extrait précédent : un objet URL non révoqué retient le WAV en mémoire. */
  private releasePreview(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
    this.previewUrl.set(null);
  }

  ngOnDestroy(): void {
    this.releasePreview();
  }

  private applyTts(c: TtsConfig): void {
    this.ttsState.set(c);
    this.vf.set({ voice: c.voice || this.voixParDefaut(), rate: c.rate || '+0%' });
  }

  private succeed(m: string): void { this.ok.set(true); this.message.set(m); this.busy.set(false); }
  private fail(m: string): void { this.ok.set(false); this.message.set(m); this.busy.set(false); }

  /**
   * Message d'échec tenant compte du code renvoyé.
   *
   * <p>« Backend injoignable » était affiché quel que soit l'échec, y compris
   * quand le serveur avait parfaitement répondu pour refuser. On envoyait alors
   * chercher une panne réseau inexistante. Les deux causes fréquentes se nomment.
   */
  private failHttp(e: unknown, m: string): void {
    const status = (e as { status?: number })?.status ?? 0;
    if (status === 403) {
      // L'intercepteur vérifie en parallèle si la session tient encore ; si elle
      // est morte, l'écran de connexion prend la main dans la foulée.
      this.fail('Action refusée : session expirée ou droits insuffisants. '
        + 'Rechargez la page et reconnectez-vous.');
    } else if (status === 401) {
      this.fail('Session expirée. Reconnectez-vous.');
    } else if (status === 0) {
      this.fail(m + ' (serveur injoignable)');
    } else {
      this.fail(m + ' (code ' + status + ')');
    }
  }
}
