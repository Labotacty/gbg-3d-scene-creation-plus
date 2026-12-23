# GBG 3D Scene Creation Plus

[日本語](README.md)

This is an unofficial modification by Labotacty of **GBG 3D Scene Creation** by Borri-es. Plus 1.0.0 opens offline and exports texture PNGs with a placement table in a ZIP archive.

This is an unofficial tool with no affiliation with Nintendo.

## Use the editor

1. Download and extract the GitHub ZIP. Open `index.html` in a WebGL-capable browser.
2. Switch from Japanese to English using the selector at the top left. Add objects and edit their colors, sizes, positions, and rotations.
3. Use **Open Scene** to load examples or existing scene JSON. **Save Scene** saves JSON with its images. Use JSON files for backups and to move scenes between browsers.

[Little Observatory](examples/little-observatory.json) combines boxes, a cylinder, and a sphere. [Trail Markers](examples/trail-markers.json) uses one drawing on two different faces with different rotations and hides one object's body.

## Transfer to Switch with AG3D

1. Open **View Report** and select **Copy 29-byte Arduino Format** at the bottom.
2. Paste the data into `Scenery Data Space` in the AG3D script, then upload the script to the Arduino.
3. Connect the Arduino to the Switch and open the programming screen in Game Builder Garage. Short the start pin specified in the AG3D instructions to GND to begin the transfer.

[AG3D instructions thread](https://discord.com/channels/851450528944357437/1173229856599834804/1465693451063398668) · [Original GBG 3D Scene Creation announcement](https://discord.com/channels/851450528944357437/1464643498153349404/1466123050759229726)

You must join the Discord server to open these links.

Each 29-byte record carries shape, color, size, position, and rotation. The records omit images, placement settings, body visibility, and groups. A hidden body still has a shape and color in the stream and may appear as a colored object after import. Adjust its body visibility in the game as needed.

## Apply textures manually

1. Select an object and load an image in its texture panel. Choose the faces, tile width and height, rotation, and flips, then apply the image. **Switch-ready** mode prepares 64×64 images with the game palette and transparency.
2. In **View Report**, select **Save texture PNGs and placement table as ZIP** and extract the archive.
3. Use `placements.csv` to redraw each PNG in a Texture Nodon and attach it to the matching object and face. Object numbers follow the order of the 29-byte export. Face IDs such as `z-` and `y-center` use local object axes. Sizes are in meters and rotation is in degrees. Rows with the same PNG name share a drawing.

The ZIP is a manual reference. Apply the textures manually in the game. Preview images may need palette or resolution adjustments for the game.

## Create a scene with AI

1. Install Node.js 24 with npm, then run `npm install` in the extracted project folder. The standalone HTML editor does not require installation.
2. Open this folder as the project in Claude Code or Codex. Claude Code uses `.mcp.json`, and Codex uses `.codex/config.toml`. Follow the client prompts to review the project and enable the `gbg-scene` MCP server. [Claude Code setup](https://code.claude.com/docs/en/mcp) · [Codex setup](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)
3. Ask the AI for a scene. The AI follows [AGENTS.md](AGENTS.md) to create, validate, and save it as JSON under the project data/ folder using MCP.

Example prompts

- "Build a plaza with eight pillars in a circle. Validate it with MCP and save it to `data/plaza.json`."
- "Place red, blue, and yellow spheres on a rectangular platform. Validate the scene with MCP and save it to `data/shapes.json`."

Open `index.html` in a browser and choose **Open Scene** to load the saved JSON. You are responsible for any fees from your AI provider.


## Build and license

With Node.js 24, run `npm ci` followed by `npm run build` to generate `index.html`. Run `npm test` for the editor tests. GitHub Actions builds and tests the distribution.

Distributed under the [MIT License](LICENSE). Borri-es created the original editor. Labotacty made the Plus modifications. Bundled library licenses are in [THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES).
