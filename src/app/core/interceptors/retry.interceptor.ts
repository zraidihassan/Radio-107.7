import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, timer } from 'rxjs';

/**
 * Retry avec backoff exponentiel sur les erreurs réseau / 5xx, UNIQUEMENT pour les
 * requêtes idempotentes (GET). On ne rejoue jamais un POST/PUT/DELETE : rejouer un
 * upload multipart créerait des doublons (cf. ingestion RAG).
 */
export const retryInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    retry({
      count: 2,
      delay: (error: HttpErrorResponse, retryCount) => {
        const retryable = req.method === 'GET' && (error.status === 0 || error.status >= 500);
        if (!retryable) {
          throw error;
        }
        return timer(Math.pow(2, retryCount) * 500); // 1s, 2s
      },
    })
  );
