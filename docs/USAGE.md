# Marinara Engine — Usage Guide

A practical, step-by-step walkthrough for getting the most out of Marinara Engine, with a focus on **Game Mode** and **image quality**. File references use the format `path:line` so you can jump to the source.

---

## 1. First Run

### Install

Pick the platform guide that fits you (`docs/installation/`):

- **Docker / Podman** — recommended (fewest moving parts).
- **Windows** — `start.bat` (Run-as-Administrator if pnpm fails with `EPERM`).
- **macOS / Linux** — `start.sh`.
- **Android (Termux)** — `start-termux.sh`.

The shell launchers source `.env` automatically; `pnpm start` does not.

### `.env` essentials (`docs/CONFIGURATION.md`)

- `HOST=0.0.0.0` — required for LAN/phone access (launchers default to this; `pnpm start` binds to 127.0.0.1).
- `PORT=7860` — keep this stable across launchers and the Android wrapper.
- `ENCRYPTION_KEY` — generate with `openssl rand -hex 32` so your saved API keys are encrypted at rest (AES-256).
- `LOG_LEVEL=warn` for normal use. Switch to `debug` if you want to see GM prompts in Game Mode (no "brain icon" exists there).
- `IMAGE_GEN_TIMEOUT_MS` — bump above the 5-minute default if you use a slow local image backend.
- `COMFYUI_GEN_TIMEOUT` — bump above 120s for slow GPUs (see §6 ComfyUI).

### First boot

1. App opens at `http://localhost:7860` (or your LAN IP — see FAQ for phone access; PWA install is supported).
2. You'll be auto-onboarded with a starter OpenRouter Free connection unless you set `AUTO_CREATE_DEFAULT_CONNECTION=false`.
3. Open the right panel via the **TopBar** (`packages/client/src/components/layout/TopBar.tsx`) — it's your launchpad for **Characters, Lorebooks, Presets, Connections, Agents, Personas, Settings, Bot Browser**.

---

## 2. The Three Chat Modes

Defined in `packages/shared/src/constants/chat-modes.ts`:

| Mode             | What it's for                                                                       | Default agents                                                                |
| ---------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Conversation** | Discord-style DMs with one or more characters; supports selfies and group chats.    | minimal                                                                       |
| **Roleplay**     | Immersive RP: character sprites, scene backgrounds, weather, expression switching.  | tracker agents (world state, expressions, etc.)                               |
| **Game**         | Singleplayer RPG with an AI Game Master, party, dice, combat, sessions.             | `game-master`, `party-player`, `world-state`, `quest`, `expression`, `combat` |

A character can be reused across modes. Switch modes when starting a new chat.

---

## 3. Set Up Connections (Do This First)

Open **Right Panel → Connections** and create:

### LLM connection (the brain)

- Pick a provider (OpenAI, Anthropic, Google, OpenRouter, NanoGPT, Mistral, Cohere, Pollinations, Together, NovelAI, or any OpenAI-compatible endpoint like Ollama / LM Studio / KoboldCpp).
- Save your API key — it's encrypted with your `ENCRYPTION_KEY`.
- For **Game Mode setup**, use a strong frontier model (newest Opus / GPT / Gemini). Game-setup output was raised to **16 384 tokens** because the world-build is a large structured JSON (`packages/server/src/services/game/gm-prompts.ts`). Models with small output caps will return malformed JSON and fail.

### Image connection (visuals)

Marinara routes everything through one dispatcher (`packages/server/src/services/image/image-generation.ts`); the provider is inferred from the model id or set explicitly via `imageService`. Recommendations:

| If you want…                       | Use                                                          |
| ---------------------------------- | ------------------------------------------------------------ |
| Free, no key, fast                 | **Pollinations**                                             |
| Free, anime-quality                | **Together AI** with `black-forest-labs/FLUX.1-schnell-Free` |
| Anime/character art at top quality | **NovelAI** (`nai-diffusion-4-5-full`)                       |
| Photoreal / generalist             | **Stability** SD3, or OpenAI `gpt-image-1`                   |
| Local & free                       | **ComfyUI** or **AUTOMATIC1111 / SD Web UI**                 |

