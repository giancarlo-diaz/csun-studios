# CSUN Studios

CSUN Studios is a collaborative web based digital audio workstation based out of Northridge that allows CSUN students to create, edit, and download created tracks..

Notes start at one grid cell. Drag the triangle on the right side of a note
to sustain it for up to 16 cells. Durations snap to whole cells and stop at
the end of the project or before the next note of the same pitch.

Projects can contain up to 32 bars. Each track also has independent volume,
mute and stereo pan controls; pan settings are included in saved projects and
audio exports.

## Run locally

1. Install a supported Node.js LTS release.
2. Open a terminal in `CSUN Studios`.
3. Run `npm ci`.
4. Run `npm run dev` and open the URL printed by Vite.

Use `npm run build` to create a production build in `dist`.

## Instruments

Instruments are listed in `Instruments.js`. There are two kinds:

- **SoundFont** (`type: "sf2"`): plays samples from an `.sf2` file in `public/SoundFontInstruments/`. The file is served by the site itself, so users do not need to install anything.
- **Built-in synth** (`type: "synth"`): sounds generated in the browser by `Synth.js` (lead, bass, pluck, pad, organ, bell). No files to download.

SoundFont acknowledgements and redistribution notes are included in
`CSUN Studios/public/SOUNDFONT_CREDITS.txt` and are copied into production
builds automatically.

## Export

The Export button records the project while it plays once, then downloads it as an MP3. Because it records in real time, an export takes as long as the project lasts (plus about 1.5 seconds for the last notes to ring out).

MP3 encoding needs one extra package. Run this once in `CSUN Studios`:

    npm install @breezystack/lamejs

Without it the export still works, but saves a WAV file instead.

