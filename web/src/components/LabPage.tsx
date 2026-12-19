import { useEffect, useState } from 'react';
import { Life } from './LabExperiments';
import { Ellipses } from './LabEllipses';
import { HappyPrime } from './LabHappyPrime';
import { experiments, labIntro } from '../content/projects';

export function Lab() {
  const [active, setActive] = useState('life');
  useEffect(() => {
    function select() {
      const hash = window.location.hash;
      if (!hash) setActive('life');
      else if (experiments.some(item => item.href === '/lab' + hash)) setActive(hash.slice(1));
    }
    select();
    window.addEventListener('hashchange', select);
    return () => window.removeEventListener('hashchange', select);
  }, []);
  return <>
    <div className="page-intro">
      <h1>Just for fun.</h1>
      <p className="intro">{labIntro}</p>
    </div>
    <nav className="lab-switch" aria-label="Lab experiments">
      {experiments.map(item => {
        const hash = item.href.slice(4);
        return <a key={hash} href={hash} aria-current={hash === '#' + active ? 'location' : undefined}>{item.title}</a>;
      })}
    </nav>
    <div hidden={active !== 'life'}><Life visible={active === 'life'}/></div>
    <div hidden={active !== 'ellipses'}><Ellipses visible={active === 'ellipses'}/></div>
    <div hidden={active !== 'happy-prime'}><HappyPrime/></div>
  </>;
}
