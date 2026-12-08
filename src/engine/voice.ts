export function speakCue(text:string):void{
 if(typeof window==='undefined'||typeof window.speechSynthesis==='undefined'||typeof SpeechSynthesisUtterance==='undefined')return
 const value=text.trim();if(!value)return
 try{
  window.speechSynthesis.cancel()
  const utterance=new SpeechSynthesisUtterance(value)
  utterance.rate=1;utterance.pitch=1;utterance.volume=.85
  window.speechSynthesis.speak(utterance)
 }catch{/* Speech synthesis is an optional browser feature. */}
}
