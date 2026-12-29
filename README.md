# Reel maker

Type one line in Claude Code, get a narrated 1080x1920 explainer reel. Voice and rendering run on your own machine for free.

## Start

Needs Node 20.12+, ffmpeg and curl.

```
npm install
npx playwright install chromium
npm run setup
```

Open this folder in Claude Code and type:

```
/reel how noise cancelling headphones work
```

Then say what feels off ("make the title bigger") until you like it. Type `/reel next` for topic ideas from your past numbers.

Colours, handle, voice and speed for every reel are in `brand.json`. Voices: af, af_bella, af_nicole, af_sarah, af_sky, am_adam, am_michael, bf_emma, bf_isabella, bm_george, bm_lewis.

## Commands

```
node engine/cli.js preview <reel>      contact sheet of every scene
node engine/cli.js render <reel>       out/<reel>/reel.mp4
node engine/cli.js post <reel>         shows what would be posted; --yes posts, --trial for non-followers only
node engine/cli.js stats               reads your reels' numbers
npm test
```

## Connect Instagram (optional)

You can always upload the MP4 by hand. To post from here you need:

1. An Instagram Business or Creator account.
2. An app at developers.facebook.com with the Instagram API, and these permissions: `instagram_business_basic`, `instagram_business_content_publish`, `instagram_business_manage_insights`.
3. A long-lived token and your account ID, in `.env` (copy `.env.example`). `.env` is never committed.

Posts are labelled as AI-made, because Instagram requires that for realistic synthetic voices. The API has no scheduling, so post when you want it live or use a scheduled task.

## Credits

Voice: Kokoro-82M (Apache-2.0) through sherpa-onnx (Apache-2.0). Font: Figtree (OFL).
