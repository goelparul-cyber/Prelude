'use client';

import { useState, useEffect, useRef } from 'react';

type AnticipatedPushback = {
  question: string;
  goal: string;
  suggested_response: string;
};

type CoachingBriefData = {
  meeting_goal: string;
  presence_intention: string;
  strategy_approach: string;
  talking_points: string[];
  anticipated_pushback: AnticipatedPushback[];
  language_you_can_borrow?: string[]; // Optional array of 1-2 example opener lines
  opening_coach_note?: string; // Optional opening coach note (2-3 sentences) that matches emotional tone
};

type Props = {
  brief: CoachingBriefData;
  onBriefChange: (brief: CoachingBriefData) => void;
  onRefineWithCoach: () => void;
  onCancel: () => void;
  isGeneric?: boolean;
  originalInput?: string; // The original user input (question1) for generating preface
  refinementText?: string; // Any refinement text provided by the user
};

// Helper function to generate coach note based on user input, refinement text, and strategy approach
function generateCoachNote(userInput: string, refinementText: string, strategyApproach: string): string {
  // Combine original input and refinement text to check for emotions
  const combinedInput = `${userInput || ''} ${refinementText || ''}`.trim();
  const inputLower = combinedInput.toLowerCase();
  const strategyLower = (strategyApproach || '').toLowerCase();
  
  // Keywords that indicate emotional weight/stakes
  const emotionKeywords = [
    'nervous', 'anxious', 'worried', 'afraid', 'scared', 'fear',
    'hard', 'difficult', 'tough', 'challenging',
    'feedback', 'promotion', 'raise', 'advancement',
    'conflict', 'tension', 'disagreement', 'dispute',
    'sensitive', 'high-stakes', 'high stakes', 'critical', 'important',
    'vulnerable', 'vulnerability', 'uncomfortable',
    'not promoted', 'didn\'t get', 'rejected', 'disappointed',
    'stressed', 'stress', 'pressure'
  ];

  const hasEmotion = emotionKeywords.some(keyword => inputLower.includes(keyword));
  
  // Extract first sentence/paragraph from strategy_approach for context
  const firstStrategySentence = strategyApproach ? strategyApproach.split(/[.!?]/)[0].trim() : '';
  
  // Build the coach note (2-4 sentences)
  let note = '';
  
  // Part 1: Emotional validation (if present)
  if (hasEmotion) {
    if (inputLower.includes('nervous') || inputLower.includes('anxious') || inputLower.includes('worried')) {
      note += "It makes sense to feel a little nervous going into this conversation. ";
    } else if (inputLower.includes('promotion') || inputLower.includes('not promoted') || inputLower.includes('didn\'t get')) {
      note += "Revisiting this topic after last cycle can feel vulnerable, and you're being thoughtful by preparing. ";
    } else if (inputLower.includes('feedback') || inputLower.includes('difficult') || inputLower.includes('hard')) {
      note += "This kind of conversation takes courage, and preparing ahead of time shows you care about getting it right. ";
    } else {
      note += "This is a meaningful conversation, and it makes sense that you want to prepare. ";
    }
  } else {
    note += "A little preparation can help you walk in feeling grounded and clear. ";
  }
  
  // Part 2: Grounding suggestion (ONE suggestion)
  const groundingSuggestions = [
    "Before you go in, practice your opening out loud — even just once — so it feels natural when you say it.",
    "Take a few slow breaths before you start, and remind yourself of what you want to walk out with.",
    "Write down your 2–3 main points on a small note so you can glance at it if you need to anchor yourself.",
    "Before you walk in, take a moment to ground yourself — maybe a quick walk or a few deep breaths.",
    "Practice saying your opening line out loud once or twice so it feels natural when the moment comes."
  ];
  
  // Select suggestion based on context
  let suggestion = '';
  if (inputLower.includes('nervous') || inputLower.includes('anxious')) {
    suggestion = groundingSuggestions[1]; // breathing
  } else if (inputLower.includes('promotion') || inputLower.includes('feedback')) {
    suggestion = groundingSuggestions[2]; // write points
  } else {
    suggestion = groundingSuggestions[0]; // practice opening
  }
  note += suggestion + " ";
  
  // Part 3: Transition sentence
  note += "Here is a starting draft — adjust anything that does not fit.";
  
  return note;
}

