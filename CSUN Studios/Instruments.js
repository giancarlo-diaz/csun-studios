// Every instrument a track can use.
//
// "sample":     plays a recording, pitch-shifted from baseMidi
//               (the MIDI note the recording was made at).
// "oscillator": generates the sound live, so it needs no file.
//
// To add an instrument, add one entry here.

export const INSTRUMENTS = {
    piano: {
        name: "Piano",
        type: "sample",
        url: "ReworkPianoSound.mp3",
        baseMidi: 60 // C4
    },

    synth: {
        name: "Synth",
        type: "oscillator",
        wave: "square"
    }
};
