import type { components } from './openapi.generated';

type PublicEvent = components['schemas']['PublicEvent'];
const pages:Record<string,PublicEvent['page']> = {
  '/':'home','/work':'work','/stack':'stack','/notes':'notes','/about':'about','/lab':'lab',
  '/lab#life':'game_of_life','/lab#ellipses':'ellipses','/lab#happy-prime':'happy_prime',
  '/work/platform':'data_platform','/work/reference-cleaner':'bibliometrix_reference_cleaner',
  '/work/landscape-intelligence':'landscape_img','/work/wnba-elite-impact':'wnba_success',
};

export function tracking():components['schemas']['EventContext'] | undefined {
  if (!document.querySelector('meta[name="databuilds-events"][content="enabled"]')) return;
  try {
    const now=Date.now();
    const key='databuilds-session';
    const prior=sessionStorage.getItem(key);
    const last=Number(sessionStorage.getItem(key+'-at'));
    const session_id=prior && now-last<1800000 ? prior : crypto.randomUUID();
    const visitor_id=localStorage.getItem('databuilds-visitor') || crypto.randomUUID();
    sessionStorage.setItem(key,session_id);
    sessionStorage.setItem(key+'-at',String(now));
    localStorage.setItem('databuilds-visitor',visitor_id);
    return {session_id,visitor_id,action_id:crypto.randomUUID()};
  } catch { return; }
}

function emit(page:PublicEvent['page'],event:PublicEvent['event']){
  const context=tracking();
  if(!context)return;
  const data:PublicEvent={...context,page,event};
  void fetch('/api/v1/events',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).catch(()=>{});
}

export function submission(page:'game_of_life'|'happy_prime'|'ellipses'|'landscape_img'|'bibliometrix_reference_cleaner'){
  emit(page,'submission');
}

let lastPage:string|undefined;
export function view(path:string){
  const page=pages[path+window.location.hash] ?? pages[path];
  if(page && page!==lastPage)emit(page,'page_view');
  lastPage=page;
}
