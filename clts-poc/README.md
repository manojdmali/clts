# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `tsrs` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## CLTS: build, configure and host

**Commands** (in `clts-poc`)

| Command | Purpose |
|---|---|
| `npm install` | Needed once, before the first run |
| `npm run dev` | Runs the demo on this computer, usually at `http://localhost:5173` |
| `npm run dev:mobile` | Also opens it to phones on the same Wi-Fi. Use the network address it prints, with `/mobile/` |
| `npm run build` | Builds the portal, the phone app and the guide into `dist` |
| `npm run build:clts-v3` | The same, for hosting under `/clts-v3/` |
| `npm run build:clts-v5` | The same, for hosting under `/clts-v5/` |
| `python scripts/demo_flow.py` | Draws the flow chart in `DEMO.md` again |
| `python scripts/enrich_seed.py` | Fills the sample fields again. Safe to repeat |

**Hosting:** serve `/mobile/` from `dist/mobile/index.html`. The phone app can be installed from the browser menu.

**Settings**

- `src/data/mobile-app.json`: roles on the phone, demo accounts, notification wording, sample outbox record, storage keys and the public address. `VITE_MOBILE_URL` can set the address at build time.
- `VITE_DEMO_MODE=off` builds without the sample officers.

**From the earlier CLTS (cpmis.org):** the registration fields, labour relief and CM Relief Fund, production and preliminary order, investigation report, final order types, registers, twelve reports and the 2017 baseline. Three sample cases carry old IDs, for example `BIH_GAYA_2016_102318`.

**Trial and Hindi review** (folder `Phase5_Trial`, beside `clts-poc`)

- `Task_Sheets.pdf`: one task sheet for each officer, in Hindi and English.
- `Hindi_Review.xlsx`: every Hindi line beside its English. Put corrections into the app with `python scripts/hindi_review.py apply <file>`. Use `export` to make a new file.
