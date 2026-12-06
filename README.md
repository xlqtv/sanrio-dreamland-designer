# Sanrio Dreamland Designer

An unofficial campsite planner for **Animal Crossing: Pocket Camp Complete**. Built with React, TypeScript, and Vite. Layouts and uploaded artwork are stored in the browser.

## Run locally

Use Node.js 22.18 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the URL printed by Vite. To open the planner on a phone on the same trusted network, run `npm run dev -- --host 0.0.0.0` and open the network URL printed by Vite. Browser storage is separate for each device and origin. Use JSON export and import to move a layout.

## Plan a campsite

- Pick a piece, then tap or click a grid cell. **Auto-place** finds a nearby open spot. On desktop you can drag pieces from the catalog. On mobile, **Furniture** opens a bottom drawer.
- Drag placed furniture to move it. Select it on the map or in the placed-furniture menu to rotate, duplicate, or remove it. Keyboard shortcuts are **R**, **D**, and **Delete**. With the grid focused, the arrow keys move a selected piece by half a tile.
- Drag empty space or use the hand tool to pan. Pinch, scroll with the grid focused, or use the zoom buttons. **Fit to campsite** resets the view. The toolbar also contains a fullscreen mode.
- Use **Sanrio** to see the collaboration catalog and select a character collection. **Verified footprints only** hides amenities and indoor surfaces. Each card opens its item reference and local artwork controls. You can supply different image views for different furniture rotations.
- **My Layouts** creates, copies, renames, and loads layouts. Use **Export** for a JSON backup or a 1500 × 1100 PNG. Backups include screenshot alignment, artwork, placement restrictions, and the checklist. V1 and V2 JSON backups and locally saved layouts still load.
- **Undo** and **Redo** cover furniture, terrain, screenshot alignment, restrictions, artwork, and checklist edits within the session. Shortcuts are **Ctrl/Cmd+Z** and **Ctrl/Cmd+Shift+Z**.
- **Preferences** lets you turn floating hearts, twinkling stars, the mouse heart trail, and touch hearts on or off. The planner respects the system’s reduced-motion setting.

## Align a screenshot and trace the map

1. In Pocket Camp, capture the campsite in placement mode with the grid visible. Click or tap **Upload campsite screenshot** in the planner toolbar. PNG, JPG, and WebP files up to 15 MB are accepted.
2. Drag the four numbered points to the corners of your campsite grid, clockwise from the top left. Drag inside the grid to reposition it. Use **Grid width**, **Grid height**, **Center X**, **Center Y**, or **Grid opacity** for finer adjustments. Values are percentages of the screenshot.
3. Choose **Done**, then open **Terrain → Placement map & artwork** to select a restriction brush. The available types are **Fixed restriction**, **Outside terrain boundary**, and **Removable obstacle**. Turn on **Paint half tiles** to trace small features. Drag with **Reserve tiles** to paint. Start a stroke on an existing mark of the same type to erase.
4. Plot furniture on the calibrated grid. Screenshot alignment changes the view and pointer mapping. The underlying game grid stays 24 × 24 tiles with half-tile positioning and a 100-item limit.

The wiki documents one precise example, the 2018 Spooky terrain. Select **Spooky 2018 reference** for its fixed and removable obstructions. Other terrain layouts require your own markings. A screenshot may hide obstructions. Check those cells in the game’s placement view before marking them. [Campsite rules](https://animalcrossingpocketcamp.wiki.gg/wiki/Campsite) · [MstrPoptart’s Spooky grid diagram](https://animalcrossingpocketcamp.wiki.gg/wiki/File:Camp_space.png)

## Furniture data and artwork

The [V3 audit](docs/catalog-audit.md) lists all 220 items with their sources. It confirms 205 furniture footprints and 15 reference-only entries. The wiki uses half-tile units, so a source footprint of 4 × 2 displays as 2 × 1 tiles in the app. Terrain-specific restrictions and furniture footprints are enforced separately. The planner treats footprints as rectangles and blocks furniture-to-furniture overlaps. [Pocket Camp Wiki furniture index](https://animalcrossingpocketcamp.wiki.gg/wiki/Furniture/Full_List)

Nintendo’s sharing guidance covers gameplay captures on appropriate sharing platforms. The wiki cannot grant rights to protected Nintendo or Sanrio materials. The default furniture view shows uploaded artwork or a labeled illustration. Use the Images / Footprints toolbar control to switch both the catalog and campsite to footprint view. Item details link to the matched wiki thumbnail file. MediaWiki returns thumbnail URLs, but the reviewed file metadata did not establish permission to redistribute game artwork. You can add real images locally when you have the rights to use them. The built-in scene backgrounds are illustrated. Screenshots and local artwork stay in your browser and are included in your JSON export. [Nintendo game content guidelines](https://www.nintendo.co.jp/networkservice_guideline/en/index.html) · [Pocket Camp Wiki rights disclaimer](https://animalcrossingpocketcamp.wiki.gg/wiki/Animal_Crossing_Pocket_Camp_Wiki:General_disclaimer)

Sanrio collaboration furniture is marked as legacy. Nintendo says its event will not return in Complete. [Nintendo event support](https://faq.complete.ac-pocketcamp.com/hc/en-us/articles/33884017856281-About-Events)

## GitHub Pages

The production build is written to `dist/`. Vite uses relative asset paths so the same build works at a project subpath or a site root. The [Pages workflow](.github/workflows/pages.yml) runs tests, builds the app, and creates the Pages artifact. It runs only when manually dispatched. **Publish** defaults to off.

When you’re ready to publish, select **GitHub Actions** as the source in the repository’s Pages settings. Run the workflow with **Publish** enabled. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Verification

`npm test` covers footprints, collision and obstruction rules, catalog audit corrections, perspective projection and inverse snapping, undo and redo, JSON validation and round trips, and compatibility with older layout files. `npm run build` checks TypeScript and produces the static site.
