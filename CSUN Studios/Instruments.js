// Every instrument a track can use.
//
// type "sf2"   - plays samples from a SoundFont file (url + preset).
// type "synth" - built-in Web Audio sound made in the browser (voice name
//                from Synth.js). Needs no files, so it loads instantly.
//
// To add another SoundFont instrument: drop the .sf2 into
// public/SoundFontInstruments/ and add an entry with type "sf2".

export const DEFAULT_INSTRUMENT_ID = "prophetpiano";

export const INSTRUMENTS = {
    prophetpiano: {
        name: "Prophet Piano",
        type: "sf2",
        url: "/SoundFontInstruments/198_Prophet_Piano_VS.sf2",
        preset: 0
    },

    synthlead: { name: "Synth Lead", type: "synth", voice: "lead" },
    synthbass: { name: "Synth Bass", type: "synth", voice: "bass" },
    pluck:     { name: "Pluck",      type: "synth", voice: "pluck" },
    pad:       { name: "Warm Pad",   type: "synth", voice: "pad" },
    organ:     { name: "Organ",      type: "synth", voice: "organ" },
    bell:      { name: "Bell",       type: "synth", voice: "bell" }
};