You can set a connection as **default for agents** so the Illustrator/Background agents pick it automatically.

### Optional: Scene Effects (Game Mode)

Game Mode can offload scene direction (background, music, ambient SFX, weather, expressions, widget updates) to a smaller model so the GM can focus on prose. Either:

- Download the local **Gemma sidecar** (advertised in the wizard when available), or
- Point it at a fast cheap API connection (e.g., a small OpenRouter model).

When this is set, the GM is told `hasSceneModel = true` and stops emitting `[bg:]`/`[sfx:]`/`[ambient:]` inline (`gm-prompts.ts:609`).

---

## 4. Characters, Personas, Lorebooks, Presets — the basics you need before Game Mode

- **Characters** (Right Panel → Characters): you must have at least a few before you start a game — the wizard lets you pick party members from your library, plus optionally a GM character card.
- **Personas** (Right Panel → Personas): your *player* avatar. Pick one in the wizard.
- **Lorebooks** (Right Panel → Lorebooks): keyword-triggered context; in Game Mode, *constant entries* are baked into the world build, *triggered entries* inject during play.
- **Presets** (Right Panel → Presets): controls the prompt template; for Game Mode the prompt is largely synthesized server-side (`buildGmSystemPrompt`), so the preset matters less than in Roleplay.

---

## 5. Game Mode — Step-by-Step

### 5.1 Start a new game (the 4-step Wizard)

Component: `packages/client/src/components/game/GameSetupWizard.tsx`. Output type: `GameSetupConfig` in `packages/shared/src/types/game.ts:157`.

**Step 0 — Genre & Setting**

- *Game Name*, *Genre* (multi-select + custom: Fantasy / Sci-Fi / Horror / Modern / Post-Apoc / Cyberpunk / Steampunk / Historical), *Setting* free-text, *Tone* multi-select.
- *Difficulty* — Casual / Normal / Hard / Brutal (changes encounter & skill DCs).
- *Content Rating* — SFW or NSFW (drives `<rating_guidelines>` in the prompt; SFW still allows dark themes & violence).
- *Language* — 10 presets including JP / KR / ZH; flows into every prompt as `<language>`.

**Step 1 — Party & GM**

- *GM Mode*: `standalone` (a snarky narrator) or `character` (use a character card as GM).
- *Party Members* — pick from your library. NPCs you recruit later are tracked separately as `npc:<slug>`.

**Step 2 — You & Models**

- *Persona* — your player character.
- *GM/Party Model* (required) — **use a strong SOTA model here** for the world build. You can swap to a cheaper model afterwards in Chat Settings.
- *Scene Effects Model* — Skip / Gemma sidecar / API connection (see §3).
- *Image Generation* — toggle + connection. Required for NPC portraits, scene backgrounds, and visual-novel CGs.
- *Custom HUD Widgets* — leave **on**; the model designs `progress_bar`, `gauge`, `relationship_meter`, `stat_block`, etc. and updates them mid-scene with `[widget: …]` tags.

**Step 3 — Goals**

- *Player Goals*, free-form *Preferences*, *Lorebooks* to attach, *Start Muted*.

**Submit** → server route `POST /game/setup` (`packages/server/src/routes/game.routes.ts`) runs `buildSetupPrompt` to generate the world, story arc, plot twists, opening NPCs, an opening map, and the **Game Blueprint** (HUD widgets, intro cinematic, visual theme, and the `artStylePrompt` that locks the visual style for every later image — see §6.3). Then `useStartGame` fires the opening narration, and a `GameTutorial` overlay walks you through Map / Party / Controls / Narration on first run.

### 5.2 The Game Surface

