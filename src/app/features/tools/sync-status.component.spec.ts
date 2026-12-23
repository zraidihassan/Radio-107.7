import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SyncStatusComponent } from './sync-status.component';
import { environment } from '../../../environments/environment';
import { SyncConfig } from '../../core/models/sync.models';

/**
 * Indicateur de synchro : cadence du sondage et retour sur l'écran.
 *
 * <p>Le sondage interroge la configuration en base. À vingt secondes, un écran laissé
 * ouvert en faisait 4 300 par jour et empêchait la base de s'endormir ; à une minute
 * il n'en fait plus qu'une par minute, et le retour sur l'écran rattrape le retard au
 * lieu d'afficher un âge figé.
 */
describe('SyncStatusComponent', () => {
  const url = `${environment.apiBaseUrl}/sync/datex/config`;

  const config: SyncConfig = {
    name: 'rec', sourceType: 'SFTP', host: 'sftp.example', port: 22, user: 'datex',
    remoteDir: '/out', baseUrl: '', startSequence: 1000, lastSequence: 1042,
    enabled: true, pollSeconds: 60, passwordSet: true,
    lastSyncAt: new Date().toISOString(), lastDataAt: new Date().toISOString(),
    lastKeepAliveAt: null, lastStatus: 'OK', lastOk: true, lastFile: '1042.xml',
    sca: null, radioZone: null, perimeterEnabled: false, roadFilter: 'ALL', flashIcons: true,
  };

  let http: HttpTestingController;
  let composant: SyncStatusComponent;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date());
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    composant = TestBed.createComponent(SyncStatusComponent).componentInstance;
    composant.ngOnInit();
  });

  afterEach(() => {
    composant.ngOnDestroy();
    http.verify();
    jasmine.clock().uninstall();
  });

  it('interroge la configuration au démarrage', () => {
    http.expectOne(url).flush(config);
  });

  it('n\'interroge plus toutes les vingt secondes, mais toutes les minutes', () => {
    http.expectOne(url).flush(config);

    jasmine.clock().tick(59_000);
    http.expectNone(url);

    jasmine.clock().tick(1_000);
    http.expectOne(url).flush(config);
  });

  it('rafraîchit au retour sur l\'écran, sans attendre le tour suivant', () => {
    http.expectOne(url).flush(config);

    document.dispatchEvent(new Event('visibilitychange'));

    http.expectOne(url).flush(config);
  });
});
