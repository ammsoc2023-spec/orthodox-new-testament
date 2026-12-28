# Study New Testament

A mobile-first study app for the bilingual English / Macedonian Orthodox New Testament used by young people at St Nicholas Macedonian Orthodox Church, Bankstown. It is a private app: the Bible text is copyrighted and is not licensed for public redistribution.

## Scripts

- `npm run dev` — local app at http://127.0.0.1:5173
- `npm run build` — typecheck and production build
- `npm test` — unit tests
- `npm run test:ui` — browser tests against a preview (start `npm run preview` first)
- `npm run icons` — redraw the home-screen icons

## Add a book

Put `CODE.json` in `data/books/` using the book schema (USFM code, intro, sections, bibliography, sources). On that book’s entry in `data/manifest.json`, set `"file": "CODE.json"`. Names and chapter counts for a file already in `data/books/` are read from the file. No application code has to change: aliases for all 27 New Testament books are already included. Redeploy after the file and the manifest entry are in place. All 27 New Testament books are included. A book with no `file` stays “Coming soon”.

## Read aloud

The speaker uses a voice already on the phone. English prefers an Australian voice. Macedonian prefers `mk`, then Serbian Cyrillic, Bulgarian, or another Cyrillic voice, and tells you which one is speaking. An English voice is never used for Macedonian.

If the phone has no usable voice, the app can ask `POST /api/tts` for Azure Speech: Macedonian `mk-MK-MarijaNeural`, English `en-AU-NatashaNeural`. Set `AZURE_SPEECH_KEY` and, if needed, `AZURE_SPEECH_REGION` (default `australiaeast`). The free F0 tier includes 0.5 million neural characters a month. Without the key, read-aloud still works for any voice the phone has, and the app explains how to add a Cyrillic voice on iPhone.

## GitHub Pages

Live site: https://ammsoc2023-spec.github.io/orthodox-new-testament/

- `main` holds the source. `gh-pages` holds the built site and is what GitHub Pages serves.
- The build reads `VITE_BASE` for the public path (default `/`). GitHub Pages needs `/orthodox-new-testament/`.
- To publish an update: `bash scripts/deploy-gh-pages.sh` (runs the tests, builds for the subpath, adds `.nojekyll` and `404.html`, and force-pushes `dist/` to `gh-pages`).
- English Bible text: World English Bible (WEB), Public Domain. Macedonian Bible text: Свето Писмо, Стандардна Библија 2006 (MK2006D), Библиско здружение на Р. Македонија.
