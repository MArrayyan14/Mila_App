// US-2.2: choose an image by drag and drop or the file picker, with a live preview.
// The file is only uploaded to Cloudinary when the listing form is submitted.
import { useEffect, useRef, useState } from 'react';
import PlaceholderIcon from './PlaceholderIcon.jsx';
import { checkImageFile } from '../utils/cloudinary.js';

export default function ImageUpload({ file, currentUrl, onSelect, onRemove, error, onError }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState('');

  // Makes a temporary preview link for a newly chosen file and cleans it up afterwards.
  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const accept = (chosen) => {
    if (!chosen) return;
    const problem = checkImageFile(chosen);
    if (problem) {
      onError(problem);
      return;
    }
    onError('');
    onSelect(chosen);
  };

  const shown = preview || currentUrl;

  return (
    <div className="field">
      <span className="label-text">Photo (optional)</span>
      <div
        className={`dropzone${dragging ? ' dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); accept(e.dataTransfer.files[0]); }}
      >
        <div className="dropzone-preview">
          {shown ? <img src={shown} alt="Selected item" /> : <PlaceholderIcon size={36} />}
        </div>
        <div className="dropzone-text">
          <p>{shown ? 'Photo selected.' : 'Drag a photo here, or choose one.'}</p>
          <div className="dropzone-buttons">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => inputRef.current?.click()}>
              {shown ? 'Replace photo' : 'Choose photo'}
            </button>
            {shown && (
              <button type="button" className="btn-link" onClick={onRemove}>Remove</button>
            )}
          </div>
          <p className="field-hint">JPEG or PNG, up to 5 MB.</p>
        </div>
        <input
          ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png"
          onChange={(e) => { accept(e.target.files[0]); e.target.value = ''; }}
          aria-label="Choose a photo"
        />
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
