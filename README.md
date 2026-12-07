<div align="center">

<img src="branding/folio/png/lockup-800w.png" alt="Folio" width="360" />

### Your money, clearly kept.

A private, offline-first personal finance app for iOS, Android and the web, built with Expo and React Native.

[![CI](https://github.com/Muzammil8989/folio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Muzammil8989/folio/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Muzammil8989/folio/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/Muzammil8989/folio/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Muzammil8989/folio/badge)](https://scorecard.dev/viewer/?uri=github.com/Muzammil8989/folio)
[![License: MIT](https://img.shields.io/badge/License-MIT-0D5C63.svg)](LICENSE)
[![Expo SDK 54](https://img.shields.io/badge/Expo-SDK%2054-000020?logo=expo)](https://docs.expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-B07D1E.svg)](CONTRIBUTING.md)

</div>

---

## Features

- **Transactions:** log income and expenses, with categories and payment methods
- **Accounts:** track balances across cash, bank and card accounts
- **Budgets:** monthly category budgets with progress tracking
- **Savings goals:** set targets and record contributions
- **Loans:** money lent and borrowed, with repayment history
- **Recurring:** scheduled bills and income that post automatically
- **Household:** shared expenses and settlement history
- **Portfolio:** stocks, funds, crypto and gold tracked by hand, with returns and allocation
- **Calculator:** quick sums with history
- **Reports:** charts and summaries, exportable to PDF and Excel
- **Backup and restore:** save and restore your data as a file, optionally encrypted with a backup password
- **Security:** PIN and biometric app lock, screen-capture protection, private notifications

All data is stored on the device in SQLite. The app does not need an account or a server.

On the web, data stays in the browser's storage and there is no app lock, because a browser can't protect a PIN the way a phone's keychain does. See [SECURITY.md](SECURITY.md) for what is and isn't protected.

## Tech stack

| Area | Tools |
| --- | --- |
| App | [Expo](https://expo.dev) SDK 54, React Native, React 19, [Expo Router](https://docs.expo.dev/router/introduction/) |
| Styling | [NativeWind](https://www.nativewind.dev/) (Tailwind CSS), design tokens in `theme/` |
| Data | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) with [Drizzle ORM](https://orm.drizzle.team/) |
| Security | expo-secure-store (keychain / keystore), expo-local-authentication, [@noble/ciphers](https://github.com/paulmillr/noble-ciphers) and [@noble/hashes](https://github.com/paulmillr/noble-hashes) for encrypted backups |
| Testing | Jest and React Native Testing Library, Detox and Maestro for end-to-end |
| Quality | ESLint, TypeScript strict mode, GitHub Actions CI |

## Getting started

### Prerequisites

- Node.js 24 (see [`.nvmrc`](.nvmrc); run `nvm use` if you use nvm)
- npm
- For native builds: Android Studio or Xcode. See the [Expo environment setup](https://docs.expo.dev/get-started/set-up-your-environment/).

### Install and run

```bash
git clone https://github.com/Muzammil8989/folio.git
cd folio
cp .env.example .env
npm install
npm start
```

Then press `a` for Android, `i` for iOS or `w` for web, or scan the QR code with a development build.

The app uses native modules that Expo Go doesn't include (for example `expo-crypto`), so use a development build: `npm run android` / `npm run ios`, or an EAS development build.

### Patched dependencies

`npm install` runs [patch-package](https://github.com/ds300/patch-package), which applies the fixes in [`patches/`](patches):

- `react-native-css-interop`: NativeWind's upgrade warning no longer serialises component props, which crashed on navigation context; also adds the empty `.cache` platform files its Metro transformer expects
- `expo-sqlite`: on web, query results over 255 bytes were cut short (the result length was written as a single byte), which broke every screen with data

Remove a patch once the upstream package ships the fix.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` / `npm run ios` | Build and run a native app |
| `npm run web` | Run in the browser |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting |
| `npm test` | Run unit and integration tests |
| `npm run test:coverage` | Run tests with a coverage report |
| `npm run test:tz` | Run the date tests in several time zones |
| `npm run test:e2e:android` / `npm run test:e2e:ios` | Run Detox end-to-end tests |
| `npm run test:maestro` | Run Maestro flows |

## Project structure

```
app/                  Expo Router routes only (screens compose feature components)
features/<domain>/    Everything owned by one domain:
  components/           UI used by that domain's screens
  hooks/                data hooks (use-budgets, use-loans, ...)
  services/ context/    domain services and providers
  utils.ts              pure helpers for the domain
components/
  common/             shared UI kit, imported via `@/components/common`
                      (TextField, FieldButton, FieldError, ProgressBar, StatusBadge,
                      SegmentedControl, Section, BottomSheet, ...)
  layouts/            app shell: tab bar, FAB, lock screen, error boundary
hooks/                cross-cutting hooks (color scheme, theme colors)
providers/            app-wide providers (modal state)
lib/                  db (Drizzle/SQLite), utils, logger, toast
theme/                design tokens (colors, typography, spacing, shadows)
types/                shared TypeScript types
branding/             logo, icons and brand guidelines
__tests__/ tests/     Jest suites and test helpers
```

Domains: accounts, auth, backup, budgets, categories, household, loans, notifications, onboarding, overview, recurring, reports, savings, settings, transactions, user.

Import feature code by deep path (for example `@/features/loans/hooks/use-loans`). Feature folders have no barrel files.

## Contributing

Contributions are welcome. Read the [contributing guide](CONTRIBUTING.md) before you open a pull request. All changes reach `main` through a reviewed pull request with passing CI.

- Report a bug or request a feature: [open an issue](https://github.com/Muzammil8989/folio/issues/new/choose)
- Report a security problem: see [SECURITY.md](SECURITY.md)
- Community standards: [Code of Conduct](CODE_OF_CONDUCT.md)

## Contributors

Thanks to everyone who has contributed to Folio.

<a href="https://github.com/Muzammil8989/folio/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Muzammil8989/folio" alt="Contributors" />
</a>

## License

Released under the [MIT License](LICENSE).
