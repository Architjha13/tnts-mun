import sharp from "sharp";
import fs from "node:fs/promises";
import { join } from "node:path";
const { photos } = JSON.parse(await fs.readFile("lib/gallery.json", "utf8"));
const folder = "public/images/gallery";
await fs.mkdir(join(folder, "thumbs"), { recursive: true });
for (const photo of photos) {
  const target = join(folder, photo.file);
  if (process.argv[2]) {
    const buffer = await fs.readFile(join(process.argv[2], photo.original));
    const output = await sharp(buffer)
      .rotate()
      .resize({
        width: 1600,
        height: 1920,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86, effort: 5 })
      .toBuffer();
    const meta = await sharp(buffer).metadata();
    await fs.writeFile(
      target,
      buffer.length < output.length && !meta.exif && !meta.xmp && !meta.iptc
        ? buffer
        : output,
    );
  }
  await sharp(target)
    .resize({ width: 600, withoutEnlargement: true })
    .webp({ quality: 77, effort: 5 })
    .toFile(join(folder, "thumbs", photo.file));
}
