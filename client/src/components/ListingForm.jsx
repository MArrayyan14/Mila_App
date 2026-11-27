// US-2.1 Report an Item form, also used to edit a listing (mode="edit", US-2.4).
// In edit mode the form starts filled in and the Lost/Found type is locked.
import { useState } from 'react';
import ImageUpload from './ImageUpload.jsx';
import { ApiError } from '../api.js';
import { createListing, updateListing } from '../services/listingApi.js';
import { uploadImage } from '../utils/cloudinary.js';
import { composeDateTime, toDateInputValue, toTimeInputValue } from '../utils/time.js';
import { DESCRIPTION_MAX, OTHER_LOCATION_MAX, TITLE_MAX } from '../utils/listing.js';

export default function ListingForm({ mode = 'create', listing, categories, locations, onSaved }) {
  const isEdit = mode === 'edit';
  const existingDate = listing ? new Date(listing.dateTime) : null;

  const [type, setType] = useState(listing ? listing.type : 'Lost');
  const [title, setTitle] = useState(listing ? listing.title : '');
  const [description, setDescription] = useState(listing ? listing.description : '');
  const [categoryId, setCategoryId] = useState(listing ? String(listing.categoryId) : '');
  const [locationId, setLocationId] = useState(listing ? String(listing.locationId) : '');
  const [otherLocationText, setOtherLocationText] = useState(listing?.otherLocationText || '');
  const [date, setDate] = useState(existingDate ? toDateInputValue(existingDate) : '');
  const [time, setTime] = useState(existingDate ? toTimeInputValue(existingDate) : '');
  const [currentImage, setCurrentImage] = useState(listing?.imageUrl || '');
  const [imageFile, setImageFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // If the listing's category or location was retired by an admin it is still shown (and kept).
  const categoryOptions = [...categories];
  if (listing && !categories.some((c) => c.categoryId === listing.categoryId)) {
    categoryOptions.push({ categoryId: listing.categoryId, name: `${listing.categoryName} (retired)` });
  }
  const locationOptions = [...locations];
  if (listing && !locations.some((l) => l.locationId === listing.locationId)) {
    locationOptions.push({ locationId: listing.locationId, name: `${listing.locationName} (retired)` });
  }
  const selectedLocation = locationOptions.find((l) => String(l.locationId) === locationId);
  const isOther = selectedLocation && selectedLocation.name === 'Other';

  const setError = (field) => (message) => setErrors((current) => ({ ...current, [field]: message || undefined }));

  const validate = () => {
    const found = {};
    if (!title.trim()) found.title = 'Enter a title';
    else if (title.trim().length > TITLE_MAX) found.title = `Title must be ${TITLE_MAX} characters or fewer`;
    if (!description.trim()) found.description = 'Enter a description';
    else if (description.trim().length > DESCRIPTION_MAX) found.description = `Description must be ${DESCRIPTION_MAX} characters or fewer`;
    if (!categoryId) found.categoryId = 'Choose a category';
    if (!locationId) found.locationId = 'Choose a location';
    if (isOther && !otherLocationText.trim()) found.otherLocationText = 'Describe the location';
    if (!date) {
      found.dateTime = 'Choose the date the item was lost or found';
    } else {
      const when = composeDateTime(date, time);
      if (!when) found.dateTime = 'Enter a valid date and time';
      else if (when.getTime() > Date.now() + 60000) found.dateTime = 'The date and time cannot be in the future';
    }
    return found;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      // 1. Upload a newly chosen photo to Cloudinary. 2. Send the listing (with the photo link) to our API.
      const imageUrl = imageFile ? await uploadImage(imageFile) : currentImage;
      const payload = {
        type,
        title: title.trim(),
        description: description.trim(),
        categoryId: Number(categoryId),
        locationId: Number(locationId),
        dateTime: composeDateTime(date, time).toISOString(),
        imageUrl,
      };
      if (isOther) payload.otherLocationText = otherLocationText.trim();

      const saved = isEdit ? await updateListing(listing.listingId, payload) : await createListing(payload);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiError && err.data.errors) setErrors(err.data.errors);
      else setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const today = toDateInputValue(new Date());

  return (
    <form className="card listing-form" onSubmit={handleSubmit} noValidate>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}

      <div className="field">
        <span className="label-text" id="type-label">What happened?</span>
        <div className="segmented" role="radiogroup" aria-labelledby="type-label">
          {['Lost', 'Found'].map((option) => (
            <button
              key={option} type="button" role="radio" aria-checked={type === option}
              className={`seg-btn seg-${option.toLowerCase()}${type === option ? ' active' : ''}`}
              disabled={isEdit && type !== option}
              onClick={() => setType(option)}
            >
              {option === 'Lost' ? 'I lost something' : 'I found something'}
            </button>
          ))}
        </div>
        {isEdit && <p className="field-hint">The type cannot be changed after the listing is created.</p>}
        {errors.type && <p className="field-error" role="alert">{errors.type}</p>}
      </div>

      <div className="field">
        <label htmlFor="title">Title</label>
        <input
          id="title" type="text" maxLength={TITLE_MAX} value={title} placeholder="Black North Face backpack"
          onChange={(e) => setTitle(e.target.value)} aria-invalid={errors.title ? 'true' : 'false'}
        />
        <p className="char-count">{title.length}/{TITLE_MAX}</p>
        {errors.title && <p className="field-error" role="alert">{errors.title}</p>}
      </div>

      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description" rows={5} maxLength={DESCRIPTION_MAX} value={description}
          placeholder="Details that help the owner recognise it: colour, marks, what was inside…"
          onChange={(e) => setDescription(e.target.value)} aria-invalid={errors.description ? 'true' : 'false'}
        />
        <p className="char-count">{description.length}/{DESCRIPTION_MAX}</p>
        {errors.description && <p className="field-error" role="alert">{errors.description}</p>}
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="categoryId">Category</label>
          <select id="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
                  aria-invalid={errors.categoryId ? 'true' : 'false'}>
            <option value="">Select a category</option>
            {categoryOptions.map((c) => <option key={c.categoryId} value={c.categoryId}>{c.name}</option>)}
          </select>
          {errors.categoryId && <p className="field-error" role="alert">{errors.categoryId}</p>}
        </div>

        <div className="field">
          <label htmlFor="locationId">Location</label>
          <select id="locationId" value={locationId} onChange={(e) => setLocationId(e.target.value)}
                  aria-invalid={errors.locationId ? 'true' : 'false'}>
            <option value="">Select a location</option>
            {locationOptions.map((l) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
          </select>
          {errors.locationId && <p className="field-error" role="alert">{errors.locationId}</p>}
        </div>
      </div>

      {isOther && (
        <div className="field">
          <label htmlFor="otherLocationText">Describe the location</label>
          <input
            id="otherLocationText" type="text" maxLength={OTHER_LOCATION_MAX} value={otherLocationText}
            placeholder="For example: near the Gate 3 bus stop"
            onChange={(e) => setOtherLocationText(e.target.value)}
            aria-invalid={errors.otherLocationText ? 'true' : 'false'}
          />
          {errors.otherLocationText && <p className="field-error" role="alert">{errors.otherLocationText}</p>}
        </div>
      )}

      <div className="field-row">
        <div className="field">
          <label htmlFor="date">Date {type === 'Lost' ? 'lost' : 'found'}</label>
          <input id="date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)}
                 aria-invalid={errors.dateTime ? 'true' : 'false'} />
        </div>
        <div className="field">
          <label htmlFor="time">Time (optional)</label>
          <input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      {errors.dateTime && <p className="field-error date-error" role="alert">{errors.dateTime}</p>}

      <ImageUpload
        file={imageFile}
        currentUrl={currentImage}
        onSelect={setImageFile}
        onRemove={() => { setImageFile(null); setCurrentImage(''); }}
        error={errors.image || errors.imageUrl}
        onError={setError('image')}
      />

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Post listing'}
      </button>
    </form>
  );
}
