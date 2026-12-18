/* In Memoriam – Web Worker: liest eine vom Besucher gewählte Datei oder baut den Testmodus */
importScripts('layout-core.js');
async function fromFile(m){
  const file=m.file,ev=[];let map=null,label='',rows=0;
  const take=r=>{
    if(!map){map=mapper(r);if(!map)throw new Error('Unbekanntes Format. Erwartet werden die Spalten von UCDP GED (deaths_civilians) oder ACLED (fatalities, event_type).');label=map.label;return}
    rows++;const e=map.map(r);if(e)ev.push(e);
  };
  if(/\.json$/i.test(file.name)){
    postMessage({type:'progress',loaded:0,total:file.size});
    const j=JSON.parse(await file.text());const arr=Array.isArray(j)?j:(j.Result||j.result||j.data||[]);
    if(!arr.length)throw new Error('Die JSON-Datei enthält keine Einträge.');
    const h=Object.keys(arr[0]);take(h);for(const o of arr)take(h.map(x=>o[x]));
    postMessage({type:'progress',loaded:file.size,total:file.size});
  }else await readCSV(file,take);
  if(!map)throw new Error('Die Datei ist leer.');
  const yF=m.yFrom|0,yT=m.yTo|0,list=filterYears(ev,yF,yT);
  if(!list.length)throw new Error('Keine zivilen Opfer in dieser Datei'+(yF||yT?' und diesem Zeitraum':'')+' gefunden.');
  const{msg,transfer}=buildFromEvents(list,{mode:m.mode,cap:m.cap,label,rows});
  postMessage(msg,transfer);
}
self.onmessage=async e=>{
  const m=e.data;
  try{
    if(m.type==='file')await fromFile(m);
    else if(m.type==='test'){const{msg,transfer}=buildTest(m.n|0);postMessage(msg,transfer)}
  }catch(err){postMessage({type:'error',message:String(err&&err.message||err)})}
};
