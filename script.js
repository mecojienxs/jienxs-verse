/* JIENXS VERSE — complete studio controls
   Bible text uses bible-api.com (KJV / WEB). Media stays local in this browser session.
*/
(() => {
"use strict";
const $ = id => document.getElementById(id);
const BOOKS = ["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
const state={activeTool:"home",preview:null,program:null,currentBook:"",currentChapter:1,currentVerse:1,currentReference:"",translation:"KJV",voiceActive:false,recognition:null,restartTimer:null,programWindow:null,media:{image:Array(5).fill(null),video:Array(5).fill(null)},displaySize:"large",alignment:"center"};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notice(message,error=false){const n=$("productionNotice");if(n){n.textContent=message;n.classList.toggle("is-error",error)}}
function status(message,active=false){if($("studioStatusText"))$("studioStatusText").textContent=message;if($("studioStatusDot"))$("studioStatusDot").style.background=active?"#85B99A":"#C5A46A"}
function activateTool(name){
 if(!document.querySelector(`[data-panel="${name}"]`))return;
 state.activeTool=name;
 document.querySelectorAll(".nav-item").forEach(b=>{const yes=b.dataset.tool===name;b.classList.toggle("is-active",yes);if(yes)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 document.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==name);
 const titles={home:["Studio overview","Prepare your Bible content, preview it, and send it live."],bible:["Bible","Choose a translation and passage to prepare for projection."],voice:["Voice control","Control the studio with voice while Preview and Program remain visible."],images:["Images","Choose a local image to use in your presentation."],videos:["Videos","Choose a local video to use in your presentation."],settings:["Settings","Adjust the way content appears on the presentation screens."]};
 $("workspaceTitle").textContent=titles[name][0];$("workspaceDescription").textContent=titles[name][1];
}
document.querySelectorAll("[data-tool]").forEach(b=>b.addEventListener("click",()=>activateTool(b.dataset.tool)));
document.querySelectorAll("[data-tool-link]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();activateTool(b.dataset.toolLink)}));

function voiceUI(active,message=""){
 document.querySelectorAll("[data-voice-state]").forEach(n=>{n.textContent=active?"Listening":"Not listening";n.classList.toggle("is-listening",active)});
 document.querySelectorAll("[data-voice-start]").forEach(b=>{b.disabled=active;b.textContent=active?"Voice active":"Activate Voice"});
 document.querySelectorAll("[data-voice-stop]").forEach(b=>b.disabled=!active);
 if($("voiceState"))$("voiceState").textContent=active?"Listening":"Not listening";
 if($("voiceHeadline"))$("voiceHeadline").textContent=active?"Listening for studio commands":"Voice control is ready";
 if($("voiceHelpText")&&message)$("voiceHelpText").textContent=message;
 status(active?"Voice control active":"Studio ready",active);
}
function stopVoice(show=true){
 state.voiceActive=false;
 if(state.restartTimer){clearTimeout(state.restartTimer);state.restartTimer=null}
 if(state.recognition){const r=state.recognition;state.recognition=null;r.onend=null;try{r.stop()}catch(e){}}
 voiceUI(false,"Voice control is stopped. Tap Activate Voice on any panel when you want to use it.");
 if(show)notice("Voice control stopped.");
}
function startVoice(){
 if(state.voiceActive)return;
 const API=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!API){voiceUI(false,"Speech recognition is not available in this browser. Try a supported browser with microphone permission.");notice("Voice recognition is not supported by this browser.",true);return}
 const r=new API();state.recognition=r;state.voiceActive=true;
 r.lang="en-NG";r.continuous=true;r.interimResults=false;
 r.onstart=()=>voiceUI(true,"Listening for commands. You can move between panels while listening remains active.");
 r.onresult=e=>{const x=e.results[e.results.length-1];if(x&&x.isFinal&&x[0])handleVoice(x[0].transcript)};
 r.onerror=e=>{if(["not-allowed","service-not-allowed"].includes(e.error)){stopVoice(false);voiceUI(false,"Microphone permission was blocked. Allow microphone access, then tap Activate Voice.");notice("Microphone permission is required for voice control.",true)}else if(e.error!=="no-speech"&&e.error!=="network"&&e.error!=="aborted")notice("Voice recognition: "+e.error,true)};
 r.onend=()=>{if(!state.voiceActive)return;state.restartTimer=setTimeout(()=>{if(!state.voiceActive||state.recognition!==r)return;try{r.start()}catch(e){stopVoice(false);voiceUI(false,"The browser paused listening. Tap Activate Voice to retry.")}},500)};
 try{r.start();voiceUI(false,"Requesting microphone access and starting voice recognition…");notice("Voice control is starting. Your browser may ask for microphone permission.")}catch(e){state.voiceActive=false;state.recognition=null;voiceUI(false,"The browser could not start listening. Check microphone permission and tap Activate Voice again.");notice("Could not start voice recognition. Check microphone permission and browser support.",true)}
}
document.querySelectorAll("[data-voice-start]").forEach(b=>b.addEventListener("click",startVoice));
document.querySelectorAll("[data-voice-stop]").forEach(b=>b.addEventListener("click",()=>stopVoice(true)));

function translation(){return $("translationSelect")?.value?.toLowerCase()||"kjv"}
function updateFields(book,chapter,verse){if(book&&$("bookSelect"))$("bookSelect").value=book;if(chapter&&$("chapterInput"))$("chapterInput").value=chapter;if(verse&&$("verseInput"))$("verseInput").value=verse}
async function fetchPassage(ref){
 const response=await fetch(`https://bible-api.com/${encodeURIComponent(ref)}?translation=${encodeURIComponent(translation())}`,{headers:{Accept:"application/json"}});
 const type=response.headers.get("content-type")||"";if(!type.includes("application/json"))throw Error("The Bible service returned an unexpected response.");
 const data=await response.json();if(!response.ok||data.error)throw Error(data.error||"That Bible passage could not be found.");
 if(!Array.isArray(data.verses)||!data.verses.length)throw Error("No verse text was returned.");return data;
}
function bibleContent(data){return{type:"bible",reference:data.reference,translationName:data.translation_name||state.translation,verses:data.verses.map(v=>({number:v.verse,text:String(v.text||"").replace(/\s+/g," ").trim()}))}}
function showPassage(c){const host=$("passageResult");host.replaceChildren();const h=document.createElement("strong");h.className="passage-heading";h.textContent=c.reference+" · "+c.translationName;const body=document.createElement("div");body.textContent=c.verses.map(v=>v.number+". "+v.text).join(" ");host.append(h,body)}
async function loadReference(ref,chapterOnly=false){
 const button=$("openPassageButton");if(button){button.disabled=true;button.textContent="Loading…"}
 notice("Loading "+ref+"…");
 try{const data=await fetchPassage(ref),c=bibleContent(data),first=data.verses[0];state.currentReference=data.reference||ref;state.currentBook=first.book_name||state.currentBook;state.currentChapter=Number(first.chapter)||1;state.currentVerse=chapterOnly?null:(Number(first.verse)||1);state.translation=translation().toUpperCase();updateFields(state.currentBook,state.currentChapter,state.currentVerse||1);showPassage(c);setPreview(c);notice(c.reference+" loaded into Preview.");return true}
 catch(e){$("passageResult").textContent=e.message||"Unable to load passage.";notice(e.message||"Unable to load passage.",true);return false}
 finally{if(button){button.disabled=false;button.textContent="Open passage"}}
}
function fieldsReference(){const b=$("bookSelect").value,ch=Number($("chapterInput").value),v=Number($("verseInput").value);if(!b||!Number.isInteger(ch)||ch<1||!Number.isInteger(v)||v<1)throw Error("Select a book and enter a valid chapter and verse.");return `${b} ${ch}:${v}`}
$("openPassageButton").addEventListener("click",()=>{try{loadReference(fieldsReference())}catch(e){notice(e.message,true)}});
$("bookSelect").addEventListener("change",()=>{ $("chapterInput").value=1;$("verseInput").value=1 });
$("translationSelect").addEventListener("change",()=>{if(state.currentReference)loadReference(state.currentReference,state.currentVerse===null)});
async function moveVerse(dir){
 if(!state.currentBook)return notice("Open a Bible passage first.",true);
 let ch=state.currentChapter,v=state.currentVerse||1;
 if(dir>0){if(await loadReference(`${state.currentBook} ${ch}:${v+1}`))return;if(await loadReference(`${state.currentBook} ${ch+1}:1`))return;notice("There is no next verse available in this book.",true)}
 else if(v>1)await loadReference(`${state.currentBook} ${ch}:${v-1}`);
 else if(ch>1){try{const prev=await fetchPassage(`${state.currentBook} ${ch-1}`);const last=prev.verses.at(-1);await loadReference(`${state.currentBook} ${ch-1}:${last.verse}`)}catch(e){notice("There is no previous verse available.",true)}}
 else notice("You are already at the beginning of this book.");
}
$("nextVerseButton").addEventListener("click",()=>moveVerse(1));$("previousVerseButton").addEventListener("click",()=>moveVerse(-1));
$("nextChapterButton").addEventListener("click",()=>state.currentBook?loadReference(`${state.currentBook} ${state.currentChapter+1}`,true):notice("Open a Bible passage first.",true));
$("previousChapterButton").addEventListener("click",()=>state.currentBook&&state.currentChapter>1?loadReference(`${state.currentBook} ${state.currentChapter-1}`,true):notice("There is no previous chapter.",true));

function placeholder(){const d=document.createElement("div");d.className="display-placeholder";d.innerHTML='<span class="display-placeholder-mark">JV</span><strong>Presentation screen</strong><span>Your selected content will appear here.</span>';return d}
function videoErrorMessage(video){
 const code=video.error?.code;
 if(code===4)return "This browser does not support this video's format or codec. Try an H.264/AAC MP4 or a browser-supported WebM file.";
 if(code===3)return "The browser could not decode this video. Its codec may be unsupported. Try an H.264/AAC MP4 or supported WebM file.";
 if(code===2)return "The video download or local file read failed. Please select the file again.";
 return "The video could not be loaded. It may be damaged, unavailable, or use an unsupported codec.";
}
function attachVideo(video,url,onError){
 video.controls=true;video.autoplay=true;video.muted=true;video.playsInline=true;video.preload="metadata";
 video.addEventListener("error",()=>onError(videoErrorMessage(video)),{once:true});
 video.addEventListener("loadedmetadata",()=>{video.play().catch(()=>notice("Video is ready. Press Play if automatic playback is blocked."))},{once:true});
 video.src=url;video.load();
}
function projectedElement(content){
 if(!content)return placeholder();
 if(content.type==="image"){const img=document.createElement("img");img.className="projected-media";img.src=content.url;img.alt=content.label||"Presentation image";return img}
 if(content.type==="video"){const v=document.createElement("video");v.className="projected-media";attachVideo(v,content.url,msg=>notice(msg,true));return v}
 const box=document.createElement("div");box.className=`projected-content text-${state.displaySize} ${state.alignment==="left"?"align-left":""}`;
 const ref=document.createElement("div");ref.className="projected-reference";ref.textContent=content.reference+" · "+content.translationName;
 const text=document.createElement("p");text.className="projected-text";text.textContent=content.verses.map(v=>v.number+". "+v.text).join(" ");box.append(ref,text);return box;
}
function renderCanvas(id,c){const host=$(id);host.replaceChildren(projectedElement(c))}
function label(c){if(!c)return"No content selected";if(c.type==="bible")return c.reference+" · "+c.translationName;return c.label||"Selected "+c.type}
function setPreview(c){state.preview=c;renderCanvas("previewCanvas",c);$("previewContentLabel").textContent=label(c)}
function programMarkup(c){
 if(!c)return '<div class="placeholder"><div class="mark">JV</div><h1>JIENXS VERSE</h1><p>Waiting for presentation</p></div>';
 if(c.type==="image")return `<img class="program-media" src="${esc(c.url)}" alt="Presentation image">`;
 if(c.type==="video")return `<video class="program-media" autoplay muted controls playsinline preload="metadata"></video>`;
 return `<main class="scripture ${state.alignment==="left"?"left":""}"><div class="reference">${esc(c.reference)} · ${esc(c.translationName)}</div><div class="verse-text">${esc(c.verses.map(v=>v.number+". "+v.text).join(" "))}</div></main>`;
}
function updateProgramWindow(){
 const w=state.programWindow;if(!w||w.closed){state.programWindow=null;return}
 try{
  const root=w.document.getElementById("liveOutput");if(!root)return;
  root.innerHTML=programMarkup(state.program);
  const video=root.querySelector("video");if(video&&state.program?.type==="video")attachVideo(video,state.program.url,msg=>{video.replaceWith(w.document.createTextNode(msg));notice("Program: "+msg,true)});
  const script=root.querySelector(".scripture");if(script)script.classList.toggle("left",state.alignment==="left");
  w.document.body.className="size-"+state.displaySize;
 }catch(e){console.warn("Program window update failed",e)}
}
function renderProgram(){
 renderCanvas("programCanvas",state.program);$("programContentLabel").textContent=state.program?label(state.program):"Nothing is live";
 updateProgramWindow();$("programStatus").textContent=state.program?"● PROGRAM LIVE":"● PROGRAM STANDBY";
}
function send(transition="cut"){
 if(!state.preview)return notice("There is nothing in Preview to send.",true);
 state.program=state.preview;renderProgram();
 if(transition==="fade")$("programCanvas").animate?.([{opacity:.15},{opacity:1}],{duration:480,easing:"ease-out"});
 notice(transition==="fade"?"Preview faded into Program.":"Preview sent to Program.");
}
$("cutButton").addEventListener("click",()=>send("cut"));$("projectButton").addEventListener("click",()=>send("cut"));$("fadeButton").addEventListener("click",()=>send("fade"));
$("switchButton").addEventListener("click",()=>{if(!state.preview&&!state.program)return notice("There is no content to switch.",true);const old=state.program;state.program=state.preview;setPreview(old);renderProgram();notice("Preview and Program have been switched.")});
$("clearPreviewButton").addEventListener("click",()=>{setPreview(null);notice("Preview cleared.")});
$("openProgramButton").addEventListener("click",()=>{
 if(state.programWindow&&!state.programWindow.closed){state.programWindow.focus();return notice("Program window is already open. Move it to your projector or second screen.")}
 const w=window.open("","jienxsVerseProgram","popup=yes,width=1100,height=700");if(!w)return notice("The browser blocked the Program window. Allow pop-ups and try again.",true);
 state.programWindow=w;
 w.document.write(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JIENXS VERSE — Program</title><style>*{box-sizing:border-box}html,body,#liveOutput{width:100%;height:100%;margin:0}body{background:#FBF8F2;color:#10213B;font-family:Georgia,serif;overflow:hidden}#liveOutput{display:grid;place-items:center}.placeholder{text-align:center;padding:5vw}.mark{margin:0 auto 20px;width:54px;height:54px;border:1px solid #C5A46A;border-radius:14px;display:grid;place-items:center;color:#172B4D}.placeholder h1{font-size:clamp(22px,3vw,42px);letter-spacing:.12em}.scripture{width:100%;height:100%;padding:7%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:4vh}.scripture.left{align-items:flex-start;text-align:left}.reference{font:700 clamp(14px,1.6vw,24px) Arial;color:#80683F;letter-spacing:.08em}.verse-text{max-width:100%;font-size:clamp(28px,4vw,68px);line-height:1.4;overflow-wrap:anywhere}.program-media{width:100%;height:100%;object-fit:contain;background:#101010}body.size-small .verse-text{font-size:clamp(18px,2.5vw,38px)}body.size-normal .verse-text{font-size:clamp(22px,3vw,48px)}body.size-extra-large .verse-text{font-size:clamp(34px,5vw,82px)}</style></head><body class="size-${state.displaySize}"><div id="liveOutput">${programMarkup(state.program)}</div></body></html>`);
 const v=w.document.querySelector("video");if(v&&state.program?.type==="video")attachVideo(v,state.program.url,msg=>{v.replaceWith(w.document.createTextNode(msg));notice("Program: "+msg,true)});
 w.addEventListener("beforeunload",()=>{if(state.programWindow===w)state.programWindow=null});
 notice("Program window opened. Move it to your projector or second screen, then use fullscreen there.");
});

function slotName(type,i){return `${type==="image"?"Image":"Video"} ${i+1}`}
function clearSlot(type,i){
 const item=state.media[type][i];if(!item)return;
 if(state.preview?.url===item.url)setPreview(null);if(state.program?.url===item.url){state.program=null;renderProgram()}
 URL.revokeObjectURL(item.url);state.media[type][i]=null;renderLibrary(type);notice(`${slotName(type,i)} cleared.`);
}
function previewSlot(type,i){const item=state.media[type][i];if(!item)return notice(`${slotName(type,i)} is empty. Add a file first.`,true);setPreview({type,url:item.url,label:slotName(type,i),slot:i+1});notice(`${slotName(type,i)} loaded into Preview.`)}
function projectSlot(type,i){const item=state.media[type][i];if(!item)return notice(`${slotName(type,i)} is empty. Add a file first.`,true);setPreview({type,url:item.url,label:slotName(type,i),slot:i+1});send("cut")}
function addFile(type,i,file){
 if(!file)return;
 if(type==="image"&&!file.type.startsWith("image/"))return notice("Please choose an image file.",true);
 if(type==="video"&&!file.type.startsWith("video/")&&!/\.(mp4|m4v|webm|mov|ogv|ogg)$/i.test(file.name))return notice("Please choose a video file.",true);
 const old=state.media[type][i];if(old)URL.revokeObjectURL(old.url);
 const url=URL.createObjectURL(file);state.media[type][i]={url,name:file.name,type:file.type,file};renderLibrary(type);
 notice(`${slotName(type,i)} added to your local library. It has not been placed in Preview or Program.`);
}
function renderLibrary(type){
 const host=$(type==="image"?"imageSlots":"videoSlots");host.replaceChildren();
 state.media[type].forEach((item,i)=>{
  const card=document.createElement("article");card.className="media-slot-card";
  const head=document.createElement("div");head.className="media-slot-heading";const title=document.createElement("strong");title.textContent=slotName(type,i);head.append(title);
  const picker=document.createElement("input");picker.type="file";picker.accept=type==="image"?"image/*":"video/*,.mp4,.m4v,.webm,.mov,.ogv";picker.className="media-slot-input";picker.setAttribute("aria-label","Choose "+slotName(type,i));picker.addEventListener("change",()=>addFile(type,i,picker.files?.[0]));
  const add=document.createElement("button");add.type="button";add.className="media-add-button";add.innerHTML='<span>＋</span><span>Add '+type+" "+(i+1)+"</span>";add.addEventListener("click",()=>picker.click());
  card.append(head);
  if(item){
   const thumb=document.createElement(type==="image"?"img":"video");thumb.className="media-slot-thumb";thumb.src=item.url;
   if(type==="image")thumb.alt=slotName(type,i);else{thumb.controls=true;thumb.preload="metadata";thumb.playsInline=true;thumb.muted=true;thumb.addEventListener("error",()=>{notice(videoErrorMessage(thumb),true)},{once:true})}
   const name=document.createElement("p");name.className="media-slot-filename";name.textContent=item.name;
   const actions=document.createElement("div");actions.className="media-slot-actions";
   for(const [txt,fn,cls] of [["Preview",()=>previewSlot(type,i),"action-button action-button-primary"],["Project",()=>projectSlot(type,i),"action-button action-button-primary"],["Clear",()=>clearSlot(type,i),"secondary-button"]]){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=txt;b.addEventListener("click",fn);actions.append(b)}
   card.append(thumb,name,actions,add,picker);
  }else{const empty=document.createElement("div");empty.className="media-slot-empty";empty.textContent=`Your ${slotName(type,i).toLowerCase()} will stay here after you add it.`;card.append(empty,add,picker)}
  host.append(card);
 });
}
renderLibrary("image");renderLibrary("video");

$("displayTextSize").addEventListener("change",e=>{state.displaySize=e.target.value;renderCanvas("previewCanvas",state.preview);renderProgram();notice("Presentation text size updated.")});
$("displayAlignment").addEventListener("change",e=>{state.alignment=e.target.value;renderCanvas("previewCanvas",state.preview);renderProgram();notice("Presentation alignment updated.")});

function numberFromSpeech(v){
 const nums={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
 const t=String(v).toLowerCase().replace(/-/g," ").trim();if(/^\d+$/.test(t))return Number(t);
 const parts=t.split(/\s+/);if(parts.some(p=>!(p in nums)&&p!=="and"))return null;
 let total=0;for(const p of parts)if(p!=="and")total+=nums[p];return total||null;
}
function normalizeNumbers(s){
 const ord={first:"1",second:"2",third:"3"};
 s=s.replace(/\b(first|second|third)\s+(?=john|samuel|kings|chronicles|corinthians|thessalonians|timothy|peter)\b/gi,m=>ord[m.trim().split(/\s/)[0].toLowerCase()]+" ");
 return s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](one|two|three|four|five|six|seven|eight|nine))?\b/gi,(m,a,b)=>String(numberFromSpeech(a)+(b?numberFromSpeech(b):0)));
}
function parseReference(command){
 let q=normalizeNumbers(command.toLowerCase().replace(/[.,!?]/g," ").replace(/\b(please|open|go to|show|display|read|take me to|jump to|skip to)\b/g," ").replace(/\s+/g," ").trim());
 const sorted=[...BOOKS].sort((a,b)=>b.length-a.length);
 for(const book of sorted){
  const aliases=book==="Psalms"?["psalms","psalm"]:[book.toLowerCase()];
  if(/^[123] /.test(book)){const ord={1:"first",2:"second",3:"third"};aliases.push(ord[book[0]]+" "+book.slice(2).toLowerCase())}
  const alias=aliases.find(a=>q.startsWith(a+" "));if(!alias)continue;
  let tail=q.slice(alias.length).trim().replace(/\bchapter\b/g," ").replace(/\bverse\b/g,":").replace(/\s*:\s*/g,":").replace(/\s+/g," ");
  const m=tail.match(/^(\d+)(?::(\d+)|\s+(\d+))?$/);if(!m)return null;
  const ch=+m[1],v=m[2]||m[3]?+(m[2]||m[3]):null;if(ch<1||(v!==null&&v<1))return null;
  return{book,chapter:ch,verse:v,reference:v?`${book} ${ch}:${v}`:`${book} ${ch}`};
 }
 return null;
}
async function handleVoice(raw){
 const cmd=raw.toLowerCase().replace(/[.,!?]/g," ").replace(/\s+/g," ").trim();if(!cmd)return;
 if(cmd.includes("stop voice control")||cmd==="stop listening"){stopVoice(true);return}
 if(cmd==="activate voice"||cmd==="start voice control"){notice("Voice is already listening. Use the panel button to activate it if stopped.");return}
 const jump=cmd.match(/^(?:(?:open|show|read|go to|skip to|jump to) )?verse (.+)$/);
 if(jump&&state.currentBook){const v=numberFromSpeech(normalizeNumbers(jump[1]));if(v>0){updateFields(state.currentBook,state.currentChapter,v);return loadReference(`${state.currentBook} ${state.currentChapter}:${v}`)}}
 if(/\b(next verse|go to next verse)\b/.test(cmd))return moveVerse(1);
 if(/\b(previous verse|go to previous verse)\b/.test(cmd))return moveVerse(-1);
 if(/\b(next chapter|go to next chapter)\b/.test(cmd))return state.currentBook?loadReference(`${state.currentBook} ${state.currentChapter+1}`,true):notice("Open a Bible passage first.",true);
 if(/\b(previous chapter|go to previous chapter)\b/.test(cmd))return state.currentBook&&state.currentChapter>1?loadReference(`${state.currentBook} ${state.currentChapter-1}`,true):notice("There is no previous chapter.",true);
 if(/\b(switch to kjv|king james)\b/.test(cmd)){$("translationSelect").value="KJV";return state.currentReference?loadReference(state.currentReference,state.currentVerse===null):notice("KJV selected. Choose a passage.")}
 if(/\b(switch to web|world english bible)\b/.test(cmd)){$("translationSelect").value="WEB";return state.currentReference?loadReference(state.currentReference,state.currentVerse===null):notice("WEB selected. Choose a passage.")}
 const nav=cmd.match(/^(?:(?:go to|open|show me|switch to) )?(home|bible|voice|images|videos|settings)$/);if(nav){activateTool(nav[1]);return}
 const size=cmd.match(/(?:make|set|change)(?: the)? (?:bible )?(?:verse )?text(?: size)?(?: to)? (small|medium|normal|large|extra large|extra-large)/);
 if(size){state.displaySize=size[1].replace(" ","-");if(state.displaySize==="medium")state.displaySize="normal";$("displayTextSize").value=state.displaySize;renderCanvas("previewCanvas",state.preview);renderProgram();return notice("Presentation text size updated.")}
 const align=cmd.match(/(?:change|set) (?:text )?alignment to (center|centre|left)/);if(align){state.alignment=align[1]==="left"?"left":"center";$("displayAlignment").value=state.alignment;renderCanvas("previewCanvas",state.preview);renderProgram();return notice("Text alignment updated.")}
 const media=cmd.match(/^(?:(preview|open|show|project|put) )?(image|video) (one|two|three|four|five|1|2|3|4|5)$/);
 if(media){const type=media[2],i=numberFromSpeech(media[3])-1;if(["project","put"].includes(media[1]))return projectSlot(type,i);activateTool(type==="image"?"images":"videos");return previewSlot(type,i)}
 const add=cmd.match(/^(add|upload) (?:an )?(image|video)(?: (one|two|three|four|five|1|2|3|4|5))?$/);
 if(add){const type=add[2],i=add[3]?numberFromSpeech(add[3])-1:state.media[type].findIndex(x=>!x);if(i<0||i>4)return notice(`All five ${type} slots are occupied. Clear a slot first.`,true);activateTool(type==="image"?"images":"videos");return notice(`Tap Add ${type} ${i+1} to choose the file. Browsers require a direct tap to open the file picker.`)}
 if(/\b(project|send live)\b/.test(cmd))return send("cut");if(/\bcut\b/.test(cmd))return send("cut");if(/\bfade\b/.test(cmd))return send("fade");
 if(/\bswitch\b/.test(cmd))return $("switchButton").click();
 const ref=parseReference(cmd);if(ref){updateFields(ref.book,ref.chapter,ref.verse||1);return loadReference(ref.reference,ref.verse===null)}
 notice(`Voice command not recognised: “${raw}”`,true);
}
const bookSelect=$("bookSelect");BOOKS.forEach(b=>{const o=document.createElement("option");o.value=b;o.textContent=b;bookSelect.append(o)});
renderCanvas("previewCanvas",null);renderProgram();status("Studio ready",false);
window.addEventListener("beforeunload",()=>{stopVoice(false);Object.values(state.media).flat().forEach(item=>{if(item?.url)URL.revokeObjectURL(item.url)});if(state.programWindow&&!state.programWindow.closed)state.programWindow.close()});
})();