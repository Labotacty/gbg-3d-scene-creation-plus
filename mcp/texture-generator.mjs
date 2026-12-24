import { deflateSync, inflateSync } from "node:zlib";
import { convertDevicePixels, DEVICE_PNG_PREFIX } from "../src/device-textures.js";
import { parseDevicePng } from "../src/device-png.js";

export function decodeDeviceTextureData(data) {
  const encoded = data.slice(DEVICE_PNG_PREFIX.length);
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.toString("base64") !== encoded) throw new Error("Invalid PNG base64");
  const png = parseDevicePng(bytes);
  if (!png.readPixels) return png;
  const raw = inflateSync(Buffer.concat(png.chunks), { maxOutputLength: png.expectedLength });
  return { width: png.width, height: png.height, pixels: png.readPixels(raw) };
}

export function makeDeviceTextureData(data) {
  const { pixels } = decodeDeviceTextureData(data);
  const { pixels: converted, lost, ...changes } = convertDevicePixels(pixels);
  return {
    data: DEVICE_PNG_PREFIX + encodePng(converted).toString("base64"),
    changes,
  };
}

export const MCP_TEXTURE_PATTERNS = [
  "horizontal-bars", "vertical-bars", "thin-horizontal-bars", "thin-vertical-bars",
  "checker", "large-checker", "grid", "window-grid", "dots", "large-dots",
  "diagonal", "crosshatch", "brick", "fence", "frame", "cross",
];

