'use strict';
window.habit=(()=>{
 const oldKey='daily_routine_blank_tracker_v1',key='habit.web.v4',pinKey=key+'.lock';
 let last,selected='routine',audio;
 const active=new Map();
 const el=id=>document.getElementById(id);
 const warn=text=>{el('status').textContent=text;el('status').hidden=false;};
 function download(text,filename,type){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');a.download=filename;a.href=url;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function pick(){
 return new Promise((resolve,reject)=>{
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.oncancel=()=>resolve(null);
 input.onchange=()=>{const f=input.files[0];if(!f)return resolve(null);if(f.size>16777216)return reject(Error('Backup too large'));f.text().then(resolve,reject);};
 input.click();
 });
 }
 function printReport(rows){
 const frame=document.createElement('iframe');frame.style='position:fixed;left:-200vw;width:960px;height:100vh';frame.title='Progress report';document.body.append(frame);
 const doc=frame.contentDocument;
 doc.title='Habit progress';
 const style=doc.createElement('style');style.textContent='@page{margin:15mm}body{font:11pt system-ui;color:#211935}h2{color:#55348c;break-after:avoid;font-size:15pt;margin-top:22px}table{border-collapse:collapse;width:100%;font-size:10pt}td,th{border-bottom:1px solid #d8d4e4;padding:6px 4px;text-align:left;overflow-wrap:anywhere}tr{break-inside:avoid}td:first-child{width:29%}';doc.head.append(style);
 let table;
 for(const row of rows){
 if(row.length===1){const heading=doc.createElement('h2');heading.textContent=row[0];doc.body.append(heading);table=doc.createElement('table');doc.body.append(table);continue;}
 const header=['Work','Date'].includes(row[0])&&!table.rows.length;
 const tr=(header?table.createTHead():(table.tBodies[0]||table.createTBody())).insertRow();
 for(const value of row){const td=doc.createElement(header?'th':'td');td.textContent=value;tr.append(td);}
 }
 frame.contentWindow.onafterprint=()=>setTimeout(()=>frame.remove(),500);
 frame.contentWindow.print();
 }
 async function pinHash(pin,salt){
 const bytes=new TextEncoder();
 const secret=await crypto.subtle.importKey('raw',bytes.encode(pin),'PBKDF2',false,['deriveBits']);
 const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},secret,256);
 return btoa(String.fromCharCode(...new Uint8Array(hash)));
 }
 async function invoke(name,data){
 switch(name){
 case 'hasPin':return !!localStorage.getItem(pinKey);
 case 'setPin':{
 if(!data)localStorage.removeItem(pinKey);
 else {const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));localStorage.setItem(pinKey,JSON.stringify({salt,digest:await pinHash(data,salt)}));}
 return true;}
 case 'checkPin':{const lock=JSON.parse(localStorage.getItem(pinKey));return !!lock&&await pinHash(data,lock.salt)===lock.digest;}
 case 'click':try{
 audio??=new AudioContext();if(audio.state==='suspended')await audio.resume();
 const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
 osc.frequency.value=680;osc.frequency.exponentialRampToValueAtTime(410,t+.05);
 gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.065);
 osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.07);
 }catch{}break;
 case 'exportReport':if(data.pdf)printReport(JSON.parse(data.data));else download(data.data,'Habit-progress.csv','text/csv;charset=utf-8');return true;
 case 'exportBackup':download(data,'Habit-backup.json','application/json');return true;
 case 'importBackup':return await pick();
 case 'home':location.assign(new URL('../',document.baseURI));break;
 case 'fullscreen':try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{alert('Full screen is unavailable in this browser.');}break;
 case 'notifications':{
 let permission='unavailable';
 try{if('Notification' in window)permission=await Notification.requestPermission();}catch{}
 return (permission==='granted'?'Browser alerts enabled where supported.':'Use in-app alerts or enable notifications in site settings.')+' Keep the tracker open. Background tabs can delay reminders. Return to the checklist to choose Done, Not done or Holiday.';}
 case 'notify':try{
 if(Notification.permission==='granted'){
 const n=new Notification('Habit✓ reminder',{body:data.title,icon:new URL('../assets/logo.png',document.baseURI).href,tag:data.id});
 active.set(data.id,n);n.onclick=()=>{window.focus();n.close();};
 }
 }catch{}break;
 case 'dismiss':active.get(data)?.close();active.delete(data);break;
 }
 return null;
 }
 function fail(){el('boot').hidden=true;el('failure').hidden=false;}
 const timeout=setTimeout(fail,60000);
 window.addEventListener('storage',e=>{if(e.key===key&&e.newValue!==last)warn('Another tab changed this tracker. Reload before editing.');});
 return {
 read(){last=localStorage.getItem(key);const value=last??localStorage.getItem(oldKey)??'';if(value)selected=JSON.parse(value).activeTab||'routine';return value;},
 tab:()=>{try{return sessionStorage.getItem('habit.tab')||selected;}catch{return selected;}},select:tab=>{selected=tab;try{sessionStorage.setItem('habit.tab',tab);}catch{}},
 write(value){try{
 if(localStorage.getItem(key)!==last){warn('Your progress changed in another tab. Export any unsaved edits and reload.');return false;}
 const text=JSON.stringify({...JSON.parse(value),activeTab:selected});localStorage.setItem(key,text);last=text;return true;
 }catch{warn('Changes could not be saved. Export a backup and check browser storage.');return false;}},
 call:async(name,json)=>JSON.stringify(await invoke(name,JSON.parse(json))),
 ready(){clearTimeout(timeout);el('boot').hidden=true;el('failure').hidden=true;},fail,
 rescue(){try{download(localStorage.getItem(key)??localStorage.getItem(oldKey)??'{}','Habit-recovery.json','application/json');}catch{alert('Browser storage is unavailable.');}}
 };
})();