console.log("SF2Synth is Running...");

import {WorkletSynthesizer} from "spessasynth_lib";

let workletPromise = null;

function loadWorklet(audioContext){
    if(!workletPromise) {
        const workletUrl = new URL("/spessasynth_processor.min.js", window.location.href);
    

    console.log("Loading worklet: ", workletUrl.href);

    workletPromise = audioContext.audioWorklet.addModule(workletUrl.href)
    .then(()=> {
        console.log("AudioWrklet loaded successfully.")
    })
    .catch(error => {
        workletPromise = null;
        console.error("AudioWorklet failed:", error);
        throw error;
    });

    }

    return workletPromise;
}

export class SF2Synth{
    constructor(audioContext, arrayBuffer){
        this.audioContext = audioContext;
        this.arrayBuffer = arrayBuffer;
        this.synth = null;

        this.ready = this.initialize();

        
    }


    async initialize() {

    await loadWorklet(this.audioContext);

    console.log("Creating WorkletSynthesizer...");

    this.synth = new WorkletSynthesizer(
        this.audioContext
    );

    await this.synth.soundBankManager.addSoundBank(
        this.arrayBuffer,
        "main"
    );

    await this.synth.isReady;

    console.log("SF2 Synth Ready");

    }   

    connect(destination) {
        return this.synth.connect(destination);
    }

    programChange(channel, preset){
        this.synth.programChange(channel, preset);
    }

    noteOn(channel, midi, velocity){
        this.synth.noteOn(channel, midi, velocity);
    }

    noteOff(channel, midi){
        this.synth.noteOff(channel, midi);
    }

    allNotesOff(){
        this.synth.allNotesOff();
    }

}