function parseColor(value, transparent = false) {
  if (transparent) return [0, 0, 0, 0];
  const hex = String(value || "#ffffff").replace("#", "");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) throw new Error(`Invalid color: ${value}`);
  return [0, 2, 4, 6].map((offset, index) => index === 3 && hex.length === 6 ? 255 : Number.parseInt(hex.slice(offset, offset + 2), 16));
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function encodePng(pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(64, 0);
  header.writeUInt32BE(64, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Buffer.alloc(64 * (1 + 64 * 4));
  for (let y = 0; y < 64; y += 1) {
    const rowStart = y * (1 + 64 * 4);
    rows[rowStart] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + y * 64 * 4, 64 * 4).copy(rows, rowStart + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function createCanvas(background = "#00000000") {
  const pixels = new Uint8Array(64 * 64 * 4);
  const color = parseColor(background);
  for (let offset = 0; offset < pixels.length; offset += 4) pixels.set(color, offset);
  return pixels;
}

function setPixel(pixels, x, y, color) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || x >= 64 || y < 0 || y >= 64) return;
  pixels.set(color, (y * 64 + x) * 4);
}

function drawDisk(pixels, cx, cy, radius, color) {
  radius = Math.max(0, Math.round(radius));
  for (let y = -radius; y <= radius; y += 1) {
    for (let x = -radius; x <= radius; x += 1) {
      if (x * x + y * y <= radius * radius) setPixel(pixels, cx + x, cy + y, color);
    }
  }
}

function drawLine(pixels, x1, y1, x2, y2, color, width = 1) {
  x1 = Math.round(x1); y1 = Math.round(y1); x2 = Math.round(x2); y2 = Math.round(y2);
  const dx = Math.abs(x2 - x1);
  const sx = x1 < x2 ? 1 : -1;
  const dy = -Math.abs(y2 - y1);
  const sy = y1 < y2 ? 1 : -1;
  let error = dx + dy;
  const radius = Math.max(0, Math.floor((Math.round(width) - 1) / 2));
  while (true) {
    drawDisk(pixels, x1, y1, radius, color);
    if (x1 === x2 && y1 === y2) break;
    const twice = 2 * error;
    if (twice >= dy) { error += dy; x1 += sx; }
    if (twice <= dx) { error += dx; y1 += sy; }
  }
}

function fillPolygon(pixels, points, color) {
  const minY = Math.max(0, Math.floor(Math.min(...points.map((point) => point[1]))));
  const maxY = Math.min(63, Math.ceil(Math.max(...points.map((point) => point[1]))));
  for (let y = minY; y <= maxY; y += 1) {
    const intersections = [];
    for (let index = 0; index < points.length; index += 1) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[(index + 1) % points.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        intersections.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let index = 0; index + 1 < intersections.length; index += 2) {
      for (let x = Math.ceil(intersections[index]); x <= Math.floor(intersections[index + 1]); x += 1) {
        setPixel(pixels, x, y, color);
      }
    }
  }
}

export function generateDrawingPngDataUrl({ background = "#00000000", operations = [] } = {}) {
  const pixels = createCanvas(background);
  for (const operation of operations) {
    const color = parseColor(operation.color || "#ffffff");
    if (operation.type === "pixel") {
      setPixel(pixels, operation.x, operation.y, color);
    } else if (operation.type === "rect") {
      const x = Math.round(operation.x);
      const y = Math.round(operation.y);
      const width = Math.max(1, Math.round(operation.width));
      const height = Math.max(1, Math.round(operation.height));
      for (let py = y; py < y + height; py += 1) for (let px = x; px < x + width; px += 1) setPixel(pixels, px, py, color);
    } else if (operation.type === "line") {
      drawLine(pixels, operation.x1, operation.y1, operation.x2, operation.y2, color, operation.width);
    } else if (operation.type === "circle") {
      const radius = Math.max(1, Math.round(operation.radius));
      if (operation.filled !== false) drawDisk(pixels, operation.cx, operation.cy, radius, color);
      else {
        const width = Math.max(1, Math.round(operation.width || 1));
        for (let ring = 0; ring < width; ring += 1) {
          const currentRadius = Math.max(0, radius - ring);
          let previous;
          for (let step = 0; step <= Math.max(16, currentRadius * 8); step += 1) {
            const angle = (step / Math.max(16, currentRadius * 8)) * Math.PI * 2;
            const point = [operation.cx + Math.cos(angle) * currentRadius, operation.cy + Math.sin(angle) * currentRadius];
            if (previous) drawLine(pixels, previous[0], previous[1], point[0], point[1], color, 1);
            previous = point;
          }
        }
      }
    } else if (operation.type === "polygon") {
      if (operation.filled !== false) fillPolygon(pixels, operation.points, color);
      const width = Math.max(1, Math.round(operation.width || 1));
      if (operation.filled === false || operation.outline === true) {
        operation.points.forEach((point, index) => {
          const next = operation.points[(index + 1) % operation.points.length];
          drawLine(pixels, point[0], point[1], next[0], next[1], color, width);
        });
      }
    }
  }
  return `data:image/png;base64,${encodePng(pixels).toString("base64")}`;
}

function paeth(a, b, c) {
  const prediction = a + b - c;
  const pa = Math.abs(prediction - a);
  const pb = Math.abs(prediction - b);
  const pc = Math.abs(prediction - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function decodePng(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(buffer) || !buffer.subarray(0, 8).equals(signature)) throw new Error("The file is not a PNG image.");
  let offset = 8;
  let header;
  let palette;
  let transparency;
  const imageData = [];
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + length;
    if (end + 4 > buffer.length) throw new Error("The PNG file is truncated.");
    const data = buffer.subarray(start, end);
    if (type === "IHDR") header = data;
    else if (type === "PLTE") palette = data;
    else if (type === "tRNS") transparency = data;
    else if (type === "IDAT") imageData.push(data);
    else if (type === "IEND") break;
    offset = end + 4;
  }
  if (!header || !imageData.length) throw new Error("The PNG is missing required image data.");
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const bitDepth = header[8];
  const colorType = header[9];
  const interlace = header[12];
  if (!width || !height || width * height > 16_777_216) throw new Error("The PNG dimensions are invalid or too large.");
  if (bitDepth !== 8 || interlace !== 0) throw new Error("Only non-interlaced 8-bit PNG files are supported.");
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 })[colorType];
  if (!channels) throw new Error(`Unsupported PNG color type: ${colorType}`);
  if (colorType === 3 && !palette) throw new Error("Indexed PNG is missing its palette.");
  const stride = width * channels;
  const expectedLength = height * (stride + 1);
  const inflated = inflateSync(Buffer.concat(imageData), { maxOutputLength: expectedLength });
  if (inflated.length !== expectedLength) throw new Error("Unexpected PNG image-data length.");
  const raw = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y += 1) {
    const source = y * (stride + 1);
    const filter = inflated[source];
    for (let x = 0; x < stride; x += 1) {
      const value = inflated[source + 1 + x];
      const left = x >= channels ? raw[y * stride + x - channels] : 0;
      const above = y > 0 ? raw[(y - 1) * stride + x] : 0;
      const upperLeft = y > 0 && x >= channels ? raw[(y - 1) * stride + x - channels] : 0;
      const reconstructed = filter === 0 ? value
        : filter === 1 ? value + left
          : filter === 2 ? value + above
            : filter === 3 ? value + Math.floor((left + above) / 2)
              : filter === 4 ? value + paeth(left, above, upperLeft)
                : NaN;
      if (!Number.isFinite(reconstructed)) throw new Error(`Unsupported PNG filter: ${filter}`);
      raw[y * stride + x] = reconstructed & 255;
    }
  }
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const source = index * channels;
    let rgba;
    if (colorType === 6) rgba = [raw[source], raw[source + 1], raw[source + 2], raw[source + 3]];
    else if (colorType === 2) {
      const rgb = [...raw.subarray(source, source + 3)];
      const transparent = transparency?.length === 6
        && rgb.every((value, i) => value === transparency.readUInt16BE(i * 2));
      rgba = [...rgb, transparent ? 0 : 255];
    }
    else if (colorType === 4) rgba = [raw[source], raw[source], raw[source], raw[source + 1]];
    else if (colorType === 0) {
      const value = raw[source];
      const transparent = transparency?.length === 2 && value === transparency.readUInt16BE(0);
      rgba = [value, value, value, transparent ? 0 : 255];
    }
    else {
      const paletteIndex = raw[source];
      rgba = [palette[paletteIndex * 3] || 0, palette[paletteIndex * 3 + 1] || 0, palette[paletteIndex * 3 + 2] || 0, transparency?.[paletteIndex] ?? 255];
    }
    pixels.set(rgba, index * 4);
  }
  return { width, height, pixels };
}

