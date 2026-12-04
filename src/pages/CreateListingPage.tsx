import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useReLoop } from '../context/ReLoopContext';
import { CameraImageUploader, type UploadedPhotoItem } from '../features/camera/CameraImageUploader';
import { OptionalAiAssistPanel } from '../features/ai/OptionalAiAssistPanel';
import { JABALPUR_LOCALITIES } from '../lib/demoData';
import { deleteLocalDraft, getLocalDraft, saveLocalDraft } from '../lib/drafts';
import { listingInputSchema } from '../schemas/reloop';
import type { ItemCondition, ServiceCategory } from '../types/domain';

const DRAFT_ID = 'draft_create_listing';

export const CreateListingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { createListing, demoMode } = useReLoop();

  const initialCat = (searchParams.get('category') as ServiceCategory) || 'exchange';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory>(initialCat);
  const [materialCategory, setMaterialCategory] = useState('Paper & Cardboard');
  const [condition, setCondition] = useState<ItemCondition>('good');
  const [quantity, setQuantity] = useState(1);
  const [estimatedWeightKg, setEstimatedWeightKg] = useState<number>(2);
  const [indicativeRupees, setIndicativeRupees] = useState<number>(0);
  const [generalLocality, setGeneralLocality] = useState<string>(JABALPUR_LOCALITIES[0]);
  const [photos, setPhotos] = useState<UploadedPhotoItem[]>([]);
  const [draftState, setDraftState] = useState<'idle' | 'saved_locally'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entityId] = useState(() => `lst_${Date.now()}`);

  // Recover offline draft if saved locally
  useEffect(() => {
    void getLocalDraft(DRAFT_ID).then((draft) => {
      if (!draft?.payload) return;
      const p = draft.payload;
      if (typeof p.title === 'string' && p.title) setTitle(p.title);
      if (typeof p.description === 'string' && p.description) setDescription(p.description);
      if (typeof p.materialCategory === 'string') setMaterialCategory(p.materialCategory);
      if (typeof p.generalLocality === 'string') setGeneralLocality(p.generalLocality);
      setDraftState('saved_locally');
    });
  }, []);

  // Persist local draft automatically in IndexedDB
  useEffect(() => {
    if (!title && !description) return;
    const timer = setTimeout(() => {
      void saveLocalDraft({
        id: DRAFT_ID,
        kind: 'listing',
        payload: { title, description, serviceCategory, materialCategory, generalLocality },
        syncState: 'saved_locally',
        updatedAt: new Date().toISOString(),
      }).then(() => setDraftState('saved_locally'));
    }, 500);
    return () => clearTimeout(timer);
  }, [title, description, serviceCategory, materialCategory, generalLocality]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const hasUploading = photos.some((p) => p.status === 'uploading');
    if (hasUploading) {
      setError('Please wait for photo uploads to complete.');
      return;
    }

    const imageUrls = photos
      .filter((p) => p.status === 'uploaded' || p.status === 'demo_local')
      .map((p) => p.downloadUrl);

    const parsed = listingInputSchema.safeParse({
      title,
      description,
      serviceCategory,
      materialCategory,
      condition,
      quantity,
      estimatedWeightKg,
      indicativePricePaise: Math.round(indicativeRupees * 100),
      imageUrls,
      generalLocality,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check listing fields and try again.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createListing(parsed.data);
      await deleteLocalDraft(DRAFT_ID);
      navigate(`/listings/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.12em] text-[#92785C] font-medium">
          {demoMode ? 'Public Demo Listing' : 'Publish to ReLoop Marketplace'}
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#163D2B]">
          Create Circular Listing
        </h1>
        <p className="text-sm text-[#55615A]">
          Only your generalized locality is published. Drafts are saved locally in IndexedDB until
          you submit.
        </p>
        {draftState === 'saved_locally' && (
          <div className="flex items-center justify-between text-xs text-[#92785C] bg-[#EFECE1] px-3 py-2 rounded-lg">
            <span>Saved locally in IndexedDB (not yet submitted to server).</span>
            <button
              type="button"
              onClick={() => {
                void deleteLocalDraft(DRAFT_ID);
                setTitle('');
                setDescription('');
                setDraftState('idle');
              }}
              className="underline font-medium text-[#163D2B]"
            >
              Discard Draft
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl bg-white border border-[#242D28]/12 p-6 sm:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="lst-cat" className="block text-xs font-medium text-[#242D28] mb-1">
              Service Category
            </label>
            <select
              id="lst-cat"
              value={serviceCategory}
              onChange={(e) => setServiceCategory(e.target.value as ServiceCategory)}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2.5 text-sm"
            >
              <option value="exchange">Exchange</option>
              <option value="donate">Donate</option>
              <option value="recycle">Recycle</option>
              <option value="e-waste">E-Waste</option>
              <option value="repair">Repair</option>
              <option value="sell-scrap">Sell Scrap</option>
            </select>
          </div>

          <div>
            <label htmlFor="lst-loc" className="block text-xs font-medium text-[#242D28] mb-1">
              General Locality (Jabalpur)
            </label>
            <select
              id="lst-loc"
              value={generalLocality}
              onChange={(e) => setGeneralLocality(e.target.value)}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2.5 text-sm"
            >
              {JABALPUR_LOCALITIES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="lst-title" className="block text-xs font-medium text-[#242D28] mb-1">
            Item Title
          </label>
          <input
            id="lst-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Teakwood Study Chair or Bundled Newspapers"
            className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3.5 py-2.5 text-sm"
            required
          />
        </div>

        <div>
          <label htmlFor="lst-desc" className="block text-xs font-medium text-[#242D28] mb-1">
            Description & Condition Notes
          </label>
          <textarea
            id="lst-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe dimensions, age, working condition, or exchange preferences..."
            className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3.5 py-2.5 text-sm"
            required
          />
        </div>

        <OptionalAiAssistPanel
          description={`${title} ${description}`}
          onApplySuggestion={(s) => {
            if (s.suggestedTitle) setTitle(s.suggestedTitle);
            if (s.suggestedDescription) setDescription(s.suggestedDescription);
            if (s.suggestedMaterial) setMaterialCategory(s.suggestedMaterial);
            if (s.suggestedServiceCategory) setServiceCategory(s.suggestedServiceCategory);
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="lst-mat" className="block text-xs font-medium text-[#242D28] mb-1">
              Material
            </label>
            <input
              id="lst-mat"
              type="text"
              value={materialCategory}
              onChange={(e) => setMaterialCategory(e.target.value)}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label htmlFor="lst-cond" className="block text-xs font-medium text-[#242D28] mb-1">
              Condition
            </label>
            <select
              id="lst-cond"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ItemCondition)}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm"
            >
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="for_parts">For Parts</option>
              <option value="scrap">Scrap</option>
            </select>
          </div>

          <div>
            <label htmlFor="lst-qty" className="block text-xs font-medium text-[#242D28] mb-1">
              Quantity
            </label>
            <input
              id="lst-qty"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="lst-price" className="block text-xs font-medium text-[#242D28] mb-1">
              Indicative ₹ (0 = Free)
            </label>
            <input
              id="lst-price"
              type="number"
              min={0}
              value={indicativeRupees}
              onChange={(e) => setIndicativeRupees(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-lg border border-[#242D28]/20 bg-white px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="pt-2">
          <CameraImageUploader
            scope="listings"
            entityId={entityId}
            photos={photos}
            onChange={setPhotos}
          />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="px-4 py-2.5 rounded-xl border border-[#242D28]/20 text-sm font-medium text-[#242D28]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 min-h-[44px] rounded-xl bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50] disabled:opacity-50"
          >
            {submitting ? 'Publishing...' : 'Publish Listing'}
          </button>
        </div>
      </form>
    </div>
  );
};
