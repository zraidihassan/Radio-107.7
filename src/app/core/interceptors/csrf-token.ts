/**
 * Jeton anti-CSRF courant, partagé par l'intercepteur et les appels `fetch`.
 *
 * <p>Il vit dans une variable de module et non dans un service : `generateStream`
 * n'emprunte pas la chaîne des intercepteurs, il lui faut donc la même valeur, pas
 * une copie. Un service injecté dans le panneau ferait passer un second jeton, que
 * Spring comparerait à un cookie périmé.
 *
 * <p>Le cookie `XSRF-TOKEN` ne suffit pas : en WebView Capacitor la page est servie
 * depuis `capacitor://localhost` et le cookie du serveur lui est invisible. C'est
 * l'en-tête de réponse, exposé en CORS, qui fait foi.
 */
let jetonCourant: string | null = null;

export function lireJetonCsrf(): string | null {
  return jetonCourant;
}

export function memoriserJetonCsrf(jeton: string | null): void {
  if (jeton) {
    jetonCourant = jeton;
  }
}
