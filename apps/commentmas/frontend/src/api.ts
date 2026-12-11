import {getLanguage,t} from './i18n';
import type {User} from 'firebase/auth';
let account:User|null=null;
export const accountKey=()=>account?.uid||'local';
export const accountStorageKey=(field:string)=>accountKey()==='local'?`review:${field}`:`review:${accountKey()}:${field}`;
let analysis='example';
export const analysisKey=()=>analysis;
export function setAnalysis(id:string){if(id!==analysis)tasks.clear();analysis=id;}
export function setAccount(user:User|null){if(user?.uid!==account?.uid){tasks.clear();analysis='example';}account=user;}
import type {Job} from './types';
export async function request<T>(path:string,body?:unknown,method=body?'POST':'GET',signal?:AbortSignal,scope=analysis):Promise<T>{
  const uid=accountKey(),language=getLanguage();
  const token=account?await account.getIdToken():null;
  if(uid!==accountKey())throw new DOMException('Account changed','AbortError');
  const headers:Record<string,string>={'X-Analysis-ID':scope,'X-UI-Language':language};
  if(body)headers['Content-Type']='application/json';
  if(token)headers.Authorization=`Bearer ${token}`;
  const response=await fetch(`/api${path}`,{method,headers,body:body?JSON.stringify(body):undefined,signal});
  if(uid!==accountKey()||(path!=='/profile'&&!path.startsWith('/analyses')&&scope!==analysis))throw new DOMException('Workspace changed','AbortError');
  const data=await response.json();
  if(!response.ok)throw new Error(t(data.error||'The request could not be completed.'));
  return data;
}
export async function waitJob<T>(job:Job<T>,signal?:AbortSignal,scope=analysis):Promise<T>{
  let current=job;
  const owner=accountKey();
  while(current.status==='running'){
    await new Promise<void>((resolve,reject)=>{const timer=window.setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},700);const abort=()=>{window.clearTimeout(timer);reject(new DOMException('Aborted','AbortError'));};signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();});
    if(owner!==accountKey())throw new DOMException('Account changed','AbortError');
    current=await request<Job<T>>(`/jobs/${job.job_id}`,undefined,'GET',signal,scope);
  }
  if(current.status==='failed')throw new Error(t(current.error||'The request failed. Please retry.'));
  return current.result as T;
}
const profileWrites=new Map<string,Promise<unknown>>();
const unsavedProfiles=new Map<string,{body:Record<string,unknown>;scope:string;owner:string}>();
const pendingSaves=new Set<()=>Promise<unknown>>();
export function patchProfile(body:Record<string,unknown>,scope=analysis,owner=accountKey()){
  const key=`${owner}:${scope}`;
  unsavedProfiles.set(key,{body:{...unsavedProfiles.get(key)?.body,...body},scope,owner});
  const next=(profileWrites.get(key)??Promise.resolve()).catch(()=>{}).then(()=>{
    if(owner!==accountKey())throw new DOMException('Account changed','AbortError');
    const pending=unsavedProfiles.get(key);if(!pending)return;
    const sent=pending.body;
    return request('/profile',sent,'PATCH',undefined,scope).then(result=>{
      const remaining={...unsavedProfiles.get(key)?.body};
      for(const field of Object.keys(sent))if(JSON.stringify(remaining[field])===JSON.stringify(sent[field]))delete remaining[field];
      if(Object.keys(remaining).length)unsavedProfiles.set(key,{body:remaining,scope,owner});else unsavedProfiles.delete(key);
      return result;
    });
  });
  profileWrites.set(key,next);return next;
}
export function registerPendingSave(save:()=>Promise<unknown>){pendingSaves.add(save);return()=>{pendingSaves.delete(save);};}
export async function flushPendingSaves(){
  await Promise.all([...pendingSaves].map(save=>save()));
  const owner=accountKey();
  await Promise.all([...profileWrites].filter(([key])=>key.startsWith(owner+':')).map(async([key,promise])=>{
    try{await promise;}catch(error){const pending=unsavedProfiles.get(key);if(!pending)throw error;await patchProfile({},pending.scope,owner);}
  }));
}
const tasks=new Map<string,Promise<unknown>>();
export async function task<T>(path:string,body:Record<string,unknown>,signal?:AbortSignal):Promise<T>{
  const scope=analysis;
  const key=accountKey()+scope+getLanguage()+path+JSON.stringify(body);
  if(!tasks.has(key)){
    const promise=request<Job<T>>(path,{...body,request_id:crypto.randomUUID()},'POST',undefined,scope).then(job=>waitJob(job,undefined,scope));
    tasks.set(key,promise);
    promise.catch(()=>tasks.delete(key));
  }
  const pending=tasks.get(key) as Promise<T>;
  if(!signal)return pending;
  return new Promise<T>((resolve,reject)=>{
    const abort=()=>reject(new DOMException('Aborted','AbortError'));
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted)abort();
    pending.then(value=>{signal.removeEventListener('abort',abort);if(!signal.aborted)resolve(value);},error=>{signal.removeEventListener('abort',abort);reject(error);});
  });
}
