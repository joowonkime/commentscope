import React from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/geologica/700.css';
// Hangul: Pretendard, loaded per Unicode range so only the characters on screen are fetched.
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import Session from './Session';
import ErrorBoundary from './ErrorBoundary';
import './styles.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><Session/></ErrorBoundary></React.StrictMode>);
