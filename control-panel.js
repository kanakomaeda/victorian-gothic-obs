(() => {
'use strict';
const $ = id => document.getElementById(id);
const ids = ['scene','brand','gameLabel','tickerLabel','tickerMessage','cameraLabel','camera','ticker','status','cameraWidth','cameraHeight','effect','effectIntensity','effectOpacity','effectSpeed','youtubeWorkerUrl','youtubeAdminToken','youtubeViewerToken','japaneseVoice','youtubeAlertSeconds','subscriberThanks','likeThanks','subscriberSpeech','likeSpeech','voicePitch','voiceRate'];
const defaults = {scene:'gaming',brand:'GHIEL',gameLabel:'THE MAIN ATTRACTION',cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100,youtubeWorkerUrl:'https://victorian-gothic-youtube.victorian-gothic.workers.dev',youtubeAdminToken:'',youtubeViewerToken:'',japaneseVoice:true,youtubeAlertSeconds:8,subscriberThanks:'チャンネル登録ありがとうございます！また会いに来てくださいね…♡',likeThanks:'いいねをありがとうございます。もっと楽しんでいってくださいね…♡',subscriberSpeech:'{name}さん、新しい仲間が増えましたね。チャンネル登録ありがとうございます。また会いに来てくださいね。',likeSpeech:'いいね、ありがとうございます。もっと楽しんでいってくださいね。',voicePitch:1.12,voiceRate:.9};
function read(){const data={};ids.forEach(id=>{const el=$(id);data[id]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;});return data;}
function apply(data){ids.forEach(id=>{const el=$(id);if(!(id in data))return;if(el.type==='checkbox')el.checked=!!data[id];else el.value=data[id];});}
function paramsFor(d){const p=new URLSearchParams();p.set('scene',d.scene);p.set('brand',d.brand);p.set('gameLabel',d.gameLabel);p.set('tickerLabel',d.tickerLabel);if(d.tickerMessage.trim())p.set('ticker',d.tickerMessage.trim().slice(0,1000));p.set('cameraLabel',d.cameraLabel);p.set('cameraWidth',d.cameraWidth);p.set('cameraHeight',d.cameraHeight);if(!d.status)p.set('status','off');if(!d.camera)p.set('camera','off');if(!d.ticker)p.set('ticker','off');p.set('effect',d.effect);p.set('effectIntensity',d.effectIntensity);p.set('effectOpacity',d.effectOpacity);p.set('effectSpeed',d.effectSpeed);if(d.youtubeWorkerUrl.trim() && d.youtubeViewerToken.trim()){p.set('youtubeApiBase',d.youtubeWorkerUrl.trim().replace(/\\/$/,''));p.set('youtubeViewerToken',d.youtubeViewerToken.trim());}if(!d.japaneseVoice)p.set('japaneseVoice','off');p.set('youtubeAlertSeconds',d.youtubeAlertSeconds);p.set('subscriberThanks',d.subscriberThanks);p.set('likeThanks',d.likeThanks);p.set('subscriberSpeech',d.subscriberSpeech);p.set('likeSpeech',d.likeSpeech);p.set('voicePitch',d.voicePitch);p.set('voiceRate',d.voiceRate);return p;}
function overlayUrl(d,preview=false){const u=new URL(d.scene==='broadcast'?'broadcast.html':'index.html',location.href);const p=paramsFor(d);if(preview)p.set('audioBridge','off');u.search=p.toString();return u.href;}
function fitPreview(){const viewport=$('previewViewport');const frame=$('previewFrame');if(!viewport||!frame)return;const scale=Math.min(1,viewport.clientWidth/1920);frame.style.width='1920px';frame.style.height='1080px';frame.style.transform='none';frame.style.zoom=String(scale);viewport.style.height=`${1080*scale}px`;}
$('previewFrame').addEventListener('load',fitPreview);
function update(){const d=read();$('intensityOut').textContent=d.effectIntensity;$('opacityOut').textContent=d.effectOpacity;$('speedOut').textContent=d.effectSpeed;const url=overlayUrl(d);$('generatedUrl').textContent=url;$('previewFrame').src=overlayUrl(d,true);fitPreview();return url;}
function setSaveStatus(message){['saveStatus','saveStatusTop'].forEach(id=>{const el=$(id);if(el)el.textContent=message;});}
function save(){try{const saved=read();saved.youtubeAdminToken='';localStorage.setItem('victorianGothicControlPanel',JSON.stringify(saved));setSaveStatus('✓ Settings saved in this browser. The private Worker admin token is not saved.');}catch(_){setSaveStatus('Could not save settings in this browser. Check browser storage permissions.');}}
function restore(){try{const data=JSON.parse(localStorage.getItem('victorianGothicControlPanel')||'null');apply({...defaults,...(data||{})});}catch(_){apply(defaults);}}
ids.forEach(id=>$(id).addEventListener('input',update));$('save').addEventListener('click',save);$('saveTop').addEventListener('click',save);
$('copy').addEventListener('click',async()=>{const url=update();try{await navigator.clipboard.writeText(url);setSaveStatus('OBS Browser Source URL copied.');}catch(_){setSaveStatus('Copy unavailable. Select and copy the URL shown above.');}});
 $('testSubscriber').addEventListener('click',()=>sendTestAlert('subscriber'));
 $('testLike').addEventListener('click',()=>sendTestAlert('like'));

async function sendTestAlert(kind){
 const d=read();
 const base=(d.youtubeWorkerUrl||'').trim().replace(/\\/$/,'');
 const token=(d.youtubeAdminToken||'').trim();
 if(!base||!token){
  const preview=$('previewFrame').contentWindow;
  if(preview)preview.postMessage({victorianGothicTestAlert:kind},'*');
  setSaveStatus('Preview-only test. Enter the Worker Admin Token and update the OBS Browser Source URL to test audio in OBS.');
  return;
 }
 setSaveStatus('Sending test alert to the OBS overlay…');
 try{
  const response=await fetch(base+'/api/test-alert',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({kind})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||('Worker request failed ('+response.status+')'));
  setSaveStatus('Test alert sent to '+data.connectedClients+' connected overlay. Check the OBS Audio Mixer.');
 }catch(error){setSaveStatus('OBS audio bridge test failed: '+error.message);}
}
$('reset').addEventListener('click',()=>{apply(defaults);update();save();});

restore();update();window.addEventListener('resize',fitPreview);if('ResizeObserver' in window){new ResizeObserver(fitPreview).observe($('previewViewport'));}
})();