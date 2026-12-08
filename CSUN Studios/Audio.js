// Audio engine. It owns the AudioContext, loads SoundFonts, runs the
// built-in synth voices and schedules notes. DOM and transport timing stay
// elsewhere.

import { INSTRUMENTS } from "./Instruments.js";
import { trackPanToMidi, trackPanToStereo } from "./Mixer.js";
import { SF2Synth } from "./SF2Synth.js";
import { playSynthNote, stopSynthVoices } from "./Synth.js";

const MASTER_VOLUME = 0.8;
const DEFAULT_SF2_VELOCITY = 80;
const MIDI_BANK_MSB_CONTROLLER = 0;
const MIDI_BANK_LSB_CONTROLLER = 32;
const MIDI_VOLUME_CONTROLLER = 7;
const MIDI_PAN_CONTROLLER = 10;
// MIDI channel 10 (zero-based channel 9) is conventionally percussion, so
// melodic tracks use the other 15 channels.
const MELODIC_CHANNELS = [
    0, 1, 2, 3, 4, 5, 6, 7, 8,
    10, 11, 12, 13, 14, 15
];

let audioContext = null;
let masterGain = null;

const loading = new Map();
const sf2Synths = new Map();
const connectedSynths = new Set();
const sf2Timers = new Set();

// One volume-and-pan output per track for the built-in synth voices
// (SoundFont tracks use MIDI controllers instead). Keyed by track id.
const trackOutputs = new Map();

function ensureContext() {
    if (audioContext) return;

    const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
        throw new Error("Web Audio API is not supported.");
    }

    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = MASTER_VOLUME;
    masterGain.connect(audioContext.destination);
}

function scheduleSf2Event(callback, delayMs) {
    const timerId = setTimeout(function () {
        sf2Timers.delete(timerId);
        callback();
    }, Math.max(0, delayMs));

    sf2Timers.add(timerId);
}

function getTrackChannel(track) {
    return MELODIC_CHANNELS[(track.id - 1) % MELODIC_CHANNELS.length];
}

function applyTrackMix(track, synth) {
    const volume = track.muted
        ? 0
        : Math.round(Math.max(0, Math.min(1, track.volume)) * 127);

    synth.controllerChange(
        getTrackChannel(track),
        MIDI_VOLUME_CONTROLLER,
        volume
    );

    synth.controllerChange(
        getTrackChannel(track),
        MIDI_PAN_CONTROLLER,
        trackPanToMidi(track.pan)
    );
}

function isSynthInstrument(instrument) {
    return instrument.type === "synth";
}

// Synth tracks have no MIDI channel mixer, so they get their own gain and
// stereo-panner nodes. The squared gain curve matches MIDI volume more closely.
function getTrackOutput(track) {

    let output = trackOutputs.get(track.id);

    if (!output) {
        const gain = audioContext.createGain();
        const panner = typeof audioContext.createStereoPanner === "function"
            ? audioContext.createStereoPanner()
            : null;

        if (panner) {
            gain.connect(panner);
            panner.connect(masterGain);
        } else {
            gain.connect(masterGain);
        }

        output = { gain, panner };
        trackOutputs.set(track.id, output);

        output.gain.gain.value = getSynthTrackLevel(track);

        if (output.panner) {
            output.panner.pan.value = trackPanToStereo(track.pan);
        }
    }

    return output;
}

function getSynthTrackLevel(track) {
    return track.muted ? 0 : Math.max(0, Math.min(1, track.volume)) ** 2;
}

// The recorder in Export.js listens to the master output through this.
export function getAudioGraph() {
    ensureContext();

    return { audioContext, masterGain };
}

export function getTime() {
    return audioContext.currentTime;
}

export async function loadInstrument(id) {
    ensureContext();

    const instrument = INSTRUMENTS[id];

    if (!instrument) {
        throw new Error(`Unknown instrument: ${id}`);
    }

    // Built-in synth voices are made on the fly: nothing to download.
    if (isSynthInstrument(instrument)) {
        return;
    }

    if (!loading.has(id)) {
        const promise = fetch(instrument.url)
            .then(function (response) {
                if (!response.ok) {
                    throw new Error(
                        `Could not load ${instrument.name} (${response.status}).`
                    );
                }

                return response.arrayBuffer();
            })
            .then(async function (arrayBuffer) {
                const synth = new SF2Synth(audioContext, arrayBuffer);

                await synth.ready;

                synth.connect(masterGain);
                connectedSynths.add(id);
                sf2Synths.set(id, synth);
            })
            .catch(function (error) {
                loading.delete(id);
                throw error;
            });

        loading.set(id, promise);
    }

    return loading.get(id);
}

// This must be called from a user interaction so the browser permits audio.
export async function prepareAudio(instrumentIds) {
    ensureContext();

    if (audioContext.state !== "running") {
        await audioContext.resume();
    }

    await Promise.all(
        [...new Set(instrumentIds)].map(function (id) {
            return loadInstrument(id);
        })
    );
}

export function updateTrackMix(track) {
    const instrument = INSTRUMENTS[track.instrument];

    if (!instrument) return;

    if (isSynthInstrument(instrument)) {
        if (audioContext) {
            const output = getTrackOutput(track);

            output.gain.gain.setTargetAtTime(
                getSynthTrackLevel(track),
                audioContext.currentTime,
                0.01
            );

            if (output.panner) {
                output.panner.pan.setTargetAtTime(
                    trackPanToStereo(track.pan),
                    audioContext.currentTime,
                    0.01
                );
            }
        }

        return;
    }

    const synth = sf2Synths.get(track.instrument);

    if (synth) {
        applyTrackMix(track, synth);
    }
}

export function playNote(track, midi, time, duration) {
    const instrument = INSTRUMENTS[track.instrument];

    if (instrument && isSynthInstrument(instrument)) {
        playSynthNote(
            audioContext,
            getTrackOutput(track).gain,
            instrument.voice,
            midi,
            time,
            duration
        );

        return;
    }

    const synth = sf2Synths.get(track.instrument);

    if (!instrument || !synth || !connectedSynths.has(track.instrument)) {
        return;
    }

    const channel = getTrackChannel(track);
    const delayMs = Math.max(0, time - audioContext.currentTime) * 1000;
    const durationMs = Math.max(0, duration) * 1000;

    scheduleSf2Event(function () {
        applyTrackMix(track, synth);
        synth.setDrums(channel, instrument.percussion === true);
        synth.controllerChange(
            channel,
            MIDI_BANK_MSB_CONTROLLER,
            instrument.bankMSB ?? 0
        );
        synth.controllerChange(
            channel,
            MIDI_BANK_LSB_CONTROLLER,
            instrument.bankLSB ?? 0
        );
        synth.programChange(channel, instrument.preset ?? 0);
        synth.noteOn(
            channel,
            midi,
            instrument.velocity ?? DEFAULT_SF2_VELOCITY
        );
    }, delayMs);

    scheduleSf2Event(function () {
        synth.noteOff(channel, midi);
    }, delayMs + durationMs);
}

export function stopAllNotes() {
    for (const timerId of sf2Timers) {
        clearTimeout(timerId);
    }

    sf2Timers.clear();

    for (const synth of sf2Synths.values()) {
        synth.stopAll(true);
    }

    if (audioContext) {
        stopSynthVoices(audioContext.currentTime);
    }
}
