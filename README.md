# QPM — Quran Pustaka Melayu

QPM serves a public collection from Neon Postgres. The Vercel function at `/api/qpm` saves records and manages admin sessions. Readers can browse Melayu Moden, Melayu Klasik, and Teks Arab without signing in. Saving, importing, and clearing records require the admin login.

The Mushaf Madinah collection uses the verse text and matching TrueType font from the official King Fahd Complex Hafs 3.0 package. The reader keeps each verse's original marks and uses QPM's Western-number ornaments for the verse endings. Legacy Tanzil Uthmani 1.1 records can still be read. [Hafs 3.0 release](https://qurancomplex.gov.sa/fonts/hafs) · [Mushaf usage rights](https://qurancomplex.gov.sa/mushaf-printing) · [Tanzil license](public/tanzil-license.txt)

The reader opens in the dark theme by default and remembers the reader's theme choice in the browser. The surah index and reading headings use Malay chapter metadata from Quran Foundation. [Malay surah list](https://quran.com/ms/surahs)

For local development, copy `.env.example` to `.env.local`, use a pooled `DATABASE_URL` from a development branch, and set a randomly generated `QPM_ADMIN_PASSWORD` of at least 20 characters. Run `npm ci` and `npm run dev`. Apply `db/001_records.sql` when setting up an empty database. Set the database URL and admin password as server-side environment variables on Vercel. Preview deployments should use a separate Neon branch.

To migrate older records, sign in on the original site and in the browser that has the local records. Open **Import Data**, choose **Isi dengan data lama dalam pelayar ini**, and review the JSON before importing. You can also paste an earlier JSON export. Importing replaces the shared collection and makes the imported records visible to readers.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
