// Built-in synthesizer voices made with the Web Audio API.
// No SoundFont or download is needed: each note is a few oscillators,
// an optional low-pass filter and an amplitude envelope, all scheduled
// on the audio clock so timing is sample-accurate.

// oscs:   waveform, ratio (x the note frequency), detune (cents), level
// filter: low-pass that sweeps from `from` to `to` Hz over `time` seconds
//         (scaled up for higher notes so they stay bright)
// env:    attack/decay/release in seconds, sustain as a 0-1 level
// fm:     optional frequency modulation (used by the bell)
// level:  overall loudness of one note
const VOICES = {
    lead: {
        oscs: [
            { type: "sawtooth", detune: -7 },
            { type: "sawtooth", detune: 7 }
        ],
        filter: { from: 5000, to: 2400, time: 0.25, q: 1 },
        env: { attack: 0.01, decay: 0.2, sustain: 0.7, release: 0.15 },
        level: 0.13
    },
    bass: {
        oscs: [
            { type: "sawtooth" },
            { type: "square", ratio: 0.5, level: 0.8 }
        ],
        filter: { from: 2200, to: 450, time: 0.2, q: 3 },
        env: { attack: 0.005, decay: 0.25, sustain: 0.55, release: 0.08 },
        level: 0.22
    },
    pluck: {
        oscs: [
            { type: "triangle" },
            { type: "sawtooth", detune: 5, level: 0.5 }
        ],
        filter: { from: 5500, to: 500, time: 0.3, q: 1 },
        env: { attack: 0.002, decay: 0.6, sustain: 0.04, release: 0.12 },
        level: 0.22
    },
    pad: {
        oscs: [
            { type: "sawtooth", detune: -9 },
            { type: "sawtooth", detune: 9 },
            { type: "triangle", ratio: 0.5, level: 0.8 }
        ],
        filter: { from: 500, to: 1500, time: 0.8, q: 0.7 },
        env: { attack: 0.45, decay: 0.4, sustain: 0.8, release: 0.9 },
        level: 0.14
    },
    organ: {
        oscs: [
            { type: "sine", ratio: 0.5, level: 0.6 },
            { type: "sine", ratio: 1 },
            { type: "sine", ratio: 2, level: 0.7 },
            { type: "sine", ratio: 3, level: 0.4 },
            { type: "sine", ratio: 4, level: 0.25 }
        ],
        env: { attack: 0.01, decay: 0.02, sustain: 1, release: 0.06 },
        level: 0.12
    },
    bell: {
        oscs: [{ type: "sine" }],
        fm: { ratio: 3.5, index: 2.5, decay: 1.2 },
        env: { attack: 0.002, decay: 2.2, sustain: 0.0005, release: 0.4 },
        level: 0.3
    }
};

const MIN_GAIN = 0.0001; // exponential ramps cannot reach exactly 0

// Voices that are currently sounding or scheduled, so Stop can silence them.
const activeVoices = new Set();

function midiToFrequency(midi) {
    return 440 * 2 ** ((midi - 69) / 12);
}

export function isSynthVoice(voiceId) {
    return Object.prototype.hasOwnProperty.call(VOICES, voiceId);
}

// Schedule one note. `start` and `duration` are in seconds on the
// AudioContext clock. The sound is sent to `output`.
export function playSynthNote(context, output, voiceId, midi, start, duration) {

    const voice = VOICES[voiceId];

    if (!voice) return;

    const frequency = midiToFrequency(midi);
    const { attack, decay, sustain, release } = voice.env;

    const noteStart = Math.max(start, context.currentTime);
    const noteEnd = noteStart + Math.max(0.03, duration);
    const stopTime = noteEnd + release * 2 + 0.05;

    // Amplitude: attack and decay do not depend on how long the note is.
    const envelope = context.createGain();
    const peak = voice.level;

    envelope.gain.setValueAtTime(MIN_GAIN, noteStart);
    envelope.gain.linearRampToValueAtTime(peak, noteStart + attack);
    envelope.gain.exponentialRampToValueAtTime(
        Math.max(peak * sustain, MIN_GAIN),
        noteStart + attack + decay
    );

    // Gate: stays open until the note ends, then fades out (the release).
    const gate = context.createGain();

    gate.gain.setValueAtTime(1, noteStart);
    gate.gain.setValueAtTime(1, noteEnd);
    gate.gain.setTargetAtTime(0, noteEnd, release / 4);

    envelope.connect(gate);
    gate.connect(output);

    let head = envelope;
    const sources = [];

    if (voice.filter) {
        const filter = context.createBiquadFilter();
        const brightness = Math.max(1, frequency / 261.63) ** 0.7;
        const from = Math.min(18000, voice.filter.from * brightness);
        const to = Math.min(18000, voice.filter.to * brightness);

        filter.type = "lowpass";
        filter.Q.value = voice.filter.q ?? 1;
        filter.frequency.setValueAtTime(from, noteStart);
        filter.frequency.exponentialRampToValueAtTime(
            to,
            noteStart + voice.filter.time
        );

        filter.connect(envelope);
        head = filter;
    }

    for (const def of voice.oscs) {
        const osc = context.createOscillator();

        osc.type = def.type;
        osc.frequency.value = frequency * (def.ratio ?? 1);
        osc.detune.value = def.detune ?? 0;

        if (def.level !== undefined && def.level !== 1) {
            const level = context.createGain();

            level.gain.value = def.level;
            osc.connect(level);
            level.connect(head);

        } else {
            osc.connect(head);
        }

        sources.push(osc);

        if (voice.fm) {
            const modulator = context.createOscillator();
            const depth = context.createGain();
            const modulation = frequency * voice.fm.index;

            modulator.type = "sine";
            modulator.frequency.value = frequency * voice.fm.ratio;

            depth.gain.setValueAtTime(modulation, noteStart);
            depth.gain.exponentialRampToValueAtTime(
                modulation * 0.01,
                noteStart + voice.fm.decay
            );

            modulator.connect(depth);
            depth.connect(osc.frequency);

            sources.push(modulator);
        }
    }

    const active = { gate, sources };

    activeVoices.add(active);

    sources[0].onended = function () {
        activeVoices.delete(active);
        gate.disconnect();
    };

    for (const source of sources) {
        source.start(noteStart);
        source.stop(stopTime);
    }
}

// Silence every synth note right now (with a very short fade, no click).
export function stopSynthVoices(now) {

    for (const { gate, sources } of activeVoices) {
        gate.gain.cancelScheduledValues(now);
        gate.gain.setTargetAtTime(0, now, 0.01);

        for (const source of sources) {
            try {
                source.stop(now + 0.08);
            } catch (error) {
                // Already stopped.
            }
        }
    }

    activeVoices.clear();
}
