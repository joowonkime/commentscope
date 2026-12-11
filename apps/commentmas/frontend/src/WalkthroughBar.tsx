import {t} from './i18n';
import {useLayoutEffect,useRef} from 'react';
import type {Stage} from './types';

const HELP:Record<Stage,string>={
  start:'Read the opinion that started this recorded journey.',
  explore:'See the five perspectives and compare them with the initial view.',
  converse:'Read the recorded 1:1 and group conversations. Open Evidence to see the original comments.',
  reflect:'Read the completed reflection and follow its links back to the conversations.',
};

export default function WalkthroughBar({stage,onStage,onTry}:{stage:Stage;onStage:(stage:Stage)=>void;onTry:()=>void}){
  const ref=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const banner=ref.current,workspace=banner?.closest<HTMLElement>('.walkthrough-mode');
    if(!banner||!workspace)return;
    const measure=()=>workspace.style.setProperty('--walkthrough-height',`${banner.getBoundingClientRect().height}px`);
    measure();const observer=new ResizeObserver(measure);observer.observe(banner);
    return()=>observer.disconnect();
  },[]);
  return <aside ref={ref} className="walkthrough-banner" aria-label={t("Completed example walkthrough")}>
    <div className="walkthrough-heading"><div><span className="walkthrough-label">{t("COMPLETED EXAMPLE")} <small>{t("Fictional opinions · Real comment evidence")}</small></span><p>{t(HELP[stage])}</p></div><div className="walkthrough-actions">{stage!=='start'&&<button className="text-button" onClick={()=>onStage('start')}>{t('Read initial view')}</button>}<button className="secondary" onClick={onTry}>{t("Write your own view")}</button></div></div>
  </aside>;
}
