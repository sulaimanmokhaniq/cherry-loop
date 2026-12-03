# Cherry Loop

Arabic (RTL) showcase site for cherry.loop.crochet. Static site + one serverless function. No build step.

- `index.html` — the site. Reads products from `data/site.json`.
- `data/site.json` — shop settings and products (edited by the admin panel).
- `images/` — product photos.
- `admin/` — admin panel at `/admin` (password protected).
- `api/admin.js` — serverless function: saves `data/site.json` + new photos to GitHub in one commit; Vercel redeploys by itself.

## Vercel setup
Framework Preset = Other, no build command, no output directory.

Environment Variables (Project -> Settings -> Environment Variables), then Redeploy:

| Name | Value |
|---|---|
| `GITHUB_TOKEN` | fine-grained token for this repo only, permission **Contents: Read and write** |
| `ADMIN_PASSWORD` | the password used to enter `/admin` |

## Using the admin
Open `https://<your-site>/admin`, sign in, edit, press "حفظ ونشر". The live site updates after about a minute.

## Changing the hero picture
In `/admin` → الإعدادات → «صورة الصفحة الأولى»: either build a collage from 4 product photos («تركيب صورة من 4 قطع») or upload a finished picture (auto-cropped to 4:5). Only the image file changes; the frame, tilt, float, sheen and zoom animations are CSS in `index.html` and are unaffected.
