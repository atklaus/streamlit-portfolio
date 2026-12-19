import { Life, Ellipses, HappyPrime } from './LabExperiments';
import { labIntro } from '../content/projects';

export function Lab() {
  return (
    <>
      <div className="page-intro">
        <h1>Just for fun.</h1>
        <p className="intro">{labIntro}</p>
      </div>
      <Life/>
      <Ellipses/>
      <HappyPrime/>
    </>
  );
}
