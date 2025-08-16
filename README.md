# ПростоДело — MVP (Next.js + Tailwind + Firebase)

Это минимальная сборка MVP, чтобы быстро стартовать:
- Next.js + Tailwind
- Firebase (Auth, Firestore, Storage) — подключается через `.env.local`
- PWA manifest + SVG icons
- Компонент `ProstoDeloApp` в `components/ProstoDeloApp.jsx`

## Быстрый старт

1. Склонируй/распакуй проект.
2. Установи зависимости:
```bash
npm install
```
3. Создай `.env.local` на основе `.env.local.example` и вставь свои ключи Firebase.
4. Запусти локально:
```bash
npm run dev
```
5. Открой http://localhost:3000

### Деплой на Firebase Hosting
1. Установи Firebase CLI:
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# выбери папку .next or out (если используешь next export) — я опишу подробнее в инструкциях в папке docs
firebase deploy
```

Если хочешь, помогу сделать точную команду deploy под твой случай (Next.js + Firebase).