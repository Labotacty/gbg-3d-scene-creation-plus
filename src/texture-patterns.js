/** Built-in 64 x 64 texture patterns for editor previews. */
export const TEXTURE_PATTERNS = [
  ["horizontal-bars", "Horizontal bars"],
  ["vertical-bars", "Vertical bars"],
  ["thin-horizontal-bars", "Thin horizontal bars"],
  ["thin-vertical-bars", "Thin vertical bars"],
  ["checker", "Checker"],
  ["large-checker", "Large checker"],
  ["grid", "Grid"],
  ["window-grid", "Window grid"],
  ["dots", "Dots"],
  ["large-dots", "Large dots"],
  ["diagonal", "Diagonal stripes"],
  ["crosshatch", "Crosshatch"],
  ["brick", "Brick"],
  ["fence", "Fence"],
  ["frame", "Frame"],
  ["cross", "Cross"],
];

export function drawTexturePattern(
  context,
  pattern,
  { foreground = "#ffffff", background = "#000000", transparentBackground = true } = {},
) {
  const size = 64;
  context.clearRect(0, 0, size, size);
  if (!transparentBackground) {
    context.fillStyle = background;
    context.fillRect(0, 0, size, size);
  }
  context.fillStyle = foreground;
  context.strokeStyle = foreground;
  context.lineCap = "butt";

  const bars = (vertical, width, gap) => {
    for (let offset = 0; offset < size; offset += width + gap) {
      context.fillRect(vertical ? offset : 0, vertical ? 0 : offset, vertical ? width : size, vertical ? size : width);
    }
  };
  const checker = (cell) => {
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        if ((x / cell + y / cell) % 2 === 0) context.fillRect(x, y, cell, cell);
      }
    }
  };
  const grid = (step, width) => {
    for (let offset = 0; offset < size; offset += step) {
      context.fillRect(offset, 0, width, size);
      context.fillRect(0, offset, size, width);
    }
  };
  const dots = (step, radius) => {
    for (let y = step / 2; y < size; y += step) {
      for (let x = step / 2; x < size; x += step) {
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
  };

  switch (pattern) {
    case "horizontal-bars": bars(false, 8, 8); break;
    case "vertical-bars": bars(true, 8, 8); break;
    case "thin-horizontal-bars": bars(false, 3, 5); break;
    case "thin-vertical-bars": bars(true, 3, 5); break;
    case "checker": checker(8); break;
    case "large-checker": checker(16); break;
    case "grid": grid(8, 2); break;
    case "window-grid": grid(16, 4); break;
    case "dots": dots(8, 2); break;
    case "large-dots": dots(16, 5); break;
    case "diagonal":
      context.lineWidth = 6;
      for (let offset = -64; offset < 128; offset += 16) {
        context.beginPath(); context.moveTo(offset, 64); context.lineTo(offset + 64, 0); context.stroke();
      }
      break;
    case "crosshatch":
      context.lineWidth = 3;
      for (let offset = -64; offset < 128; offset += 16) {
        context.beginPath(); context.moveTo(offset, 64); context.lineTo(offset + 64, 0); context.stroke();
        context.beginPath(); context.moveTo(offset, 0); context.lineTo(offset + 64, 64); context.stroke();
      }
      break;
    case "brick":
      context.lineWidth = 3;
      for (let y = 0; y <= 64; y += 16) {
        context.beginPath(); context.moveTo(0, y); context.lineTo(64, y); context.stroke();
        const shift = (y / 16) % 2 ? 0 : 16;
        for (let x = shift; x <= 64; x += 32) {
          context.beginPath(); context.moveTo(x, y); context.lineTo(x, y + 16); context.stroke();
        }
      }
      break;
    case "fence":
      bars(true, 5, 11);
      context.fillRect(0, 14, 64, 5);
      context.fillRect(0, 45, 64, 5);
      break;
    case "frame":
      context.fillRect(0, 0, 64, 6); context.fillRect(0, 58, 64, 6);
      context.fillRect(0, 0, 6, 64); context.fillRect(58, 0, 6, 64);
      break;
    case "cross":
      context.fillRect(27, 0, 10, 64); context.fillRect(0, 27, 64, 10);
      break;
    default: bars(false, 8, 8);
  }
}

export function createTexturePatternDataUrl(document, pattern, options) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  drawTexturePattern(canvas.getContext("2d"), pattern, options);
  return canvas.toDataURL("image/png");
}
