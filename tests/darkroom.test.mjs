import { strict as assert } from "node:assert";
import { readdirSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";
import { secretariat } from "../src/data/secretariat.ts";

test("Chapter I includes all 19 full prints and matching film frames in credit order", async () => {
  assert.equal(secretariat.length, 19);
  assert.equal(new Set(secretariat.map((p) => p.source)).size, 19);
  assert.equal(new Set(secretariat.map((p) => p.poster)).size, 19);
  assert.equal(secretariat[4].name, "Manya Bakshi");
  assert.equal(secretariat[4].role, "USG Delegate Affairs");
  assert.equal(secretariat[4].tier, "core");
  assert.equal(secretariat[9].name, "Urshita");
  assert.equal(secretariat[9].role, "Convenor");
  assert.equal(secretariat[9].tier, "heads");
  const dir = "public/images/secretariat/";
  // Keep Manya's original WebP assets for existing URLs and the intro.
  const files = readdirSync(dir).filter((f) => /\.(webp|jpeg)$/.test(f));
  assert.deepEqual(
    files.sort(),
    [...secretariat.map((p) => p.poster.split("/").at(-1)), "manya-bakshi.webp"].sort(),
  );
  assert.deepEqual(files, readdirSync(dir + "thumbs").sort());
  for (const [i, p] of secretariat.entries()) {
    assert.equal(p.tier, i < 6 ? "core" : i < 16 ? "heads" : "oc");
    assert.equal(
      p.poster,
      "/images/secretariat/" +
        p.name.toLowerCase().replaceAll(" ", "-") +
        (["Manya Bakshi", "Urshita"].includes(p.name) ? ".jpeg" : ".webp"),
    );
    const file = "public" + p.poster;
    assert.ok(statSync(file).size < 300000);
    for (const [path, width] of [
      [file, 1080],
      [file.replace("/secretariat/", "/secretariat/thumbs/"), 156],
    ]) {
      const data = await sharp(path).metadata();
      assert.equal(data.format, p.poster.endsWith(".jpeg") ? "jpeg" : "webp");
      assert.equal(data.width, width);
      assert.equal(data.height, (width * 5) / 4);
    }
  }
});
test("Public pages have a single contact address and retain the requested email example", () => {
  const addresses = new Set();
  for (const dir of ["app", "src", "lib"])
    for (const f of readdirSync(dir, { recursive: true })) {
      if (!/\.(tsx?|css)$/.test(f)) continue;
      const data = readFileSync(dir + "/" + f, "utf8");
      for (const a of data.match(/[\w.+-]+@[\w-]+\.[a-z.]+/gi) ?? [])
        addresses.add(a);
    }
  assert.deepEqual([...addresses].sort(), [
    "archit.jha@example.com",
    "theneartouchsummit@gmail.com",
  ]);
});
