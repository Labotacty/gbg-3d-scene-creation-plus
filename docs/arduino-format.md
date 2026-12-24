# 29-byte Arduino export format

[日本語](arduino-format.ja.md)

Use **View Report** to copy or save the 29-byte format. This is the same format used by AG3D, an Arduino script. [Encoder source](../src/arduino-format.js)

## Record layout

| Byte offsets (zero-based) | Field | Encoding |
| --- | --- | --- |
| 0 | Shape | One byte |
| 1 | Color | One byte |
| 2–10 | Size | X, Y, Z in meters, three bytes per axis |
| 11–19 | Position | X, Y, Z in meters, three bytes per axis |
| 20–28 | Rotation | X, Y, Z in degrees, three bytes per axis |

Records follow the scene's `objects` array order. The editor builds this array by traversing the hierarchy depth first, visiting each parent before its children. Boxes, cylinders, and spheres each produce one record, including objects inside groups.

The output is a string of unsigned decimal byte values (0–255). Commas separate both individual bytes and records. The encoder emits no spaces, line breaks, trailing comma, header, or record count. A scene with no exportable objects yields an empty string.

The encoder uses the serialized size, position, and rotation values and converts rotation from radians to degrees. It omits hierarchy, groups, Euler rotation order, textures and placement settings, and body visibility. An object with a hidden body still exports its shape and color.

## Numbers

Each axis is a signed 24-bit fixed-point value, most significant byte first. It has 9 signed integer bits and 15 fractional bits, with a resolution of 1/32,768 of the unit.

1. Clamp the input to −256 through 256 − 1/32,768 (255.999969482421875). Take the floor of the result as the integer part.
2. Multiply the remainder by 32,768 and round to the nearest integer. Half steps round toward positive infinity, as in JavaScript's `Math.round`.
3. For a negative integer part, add 512 to obtain its 9-bit two's-complement representation. Shift the integer part left by 15 bits and add the rounded fraction. A fraction rounded to 32,768 carries into the integer bits.
4. Emit the high, middle, and low bytes.

To decode, assemble the three bytes as an unsigned integer, subtract 2²⁴ if bit 23 is set, then divide by 32,768.

## Shape and color codes

| Shape code | Shape |
| --- | --- |
| 0 | Box (`cube`) |
| 1 | Cylinder (`cylinder`) |
| 2 | Sphere (`sphere`) |

Colors use the nearest palette RGB by Euclidean distance. Ties go to the first code in the table. A missing or invalid color uses code 0.

| Color code | Color | Palette RGB |
| --- | --- | --- |
| 0 | Auto | `#ffffff` |
| 1 | Blue | `#0000ff` |
| 2 | Red | `#ff0000` |
| 3 | Green | `#008000` |
| 4 | Yellow | `#ffff00` |
| 5 | Light Blue | `#00ffff` |
| 6 | Pink | `#ff69b4` |
| 7 | Lime | `#00ff00` |
| 8 | Orange | `#ff8800` |
| 9 | Purple | `#8800ff` |
| 10 | Brown | `#8b4513` |
| 11 | White | `#dddddd` |
| 12 | Black | `#000000` |

## One-record example

The [baseline fixture](../fixtures/arduino-export-baseline.json) contains one red box. Its complete output is:

```text
0,2,0,128,0,1,0,0,0,64,0,255,128,0,0,0,0,1,128,0,0,0,0,45,0,0,166,0,0
```

| Byte offsets (zero-based) | Field | Value | Bytes in output order |
| --- | --- | --- | --- |
| 0 | Shape | Box (0) | `0` |
| 1 | Color | Red (2) | `2` |
| 2–4 | Size X | 1 m | `0`, `128`, `0` |
| 5–7 | Size Y | 2 m | `1`, `0`, `0` |
| 8–10 | Size Z | 0.5 m | `0`, `64`, `0` |
| 11–13 | Position X | −1 m | `255`, `128`, `0` |
| 14–16 | Position Y | 0 m | `0`, `0`, `0` |
| 17–19 | Position Z | 3 m | `1`, `128`, `0` |
| 20–22 | Rotation X | 0° | `0`, `0`, `0` |
| 23–25 | Rotation Y | 90° | `45`, `0`, `0` |
| 26–28 | Rotation Z | −180° | `166`, `0`, `0` |

For position X, −1 m has a 9-bit integer part of 511 and a zero fraction. Shifting by 15 bits gives `0xFF8000`, or the bytes 255, 128, 0.