Root: `packages/client/src/components/game/GameSurface.tsx`. The UI is VN-style, not chat-list:

- **Narration box** with dialogue lines `[Name] [type] [expression]: "text"`.
- **Party bar** — HP/MP/level, click for the party-member card.
- **Map widget** — overworld grid for cities/wilds, node graph for dungeons. Multiple maps are supported; the active one is `activeMapId`.
- **Journal** — locations, combats, events, notes, inventory log, NPCs, **quests** (the dedicated Quest tab was removed; quests live here now).
- **Inventory** — `GameInventory.tsx`, also openable from combat.
- **Custom HUD widgets** — the ones the model designed at setup.
- **Checkpoints** — auto-saves on session start/end, combat start/end, location change, periodic intervals; manual save in `GameCheckpoints.tsx`.

### 5.3 Taking a turn

`GameInput.tsx` is your only input control, with several modes:

| Address mode | What it does                                                              |
| ------------ | ------------------------------------------------------------------------- |
| **Scene**    | Advances the world. The GM narrates time, weather, encounters, etc.       |
| **Party**    | Talk-to-party only — narration is minimised; no time advance.             |
| **GM**       | OOC question to the GM; the scene pauses.                                 |

You can also:

- **Stage map moves** — click a destination on the map, then send a turn to commit. (Selecting a location no longer transports you instantly — it's staged via `pendingMoveLabel`.)
- **Roll dice / skill checks** when prompted (`[skill_check: …]` or `[qte: …]` tags).
- Use **Interrupt** (red bar) to cut into a streaming GM reply:
  - **risky** — dice glow, GM is told the player is interrupting (chance of a backfire/penalty).
  - **force** — silent, the GM doesn't know you cut them off.

### 5.4 What the server actually computes

Marinara is **server-authoritative** for mechanics — the GM narrates outcomes the server already decided. Code lives in `packages/server/src/services/game/`:

- `dice.service.ts` — `XdY±Z` validated on the server.
- `skill-check.service.ts` — DC, modifier, advantage/disadvantage, crits.
- `combat.service.ts` — turn-based with HP/MP/attack/defense/speed; status effects.
- `element-reactions.service.ts` — element presets (`default`, `genshin`, `hsr`).
- `loot.service.ts`, `encounter.service.ts`.
- `time.service.ts`, `weather.service.ts` — biome-aware weather rolls; emitted as `<weather_update>` to the GM.
- `morale.service.ts`, `perception.service.ts`, `reputation.service.ts` — NPC reputation runs −100 → +100 ("hostile … devoted").
- `map.service.ts` + `map-position.service.ts`.
- `state-machine.service.ts` — transitions among `exploration`, `dialogue`, `combat`, `travel_rest`.
- `journal.service.ts`, `checkpoint.service.ts`, `session.service.ts`.

This means: don't argue with the dice in the chat — it won't override the server result.

### 5.5 Combat

`GameCombatUI.tsx` is a JRPG screen — party left/bottom, enemies right/top, HP/MP bars, turn order, floating damage popups, status icons. Action menu: **Attack / Skills / Defend / Items / Flee**. Skills carry MP cost, power, and type (attack/heal/buff/debuff). When combat ends, the outcome is fed back to the GM as `<combat_results>` and they narrate it.

Items used during combat are consumed from your inventory only after the server confirms the action.

### 5.6 Sessions and continuity

A session is one chat under a Game Group. End a session via the manual end-button or the GM emitting `[session_end: …]`. The server then produces a structured `SessionSummary` (recap, resume point, party dynamics, key discoveries, character moments, NPC updates, stats snapshot). Starting the next session calls `useStartSession`, which generates a "Previously on…" recap that gets stitched into the GM's system prompt as `<previous_sessions>` + `<latest_session_continuity>`.

### 5.7 Game Mode tips & pitfalls

- **Use a strong model for setup.** Cheaper models often return malformed JSON. Swap models afterwards in Chat Settings → Connection.
- **Scene effects model = better pacing.** The GM stops doing background/music/SFX inline; a small fast model handles those.
- **Don't expect roleplay tracker agents.** They're intentionally disabled in Game Mode (CHANGELOG line 217). Quest tracking is journal-driven.
- **Image generation only fires for important moments.** NPC portraits + location backgrounds always; scene CGs only on major beats (first kiss, duel climax, major revelation), throttled by `ILLUSTRATION_COOLDOWN_TURNS = 3`.
- **NSFW vs SFW** is enforced in two layers (wizard rating + `<rating_guidelines>`). Both are mature.
- **Multiple maps** are supported; older saves get patched with `ensureGameMapId`.
- **Audio**: separate volume sliders for music, ambient, SFX (`packages/client/src/lib/game-audio.ts`).
- **Logs**: run with `LOG_LEVEL=debug` to see GM prompts; the client uses `console.*` only.

---

## 6. Image Generation — Getting the Best Results

There are **three distinct pipelines**. Knowing which is firing tells you where to tune.

### 6.1 Selfies (Conversation Mode)

`packages/server/src/routes/generate.routes.ts:6896-7061`. Triggered when the LLM emits `[selfie]` or `[selfie: context="…"]`.

How the prompt is built:

1. The **chat's text LLM** is asked to write a detailed image prompt from the character's `appearance` field, the `[selfie]` context, and the chat-level `selfieTags` array.
2. The result goes to your image connection at `chatMeta.selfieResolution` (default 512×768).

**Tuning knobs (Right Panel → Chat Settings):**

- `imageGenConnectionId` — the image provider to use.
- `selfieResolution` — 512×512 / 512×768 / 768×512 / etc.
- `selfieTags` — a free-form array. **This is the right place for SD-style quality keywords**: `masterpiece, best quality, detailed, dramatic lighting, depth of field, sharp focus`. Add **negative-style anti-keywords** here too (e.g., `low quality, blurry, deformed`) — though true negative prompts only flow through Pollinations / Stability / Together / NovelAI / ComfyUI / A1111 (not OpenAI/Gemini).

### 6.2 Illustrator agent (Roleplay & Conversation)

`generate.routes.ts:6431-6660` + agent prompt at `packages/shared/src/constants/agent-prompts.ts:194-217`.

The **Illustrator agent** returns structured JSON: `{ shouldGenerate, prompt, negativePrompt, style, aspectRatio, characters[] }`. The route picks size from `aspectRatio` (portrait 512×768, square 512×512, landscape 768×512) unless overridden by `selfieResolution`.

**Tips from the agent's own system prompt:**

- Always include **full physical descriptions of every character** — the image model has no memory of who they are.
- Use art-style keywords: *detailed, dramatic lighting, cinematic, depth of field*.
- Don't add meta-instructions like "make it look good."

**Settings (Agent Editor for the Illustrator agent):**

- `imageConnectionId` — override per-agent.
- `useAvatarReferences` — passes character avatars as **reference images** to providers that support them (NovelAI v4 uses `reference_strength_multiple=0.6`; Stability uses `strength=0.5`; multimodal chat-completion providers receive base64 data URLs). This dramatically improves character identity consistency.
- `autoGenerateAvatars` — auto-create missing avatars.

### 6.3 Game Mode assets

`packages/server/src/services/game/game-asset-generation.ts` produces three things, all gated by `enableSpriteGeneration` and a configured `gameImageConnectionId`:

| Asset                       | Resolution    | Notes                                                                                                                                  |
| --------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **NPC portrait**            | 512×512 PNG   | `hasExplicitNonHumanCue()` check prevents a "cat NPC" from being humanised. Saved per chat under `data/avatars/npc/<chatId>/<slug>.png`. |
| **Location background**     | 1024×576 (16:9) | Genre-routed: keywords `sci/cyber/space/futur` → scifi; `modern/contemporary/urban/real` → modern; else fantasy.                       |
| **Scene illustration (CG)** | 1024×576      | Hardcoded VN-style first-person POV; supports up to 4 character reference images. Triggered by the scene-analyzer on major beats only.  |

**The single most important quality lever:** the **`artStylePrompt`**.

It's a 20–40-word style guide auto-generated by the GM model during setup (`gm-prompts.ts:806`), e.g. *"Watercolor fantasy illustration, soft edges, warm palette, Ghibli-inspired."* It's then **prepended to every NPC, background, and CG prompt** for the whole game — that's what keeps the visuals coherent.

If you don't love the look, edit `gameSetupConfig.artStylePrompt` in chat metadata after setup; everything generated afterwards inherits the new style.

### 6.4 Sprite sheets

`packages/server/src/routes/sprites.routes.ts:555-817`.

- For SD/NAI/Pollinations: one big sheet (e.g. 2×3 → 1024×1536), then sliced with Sharp.
- For GPT-Image models: a fallback path (`generateExpressionsIndividually`, line 602) generates each expression separately because GPT-Image ignores grid instructions.
- `noBackground` with `cleanupStrength` (0–100, default 50) flood-fills border-connected white pixels and decontaminates edges, preserving internal whites.

Tip: if a character's skin is being eaten by background removal, lower `cleanupStrength`.

### 6.5 Per-provider defaults — what they reveal about *intent*

From `packages/server/src/services/image/image-generation.ts`:

| Provider          | Default model / sampler / steps                                            | Default size      | Negative prompt?              |
| ----------------- | -------------------------------------------------------------------------- | ----------------- | ----------------------------- |
| **NovelAI**       | `nai-diffusion-4-5-full`, `k_euler_ancestral`, **scale 6, steps 28**, `ucPreset 0` | 832×1216 portrait | yes                           |
| **Stability**     | `sd3` endpoint                                                             | provider-set      | yes                           |
| **Together**      | `black-forest-labs/FLUX.1-schnell-Free`                                    | provider-set      | yes                           |
| **Pollinations**  | URL-based, random seed                                                     | 1024×1024         | yes (via `?negative=`)        |
| **ComfyUI**       | KSampler, **steps 20, cfg 7, euler_ancestral, normal, denoise 1**          | 512×768           | yes (`%negative_prompt%`)     |
| **AUTOMATIC1111** | **Euler a, steps 20, cfg 7, denoising 0.6**                                | 512×768           | yes                           |
| **NanoGPT**       | OpenAI format; auto-flips `kontext_max_mode=true` for `flux-kontext` models | provider-set      | model-dependent               |
| **OpenAI / Gemini** | `gpt-image-1` etc.                                                       | provider-set      | **no** (no native negative-prompt field) |

What this means in practice:

- **Anime / character art:** NovelAI (best identity), or NAI-style ComfyUI workflow with tag-style prompts.
- **Photoreal:** Stability SD3 or OpenAI GPT-Image.
- **Free / fastest:** Pollinations or Together FLUX.1-schnell-Free.
- **Tag-style prompts** (booru tags) work best for SD/NAI/ComfyUI. **Natural-language** prompts work best for OpenAI / Gemini / Together / FLUX-Kontext.

### 6.6 ComfyUI — the deepest customisation

`ConnectionEditor.tsx` exposes a **per-connection ComfyUI workflow JSON** textarea (lines 1138–1204) only when service = `comfyui`. The default is the simple workflow; replace it with any exported ComfyUI workflow that includes the placeholders Marinara substitutes:

`%prompt%`, `%negative_prompt%`, `%width%`, `%height%`, `%seed%`, `%model%`, `%reference_image%`

This is how you wire in **upscalers, custom samplers (DPM++ 2M Karras, etc.), LoRAs, ControlNet** — anything ComfyUI can do. If your GPU is slow, raise `COMFYUI_GEN_TIMEOUT` (seconds; default 120). The polling loop is 1 Hz.

### 6.7 Practical checklist for the best images

1. **Pick the right backend for the look** (table in §6.5). Mismatched style and prompt format costs more than any number tweak.
2. **In Conversation/Roleplay:** fill the character's `appearance` field thoroughly (hair, eyes, build, outfit, distinguishing features) — every selfie/illustrator prompt starts there.
3. **Add quality tags via `selfieTags`** (`masterpiece, best quality, detailed lighting, sharp focus`) — they're appended to every selfie prompt.
4. **Enable `useAvatarReferences`** on the Illustrator agent for consistent faces across scenes.
5. **In Game Mode:** review the auto-generated `artStylePrompt` and rewrite it if you want a different style — this is the single global lever.
6. **Use a strong text LLM** for selfies/illustrator — the *image prompt* is written by your text model, so a smarter LLM = a better prompt.
7. **For ComfyUI:** craft a workflow with an upscaler + your preferred sampler/scheduler and paste the JSON into the connection.
8. **For NovelAI:** lean on V4 prompt structure; you can put per-character prompts in the structured `v4_prompt` block (already wired up).
9. **Negative prompts**: only flow through Pollinations / Stability / Together / NovelAI / ComfyUI / A1111. If you're on OpenAI / Gemini, push quality language into the *positive* prompt instead.
10. **Bump timeouts** (`IMAGE_GEN_TIMEOUT_MS`, `COMFYUI_GEN_TIMEOUT`) for slow local backends — better than random failures.

---

## 7. Other useful surfaces

- **Bot Browser** (Right Panel → Bot Browser) — search & import characters from Chub.ai, JanitorAI, Chartavern, etc. Routes are in `packages/server/src/routes/bot-browser-*.routes.ts`.
- **Lorebook Maker / Persona Maker / Character Maker** — AI-assisted creators in the right panel.
- **Regex scripts & macros** — text post-processing in the preset system.
- **Spotify DJ agent** — toggle in Agents.
- **Translate / TTS** — `translate.routes.ts`, `tts.routes.ts`.
- **Backup / Export** — back up the whole DB, or export a chat as JSONL / plain text.
- **Haptic devices** — yes, that's a real route (`haptic.routes.ts`).

---

## 8. When things go wrong

- **Game Setup fails / returns broken JSON** — model output cap is too small. Use a frontier model for setup; swap models for play afterwards.
- **No NPC images appear** — confirm `enableSpriteGeneration = true` and that the chosen image connection has a working model. Image gen only fires for *named* NPCs/locations.
- **Scene CGs never appear** — the scene-analyzer only triggers them for major beats, and there's a 3-turn cooldown. Working as intended.
- **ComfyUI hits the timeout** — raise `COMFYUI_GEN_TIMEOUT`; check that your workflow includes all required placeholders.
- **Identity drift in illustrations** — fill character `appearance` thoroughly; turn on `useAvatarReferences`; prefer NovelAI or a multimodal provider that accepts reference images.
- **App opens an empty database after update** — check both `packages/server/data/` and `data/` for `marinara-engine.db`; the server logs the resolved path on startup (`docs/TROUBLESHOOTING.md`).
- **No prompt visibility** — set `LOG_LEVEL=debug` and you'll see every LLM call. The client doesn't use Pino; client logs are in the browser console only.

---

### Single-screen summary

> Install → set `HOST` and `ENCRYPTION_KEY` → create one **strong LLM** connection and one **image** connection (mark it default-for-agents) → import or create characters and a persona → start a Game from the wizard with the strong model, scene-effects model, and image gen all turned on → in play, your visual coherence comes from `artStylePrompt`; your prompt quality comes from `appearance` + `selfieTags` + `useAvatarReferences`; the right backend for the look matters more than any single number.
