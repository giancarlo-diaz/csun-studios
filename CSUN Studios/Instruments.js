
export const INSTRUMENTS = {
    piano: {
        name: "Piano",
        type: "sample",
        url: "ReworkPianoSound.mp3",
        baseMidi: 60
    },

    synth: {
        name: "Synth",
        type: "oscillator",
        wave: "square"
    },

    drums: {
        name: "Drum Kit",
        type: "drumkit"
    },

    prophetpiano: {
        name: "Prophet Piano",
        type: "sf2",
        url: "/SoundFontInstruments/198_Prophet_Piano_VS.sf2",
        //baseMidi: 60
        bank: 0,
        preset: 0
    }
};
