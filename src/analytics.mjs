// Anonymous, best-effort web analytics. Never load a tracker in the offline edition.
export function installAnalytics(config, campus, w=window, d=document) {
  if (w.location.protocol !== 'https:' || w.location.hostname !== 'maxjayl.github.io' || !w.location.pathname.startsWith('/xiangzhong/') || w.navigator.doNotTrack === '1' || w.navigator.globalPrivacyControl === true) return;
  let terminal=false, ready=!campus, loaded=false, disabled=false;
  let events=[[]];
  if(campus) events.push(['campus_load_start']);
  const transmit=args=>{try { Promise.resolve(w.umami.track(...args)).catch(()=>{}); } catch {}};
  const record=(...args)=>{if(disabled)return; if(loaded)transmit(args); else events.push(args);};
  const finish=name=>{if(terminal)return; terminal=true; ready=name==='campus_load_ready'; record(name,{duration_ms:Math.round(w.performance.now())});};
  if(campus){
    w.xzTelemetry={ready:()=>finish('campus_load_ready'),fail:()=>finish('campus_load_failed')};
    w.addEventListener('error',event=>{try {const src=event.filename||event.target?.src; if(src&&new URL(src,w.location.href).pathname==='/xiangzhong/player.js')w.xzTelemetry.fail();}catch{}},true);
  }
  w.xzBeforeTelemetry=(type,payload)=>{if(payload.referrer){try{payload.referrer=new URL(payload.referrer).origin;}catch{payload.referrer='';}}return payload;};
  try {
    const tracker=d.createElement('script'); tracker.async=true; tracker.fetchPriority='low'; tracker.referrerPolicy='no-referrer'; if(config.integrity)tracker.integrity=config.integrity;
    for(const [k,v] of Object.entries({'data-website-id':config.websiteId,'data-host-url':config.hostUrl,'data-domains':'maxjayl.github.io','data-auto-track':'false','data-exclude-search':'true','data-exclude-hash':'true','data-do-not-track':'true','data-before-send':'xzBeforeTelemetry'}))tracker.setAttribute(k,v);
    tracker.onload=()=>{if(typeof w.umami?.track!=='function'){disabled=true;events=[];return;}loaded=true;const pending=events;events=[];pending.forEach(transmit);
      // Approximate active visitors while the page is visible, without identifying a visitor.
      w.setInterval(()=>{if(ready && d.visibilityState==='visible')record('site_active');}, 4*60*1000);
    };
    tracker.onerror=()=>{disabled=true;events=[];};tracker.src=config.src;d.head.appendChild(tracker);
  } catch {disabled=true;events=[];}
}
