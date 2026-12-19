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
    if (next.size > 25 * 1024 * 1024 || !next.size) return setError('Choose a nonempty image up to 25 MiB.');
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
      setError(e instanceof Error ? e.message : 'Unable to classify this image.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <ModelPage
      category="Computer vision"
      title="Landscape Intelligence"
      description="What kind of scene does the model see? Classify a photograph and compare how strongly six landscape categories appear across the frame."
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
                alt="Selected image preview"
                onLoad={(e) => {
                  const { naturalWidth: width, naturalHeight: height } = e.currentTarget;
                  if (width * height > 16000000 || Math.max(width, height) > 65535) {
                    choose();
                    setError('Use an image up to 16 megapixels and 65,535 pixels per side.');
                  } else {
                    setReady(true);
                  }
                }}
                onError={() => {
                  choose();
                  setError('Unable to preview this image. Choose another file.');
                }}
              />
            )}
            <span>{file ? file.name : 'Drop a photograph here'}</span>
            <strong>{file ? 'Change image' : 'Browse files'}</strong>
            <input
              type="file"
              aria-label="Choose an image"
              accept="image/jpeg,image/png,image/webp,image/bmp"
              disabled={busy}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <p className="small-muted">
            JPEG, PNG, WebP or BMP · 25 MiB · 16 megapixels maximum. Your image is sent for analysis only when
            you classify it. The app does not retain it.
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
            busy={busy ? 'Analyzing the full frame. The first run also loads the model…' : ''}
          />
        </section>
        <section aria-live="polite" className="cleaner-panel scene-result">
          <p className="kicker">Model output</p>
          {result ? (
            <>
              <h2>{result.label}</h2>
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
                      aria-label={row.label}
                      aria-valuetext={percent(row.probability)}
                    />
                    <small>
                      {row.votes} tile {row.votes === 1 ? 'vote' : 'votes'}
                    </small>
                  </li>
                ))}
              </ol>
              <p className="small-muted">
                Inference frame of {result.resized_width} × {result.resized_height} pixels before edge
                padding. Each tile votes for its highest scoring class.
              </p>
            </>
          ) : (
            <>
              <h2>Scene scores</h2>
              <p>
                {busy
                  ? 'Calculating scores…'
                  : 'Classify an image to see the leading scene, scores and tile votes for each category.'}
              </p>
            </>
          )}
        </section>
      </div>
      <div className="engineering-note">
        <h2>How it works</h2>
        <p>
          The trained network sees overlapping 150 × 150 pixel RGB tiles. Resizing preserves proportions and
          limits the long edge to 1,200 pixels. Edge padding covers narrow frames. Every part of the resized
          image contributes.
        </p>
        <p>
          The result averages each class’s score across tiles. Scores describe model preferences. They do not
          measure the area covered by each scene. Even an unfamiliar subject will receive one of the six
          labels.
        </p>
      </div>
    </ModelPage>
  );
}
