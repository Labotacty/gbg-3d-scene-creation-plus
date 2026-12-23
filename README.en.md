# GBG 3D Scene Creation Plus

[日本語](README.md)

This is an unofficial modification by Labotacty of **GBG 3D Scene Creation** by Borri-es. Plus 1.0.0 opens offline and exports texture PNGs with a placement table in a ZIP archive.

## Use the editor

1. Download and extract the GitHub ZIP. Open `index.html` in a WebGL-capable browser.
2. Switch from Japanese to English using the selector at the top left. Add objects and edit their colors, sizes, positions, and rotations.
3. Use **Open Scene** to load examples or existing scene JSON. **Save Scene** saves JSON with its images. Use JSON files for backups and to move scenes between browsers.

[Little Observatory](examples/little-observatory.json) combines boxes, a cylinder, and a sphere. [Trail Markers](examples/trail-markers.json) uses one drawing on two different faces with different rotations and hides one object's body.

## Transfer to Switch with AG3D

1. In **View Report**, copy or save the **29-byte Arduino Format**.
2. Obtain AG3D (Arduino) separately and follow the instructions from Borri-es in the original Discord thread to transfer the exported data to Switch.

<!-- AG3D_DISCORD_LINK: Add the original instructions link here. -->
The AG3D instructions link is pending.

Each 29-byte record carries shape, color, size, position, and rotation. The records omit images, placement settings, body visibility, and groups. A hidden body still has a shape and color in the stream and may appear as a colored object after import. Adjust its body visibility in the game as needed.

## Apply textures manually

1. Select an object and load an image in its texture panel. Choose the faces, tile width and height, rotation, and flips, then apply the image. **Switch-ready** mode prepares 64×64 images with the game palette and transparency.
2. In **View Report**, select **Save texture PNGs and placement table as ZIP** and extract the archive.
3. Use `placements.csv` to redraw each PNG in a Texture Nodon and attach it to the matching object and face. Object numbers follow the order of the 29-byte export. Face IDs such as `z-` and `y-center` use local object axes. Sizes are in meters and rotation is in degrees. Rows with the same PNG name share a drawing.

The ZIP is a manual reference. The distribution omits automatic texture transfer, robot integration, and AI tools. Preview images may need palette or resolution adjustments for the game.

## Build and license

With Node.js 24, run `npm ci` followed by `npm run build` to generate `index.html`. Run `npm test` for the editor tests. GitHub Actions builds and tests the distribution.

Distributed under the [MIT License](LICENSE). Borri-es created the original editor. Labotacty made the Plus modifications. Bundled library licenses are in [THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES).
