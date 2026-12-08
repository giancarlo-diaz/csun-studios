import { WorkletSynthesizer } from "spessasynth_lib";

let workletPromise = null;

function loadWorklet(audioContext) {
    if (!workletPromise) {
        const workletUrl = new URL("/spessasynth_processor.min.js", window.location.href);

        workletPromise = audioContext.audioWorklet
            .addModule(workletUrl.href)
            .catch(function (error) {
                workletPromise = null;
                throw error;
            });
    }

    return workletPromise;
}

export class SF2Synth {
    constructor(audioContext, arrayBuffer) {
        this.audioContext = audioContext;
        this.arrayBuffer = arrayBuffer;
        this.synth = null;

        this.ready = this.initialize();
    }

    async initialize() {
        await loadWorklet(this.audioContext);

        this.synth = new WorkletSynthesizer(this.audioContext);

        await this.synth.soundBankManager.addSoundBank(
            this.arrayBuffer,
            "main"
        );

        await this.synth.isReady;
    }

    connect(destination) {
        return this.synth.connect(destination);
    }

    programChange(channel, preset) {
        this.synth.programChange(channel, preset);
    }

    controllerChange(channel, controller, value) {
        this.synth.controllerChange(channel, controller, value);
    }

    setDrums(channel, isDrum) {
        this.synth.midiChannels[channel].setDrums(isDrum);
    }

    noteOn(channel, midi, velocity) {
        this.synth.noteOn(channel, midi, velocity);
    }

    noteOff(channel, midi) {
        this.synth.noteOff(channel, midi);
    }

    stopAll(force = true) {
        this.synth.stopAll(force);
    }

}
