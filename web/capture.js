class Capture extends AudioWorkletProcessor {
  constructor(){
    super()
    this.block=new Float32Array(4096)
    this.n=0
    this.port.onmessage=()=>{
      if(this.n) this.port.postMessage(this.block.slice(0,this.n))
      this.done=true
      this.port.postMessage(null)
    }
  }
  process([channels]){
    if(this.done) return false
    if(channels.length){
      if(this.count!==channels.length) this.port.postMessage(this.count=channels.length)
      for(let i=0;i<channels[0].length;i++){
        let sum=0
        for(const c of channels) sum+=c[i]
        this.block[this.n++]=sum/channels.length
        if(this.n===this.block.length){
          this.port.postMessage(this.block)
          this.n=0
        }
      }
    }
    return true
  }
}
registerProcessor('capture',Capture)
