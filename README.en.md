# GBG 3D Scene Creation Plus

[日本語](README.md)

This is an unofficial modification by Labotacty of Borri-es' GBG 3D Scene Creation. Plus 1.0.0 opens offline and exports texture PNGs with a placement table in a ZIP archive.

This is an unofficial tool with no affiliation with Nintendo.

## Use the editor

1. Download and extract the GitHub ZIP. Open `index.html` in a WebGL-capable browser.
2. Switch from Japanese to English using the selector at the top left. Add objects and edit their colors, sizes, positions, and rotations.
3. Use **Open Scene** to load examples or existing scene JSON. **Save Scene** saves JSON with its images. Use JSON files for backups and to move scenes between browsers.

[Little Observatory](examples/little-observatory.json) combines boxes, a cylinder, and a sphere. [Trail Markers](examples/trail-markers.json) uses one drawing on two different faces with different rotations and hides one object's body.

## Importing with Arduino or other tools

The simplest option is [ArduiNodon Importer v1.2](https://github.com/zertolurian/gbg-arduinodon) by Zert. The Importer is distributed separately.

1. Open **View Report** and choose **Copy ArduiNodon Commands**. You can also save the commands to a file.
2. Download `ArduiNodon-Importer_v1-2.ino` from the Importer repository, place it in a folder named `ArduiNodon-Importer_v1-2`, and open it in the Arduino IDE. Paste the copied commands at a `//PASTE YOUR NODON CODE HERE` line in `NODON CODE SPACE`. Install HID-Project as directed by the Importer and upload the sketch to a board with native USB mouse emulation, such as the Arduino Leonardo. The Arduino UNO is unsupported.
3. Connect the Arduino to the Switch and prepare an empty area on the Game Builder Garage programming screen. Adjust the Importer's `codeX` and `codeYorZ` if needed. Start the import using the configured button or No Button Mode. To enable No Button Mode, uncomment the `#define NO_BUTTON` and `#define NO_BUTTON_DELAY` lines near the top of the sketch before uploading. See the [Importer instructions](https://github.com/zertolurian/gbg-arduinodon) for details.

Objects are created with Movable, Destructible, and Destructive turned off. Objects with a hidden body also have Visible turned off. The Importer locks objects during setup. Unlock them in the game before editing them later. Grouped objects are exported with their world position, rotation, and size. The export creates Texture Nodon, sets their faces, fills each with its most frequent nontransparent color (or leaves a fully transparent image transparent), and connects them to objects. Up to eight objects sharing the same image data and faces use one Texture Nodon. Texture size and rotation keep their defaults. Texture position matches the first linked object (unverified on hardware). Use the PNGs in the ZIP as references to draw the images in the game. Camera settings are excluded.

The 19-column by 11-row workspace holds up to 207 objects and textures combined per run. The top-left cell is (0,0), and cells (17,0) and (18,0) are unavailable. The game allows up to 512 Nodon including existing ones, with a limit of 128 Texture Nodon. Board capacity may require smaller batches.

The [29-byte Arduino format](docs/arduino-format.md) is the same format used by AG3D, an Arduino script that is not publicly distributed.

Nintendo does not authorize controlling the Switch with a microcontroller or similar device. Do so at your own risk.

## Apply textures manually

1. Select an object and load an image in its texture panel. Choose the faces, tile width and height, rotation, and flips, then apply the image. **Switch-ready** mode prepares 64×64 images with the game palette and transparency.
2. In **View Report**, select **Save texture PNGs and placement table as ZIP** and extract the archive.
3. Use `placements.csv` to redraw each PNG in a Texture Nodon and attach it to the matching object and face. Object numbers follow the order of the 29-byte export. Face IDs such as `z-` and `y-center` use local object axes. Sizes are in meters and rotation is in degrees. Rows with the same PNG name share a drawing.

The ZIP is a manual reference. Apply the textures manually in the game. Preview images may need palette or resolution adjustments for the game.

## Create a scene with AI

1. Install Node.js 24 with npm, then run `npm install` in the extracted project folder. The standalone HTML editor does not require installation. npm 11 may warn about the `esbuild` install script. The build and tests pass without changing that setting.
2. Open the repository folder itself as the project in Claude Code or Codex. Opening its parent folder does not load this repository’s MCP configuration. Claude Code uses `.mcp.json`, and Codex uses `.codex/config.toml`. Follow the client prompts to review the project and enable the `gbg-scene` MCP server. [Claude Code setup](https://code.claude.com/docs/en/mcp) · [Codex setup](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)
3. Ask the AI for a scene. The AI follows [AGENTS.md](AGENTS.md) to create, validate, and save it as JSON under the project data/ folder using MCP.

Example prompts

- "Build a plaza with eight pillars in a circle. Validate it with MCP and save it to `data/plaza.json`."
- "Place red, blue, and yellow spheres on a rectangular platform. Validate the scene with MCP and save it to `data/shapes.json`."

Open `index.html` in a browser and choose **Open Scene** to load the saved JSON. You are responsible for any fees from your AI provider.


## Build and license

With Node.js 24, run `npm ci` followed by `npm run build` to generate `index.html`. Run `npm test` for the editor tests. GitHub Actions builds and tests the distribution.

Distributed under the [MIT License](LICENSE). Borri-es created the original editor. Labotacty made the Plus modifications. Bundled library licenses are in [THIRD-PARTY-NOTICES](THIRD-PARTY-NOTICES).
