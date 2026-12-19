# TNTS MUN | Edition I

All 14 WebP files are included. The table follows the upload order. Use the exact case shown. The folder is `public/images/gallery/` in the project. At runtime the URL starts with `/images/gallery/`. Matching thumbnails are in `public/images/gallery/thumbs/`.

| # | Uploaded file | Saved file | Caption | Alt text |
| --- | --- | --- | --- | --- |
| 1 | `952373787_1543566114296338_8183204884461827315_n.webp` | `floor-statement.webp` | Taking the floor | A delegate in a charcoal blazer reads from a sheet beside a row of desks. |
| 2 | `954184144_1169573009301889_3439206208592540616_n.webp` | `raised-placard.webp` | A request to speak | A delegate holds up a TNTS MUN placard and a green pen in front of the panel. |
| 3 | `954184172_1638736518056202_6202306789576948053_n.webp` | `team-selfie.webp` | Between sessions | A group gathers for a selfie under the trees outside the committee rooms. |
| 4 | `954630145_1145793721595328_2547810890861755671_n.webp` | `chairs-desk.webp` | At the chair's desk | A panel member in glasses listens with a wooden gavel on the desk. |
| 5 | `957158204_1512476257426003_50365006773645625_n.webp` | `press-sketch.webp` | The debate in ink | An artist sketches north and south India on either side of a drawing of the Constitution. |
| 6 | `957928946_858971663977663_1236367063368398760_n.webp` | `podium.webp` | Address at the podium | A speaker holds a microphone at an outdoor lectern beside a row of trophies. |
| 7 | `958085193_2104959023540357_2556971169312577593_n.webp` | `prepared-remarks.webp` | Prepared remarks | A delegate holds a printed speech as the room faces the front. |
| 8 | `958085233_1207845315153716_1765345317039744536_n.webp` | `committee-notes.webp` | Keeping the record | Delegates take handwritten notes beside a TNTS folder. |
| 9 | `958206814_1869238820882007_5883086297644961341_n.webp` | `committee-floor.webp` | The committee floor | A delegate in white reads to the panel across rows of laptops and country placards. |
| 10 | `958282131_1149642094565885_6543121666136542919_n.webp` | `hands-up.webp` | Hands in the air | Participants raise their hands and smile across the benches. |
| 11 | `958364631_1450054530444524_7008875207549634269_n.webp` | `working-draft.webp` | Working on a draft | A seated participant works on a laptop next to placards and a water bottle. |
| 12 | `958747771_1115773004875760_505928986831569397_n.webp` | `country-placards.webp` | Country delegations in session | Delegates sit behind placards for Saudi Arabia, Jordan and New Zealand in a sunlit room. |
| 13 | `958895138_29927034840253288_8876927583372769984_n.webp` | `phone-notes.webp` | Speaking from notes | A standing delegate in a blue checked shirt reads from a phone. |
| 14 | `958895591_1158212490165642_4844965065119772284_n.webp` | `pink-pen.webp` | A quiet moment to write | A delegate writes with a pink pen beside the classroom windows. |

The gallery order, focal points, captions and alt text are in `lib/gallery.json`. Run `node scripts/gallery.mjs` to regenerate the thumbnails after replacing any full-size file. Run `node scripts/gallery.mjs ../originals` to rebuild both sets from a folder containing the original names. These commands run from the project root after `npm ci`.
