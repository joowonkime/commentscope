import {useEffect,useState} from 'react';
import {accountStorageKey,request} from './api';
import {t,useLanguage} from './i18n';
import AccountMenu from './AccountMenu';
import LanguageSwitcher from './LanguageSwitcher';
import PersonalLibrary from './PersonalLibrary';
import {Spinner} from './components';
import type {AnalysisList,HistoryDestination} from './types';

export default function MyPage({onHome,onOpen}:{onHome:()=>void;onOpen:(id:string,target?:HistoryDestination)=>void}){
  const language=useLanguage();
  const [data,setData]=useState<AnalysisList|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();setError('');
    request<AnalysisList>('/analyses',undefined,'GET',controller.signal).then(setData).catch(error=>{if(error.name!=='AbortError')setError(error.message);});
    return()=>controller.abort();
  },[language,attempt]);
  function monitor(id:string){localStorage.setItem(accountStorageKey('analysis-job'),id);onHome();}
  return <div className="video-library my-page">
    <header className="library-header"><a href="#" aria-label={t('Re.View home')} className="library-brand" onClick={event=>{event.preventDefault();onHome();}}><img src="/assets/logo.png" width="107" height="48" alt="Re.View"/></a><span>{t('Explore. Converse. Reflect.')}</span><LanguageSwitcher/><AccountMenu/></header>
    <main className="library-main"><button className="inline-link my-page-back" onClick={onHome}>← {t('Back to home')}</button>
      {error?<div className="inline-error" role="alert"><p>{error}</p><button className="secondary" onClick={()=>setAttempt(value=>value+1)}>{t('Try again')}</button></div>:data?<PersonalLibrary onRefresh={()=>setAttempt(value=>value+1)} analyses={data.analyses} onOpen={onOpen} onMonitor={monitor}/>:<Spinner label={t('Loading your records…')}/>}
    </main>
  </div>;
}
