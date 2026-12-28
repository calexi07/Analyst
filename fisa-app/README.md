# Fișa de tranzacționare (Windows app)

Native Windows app (Tauri v2) for analysis and trade sheets. Everything is saved locally:

```
Documents\Fișa de tranzacționare\<PAIR>\<YYYY-MM>\<A-001 | T-001>\fisa.json + pictures
Documents\Fișa de tranzacționare\_Cos\          (sheets moved to the bin, recoverable)
```

- `src/` – the interface (plain HTML/CSS/JS). Opened in a normal browser it runs as a demo that stores data in localStorage.
- `src-tauri/` – the Rust side: reads/writes the folders, pictures, opens Explorer, prints to PDF.

## Build

Every push to `main` that touches `fisa-app/` runs `.github/workflows/fisa-app-windows.yml` on a Windows runner
and publishes the installer to the release `fisa-v<version>`. Bump `version` in `src-tauri/tauri.conf.json`
(and `Cargo.toml`, `package.json`) for each new release.

Local build on Windows: install Rust and Node, then `npm install` and `npm run tauri build`.
