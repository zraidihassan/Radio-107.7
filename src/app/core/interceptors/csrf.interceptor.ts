import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { tap } from 'rxjs';

/**
 * Joint le jeton anti-CSRF aux écritures, pour les appels inter-origines.
 *
 * <p>Angular sait le faire seul, mais pas ici : son intercepteur XSRF intégré écarte
 * explicitement les URL absolues (voir `xsrfInterceptorFn` dans `@angular/common`), au
 * motif que le cookie de notre origine n'est pas celui attendu par une autre. Or en
 * WebView Capacitor tous les appels à l'API sont absolus, et le cookie du serveur est de
 * toute façon invisible depuis `capacitor://localhost`. Aucun jeton n'était donc envoyé :
 * le serveur répondait 403 avant même d'authentifier, et le navigateur, faute d'en-têtes
 * CORS sur cette réponse d'erreur, ne laissait rien lire — d'où un `[HTTP 0]` sans
 * explication.
 *
 * <p>Le serveur renvoie le jeton dans l'en-tête `X-XSRF-TOKEN` de chaque réponse, exposé
 * en CORS. On le mémorise ici et on le rejoue. Le cookie reste utilisé quand il est
 * lisible — c'est le cas en navigateur — car ce jeton est alors le même.
 */
let jetonCourant: string | null = null;

/** Écritures seules : une lecture n'a pas à porter de jeton, et l'envoyer l'exposerait. */
const METHODES_PROTEGEES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfInterceptor: HttpInterceptorFn = (req, next) => {
  const ecriture = METHODES_PROTEGEES.has(req.method);

  const sortante = ecriture && jetonCourant && !req.headers.has('X-XSRF-TOKEN')
    ? req.clone({ headers: req.headers.set('X-XSRF-TOKEN', jetonCourant) })
    : req;

  return next(sortante).pipe(
    tap(evt => {
      if (evt instanceof HttpResponse) {
        // Le serveur en émet un nouveau à chaque réponse : on suit sa valeur plutôt que
        // de garder la première, sinon un jeton régénéré rendrait toute écriture suivante
        // refusée en 403.
        const recu = evt.headers.get('X-XSRF-TOKEN');
        if (recu) {
          jetonCourant = recu;
        }
      }
    }));
};
