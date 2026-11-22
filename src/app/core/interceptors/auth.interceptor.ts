import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Joint les cookies aux appels sortants.
 *
 * <p>Dans la WebView Capacitor, la page et l'API ne partagent pas la même origine
 * (`capacitor://localhost` d'un côté, le serveur de l'autre). Or `HttpClient`
 * n'envoie les cookies que pour l'origine de la page, sauf demande explicite :
 * sans `withCredentials`, la session n'arrive jamais et toute requête authentifiée
 * répond 401, comme si l'utilisateur n'était pas connecté.
 *
 * <p>Le drapeau est posé sans condition : en navigateur, l'API est de même origine
 * et le réglage ne change rien. Les appels vers l'hôte du serveur sont visés par
 * le préfixe absolu, ce qui évite de toucher aux ressources locales.
 */
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));

/**
 * Ramène l'utilisateur à l'écran de connexion quand sa session n'existe plus.
 *
 * <p>Le 401 est sans ambiguïté : la session a expiré. Le 403, lui, recouvre deux
 * situations que rien ne distingue dans la réponse :
 * <ul>
 *   <li><b>droit manquant</b> — le compte est connecté mais l'action ne lui est pas
 *       ouverte. Le déconnecter serait absurde ;</li>
 *   <li><b>jeton CSRF périmé</b> — Spring rejette AVANT d'authentifier, donc sans
 *       jamais dire que la session est morte. C'est ce qui arrive après chaque
 *       redémarrage du serveur : les sessions vivent en mémoire, la page ouverte
 *       continue d'envoyer un jeton qui ne correspond plus à rien, et toute
 *       écriture échoue en 403 sans explication.</li>
 * </ul>
 *
 * <p>On tranche en interrogeant l'API : si l'identité ne répond plus, la session
 * est bien morte. L'appel rafraîchit au passage le cookie CSRF, ce qui remet la
 * connexion suivante en état de marche.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      // Les appels d'authentification eux-mêmes sont exclus : les inspecter
      // relancerait l'inspection en boucle.
      if (!req.url.includes('/auth/')) {
        if (err.status === 401) {
          auth.clear();
        } else if (err.status === 403) {
          void auth.revalidate();
        }
      }
      return throwError(() => err);
    }));
};
