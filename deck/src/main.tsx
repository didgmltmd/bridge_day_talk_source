import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles.css';
import { Audience } from './deck/Audience';
import { DeckProvider } from './deck/DeckContext';
import { Presenter } from './deck/Presenter';
import { SLIDES } from './slides';

const presenter = new URLSearchParams(window.location.search).has('presenter');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <DeckProvider slides={SLIDES}>{presenter ? <Presenter /> : <Audience />}</DeckProvider>
    </MotionConfig>
  </StrictMode>,
);
