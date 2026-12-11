import {useSyncExternalStore} from 'react';
import korean from './locales/ko.json';

export type Language='en'|'ko';
const translations:Record<string,string>=korean;
const listeners=new Set<()=>void>();
const preference='review:language';
function initialLanguage():Language{
  const requested=new URLSearchParams(location.search).get('lang');
  try{
    if(requested==='en'||requested==='ko'){localStorage.setItem(preference,requested);return requested;}
    return localStorage.getItem(preference)==='ko'?'ko':'en';
  }catch{return requested==='ko'?'ko':'en';}
}
let language=initialLanguage();
document.documentElement.lang=language;
export const getLanguage=()=>language;
export const locale=()=>language==='ko'?'ko-KR':'en-US';
export function setLanguage(next:Language){
  if(next===language)return;
  language=next;document.documentElement.lang=next;
  try{localStorage.setItem(preference,next);}catch{/* The switch still works for this visit. */}
  const url=new URL(location.href);
  if(url.searchParams.has('lang')){url.searchParams.set('lang',next);history.replaceState(null,'',url);}
  listeners.forEach(listener=>listener());
}
window.addEventListener('storage',event=>{
  if(event.key===preference&&(event.newValue==='en'||event.newValue==='ko'))setLanguage(event.newValue);
});
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export const useLanguage=()=>useSyncExternalStore(subscribe,getLanguage);
export function t(english:string,values:Record<string,string|number>={}){
  const text=language==='ko'?(translations[english]??english):english;
  return text.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match));
}
