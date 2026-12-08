// Every instrument a track can use.
//
// type "sf2"   - plays samples from a SoundFont file (url + preset).
// type "synth" - built-in Web Audio sound made in the browser (voice name
//                from Synth.js). Needs no files, so it loads instantly.
//
// To add another SoundFont instrument: drop the .sf2 into
// public/SoundFontInstruments/ and add an entry with type "sf2".

export const DEFAULT_INSTRUMENT_ID = "grandpiano";

export const INSTRUMENTS = {
    prophetpiano: {
        name: "Prophet Piano",
        type: "sf2",
        url: "/SoundFontInstruments/198_Prophet_Piano_VS.sf2",
        preset: 0
    },

    // Alex GM — each file contains only the listed preset.
    grandpiano: {
        name: "Grand Piano",
        type: "sf2",
        url: "/SoundFontInstruments/alex_grand_piano.sf2",
        preset: 0,
        velocity: 80
    },
    vibraphone: {
        name: "Vibraphone",
        type: "sf2",
        url: "/SoundFontInstruments/alex_vibraphone.sf2",
        preset: 11,
        velocity: 80
    },
    marimba: {
        name: "Marimba",
        type: "sf2",
        url: "/SoundFontInstruments/alex_marimba.sf2",
        preset: 12,
        velocity: 80
    },
    xylophone: {
        name: "Xylophone",
        type: "sf2",
        url: "/SoundFontInstruments/alex_xylophone.sf2",
        preset: 13,
        velocity: 80
    },
    accordion: {
        name: "Accordion",
        type: "sf2",
        url: "/SoundFontInstruments/alex_accordion.sf2",
        preset: 21,
        velocity: 80
    },
    jazzguitar: {
        name: "Jazz Guitar",
        type: "sf2",
        url: "/SoundFontInstruments/alex_jazz_guitar.sf2",
        preset: 26,
        velocity: 80
    },
    distortionguitar: {
        name: "Distortion Guitar",
        type: "sf2",
        url: "/SoundFontInstruments/alex_distortion_guitar.sf2",
        preset: 30,
        velocity: 80
    },
    acousticbass: {
        name: "Acoustic Bass",
        type: "sf2",
        url: "/SoundFontInstruments/alex_acoustic_bass.sf2",
        preset: 32,
        velocity: 80
    },
    strings: {
        name: "Strings",
        type: "sf2",
        url: "/SoundFontInstruments/alex_strings.sf2",
        preset: 48,
        velocity: 80
    },
    synthvoice: {
        name: "Synth Voice",
        type: "sf2",
        url: "/SoundFontInstruments/alex_synth_voice.sf2",
        preset: 54,
        velocity: 80
    },
    trumpet: {
        name: "Trumpet",
        type: "sf2",
        url: "/SoundFontInstruments/alex_trumpet.sf2",
        preset: 56,
        velocity: 80
    },
    frenchhorn: {
        name: "French Horn",
        type: "sf2",
        url: "/SoundFontInstruments/alex_french_horn.sf2",
        preset: 60,
        velocity: 80
    },
    altosax: {
        name: "Alto Sax",
        type: "sf2",
        url: "/SoundFontInstruments/alex_alto_sax.sf2",
        preset: 65,
        velocity: 80
    },
    tenorsax: {
        name: "Tenor Sax",
        type: "sf2",
        url: "/SoundFontInstruments/alex_tenor_sax.sf2",
        preset: 66,
        velocity: 80
    },

    // FluidR3 GM.
    rhodeskeyboard: {
        name: "Rhodes Keyboard",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_rhodes_keyboard.sf2",
        preset: 4,
        velocity: 80
    },
    legendkeyboard: {
        name: "Legend Keyboard",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_legend_keyboard.sf2",
        preset: 5,
        velocity: 80
    },
    harp: {
        name: "Harp",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_harp.sf2",
        preset: 46,
        velocity: 80
    },
    trombone: {
        name: "Trombone",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_trombone.sf2",
        preset: 57,
        velocity: 80
    },
    oboe: {
        name: "Oboe",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_oboe.sf2",
        preset: 68,
        velocity: 80
    },
    flute: {
        name: "Flute",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_flute.sf2",
        preset: 73,
        velocity: 80
    },
    banjo: {
        name: "Banjo",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_banjo.sf2",
        preset: 105,
        velocity: 80
    },
    steeldrums: {
        name: "Steel Drums",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_steel_drums.sf2",
        preset: 114,
        velocity: 80
    },
    percussionkit: {
        name: "Percussion Kit",
        type: "sf2",
        url: "/SoundFontInstruments/fluid_percussion_kit.sf2",
        preset: 0,
        percussion: true,
        velocity: 96
    },

    // SGM v2.01.
    jazzorgan: {
        name: "Jazz Organ",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_jazz_organ.sf2",
        preset: 16,
        velocity: 80
    },
    guitar: {
        name: "Guitar",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_guitar.sf2",
        preset: 24,
        // SGM switches this preset to its hard layer only at high velocity.
        velocity: 80
    },
    violin: {
        name: "Violin",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_violin.sf2",
        preset: 40,
        velocity: 80
    },
    choir: {
        name: "Choir",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_choir.sf2",
        preset: 52,
        velocity: 80
    },
    clarinet: {
        name: "Clarinet",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_clarinet.sf2",
        preset: 71,
        velocity: 80
    },
    sitar: {
        name: "Sitar",
        type: "sf2",
        url: "/SoundFontInstruments/sgm_sitar.sf2",
        preset: 104,
        velocity: 80
    },

    synthlead: { name: "Synth Lead", type: "synth", voice: "lead" },
    synthbass: { name: "Synth Bass", type: "synth", voice: "bass" },
    pluck:     { name: "Pluck",      type: "synth", voice: "pluck" },
    pad:       { name: "Warm Pad",   type: "synth", voice: "pad" },
    organ:     { name: "Organ",      type: "synth", voice: "organ" },
    bell:      { name: "Bell",       type: "synth", voice: "bell" }
};

// Dropdown order is independent of the source-bank grouping above. SoundFont
// presets follow their General MIDI program numbers, with Prophet Piano fixed
// in the requested second position and Percussion Kit last among SoundFonts.
export const INSTRUMENT_ORDER = [
    "grandpiano",
    "prophetpiano",
    "rhodeskeyboard",
    "legendkeyboard",
    "vibraphone",
    "marimba",
    "xylophone",
    "jazzorgan",
    "accordion",
    "guitar",
    "jazzguitar",
    "distortionguitar",
    "acousticbass",
    "violin",
    "harp",
    "strings",
    "choir",
    "synthvoice",
    "trumpet",
    "trombone",
    "frenchhorn",
    "altosax",
    "tenorsax",
    "oboe",
    "clarinet",
    "flute",
    "sitar",
    "banjo",
    "steeldrums",
    "percussionkit",
    "synthlead",
    "synthbass",
    "pluck",
    "pad",
    "organ",
    "bell"
];
