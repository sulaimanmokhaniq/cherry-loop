# Cherry Loop

Static showcase site for cherry.loop.crochet (Arabic, RTL). No build step.

## Edit products
Open `index.html`, find `<script id="state" type="application/json">`.
Each product has `name`, `price` (number only, empty = "price on request"), `cat`, `badge`, `desc`, and `images`.
Put new photos in `images/` and point `"url"` to `images/<file>.jpg`.

## Deploy
Vercel: Framework Preset = Other, no build command, no output directory.
