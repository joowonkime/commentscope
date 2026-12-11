import {setLanguage,t,useLanguage,type Language} from './i18n';

export default function LanguageSwitcher(){
  const language=useLanguage();
  return <select className="language-switcher" aria-label={t('Language')} value={language} onChange={event=>setLanguage(event.target.value as Language)}>
    <option value="en" lang="en">English</option><option value="ko" lang="ko">한국어</option>
  </select>;
}
