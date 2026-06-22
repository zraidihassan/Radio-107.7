# Woody UI — Chatbot Angular 19

Frontend du chatbot **Woody**, en **Angular 19** : composants *standalone*, **Signals**, intercepteurs HTTP, thème clair/sombre.

## Lancer en développement

```bash
npm install
npm start          # http://localhost:4200 (proxy /api -> http://localhost:8080)
```

Le `proxy.conf.json` redirige `/api` et `/files` vers le backend local (port 8080).

## Build de production

```bash
npm run build      # sortie : dist/woody-ui/browser
```

## Image Docker

```bash
docker build -t ghcr.io/woody/woody-ui:1.0.0 .
docker run -p 8080:8080 ghcr.io/woody/woody-ui:1.0.0
```

## Structure

```
src/app/
├── core/
│   ├── models/chat.models.ts
│   ├── services/
│   │   ├── chat.service.ts          # appels HTTP (POST /chat/{sessionId}/messages)
│   │   ├── chat-state.service.ts     # état réactif (Signals) + orchestration
│   │   └── theme.service.ts          # thème clair/sombre (localStorage)
│   └── interceptors/
│       ├── error.interceptor.ts      # log centralisé des erreurs
│       └── retry.interceptor.ts      # retry backoff exponentiel (réseau / 5xx)
├── features/chatbot/
│   ├── chatbot-widget.component.ts    # widget flottant déplaçable (launcher + panneau)
│   ├── chat-window.component.ts       # en-tête, toggle RAG, thème, effacer
│   ├── message-list.component.ts      # liste + autoscroll + état vide
│   ├── message-item.component.ts      # bulle user/assistant, sources [1], feedback
│   ├── chat-input.component.ts        # textarea auto-expand (Enter = envoyer)
│   ├── typing-indicator.component.ts  # « Woody écrit… »
│   └── suggestion-chips.component.ts  # suggestions contextuelles
├── app.component.ts                   # racine + widget flottant
└── app.config.ts                      # providers (HttpClient + intercepteurs)
```

## Fonctionnalités

- Widget chatbot flottant, **déplaçable** (pointer events), responsive plein écran sur mobile.
- État géré par **Signals** (`messages`, `isLoading`, `useRag`, computed `hasMessages`).
- Bascule **RAG** on/off, citations des sources, feedback 👍/👎, indicateur de frappe.
- Thème clair/sombre persistant, retry HTTP avec backoff, gestion d'erreurs.
