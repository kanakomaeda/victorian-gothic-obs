(() => {
'use strict';
const $ = id => document.getElementById(id);
const ids = ['scene','brand','gameLabel','tickerLabel','tickerMessage','cameraLabel','camera','ticker','status','cameraWidth','cameraHeight','effect','effectIntensity','effectOpacity','effectSpeed'];
const defaults = {scene:'gaming',brand:'GHIEL',gameLabel:'THE MAIN ATTRACTION',tickerLabel:'THE GOTHIC GAZETTE',tickerMessage:'',cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100};
function read(){const data={};ids.forEach(id=>{const el=$(id);data[id]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;});return data;}
function apply(data){ids.forEach(id=>{const el=$(id);if(!(id in data))return;if(el.type==='checkbox')el.checked=!!data[id];else el.value=data[id];});}
function paramsFor(d){const p=new URLSearchParams();p.set('scene',d.scene);p.set('brand',d.brand);p.set('gameLabel',d.gameLabel);p.set('tickerLabel',d.tickerLabel);if(d.tickerMessage.trim())p.set('ticker',d.tickerMessage.trim().slice(0,1000));p.set('cameraLabel',d.cameraLabel);p.set('cameraWidth',d.cameraWidth);p.set('cameraHeight',d.cameraHeight);if(!d.status)p.set('status','off');if(!d.camera)p.set('camera','off');if(!d.ticker)p.set('ticker','off');p.set('effect',d.effect);p.set('effectIntensity',d.effectIntensity);p.set('effectOpacity',d.effectOpacity);p.set('effectSpeed',d.effectSpeed);return p;}
function overlayUrl(d){const u=new URL(d.scene==='broadcast'?'broadcast.html':'index.html',location.href);u.search=paramsFor(d).toString();return u.href;}
function fitPreview(){const viewport=$('previewViewport'),frame=$('previewFrame');if(!viewport||!frame)return;const scale=Math.min(1,viewport.clientWidth/1920);frame.style.width='1920px';frame.style.height='1080px';frame.style.transform='none';frame.style.zoom=String(scale);viewport.style.height=`${1080*scale}px`;}
$('previewFrame').addEventListener('load',fitPreview);
function update(){const d=read();$('intensityOut').textContent=d.effectIntensity;$('opacityOut').textContent=d.effectOpacity;$('speedOut').textContent=d.effectSpeed;const url=overlayUrl(d);$('generatedUrl').textContent=url;$('previewFrame').src=url;fitPreview();return url;}
function setSaveStatus(message){['saveStatus','saveStatusTop'].forEach(id=>{const el=$(id);if(el)el.textContent=message;});}
function save(){try{localStorage.setItem('victorianGothicControlPanel',JSON.stringify(read()));setSaveStatus('✓ Settings saved in this browser.');}catch(_){setSaveStatus('Could not save settings in this browser. Check browser storage permissions.');}}
function restore(){try{const data=JSON.parse(localStorage.getItem('victorianGothicControlPanel')||'null');apply({...defaults,...(data||{})});}catch(_){apply(defaults);}}
ids.forEach(id=>$(id).addEventListener('input',update));$('save').addEventListener('click',save);$('saveTop').addEventListener('click',save);
$('copy').addEventListener('click',async()=>{const url=update();try{await navigator.clipboard.writeText(url);setSaveStatus('OBS Browser Source URL copied.');}catch(_){setSaveStatus('Copy unavailable. Select and copy the URL shown above.');}});
$('reset').addEventListener('click',()=>{apply(defaults);update();save();});
restore();update();window.addEventListener('resize',fitPreview);if('ResizeObserver' in window)new ResizeObserver(fitPreview).observe($('previewViewport'));
})();