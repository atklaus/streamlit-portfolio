import { submission } from '../api/telemetry';
import { useEffect, useState } from 'react';
import { submit } from '../api/client';
import type { components } from '../api/openapi.generated';
import { ModelPage, percent, RequestStatus } from './ModelTools';

export function Landscape() {
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<components['schemas']['LandscapeResult']>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next?: File) {
    if (busy) return;
    setResult(undefined);
    setReady(false);
    setError('');
    setPreview('');
    setFile(undefined);
    if (!next) return;
    if (!next.size) return setError('This file is empty. Choose another photo.');
    if (next.size > 25 * 1024 * 1024) return setError('This photo is too large. Choose a file up to 25 MiB.');
    if (!/^(image\/(jpeg|png|bmp|webp))$/.test(next.type))
      return setError('Choose a JPEG, PNG, WebP or BMP image.');
    setFile(next);
  }
  async function classify() {
    if (!file || busy || !ready) return;
    setError('');
    setBusy(true);
    setResult(undefined);
    try {
      setResult(await submit('/api/v1/landscape/classify', file));
      submission('landscape_img');
    } catch (e) {
      setError(e instanceof Error ? e.message : "I couldn't process that image. Try another photo or check the file requirements.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <ModelPage
      title="Landscape Image Classifier"
      intro={[
        "I trained a neural network on thousands of labeled images to see how well it could identify different types of landscapes.",
        "Upload a photo below and see what it thinks.",
      ]}
    >
      <div className="scene-layout">
        <section className="cleaner-panel">
          <h2>Choose an image</h2>
          <label
            className="scene-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choose(e.dataTransfer.files[0]);
            }}
          >
            {preview && (
              <img
                src={preview}
                alt="Preview of the selected photo"
                onLoad={(e) => {
                  const { naturalWidth: width, naturalHeight: height } = e.currentTarget;
                  if (width * height > 16000000 || Math.max(width, height) > 65535) {
                    choose();
                    setError('Resize the photo to at most 16 megapixels, with neither side longer than 65,535 pixels.');
                  } else {
                    setReady(true);
                  }
                }}
                onError={() => {
                  choose();
                  setError("I couldn't open that photo. Check the file format or choose another image.");
                }}
              />
            )}
            <span>{file ? file.name : 'Drop a photo here'}</span>
            <strong>{file ? 'Change image' : 'Browse files'}</strong>
            <input
              type="file"
              aria-label="Choose an image"
              aria-describedby="image-requirements"
              accept="image/jpeg,image/png,image/webp,image/bmp"
              disabled={busy}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <p className="small-muted" id="image-requirements">
            Choose a still JPEG, PNG, WebP or BMP up to 25 MiB and 16 megapixels.
            Each side can be up to 65,535 pixels long.
          </p>
          <p className="small-muted">
            Your photo goes to the server only when you select “Classify image.” The app doesn't keep a copy.
          </p>
          <div className="lab-controls">
            <button
              className="button button-primary"
              disabled={busy || !file || !ready}
              onClick={() => void classify()}
            >
              Classify image
            </button>
            {file && (
              <button className="button" disabled={busy} onClick={() => choose()}>
                Remove
              </button>
            )}
          </div>
          <RequestStatus
            error={error}
            busy={busy ? 'Analyzing your photo… The first run can take a little longer while the model loads.' : ''}
          />
        </section>
        <section aria-live="polite" className="cleaner-panel scene-result">
          {result ? (
            <>
              <p className="kicker">Closest match</p>
              <h2 className="scene-label">{result.label}</h2>
              <p>
                {result.width} × {result.height} px · {result.tiles} {result.tiles === 1 ? 'tile' : 'tiles'}
              </p>
              <ol>
                {result.scores.map((row) => (
                  <li key={row.label}>
                    <span>{row.label}</span>
                    <strong>{percent(row.probability)}</strong>
                    <meter
                      min={0}
                      max={1}
                      value={row.probability}
                      aria-label={`Average score for ${row.label}`}
                      aria-valuetext={percent(row.probability)}
                    />
                    <small>
                      {row.votes} tile {row.votes === 1 ? 'vote' : 'votes'}
                    </small>
                  </li>
                ))}
              </ol>
              <p className="small-muted">
                The model picks the category with the highest average score. Each tile votes for its
                own top choice, so the category with the most votes can be different.
              </p>
              <p className="small-muted">
                Image size before padding was {result.resized_width} × {result.resized_height} pixels.
              </p>
            </>
          ) : (
            <>
              <h2>Results</h2>
              <p>
                {busy
                  ? 'Comparing the six categories…'
                  : 'Classify a photo to see how it scores across six categories.'}
              </p>
              <p>The model can pick buildings, forest, glacier, mountain, sea or street.</p>
            </>
          )}
        </section>
      </div>
      <div className="engineering-note">
        <h2>How it works</h2>
        <p>
          The model looks at small, overlapping sections of your photo called tiles. It scores each
          tile separately, then averages the scores for each category across the whole photo.
        </p>
        <p>
          You might find that different parts of the same image produce very different predictions.
          A photo of a mountain, for example, could also contain a forest or a glacier.
        </p>
        <p>
          A score of 70% for forest tells you how strongly the model favors that label on average.
          It doesn't mean trees cover 70% of your photo or that there's a 70% chance it got the answer
          right. The scores aren't calibrated measures of confidence.
        </p>
        <p>
          The model can only choose from the categories it was trained on. If you upload something
          completely unrelated, it'll still try to find the closest match.
        </p>
        <details>
          <summary>How I prepare the photo for the model</summary>
          <p>
            The network takes 150 × 150 pixel RGB tiles. The app resizes the photo as needed,
            keeping its proportions and limiting the long side to 1,200 pixels. It enlarges small
            images when it can. If the short side is still under 150 pixels, the app repeats the
            pixels along that edge to fill the gap. The tiles cover the whole photo, right up to the edges.
          </p>
        </details>
      </div>
    </ModelPage>
  );
}
