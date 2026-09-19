import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { retryInterceptor } from './core/interceptors/retry.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(
      // Spring écrit le jeton dans XSRF-TOKEN et l'attend dans X-XSRF-TOKEN :
      // ce sont les valeurs par défaut d'Angular, déclarées ici explicitement
      // pour que le lien avec la configuration serveur reste visible.
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
      withInterceptors([retryInterceptor, authInterceptor, errorInterceptor])),
  ],
};
