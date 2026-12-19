import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, existsSync } from "node:fs";
import {
  password,
  placeholders,
  fullName,
  slot,
  registration,
  committee,
} from "../lib/model.ts";
import { toCsv } from "../lib/csv.ts";
import { embed } from "../lib/media.ts";
import sharp from "sharp";

test("Placeholder strings, symbols, lengths and dates", () => {
  assert.equal(placeholders.name, "Archit Jha");
  assert.equal(placeholders.email, "archit.jha@example.com");
  assert.equal(placeholders.password, "ILoveTNTS<3");
  assert(password.safeParse(placeholders.password).success);
  assert(!password.safeParse("short").success);
  assert(!password.safeParse("a".repeat(73)).success);
  assert(!fullName.safeParse("<script>").success);
  assert(
    slot.safeParse({
      starts_at: "2028-02-29T09:15",
      title: "Session",
      venue: "Classroom",
    }).success,
  );
  assert(
    !committee.safeParse({
      name: "AB",
      agenda: "Meeting",
      guide_url: "javascript:alert(1)",
      accepting: true,
    }).success,
  );
  const id = "b2052542-b391-47a5-86e0-f3e78d1fabc7";
  assert(
    !registration.safeParse({
      first_choice: id,
      second_choice: id,
      preference: "Seat",
      institution: "School",
      experience: "First conference",
    }).success,
  );
});
test("Spreadsheet formula neutralisation and RFC-style CSV quoting", () => {
  const csv = toCsv([
    {
      full_name: "  =1+1",
      institution: 'Our "school", Delhi',
      email: "a@example.invalid",
      password: "never-export",
    },
  ]);
  assert(csv.includes("'  =1+1"));
  assert(csv.includes('"Our ""school"", Delhi"'));
  assert(!csv.includes("never-export"));
  assert(csv.includes("a@example.invalid"));
});
test("Allowed recap providers only", () => {
  assert.equal(
    embed("https://youtu.be/abcdefghijk"),
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
  assert.match(
    embed("https://vimeo.com/123456789"),
    /^https:\/\/player.vimeo.com/,
  );
  for (const u of [
    "https://vimeo.com.attacker.invalid/1234567",
    "https://example.invalid/local.mp4",
    "javascript:alert(1)",
  ])
    assert.equal(embed(u), undefined);
});
test("All 14 originals and thumbnails decode, plus the share card", async () => {
  const { photos } = JSON.parse(readFileSync("lib/gallery.json", "utf8"));
  assert.equal(new Set(photos.map((p) => p.file)).size, 14);
  for (const p of photos)
    for (const size of ["", "thumbs/"]) {
      const file = "public/images/gallery/" + size + p.file;
      assert(existsSync(file) && p.alt && p.caption);
      const meta = await sharp(file).metadata();
      assert.equal(meta.format, "webp");
      assert(!meta.exif);
      if (size) assert(meta.width <= 600);
    }
  const meta = await sharp("public/share.png").metadata();
  assert.deepEqual([meta.width, meta.height], [1200, 630]);
});