export function normalizePngToDataUrl(buffer) {
  const decoded = decodePng(buffer);
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const sourceX = Math.min(decoded.width - 1, Math.floor((x * decoded.width) / 64));
      const sourceY = Math.min(decoded.height - 1, Math.floor((y * decoded.height) / 64));
      const source = (sourceY * decoded.width + sourceX) * 4;
      pixels.set(decoded.pixels.subarray(source, source + 4), (y * 64 + x) * 4);
    }
  }
  return `data:image/png;base64,${encodePng(pixels).toString("base64")}`;
}

export function generatePatternPngDataUrl({
  pattern = "horizontal-bars",
  foreground = "#ffffff",
  background = "#000000",
  transparentBackground = true,
  size = 8,
  gap = 8,
} = {}) {
  if (!MCP_TEXTURE_PATTERNS.includes(pattern)) throw new Error(`Unknown pattern: ${pattern}`);
  const pixels = new Uint8Array(64 * 64 * 4);
  const fg = parseColor(foreground);
  const bg = parseColor(background, transparentBackground);
  size = Math.max(1, Math.min(64, Math.round(size)));
  gap = Math.max(0, Math.min(64, Math.round(gap)));

  const set = (x, y, color) => {
    if (x < 0 || x >= 64 || y < 0 || y >= 64) return;
    pixels.set(color, (y * 64 + x) * 4);
  };
  const rect = (x, y, width, height, color = fg) => {
    for (let py = y; py < y + height; py += 1) for (let px = x; px < x + width; px += 1) set(px, py, color);
  };
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) set(x, y, bg);

  const step = Math.max(1, size + gap);
  const checker = (cell) => {
    for (let y = 0; y < 64; y += cell) for (let x = 0; x < 64; x += cell) if ((x / cell + y / cell) % 2 === 0) rect(x, y, cell, cell);
  };
  if (pattern === "horizontal-bars" || pattern === "thin-horizontal-bars") {
    const width = pattern.startsWith("thin") ? Math.max(1, Math.floor(size / 3)) : size;
    for (let y = 0; y < 64; y += width + gap) rect(0, y, 64, width);
  } else if (pattern === "vertical-bars" || pattern === "thin-vertical-bars") {
    const width = pattern.startsWith("thin") ? Math.max(1, Math.floor(size / 3)) : size;
    for (let x = 0; x < 64; x += width + gap) rect(x, 0, width, 64);
  } else if (pattern === "checker") checker(size);
  else if (pattern === "large-checker") checker(Math.min(32, size * 2));
  else if (pattern === "grid" || pattern === "window-grid") {
    const width = pattern === "window-grid" ? Math.max(2, Math.floor(size / 3)) : Math.max(1, Math.floor(size / 6));
    for (let offset = 0; offset < 64; offset += step) { rect(offset, 0, width, 64); rect(0, offset, 64, width); }
  } else if (pattern === "dots" || pattern === "large-dots") {
    const radius = pattern === "large-dots" ? Math.max(2, Math.floor(size / 2)) : Math.max(1, Math.floor(size / 4));
    for (let cy = Math.floor(step / 2); cy < 64; cy += step) for (let cx = Math.floor(step / 2); cx < 64; cx += step) for (let y = -radius; y <= radius; y += 1) for (let x = -radius; x <= radius; x += 1) if (x * x + y * y <= radius * radius) set(cx + x, cy + y, fg);
  } else if (pattern === "diagonal" || pattern === "crosshatch") {
    const width = Math.max(1, Math.floor(size / 3));
    for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) if ((x + y) % step < width || (pattern === "crosshatch" && (x - y + 128) % step < width)) set(x, y, fg);
  } else if (pattern === "brick") {
    const height = Math.max(3, Math.floor(size / 2));
    for (let y = 0, row = 0; y < 64; y += height, row += 1) for (let x = row % 2 ? -Math.floor(size / 2) : 0; x < 64; x += size) rect(x + 1, y + 1, Math.max(1, size - 2), Math.max(1, height - 2));
  } else if (pattern === "fence") {
    for (let x = 0; x < 64; x += step) rect(x, 0, Math.max(2, Math.floor(size / 3)), 64);
    rect(0, 14, 64, Math.max(2, Math.floor(size / 3))); rect(0, 46, 64, Math.max(2, Math.floor(size / 3)));
  } else if (pattern === "frame") {
    const width = Math.max(1, Math.floor(size / 3));
    rect(0, 0, 64, width); rect(0, 64 - width, 64, width); rect(0, 0, width, 64); rect(64 - width, 0, width, 64);
  } else if (pattern === "cross") {
    rect(32 - Math.floor(size / 2), 0, size, 64); rect(0, 32 - Math.floor(size / 2), 64, size);
  }
  return `data:image/png;base64,${encodePng(pixels).toString("base64")}`;
}
