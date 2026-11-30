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
    /*if(!workletLoaded) {
        await this.audioContext.audioWorklet.addModule(
            "/spessasynth_processor.min.js"
        );

        workletLoaded = true;
    }*/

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
    

/*export class SF2Synth{
    constructor(audioContext, arrayBuffer){
        this.audioContext = audioContext;
        this.arrayBuffer = arrayBuffer;
        this.view = new DataView(arrayBuffer);
        
        this.chunks = {};

        this.output = audioContext.createGain();
        this.output.gain.value = 1;

        this.activeNotes = newMap();
        this.currentPreset = 0;
        this.audioBuffers = newMap();

        this.ready = this.load();
    }

    connect(destination){
        this.output.connect(destination);
    }

    disconnect(){
        this.output.disconnect();
    }

    noteON(){}

    noteOFF(){}



    
    readString(offset, length){
        let result = "";
        
        for(let i = 0; i < length; i++){
            result += String.fromCharCode(this.view.getUint8(offset + i));
        }
        return result;
    }

    readChunks(start, end, parent = this.chunks) {
        let offset = start;

        while(offset + 8 <= end) {
            const id = this.readString(offset, 4);

            const size = this.view.getUint32(offset + 4, true);

            const dataOffset = offset + 8;
            const chunkEnd = dataOffset + size;

            if(chunkEnd > end) {
                throw new Error("Invalid SF2 chunk size: " + id);
            }

            if(id === "LIST") {
                const type = this.readString(dataOffset, 4);

                const list = {};

                parent[type] = list;

                this.readChunks(dataOffset + 4, chunkEnd, list);
            }
            else{
                parent[id] = {
                    offset: dataOffset,
                    size: size
                };
            }

            offset = chunkEnd + (size % 2);
        }
    }

    async load() {
        console.log("Reading sf2 file...");

        const riff = this.readString(0,4);
        const format = this.readString(8,4);

        if(riff !== "RIFF" || format !== "sfbk") {
            throw new Error("Invalid sf2 file");
        }

        const fileSize = this.view.getUint32(4,true) + 8;

        if(fileSize > this.arrayBuffer.byteLength) {
            throw new Error("incomplete sf2 file");
        }

        this.readChunks(12, fileSize);

        this.samples = this.readSamples();
        this.sampleHeaders = this.readSampleHeaders();
        this.presets = this.readPresets();
        this.instruments = this.readInstruments();

        console.log("SF2 Chunks:", this.chunks);

        console.log("SF2 Successfully Parsed!");
    }
}*/