# Deep Dish — Frontend

SPA construída com **React + TypeScript + Vite**, responsável pela interface do cliente e do
painel do restaurante. O mesmo build é empacotado pelo **Capacitor** como app Android — não há
telas duplicadas entre web e mobile.

---

## Estrutura principal

```
src/
 ├── components/      # Componentes reutilizáveis (UI, dialogs, tabelas)
 ├── contexts/        # Contextos globais (AuthContext)
 ├── layouts/         # Layouts por perfil (público, cliente, restaurante)
 ├── pages/           # Páginas do sistema (Login, Dashboard, Reservas, etc.)
 ├── routes/          # Configuração de rotas protegidas por perfil
 ├── services/        # Integração com a API (httpClient, endpoints)
 ├── hooks/           # Hooks próprios (useRealtime, para os eventos do Reverb)
 ├── types/           # Tipagens TypeScript
 └── lib/             # Helpers (formatação de datas e de espera, storage)
```

Fora de `src/`:

```
android/              # projeto Android gerado pelo Capacitor
capacitor.config.ts   # configuração do empacotamento (appId, webDir)
.env.mobile.example   # variáveis do build mobile (copiar para .env.mobile.local)
```

## Tecnologias

- React 18 + TypeScript
- Vite
- Tailwind CSS + shadcn/ui
- React Router
- React Query (TanStack) para estado de servidor
- React Hook Form + Zod para validação de formulários
- Laravel Echo + Pusher JS, falando com o Laravel Reverb (tempo real)
- Capacitor (Android)
- JWT (armazenado em localStorage)

## Scripts

```bash
npm run dev            # servidor de desenvolvimento na porta 8080
npm run build          # build de produção
npm run build:mobile   # build com .env.mobile.local + cap sync android
npm test               # testes unitários (Vitest)
npm run lint           # ESLint
```

## Como rodar

Veja as instruções completas (com e sem Docker) no [README da raiz do projeto](../README.md).
Para gerar o APK Android, veja a seção
[App Android (APK)](../README.md#-app-android-apk) do mesmo arquivo.