// Helper function to remove emotional validation from strategy_approach if present
function removeEmotionalValidation(strategyApproach: string): string {
  if (!strategyApproach) return strategyApproach;
  
  // Patterns that indicate emotional validation/empathy at the start
  const empathyPatterns = [
    /^It makes sense to feel[^.]*\.\s*/i,
    /^This is a (meaningful|vulnerable|difficult|challenging) conversation[^.]*\.\s*/i,
    /^Revisiting this topic[^.]*\.\s*/i,
    /^This kind of conversation takes courage[^.]*\.\s*/i,
    /^It's understandable that you're feeling[^.]*\.\s*/i,
    /^This can feel (vulnerable|uncomfortable|difficult)[^.]*\.\s*/i,
    /^It makes sense[^.]*\.\s*/i,
  ];
  
  let cleaned = strategyApproach;
  
  // Remove empathy patterns from the beginning
  for (const pattern of empathyPatterns) {
    cleaned = cleaned.replace(pattern, '');
  }
  
  // Clean up any double spaces or leading/trailing whitespace
  cleaned = cleaned.trim().replace(/\s+/g, ' ');
  
  // If we removed everything, return original (safety check)
  if (cleaned.length < 10) {
    return strategyApproach;
  }
  
  return cleaned;
}

export default function CoachingBrief({ brief, onBriefChange, onRefineWithCoach, onCancel, isGeneric = false, originalInput = '', refinementText = '' }: Props) {
  const [localBrief, setLocalBrief] = useState<CoachingBriefData>(brief);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load brief from localStorage on mount (only if brief prop is empty)
  useEffect(() => {
    // Only load from localStorage if the brief prop is empty/not provided
    // This prevents overriding a fresh brief from refinement
    if (!brief || !brief.meeting_goal) {
      const savedBrief = localStorage.getItem('prelude-brief-draft');
      if (savedBrief) {
        try {
          const parsed = JSON.parse(savedBrief);
          console.log('📥 CoachingBrief - Loaded from localStorage:', {
            meeting_goal: parsed.meeting_goal?.substring(0, 50)
          });
          setLocalBrief(parsed);
          onBriefChange(parsed);
        } catch (e) {
          console.error('❌ Failed to parse saved brief:', e);
        }
      }
    }
  }, []); // Only run on mount

  // Update local brief when prop changes
  useEffect(() => {
    console.log('📥 CoachingBrief - Brief prop changed:', {
      meeting_goal: brief.meeting_goal?.substring(0, 50),
      strategy_approach: brief.strategy_approach?.substring(0, 50)
    });
    setLocalBrief(brief);
  }, [brief]);

  // Debounced save for brief edits
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    debounceTimerRef.current = setTimeout(() => {
      // Hygiene check: only save if brief has any content
      // Check if at least one string field has non-empty trimmed content
      const hasContent = 
        (localBrief.meeting_goal?.trim().length ?? 0) >= 1 ||
        (localBrief.presence_intention?.trim().length ?? 0) >= 1 ||
        (localBrief.strategy_approach?.trim().length ?? 0) >= 1 ||
        localBrief.talking_points?.some(tp => (tp?.trim().length ?? 0) >= 1) ||
        localBrief.anticipated_pushback?.some(pb => 
          (pb.question?.trim().length ?? 0) >= 1 ||
          (pb.goal?.trim().length ?? 0) >= 1 ||
          (pb.suggested_response?.trim().length ?? 0) >= 1
        );
      
      if (hasContent) {
        localStorage.setItem('prelude-brief-draft', JSON.stringify(localBrief));
      } else {
        localStorage.removeItem('prelude-brief-draft');
      }
    }, 500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [localBrief, onBriefChange]);

  const handleFieldChange = (field: keyof CoachingBriefData, value: any) => {
    const updated = { ...localBrief, [field]: value };
    setLocalBrief(updated);
    onBriefChange(updated);
  };


  // Safety check: never render the token "NUDGE"
  const sanitizeField = (value: string | undefined): string => {
    if (!value) return '';
    if (value.trim() === 'NUDGE') {
      console.warn('NUDGE token detected in brief field, treating as empty');
      return '';
    }
    return value;
  };

  const sanitizedBrief: CoachingBriefData = {
    meeting_goal: sanitizeField(localBrief.meeting_goal),
    presence_intention: sanitizeField(localBrief.presence_intention),
    strategy_approach: sanitizeField(localBrief.strategy_approach),
    talking_points: localBrief.talking_points.map(tp => sanitizeField(tp)).filter(tp => tp.length > 0),
    anticipated_pushback: localBrief.anticipated_pushback.map(pb => ({
      question: sanitizeField(pb.question),
      goal: sanitizeField(pb.goal),
      suggested_response: sanitizeField(pb.suggested_response),
    })).filter(pb => pb.question || pb.goal || pb.suggested_response),
    language_you_can_borrow: localBrief.language_you_can_borrow?.map(line => sanitizeField(line)).filter(line => line.length > 0) || [],
  };

  // Generate coach note for RICH mode only
  // Prefer LLM-generated opening_coach_note if available, otherwise fall back to client-side generation
  const coachNote = !isGeneric 
    ? (localBrief.opening_coach_note && localBrief.opening_coach_note.trim().length > 0 
        ? localBrief.opening_coach_note 
        : generateCoachNote(originalInput, refinementText, localBrief.strategy_approach))
    : null;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        {isGeneric ? (
          <>
            <h1 className="text-3xl font-semibold text-slate-900 mb-3 leading-tight">
              Here's a starting way to think about this meeting.
            </h1>
            <p className="text-slate-600 text-lg leading-relaxed">
              This is intentionally high-level based on what you shared so far. Add a bit more context anytime to go deeper.
            </p>
          </>
        ) : (
          <>
            {/* Coach note - appears at the very top for RICH mode */}
            {coachNote && (
              <p className="text-base text-slate-700 mb-6 leading-relaxed">
                {coachNote}
              </p>
            )}
            {/* Subtle fallback label */}
            <p className="text-sm text-slate-500 mb-8 leading-relaxed">
              A starting draft for this conversation
            </p>
          </>
        )}
      </div>

      {/* Narrative stream */}
      <div className="space-y-1">
        {/* What success looks like */}
        <div className="group relative py-8 px-6 bg-gradient-to-r from-slate-50/50 to-transparent rounded-2xl transition-all duration-200 hover:from-slate-50/80">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-medium text-slate-700 mb-4">What success looks like</h2>
              <p className="text-slate-900 text-base leading-relaxed">
                {sanitizedBrief.meeting_goal}
              </p>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent my-6" />

        {/* How you want to show up */}
        <div className="group relative py-8 px-6 bg-gradient-to-r from-blue-50/30 to-transparent rounded-2xl transition-all duration-200 hover:from-blue-50/50">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-medium text-slate-700 mb-4">How you want to show up in the room</h2>
              <p className="text-slate-900 text-base leading-relaxed">
                {sanitizedBrief.presence_intention}
              </p>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent my-6" />

        {/* How I suggest you approach it */}
        <div className="group relative py-8 px-6 bg-gradient-to-r from-slate-50/50 to-transparent rounded-2xl transition-all duration-200 hover:from-slate-50/80">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h2 className="text-lg font-medium text-slate-700 mb-4">How I would approach this if I were you</h2>
              <p className="text-slate-900 text-base leading-relaxed">
                {!isGeneric ? removeEmotionalValidation(sanitizedBrief.strategy_approach) : sanitizedBrief.strategy_approach}
              </p>
              
              {/* Optional language you can borrow - only for RICH mode */}
              {!isGeneric && sanitizedBrief.language_you_can_borrow && sanitizedBrief.language_you_can_borrow.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-200/60">
                  <p className="text-sm text-slate-500 mb-3 leading-relaxed">
                    If it helps to have a place to start:
                  </p>
                  <div className="space-y-3">
                    {sanitizedBrief.language_you_can_borrow.map((line, index) => (
                      <p key={index} className="text-slate-700 text-base leading-relaxed pl-4 border-l-2 border-slate-300/40 italic">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bridge sentence for GENERIC mode only */}
        {isGeneric && (
          <p className="text-sm text-slate-500 mt-6 leading-relaxed">
            If you want to go deeper—specific moments, risks, or talking points—add a bit more context and refine with your coach.
          </p>
        )}
      </div>

      {/* Action buttons - minimal */}
      <div className="mt-12 pt-8 border-t border-slate-200">
        <div className="flex items-center gap-4">
          <button
            onClick={onRefineWithCoach}
            className="px-6 py-2.5 text-slate-600 hover:text-slate-900 transition-colors"
          >
            Refine with Coach
          </button>
          <button
            onClick={() => {
              // Clear draft when starting over
              localStorage.removeItem('prelude-brief-draft');
              onCancel();
            }}
            className="px-6 py-2.5 text-slate-500 hover:text-slate-700 transition-colors ml-auto"
          >
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}
