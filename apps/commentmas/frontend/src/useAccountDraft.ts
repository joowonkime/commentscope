import {useCallback,useEffect,useRef,useState} from 'react';
import {accountKey,analysisKey,patchProfile,registerPendingSave} from './api';
import type {Stored} from './Reflect';

export function useAccountDraft(value:Stored,enabled:boolean,remote:Stored|undefined,cacheKey:string){
  const [owner]=useState(accountKey),[scope]=useState(analysisKey);
  const latest=useRef(value),acknowledged=useRef(JSON.stringify(remote??{current:''})),mounted=useRef(true);
  const inFlight=useRef<{hash:string;promise:Promise<void>}|null>(null);
  const [status,setStatus]=useState<'saved'|'saving'|'error'>('saved');
  latest.current=value;
  const flush=useCallback(async()=>{
    if(!enabled||owner!==accountKey())return;
    const draft=latest.current,hash=JSON.stringify(draft);
    if(hash===acknowledged.current)return;
    if(inFlight.current?.hash===hash)return inFlight.current.promise;
    if(mounted.current)setStatus('saving');
    const promise=patchProfile({reflection_draft:draft},scope,owner).then(()=>{
      acknowledged.current=hash;
      try{if(localStorage.getItem(cacheKey+':unsynced')===hash)localStorage.removeItem(cacheKey+':unsynced');}catch{}
      if(mounted.current)setStatus(JSON.stringify(latest.current)===hash?'saved':'saving');
    }).catch(error=>{if(mounted.current)setStatus('error');throw error;});
    inFlight.current={hash,promise};
    try{await promise;}finally{if(inFlight.current?.promise===promise)inFlight.current=null;}
  },[enabled,owner,scope,cacheKey]);
  useEffect(()=>{
    if(!enabled)return;
    const hash=JSON.stringify(value);
    if(hash!==acknowledged.current){
      setStatus('saving');
      try{localStorage.setItem(cacheKey+':unsynced',hash);}catch{}
    }
    const timer=window.setTimeout(()=>void flush().catch(()=>{}),700);
    return()=>clearTimeout(timer);
  },[value,enabled,flush,cacheKey]);
  useEffect(()=>{
    mounted.current=true;
    if(!enabled)return()=>{mounted.current=false;};
    const unregister=registerPendingSave(flush);
    return()=>{mounted.current=false;unregister();void flush().catch(()=>{});};
  },[enabled,flush]);
  return {status,retry:()=>void flush().catch(()=>{})};
}
