(() => {
'use strict';
const $ = id => document.getElementById(id);
const ids = ['scene','brand','gameLabel','tickerLabel','tickerMessage','cameraLabel','camera','chat','ticker','status','cameraWidth','cameraHeight','chatWidth','effect','effectIntensity','effectOpacity','effectSpeed','ssnSession','ssnPassword','youtubeWorkerUrl','youtubeAdminToken','youtubeViewerToken','youtubeStats','subscriberAlerts','likeAlerts','japaneseVoice','youtubeAlertSeconds','subscriberThanks','likeThanks','subscriberSpeech','likeSpeech','voicePitch','voiceRate'];
const defaults = {scene:'gaming',brand:'GHIEL',gameLabel:'THE MAIN ATTRACTION',cameraLabel:'LIVE FROM SAPPHIRE 1',camera:true,chat:true,ticker:true,status:true,cameraWidth:330,cameraHeight:270,chatWidth:300,effect:'none',effectIntensity:65,effectOpacity:70,effectSpeed:100,ssnSession:'',ssnPassword:'',youtubeWorkerUrl:'https://victorian-gothic-youtube.victorian-gothic.workers.dev',youtubeAdminToken:'',youtubeViewerToken:'',youtubeStats:true,subscriberAlerts:true,likeAlerts:true,japaneseVoice:true,youtubeAlertSeconds:8,subscriberThanks:'チャンネル登録ありがとうございます！また会いに来てくださいね…♡',likeThanks:'いいねをありがとうございます。もっと楽しんでいってくださいね…♡',subscriberSpeech:'{name}さん、新しい仲間が増えましたね。チャンネル登録ありがとうございます。また会いに来てくださいね。',likeSpeech:'いいね、ありがとうございます。もっと楽しんでいってくださいね。',voicePitch:1.12,voiceRate:.9};
function read(){const data={};ids.forEach(id=>{const el=$(id);data[id]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;});return data;}
function apply(data){ids.forEach(id=>{const el=$(id);if(!(id in data))return;if(el.type==='checkbox')el.checked=!!data[id];else el.value=data[id];});}
function paramsFor(d){const p=new URLSearchParams();p.set('scene',d.scene);p.set('brand',d.brand);p.set('gameLabel',d.gameLabel);p.set('tickerLabel',d.tickerLabel);if(d.tickerMessage.trim())p.set('ticker',d.tickerMessage.trim().slice(0,1000));p.set('cameraLabel',d.cameraLabel);p.set('cameraWidth',d.cameraWidth);p.set('cameraHeight',d.cameraHeight);p.set('chatWidth',d.chatWidth);if(!d.status)p.set('status','off');if(!d.camera)p.set('camera','off');if(!d.chat)p.set('chat','off');if(!d.ticker)p.set('ticker','off');p.set('effect',d.effect);p.set('effectIntensity',d.effectIntensity);p.set('effectOpacity',d.effectOpacity);p.set('effectSpeed',d.effectSpeed);if(d.youtubeWorkerUrl.trim() && d.youtubeViewerToken.trim()){p.set('youtubeApiBase',d.youtubeWorkerUrl.trim().replace(/\/$/,''));p.set('youtubeViewerToken',d.youtubeViewerToken.trim());}if(d.ssnSession.trim())p.set('ssnSession',d.ssnSession.trim());if(d.ssnPassword)p.set('ssnPassword',d.ssnPassword);if(!d.youtubeStats)p.set('youtubeStats','off');if(!d.subscriberAlerts)p.set('subscriberAlerts','off');if(!d.likeAlerts)p.set('likeAlerts','off');if(!d.japaneseVoice)p.set('japaneseVoice','off');p.set('youtubeAlertSeconds',d.youtubeAlertSeconds);p.set('subscriberThanks',d.subscriberThanks);p.set('likeThanks',d.likeThanks);p.set('subscriberSpeech',d.subscriberSpeech);p.set('likeSpeech',d.likeSpeech);p.set('voicePitch',d.voicePitch);p.set('voiceRate',d.voiceRate);return p;}
function overlayUrl(d){const u=new URL(d.scene==='broadcast'?'broadcast.html':'index.html',location.href);u.search=paramsFor(d).toString();return u.href;}
function fitPreview(){const viewport=$('previewViewport');const frame=$('previewFrame');if(!viewport||!frame)return;const scale=Math.min(1,viewport.clientWidth/1920);frame.style.width='1920px';frame.style.height='1080px';frame.style.transform='none';frame.style.zoom=String(scale);viewport.style.height=`${1080*scale}px`;}
$('previewFrame').addEventListener('load',fitPreview);
function update(){const d=read();$('intensityOut').textContent=d.effectIntensity;$('opacityOut').textContent=d.effectOpacity;$('speedOut').textContent=d.effectSpeed;const url=overlayUrl(d);$('generatedUrl').textContent=url;$('previewFrame').src=url;fitPreview();return url;}
function setSaveStatus(message){['saveStatus','saveStatusTop'].forEach(id=>{const el=$(id);if(el)el.textContent=message;});}
function save(){try{const saved=read();saved.ssnPassword='';saved.youtubeAdminToken='';localStorage.setItem('victorianGothicControlPanel',JSON.stringify(saved));setSaveStatus('✓ Settings saved in this browser. Session passwords and the private Worker admin token are not saved.');}catch(_){setSaveStatus('Could not save settings in this browser. Check browser storage permissions.');}}
function restore(){try{const data=JSON.parse(localStorage.getItem('victorianGothicControlPanel')||'null');const migrated={...(data||{})};if(!('chat' in migrated)){migrated.chat=migrated.youtube!==false||migrated.facebook!==false;}delete migrated.youtube;delete migrated.facebook;apply({...defaults,...migrated});}catch(_){apply(defaults);}}
ids.forEach(id=>$(id).addEventListener('input',update));$('save').addEventListener('click',save);$('saveTop').addEventListener('click',save);
$('copy').addEventListener('click',async()=>{const url=update();try{await navigator.clipboard.writeText(url);setSaveStatus('OBS Browser Source URL copied.');}catch(_){setSaveStatus('Copy unavailable. Select and copy the URL shown above.');}});
$('testSubscriber').addEventListener('click',()=>{const w=$('previewFrame').contentWindow;if(w)w.postMessage({victorianGothicTestAlert:'subscriber'},'*');});
$('testLike').addEventListener('click',()=>{const w=$('previewFrame').contentWindow;if(w)w.postMessage({victorianGothicTestAlert:'like'},'*');});
$('reset').addEventListener('click',()=>{apply(defaults);update();save();});

async function youtubeApiRequest(path,method='GET'){
 const d=read();const base=(d.youtubeWorkerUrl||'').trim().replace(/\/$/,'');const token=(d.youtubeAdminToken||'').trim();
 if(!base||!token)throw new Error('Enter the Worker URL and private ADMIN_TOKEN first.');
 const response=await fetch(base+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||('Worker request failed ('+response.status+')'));
 return data;
}
$('youtubeConnect').addEventListener('click',async()=>{
 const status=$('youtubeApiStatus');
 const credentials=read();
 if(!(credentials.youtubeWorkerUrl||'').trim()){status.textContent='Enter the Cloudflare Worker URL first.';return;}
 if(!(credentials.youtubeAdminToken||'').trim()){status.textContent='Admin Token is required. Enter the private ADMIN_TOKEN from Cloudflare Worker Secrets, then click Connect YouTube again.';return;}
 status.textContent='Requesting secure Google authorization…';
 const authWindow=window.open('about:blank','_blank');
 try{const data=await youtubeApiRequest('/oauth/start','POST');if(!data.authorizationUrl)throw new Error('Worker did not return a Google authorization URL.');if(authWindow)authWindow.location.href=data.authorizationUrl;else throw new Error('The browser blocked the Google sign-in window. Allow pop-ups for this Control Panel and try again.');status.textContent='Google authorization opened in a new tab. Complete consent, then click Check Connection.';}
 catch(error){if(authWindow)authWindow.close();status.textContent=error.message;}
});
$('youtubeCheck').addEventListener('click',async()=>{
 const status=$('youtubeApiStatus');status.textContent='Checking YouTube connection…';
 try{const data=await youtubeApiRequest('/api/status');status.textContent=data.connected?'YouTube account connected. Waiting for an active livestream.':'Worker reachable, but YouTube is not connected yet.';}
 catch(error){status.textContent=error.message;}
});
$('youtubeDisconnect').addEventListener('click',async()=>{
 const status=$('youtubeApiStatus');status.textContent='Disconnecting YouTube…';
 try{await youtubeApiRequest('/api/disconnect','POST');status.textContent='YouTube authorization disconnected from the Worker.';}
 catch(error){status.textContent=error.message;}
});
restore();update();window.addEventListener('resize',fitPreview);if('ResizeObserver' in window){new ResizeObserver(fitPreview).observe($('previewViewport'));}
})();