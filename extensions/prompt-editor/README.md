# Prompt Editor — Marinara Engine extension

Adds a floating **Prompts** button that opens an editor for any prompt registered in the server's `prompt-overrides` registry. Default vs override side-by-side, live preview, reset-to-default.

## Install

1. Run the server with the prompt-overrides feature merged (see `feat/prompt-overrides` branch).
2. Build the extension bundle (only needed when the source changes):
   ```bash
   node extensions/prompt-editor/build.mjs
   ```
3. In the WebUI: **Right Panel → Settings → Extensions → Import Extension** and select `prompt-editor.json`.
4. Stay on the **Extensions** tab — an **Open Prompt Editor** card appears at the top of that tab. Click it to open the editor.

## Layout

```
extensions/prompt-editor/
├── source/
│   ├── main.js        ← script source (edit here)
│   └── style.css      ← style source (edit here)
├── build.mjs          ← bundles source files into prompt-editor.json
├── prompt-editor.json ← importable artifact (regenerate after edits)
└── README.md
```

## What it talks to

All server traffic goes through `/api/prompt-overrides`:

- `GET /` — list every registered key with override status.
- `GET /:key` — current override for a key.
- `GET /:key/default` — canonical default template with `${variable}` markers preserved.
- `PUT /:key` — save `{ template, enabled }`. Server validates that `${variable}` references match the key's declared variables.
- `DELETE /:key` — remove override (revert to default).
- `POST /:key/preview` — render `{ template }` against the key's example context.

## Security note

This extension uses the JS-extension surface, which runs as `new Function("marinara", ext.js)` with full DOM and server-API access. Treat shared `.js`/`.json` extensions like any third-party userscript.
