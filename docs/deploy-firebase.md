# Деплой на бесплатный Firebase Hosting (быстрая инструкция)

1. Установи Firebase CLI:
```bash
npm install -g firebase-tools
```

2. Выполни:
```bash
firebase login
firebase init
```
- Выбери Hosting.
- Для папки public укажи `out` если будешь использовать `next export`, или настроь сборку для `firebase` по инструкции.
- Если хочешь использовать Next.js на Firebase (SSR), можно использовать адаптеры или хостить на Vercel/Netlify вместо Firebase Hosting.

3. Потом:
```bash
npm run build
firebase deploy
```

Если нужно, помогу настроить точную последовательность и настройки hosting.json для твоего случая.
