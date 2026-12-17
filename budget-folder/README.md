# Budget Folder

Budget gauge, to-buy list and grocery receipt for your phone. Data stays on the device.

## Files
- `index.html` – page structure
- `style.css`  – all styling (sections: tokens, tabs, pages, receipt, page-turn)
- `app.js`     – all behaviour (state, rendering, forms, page-turn, theme)
- `assets/`    – images (cork board, ticket, sticker, stars, paper clip, receipt edge)
- `apple-touch-icon.png` – home-screen icon

## Hosting on GitHub Pages
Upload everything in this folder to your repository root (keep the `assets` folder),
then Settings -> Pages -> Deploy from branch `main` / root.

## Quick tweaks (top of `style.css`, tab section)
- Cart sticker angle: `--tilt`, `--tilt-open`, `--label-tilt` on `.tab[data-t="cart"]`
- To Buy ticket angle: `--tilt`, `--tilt-open` on `.tab[data-t="tobuy"]`
- Colours and fonts: `:root` variables
