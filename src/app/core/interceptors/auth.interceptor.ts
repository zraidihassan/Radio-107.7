import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Ramène l'utilisateur à l'écran de connexion quand l'API répond 401.
 *
 * <p>Sans cela, une session expirée se manifesterait par des écrans vides et des
 * erreurs sans explication : l'IHM continuerait d'appeler une API qui la refuse.
 * Le 403 n'est PAS traité ici — il signifie « authentifié mais sans le droit »,
 * et déconnecter l'utilisateur dans ce cas serait déroutant.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/auth/')) {
        inject(AuthService).clear();
      }
      return throwError(() => err);
    }));
