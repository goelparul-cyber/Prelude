'use client';

import { useState, useEffect, useRef } from 'react';

type Props = {
  onRefine: (refineText: string) => void;
  onBack: () => void;
  isLoading?: boolean;
};

export default function RefineScreen({ onRefine, onBack, isLoading = false }: Props) {
  const [refineText, setRefineText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load draft from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('prelude-refine-draft');
    if (saved) {
      const trimmed = saved.trim();
      if (trimmed.length > 0) {
        setRefineText(trimmed);
      }
    }
  }, []);

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [refineText]);

  // Debounced save
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const trimmed = refineText.trim();
      if (trimmed.length > 0) {
        localStorage.setItem('prelude-refine-draft', trimmed);
      } else {
        localStorage.removeItem('prelude-refine-draft');
      }
    }, 500);
  }, [refineText]);

  const handleSubmit = () => {
    const trimmed = refineText.trim();
    if (trimmed.length > 0) {
      localStorage.removeItem('prelude-refine-draft');
      onRefine(trimmed);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900 mb-3">
            Want to refine this?
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Add anything that would help me adjust the guidance — more context, a different goal, something I missed, or where this does not quite fit.
          </p>
        </div>

        <div className="mt-8">
          <textarea
            ref={textareaRef}
            value={refineText}
            onChange={(e) => setRefineText(e.target.value)}
            placeholder="What feels off? What matters most? What outcome do you care about? Anything you want to change about how you show up?"
            className="w-full min-h-[200px] px-6 py-6 border border-slate-200/40 bg-slate-50/60 rounded-3xl focus:outline-none focus:ring-0 focus:border-slate-300/60 resize-none text-slate-900 text-base leading-[1.8]"
            disabled={isLoading}
          />
        </div>

        <div className="flex items-center justify-between pt-4">
          <button
            onClick={onBack}
            className="px-4 py-2 text-slate-600 hover:text-slate-900 transition-colors"
            disabled={isLoading}
          >
            Back
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading || refineText.trim().length === 0}
            className="px-6 py-3 bg-slate-700 text-white hover:bg-slate-800 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Updating...' : 'Update the guidance'}
          </button>
        </div>
      </div>
    </div>
  );
}

