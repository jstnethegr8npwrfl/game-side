# React + TypeScript + Vite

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

## Reminting Station (React-side)

The app now includes a React modal for the reminting journey (outside Construct 3 UI):

- Connect wallet
- Open reminting station
- Select Kapogian NFT
- Select animal type
- Sign payment transaction (100 USDC)
- Show barn animation + result

### Required env vars

- `VITE_FARM_PACKAGE_ID`: Move package id that exposes `mint_farm_nft`
- `VITE_FARM_MODULE_NAME` (optional, default `farm`)
- `VITE_REMINT_FUNCTION_NAME` (optional, default `mint_farm_nft`)
- `VITE_USDC_COIN_OBJECT_ID`: USDC coin object id used for payment (can also be passed from Construct event payload)
- `VITE_USDC_DECIMALS` (optional, default `6`)

### Construct iframe integration

From Construct, send this message to open the reminting station modal:

window.parent.postMessage({
  type: 'OPEN_REMINTING_STATION',
  payload: {
    usdcCoinObjectId: '0x...optional-coin-id...',
    kapogians: [
      { id: '0xkap1', name: 'Kapogian Alpha', imageUrl: 'https://...' },
      { id: '0xkap2', name: 'Kapogian Beta' }
    ]
  }
}, '*');

On successful remint, React sends this back to Construct:

type: 'REMINT_SUCCESS'
payload: { kapogianId, animalType, txDigest }
