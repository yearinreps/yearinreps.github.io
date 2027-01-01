# Year in Reps

Your last month, half year or whole year of workouts, as stories you can swipe through and share. Works
with exports and screenshots from any workout app, or without an app at all.

**[Open the site](https://yearinreps.com)** · Made by [Cindy Steward](https://github.com/cindysteward)

![Example stories](docs/stories.png)

## What it does

- Reads CSV, Excel, zip, JSON, GPX, TCX, FIT and Apple Health exports, from Strong, Hevy, Strava,
  Garmin and others. Unknown columns can be matched by hand.
- Reads screenshots and screen recordings of a workout history with on-device text recognition,
  followed by a check step.
- Offers a calendar for people who don't track, including the same days for every week.
- Merges several sources and counts workouts that appear twice once.
- Turns the result into up to 20 animated stories, a transparent photo overlay, pictures and video.

## Privacy by design

Files are read in the browser and never uploaded. There are no cookies, accounts or tracking scripts. A
content security policy allows two connections outside this site. The first is a counter that adds one to the number of
visitors or recaps. The code in `counter` shows all it does. It stores only totals per day, and browser caching
prevents double counts, so nobody needs to be recognised. The second is Hevy, for visitors who connect their
account. Their workouts go from Hevy to their own browser. The Worker only swaps the login code for a temporary
key, because that takes a secret, and keeps nothing. The text recogniser runs in a worker that only
loads its own files from this site.

## How it is built

Plain JavaScript modules, HTML and CSS. There is no framework and no build step, so the repository is
the website.

| Folder             | Responsibility                                                          |
| ------------------ | ----------------------------------------------------------------------- |
| `assets/js/import` | Turns every source into the same session model                          |
| `assets/js/stats`  | Pure functions that summarise sessions and pick the personality results |
| `assets/js/render` | Canvas toolkit: stretching letters, motion, animals and equipment       |
| `assets/js/cards`  | One module per group of stories                                         |
| `assets/js/ui`     | Files, screenshot review, calendar, player and studio                   |
| `assets/js/i18n`   | All wording                                                             |
| `counter`          | Cloudflare Worker that keeps the totals and finishes the Hevy login     |
| `assets/vendor`    | Tesseract, loaded only when somebody adds a picture                     |

Some decisions worth knowing:

- **Saving on a phone.** Downloads on an iPhone end up in Files, so there the site opens the share menu, which
  can save to Photos. Browsers inside social apps get a sheet with pictures to press and hold.
- **One renderer.** The screen, the saved picture and the video all come from the same draw function at a
  given moment in time, so what you see is what you save.
- **Reading a screenshot.** Dates are the anchors. The parser decides for the whole picture whether titles
  stand above or below their date, which covers most history screens without knowing the app.
- **Merging.** Two sessions are the same workout when their times overlap, or when the day, category and
  duration match and the time is unknown. The richest version wins.

## Development

Requires Node 20 or newer.

```sh
npm install
npm start
npm run check
```

`npm run check` runs the linter, the formatter and the tests. The same check runs on every push.

## Browsers

Chrome, Edge and Firefox from 2023 on, and Safari 16.4 or newer on Mac, iPhone and iPad. Older browsers get a
message instead of an empty page.

## Add a language

Copy `assets/js/i18n/en.js`, translate the values and import the new file in `assets/js/main.js`.

## Credits

[Anybody](https://github.com/Etcetera-Type-Co/Anybody) and [Gabarito](https://github.com/naipefoundry/gabarito)
are used under the SIL Open Font Licence. [Tesseract.js](https://github.com/naptha/tesseract.js) is used under
the Apache Licence 2.0. All animals and equipment are drawn in code.
