# AccessPilot Mobile (Flutter)

Modular, scalable Flutter mobile client for the AccessPilot FastAPI backend (`/api/v1`).

## Architecture

Layered MVVM + Repository structure:

```text
lib/
├── main.dart                     # Bootstrap: loads .env and launches AccessPilotApp
├── app.dart                      # MultiProvider DI + MaterialApp.router
├── core/
│   ├── config/app_env.dart       # Typed runtime config loaded strictly from .env
│   ├── errors/api_error.dart     # FastAPI {"error": {...}} envelope parser
│   ├── network/                  # Dio client, endpoint constants, AuthInterceptor (single-flight refresh)
│   ├── router/                   # GoRouter declarative routes & auth redirect guards
│   ├── storage/                  # Hardware-backed SecureSessionStorage (Keystore/Keychain)
│   ├── theme/                    # AccessPilot design tokens & Material 3 theme
│   ├── utils/                    # Formatters & validators aligned with backend Pydantic rules
│   └── widgets/                  # Shared reusable accessible UI components
├── data/
│   ├── models/                   # Generic PaginatedResponse<T>
│   ├── services/                 # Stateless API service classes per backend module
│   └── repositories/             # Single-source-of-truth repositories
├── domain/
│   └── models/                   # Immutable domain models & enums mirroring backend schemas
└── ui/
    └── features/                 # Feature-scoped MVVM modules (view_models/ + views/)
        ├── auth/
        ├── dashboard/
        ├── projects/
        ├── websites/
        ├── audits/
        ├── findings/
        ├── organization/
        └── account/
```

## Environment Configuration (`.env`)

All runtime configuration is loaded exclusively from `mobile/.env` via `flutter_dotenv` (no hardcoded URLs or secrets in source code). `.env` is gitignored.

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Update `API_BASE_URL` for your target:
   - Android emulator: `http://10.0.2.2:8000`
   - iOS simulator / desktop: `http://127.0.0.1:8000`
   - Physical device / production: `https://api.yourdomain.com`

> Never place private backend secrets (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, SMTP credentials) in `mobile/.env`.

## Development Commands

```bash
cd mobile
flutter pub get
flutter analyze
flutter test
flutter run
```
