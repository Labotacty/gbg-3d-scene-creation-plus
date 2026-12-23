// Decode supported PNG variants without changing pixel colors.
export function parseDevicePng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 4 * 1024 * 1024 || bytes.length < 33
    || view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) {
    throw new Error("Invalid or oversized PNG");
  }
  let header, palette, transparency;
  const chunks = [];
  for (let offset = 8; offset + 8 <= bytes.length;) {
    const size = view.getUint32(offset);
    const kind = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const end = offset + 8 + size;
    if (end + 4 > bytes.length) throw new Error("Truncated PNG chunk");
    const chunk = bytes.subarray(offset + 8, end);
    if (kind === "IHDR") header = chunk;
    if (kind === "PLTE") palette = chunk;
    if (kind === "tRNS") transparency = chunk;
    if (kind === "IDAT") chunks.push(chunk);
    if (kind === "IEND") break;
    offset = end + 4;
  }
  if (header?.length !== 13 || !chunks.length) throw new Error("Missing PNG header or pixels");
  const dimensions = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const width = dimensions.getUint32(0);
  const height = dimensions.getUint32(4);
  if (width !== 64 || height !== 64) return { width, height };
  const [depth, type, compression, filter, interlace] = header.subarray(8);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!channels || compression || filter || interlace
    || (depth !== 8 && !(type === 3 && [1, 2, 4].includes(depth)))
    || (type === 3 && !palette?.length)) throw new Error("Unsupported PNG format");
  const stride = Math.ceil(width * channels * depth / 8);
  const bpp = Math.max(1, Math.floor(channels * depth / 8));
  const expectedLength = height * (stride + 1);
  return { width, height, chunks, expectedLength, readPixels };

  function readPixels(raw) {
    if (raw.length !== expectedLength) throw new Error("Invalid PNG data length");
    const pixels = new Uint8Array(width * height * 4);
    const keyBytes = type === 0 ? 2 : type === 2 ? 6 : 0;
    const key = keyBytes && transparency?.length === keyBytes
      && transparency.every((byte, i) => i % 2 === 1 || byte === 0) ? transparency : null;
    let previous = new Uint8Array(stride);
    for (let y = 0; y < height; y += 1) {
      const start = y * (stride + 1);
      const filter = raw[start];
      if (filter > 4) throw new Error("Invalid PNG filter");
      const row = new Uint8Array(stride);
      for (let i = 0; i < stride; i += 1) {
        const a = row[i - bpp] ?? 0;
        const b = previous[i];
        const c = previous[i - bpp] ?? 0;
        const correction = [0, a, b, (a + b) >> 1, devicePngPaeth(a, b, c)][filter];
        row[i] = raw[start + 1 + i] + correction;
      }
      previous = row;
      for (let x = 0; x < width; x += 1) {
        const offset = x * channels;
        const gray = row[offset];
        let rgba;
        if (type === 3) {
          const bit = x * depth;
          const index = (row[bit >> 3] >> (8 - depth - bit % 8)) & ((1 << depth) - 1);
          const color = palette.subarray(index * 3, index * 3 + 3);
          if (color.length !== 3) throw new Error("Invalid PNG palette index");
          rgba = [...color, transparency?.[index] ?? 255];
        } else if (type === 6) rgba = row.subarray(offset, offset + 4);
        else if (type === 4) rgba = [gray, gray, gray, row[offset + 1]];
        else {
          const transparent = key && row.subarray(offset, offset + channels)
            .every((byte, i) => byte === key[i * 2 + 1]);
          const rgb = type === 0 ? [gray, gray, gray] : row.subarray(offset, offset + 3);
          rgba = [...rgb, transparent ? 0 : 255];
        }
        pixels.set(rgba, (y * width + x) * 4);
      }
    }
    return pixels;
  }
}

function devicePngPaeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}
