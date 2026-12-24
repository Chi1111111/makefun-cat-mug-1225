import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Entry: a square image of a house cat sitting calmly beside a freshly
// knocked-over coffee mug, spilled coffee, innocent face.
const imageName = "cat-mug.jpg";
const caption =
  "The cat clearly did not knock over that mug. The coffee simply chose freedom, and he is merely the nearest witness with wet paws.";

function validateImage(path: string): { bytes: number; width: number; height: number } {
  if (!existsSync(path)) throw new Error(`image missing: ${path}`);
  const bytes = statSync(path).size;
  if (bytes === 0) throw new Error("image is empty");
  if (bytes >= 1_000_000) throw new Error(`image too large: ${bytes} bytes >= 1MB`);

  const buf = readFileSync(path);
  let width = 0;
  let height = 0;
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    // JPEG: walk segments to a Start-Of-Frame marker for dimensions.
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) break;
      const marker = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        height = buf.readUInt16BE(i + 5);
        width = buf.readUInt16BE(i + 7);
        break;
      }
      i += 2 + len;
    }
  } else if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    width = buf.readUInt32BE(16);
    height = buf.readUInt32BE(20);
  } else {
    throw new Error("image must be JPEG or PNG");
  }
  if (width === 0 || height === 0) throw new Error("could not read image dimensions");
  if (width !== height) throw new Error(`image must be square, got ${width}x${height}`);
  return { bytes, width, height };
}

const imagePath = join(import.meta.dir ?? process.cwd(), imageName);
const info = validateImage(imagePath);

if (caption.length > 280) throw new Error(`caption too long: ${caption.length} > 280`);
if (info.width < 512) throw new Error(`image too small: ${info.width}px wide`);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? join(process.cwd(), "output");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), caption + "\n", "utf8");
writeFileSync(
  join(outDir, "image-info.json"),
  JSON.stringify({ image: imageName, ...info, square: true }, null, 2) + "\n",
  "utf8",
);

console.log(
  JSON.stringify({ image: imageName, ...info, caption, characters: caption.length, ok: true }),
);
