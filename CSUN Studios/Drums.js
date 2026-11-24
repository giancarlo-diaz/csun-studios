// Synthesized drum sounds. No sample files needed.
//
// Each voice schedules one hit at `time`:
//   ctx    - the AudioContext
//   out    - the node to connect to
//   time   - when to play, on the audio clock
//   run    - audio.js's helper: run(source, nodes, startTime, stopTime)
//   noise  - a buffer of white noise
//
// To add a drum, add a voice here and a row in instruments.js.

export const DRUM_NOTES = {
    36: {
        name: "Kick",
        voice: "kick"
    },

    38: {
        name: "Snare",
        voice: "snare"
    },

    42: {
        name: "Closed Hi-Hat",
        voice: "hat"
    }
};


export const DRUMS = {

    // A sine wave that drops quickly in pitch.
    kick(ctx, out, time, run) {

        const osc = ctx.createOscillator();
        const env = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);

        env.gain.setValueAtTime(1, time);
        env.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

        osc.connect(env);
        env.connect(out);

        run(osc, [osc, env], time, time + 0.4);
    },

    // A burst of filtered noise plus a short tonal "body".
    snare(ctx, out, time, run, noise) {

        const hiss = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const hissEnv = ctx.createGain();

        hiss.buffer = noise;
        filter.type = "highpass";
        filter.frequency.value = 1500;

        hissEnv.gain.setValueAtTime(0.7, time);
        hissEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

        hiss.connect(filter);
        filter.connect(hissEnv);
        hissEnv.connect(out);

        run(hiss, [hiss, filter, hissEnv], time, time + 0.25);

        const body = ctx.createOscillator();
        const bodyEnv = ctx.createGain();

        body.type = "triangle";
        body.frequency.setValueAtTime(220, time);
        body.frequency.exponentialRampToValueAtTime(120, time + 0.15);

        bodyEnv.gain.setValueAtTime(0.5, time);
        bodyEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

        body.connect(bodyEnv);
        bodyEnv.connect(out);

        run(body, [body, bodyEnv], time, time + 0.15);
    },

    // A very short burst of high-frequency noise.
    hat(ctx, out, time, run, noise) {

        const hiss = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const env = ctx.createGain();

        hiss.buffer = noise;
        filter.type = "highpass";
        filter.frequency.value = 7000;

        env.gain.setValueAtTime(0.4, time);
        env.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

        hiss.connect(filter);
        filter.connect(env);
        env.connect(out);

        run(hiss, [hiss, filter, env], time, time + 0.08);
    }
};
