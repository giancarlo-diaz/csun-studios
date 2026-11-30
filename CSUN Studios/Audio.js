// Audio engine: owns the AudioContext, loads instruments, plays notes.
// It knows nothing about the DOM or about timing/looping.

import { INSTRUMENTS } from "./Instruments.js";
import { DRUMS, DRUM_NOTES } from "./Drums.js";
import {SF2Synth} from "./SF2Synth.js";

console.log("SF2Synth imported:", typeof SF2Synth);

const MASTER_VOLUME = 0.8;
const OSCILLATOR_PEAK = 0.25;

let noiseBuffer = null;
let audioContext = null;
let masterGain = null;

const buffers = new Map();     // instrument id -> decoded sample
const loading = new Map();     // instrument id -> load promise
const trackGains = new Map();  // track id -> GainNode (volume / mute)

//sf2 maps
const sf2Synths = new Map(); // instrument id -> sf2 object
const sf2Connections = new Set();

// Every note playing or scheduled, so Stop can silence them.
const activeSources = new Set();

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

export function getTime() {
    return audioContext.currentTime;
}

// Download and decode an instrument's sample once. Oscillators need nothing.
export async function loadInstrument(id) {
    console.log("bruh");

    ensureContext();

    const instrument = INSTRUMENTS[id];

   /* if (instrument.type !== "sample"){ 
        return;
    }*/

    if(instrument.type === "sf2") {

        console.log("loader");

        if(!loading.has(id)) {
            console.log("loading sf2 id file blah blah blah");

            //loading.set(id, fetch(instrument.url))
            const promise = fetch(instrument.url)
            .then(res => {
                if(!res.ok) throw new Error(`Could not load the ${instrument.name} soundfont.`);
                console.log("no error");
                return res.arrayBuffer();
            })
            .then(async(arrayBuffer) => {
                console.log("array buffer loaded");

                const synth = new SF2Synth(audioContext, arrayBuffer);

                console.log("synth created");

                await synth.ready;

                console.log("synth ready");

                sf2Synths.set(id, synth);
               // console.log("synth ready");
            })
            .catch(err => {
                loading.delete(id);
                throw err;
            })

             loading.set(id, promise);
            

        };
        return loading.get(id);

        /*loading.set(id, promise);
        return promise;*/

    }
    else if (instrument.type !== "sample"){ 
        return;
    }

    console.log("loaded");
    if (!loading.has(id)) {

        loading.set(id, fetch(instrument.url)
            .then(function (response) {

                if (!response.ok) {
                    throw new Error(`Could not load the ${instrument.name} sample.`);
                }

                return response.arrayBuffer();
            })
            .then(function (data) {
                return audioContext.decodeAudioData(data);
            })
            .then(function (buffer) {
                buffers.set(id, buffer);
            })
            .catch(function (error) {

                // Allow another attempt if loading fails.
                loading.delete(id);

                throw error;
            }));
    }

    return loading.get(id);
}

// Make sure the given instruments are loaded and audio is allowed to run.
// Browsers only allow audio after a user interaction, hence resume().
export async function prepareAudio(instrumentIds) {

    ensureContext();

    await Promise.all([...new Set(instrumentIds)].map(function (id) {
        return loadInstrument(id);
    }));

    if (audioContext.state !== "running") {
        await audioContext.resume();
    }
}

// Each track has its own GainNode feeding the master volume.
function getTrackGain(track) {

    let gain = trackGains.get(track.id);

    if (!gain) {

        gain = audioContext.createGain();
        gain.gain.value = track.muted ? 0 : track.volume;
        gain.connect(masterGain);

        trackGains.set(track.id, gain);
    }

    return gain;
}

// Call after changing track.volume or track.muted.
export function updateTrackGain(track) {

    const gain = trackGains.get(track.id);

    if (gain) {
        gain.gain.setTargetAtTime(
            track.muted ? 0 : track.volume,
            audioContext.currentTime,
            0.01
        );
    }
}

function run(source, nodes, startTime, stopTime) {

    activeSources.add(source);

    source.onended = function () {

        activeSources.delete(source);

        for (const node of nodes) {
            node.disconnect();
        }
    };

    source.start(startTime);

    if (stopTime !== undefined) {
        source.stop(stopTime);
    }
}


function getNoiseBuffer() {

    if (noiseBuffer) return noiseBuffer;

    const bufferSize = audioContext.sampleRate;

    noiseBuffer = audioContext.createBuffer(
        1,
        bufferSize,
        audioContext.sampleRate
    );

    const data = noiseBuffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    return noiseBuffer;
}

// Play one MIDI note on a track's instrument at an exact audio-clock time.
// duration only matters for oscillator instruments; samples play out fully.

export function playNote(track, midi, time, duration) {

    const instrument = INSTRUMENTS[track.instrument];
    const destination = getTrackGain(track);

    if (instrument.type === "sample") {

        const source = audioContext.createBufferSource();

        source.buffer = buffers.get(track.instrument);

        source.playbackRate.value =
            2 ** ((midi - instrument.baseMidi) / 12);

        source.connect(destination);

        run(source, [source], time);

    } else if (instrument.type === "drumkit") {

        const drum = DRUM_NOTES[midi];

        // Ignore MIDI notes that aren't assigned to a drum.
        if (!drum) return;

        const drumFunction = DRUMS[drum.voice];

        drumFunction(
            audioContext,
            destination,
            time,
            run,
            getNoiseBuffer()
        );

    } 
    else if(instrument.type === "sf2"){
        const synth = sf2Synths.get(track.instrument);
        if(!synth) return;

        if(!sf2Connections.has(track.instrument)) {
            synth.connect(destination);
            sf2Connections.add(track.instrument);
        }

        const delayMs = Math.max(0, time - audioContext.currentTime) * 1000;

        setTimeout(() => {
            synth.programChange(0, instrument.preset || 0);

            synth.noteOn(0, midi, 100);
        }), delayMs;

        setTimeout(() => {
            synth.noteOff(0, midi);
        }), delayMs + duration * 1000;

        /*synth.connect(destination);

        const delayMs = Math.max(0, time - audioContext.currentTime) * 1000;

        //console.log("played note");

        setTimeout(() => {
            synth.programChange(0, instrument.preset || 0);
            synth.noteOn(0, midi, 100);
        }, delayMs);

        setTimeout(() => {
            synth.noteOff(0, midi);
        }, delayMs + duration * 1000);*/
    }
    else {

        const source = audioContext.createOscillator();
        const envelope = audioContext.createGain();

        source.type = instrument.wave;

        source.frequency.value =
            440 * 2 ** ((midi - 69) / 12);

        envelope.gain.setValueAtTime(0, time);

        envelope.gain.linearRampToValueAtTime(
            OSCILLATOR_PEAK,
            time + 0.01
        );

        envelope.gain.linearRampToValueAtTime(
            0,
            time + duration
        );

        source.connect(envelope);
        envelope.connect(destination);

        run(source, [source, envelope], time, time + duration + 0.02);
    }
}


export function stopAllNotes() {

    for (const source of activeSources) {
        try {
            source.stop();
        } catch (error) {
            // Already stopped.
        }
    }

    for (const synth of sf2Synths.values()) {
        synth.allNotesOff();
    }

    activeSources.clear();
}
