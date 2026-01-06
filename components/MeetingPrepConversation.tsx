'use client';

/**
 * TEST CASES (Expected Behavior):
 * 
 * 1. "" (empty) -> NUDGE screen
 * 2. "1-1" (<5 words) -> NUDGE screen
 * 3. "I am having a good time. How are you?" (>=5 words, not meeting-related) -> NUDGE screen (via LLM)
 * 4. "I have a 1-1 with a peer. Help me prep." (>=5 words, meeting-related but no clear lens) -> REFLECTION (GENERIC), NOT NUDGE token
 * 5. "I am nervous about giving feedback to my peer in a 1-1" (>=5 words, meeting-related, clear Confidence/Presence lens) -> REFLECTION (RICH)
 * 
 * NUDGE is a control signal and must NEVER render in the reflections UI.
 */

import { useState, useRef, useEffect } from 'react';

type ConversationAnswers = {
  question1?: string;
  question2?: string;
  question3?: string;
  question4?: string;
};

type Props = {
  initialAnswers?: ConversationAnswers;
  onComplete: (answers: ConversationAnswers, isFromNudge?: boolean) => void;
  onCancel: () => void;
  forceNudge?: boolean;
  currentPrepState?: 'INPUT' | 'NUDGE' | 'GENERAL_PREP';
};

type PrepState = 'INPUT' | 'NUDGE' | 'REFLECTION_GENERIC' | 'REFLECTION_RICH' | 'GENERAL_PREP';

export default function MeetingPrepConversation({ 
  initialAnswers = {}, 
  onComplete, 
  onCancel, 
  forceNudge = false,
  currentPrepState = 'INPUT'
}: Props) {
  const [input, setInput] = useState('');
  const [showNudge, setShowNudge] = useState(forceNudge || currentPrepState === 'NUDGE');
  const [showGeneralPrep, setShowGeneralPrep] = useState(currentPrepState === 'GENERAL_PREP');
  const [nudgeAnswer, setNudgeAnswer] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nudgeDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialLoadRef = useRef(true);

  // Load state and drafts from localStorage on mount
  useEffect(() => {
    if (forceNudge) {
      isInitialLoadRef.current = false;
      setShowNudge(true);
      setShowGeneralPrep(false);
      return;
    }
    
    const savedState = localStorage.getItem('prelude-prep-state') as PrepState | null;
    const savedInput = localStorage.getItem('prelude-input-draft');
    const savedNudge = localStorage.getItem('prelude-nudge-draft');
    
    // Restore text drafts
    if (savedInput) {
      setInput(savedInput);
    }
    if (savedNudge) {
      setNudgeAnswer(savedNudge);
    }
    
    // Restore UI state (don't re-run validation, just restore the screen)
    if (savedState === 'NUDGE') {
      setShowNudge(true);
      setShowGeneralPrep(false);
    } else if (savedState === 'GENERAL_PREP') {
      setShowGeneralPrep(true);
      setShowNudge(false);
    } else {
      // Default to INPUT screen
      setShowNudge(false);
      setShowGeneralPrep(false);
    }
    
    isInitialLoadRef.current = false;
  }, [forceNudge]);

  // Debounced save for main input
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    
    debounceTimerRef.current = setTimeout(() => {
      const trimmed = input.trim();
      if (trimmed.length >= 1) {
        localStorage.setItem('prelude-input-draft', trimmed);
        if (!showNudge && !showGeneralPrep && !isInitialLoadRef.current) {
          localStorage.setItem('prelude-prep-state', 'INPUT');
        }
      } else {
        localStorage.removeItem('prelude-input-draft');
      }
    }, 500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [input, showNudge, showGeneralPrep]);

  // Debounced save for nudge answer
  useEffect(() => {
    if (nudgeDebounceTimerRef.current) {
      clearTimeout(nudgeDebounceTimerRef.current);
    }
    
    nudgeDebounceTimerRef.current = setTimeout(() => {
      const trimmed = nudgeAnswer.trim();
      if (trimmed.length >= 1) {
        localStorage.setItem('prelude-nudge-draft', trimmed);
      } else {
        localStorage.removeItem('prelude-nudge-draft');
      }
    }, 500);

    return () => {
      if (nudgeDebounceTimerRef.current) {
        clearTimeout(nudgeDebounceTimerRef.current);
      }
    };
  }, [nudgeAnswer]);

  // If forceNudge prop changes, update showNudge and clear input
  useEffect(() => {
    if (forceNudge) {
      setShowNudge(true);
      setShowGeneralPrep(false);
      setInput('');
      setNudgeAnswer('');
      localStorage.removeItem('prelude-input-draft');
      localStorage.removeItem('prelude-nudge-draft');
      localStorage.setItem('prelude-prep-state', 'NUDGE');
    }
  }, [forceNudge]);

  // Save state when it changes (but not during initial load)
  useEffect(() => {
    if (isInitialLoadRef.current) return;
    
    if (showNudge && !forceNudge) {
      localStorage.setItem('prelude-prep-state', 'NUDGE');
    } else if (showGeneralPrep) {
      localStorage.setItem('prelude-prep-state', 'GENERAL_PREP');
    }
  }, [showNudge, showGeneralPrep, forceNudge]);

  // Helper function to count words
  const countWords = (text: string): number => {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  };

  // Combine any existing answers into the input
  const existingText = [
    initialAnswers.question1,
    initialAnswers.question2,
    initialAnswers.question3,
    initialAnswers.question4,
  ]
    .filter(Boolean)
    .join('\n\n');

  // Auto-grow textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [input, existingText]);

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${e.target.scrollHeight}px`;
  };

  // INPUT screen: Frontend lightweight checks BEFORE calling LLM
  const handleReflect = () => {
    const textToUse = input || existingText;
    const trimmedText = textToUse.trim();
    
    // Clear saved draft when submitting
    localStorage.removeItem('prelude-input-draft');
    
    // Frontend lightweight checks (no LLM)
    // 1) Empty -> NUDGE
    if (trimmedText.length === 0) {
      setShowNudge(true);
      localStorage.setItem('prelude-prep-state', 'NUDGE');
      return;
    }
    
    // 2) <5 words -> NUDGE
    const wordCount = countWords(trimmedText);
    if (wordCount < 5) {
      setShowNudge(true);
      localStorage.setItem('prelude-prep-state', 'NUDGE');
      return;
    }
    
    // 3) >=5 words -> Call LLM (let system prompt handle meeting-related check)
    const paragraphs = trimmedText.split(/\n\n+/).filter(p => p.trim());
    const answers: ConversationAnswers = {
      question1: paragraphs[0] || trimmedText,
      question2: paragraphs[1] || '',
      question3: paragraphs[2] || '',
      question4: paragraphs[3] || '',
    };
    
    onComplete(answers, false);
  };

  // NUDGE screen: Second attempt logic
  const handleNudgeContinue = () => {
    const trimmedAnswer = nudgeAnswer.trim();
    localStorage.removeItem('prelude-nudge-draft');
    
    // Frontend lightweight checks
    const wordCount = countWords(trimmedAnswer);
    
    // If still insufficient -> GENERAL_PREP (no more nudges)
    if (trimmedAnswer.length === 0 || wordCount < 5) {
      setShowGeneralPrep(true);
      setShowNudge(false);
      localStorage.setItem('prelude-prep-state', 'GENERAL_PREP');
      return;
    }
    
    // >=5 words -> Call LLM (let system prompt handle meeting-related check)
    const answers: ConversationAnswers = {
      question1: trimmedAnswer,
      question2: '',
      question3: '',
      question4: '',
    };
    
    onComplete(answers, true);
  };

  // General Prep screen - shown when user provides insufficient input twice
  if (showGeneralPrep) {
    return (
      <div className="max-w-[720px] mx-auto">
        <div className="flex justify-end mb-4">
          <button
            onClick={onCancel}
            className="text-sm text-slate-400 hover:text-slate-600 transition-colors"
          >
            Start over
          </button>
        </div>
        <div className="mb-8">
          <p className="text-lg text-slate-600 mb-8 leading-relaxed">
            I'm going to offer a general way to prepare for a meeting like this. You can adjust anything that doesn't fit.
          </p>

          <div className="space-y-8">
            <div>
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-slate-800 mb-3">What success could look like</h3>
                  <p className="text-base text-slate-700 leading-relaxed">
                    Go into the meeting clear on the one or two outcomes that would make it feel like a good use of time. These do not have to be final decisions — clarity or alignment can be success.
                  </p>
                </div>

                <div>
                  <h3 className="text-lg font-medium text-slate-800 mb-3">How you might want to show up</h3>
                  <p className="text-base text-slate-700 leading-relaxed">
                    Decide how you want to be experienced in the room. Calm, curious, confident, open — pick one or two qualities to anchor on, especially if the conversation drifts.
                  </p>
                </div>

                <div>
                  <h3 className="text-lg font-medium text-slate-800 mb-3">A simple way to approach the conversation</h3>
                  <p className="text-base text-slate-700 leading-relaxed">
                    Start by naming the purpose of the meeting in your own words.<br />
                    Share your perspective clearly, then pause to invite theirs.<br />
                    If things get fuzzy, return to what you are hoping to walk out with.
                  </p>
                </div>

                <div>
                  <h3 className="text-lg font-medium text-slate-800 mb-3">Moments to anchor on</h3>
                  <ul className="space-y-2 text-base text-slate-700 leading-relaxed">
                    <li>Opening the conversation with intention</li>
                    <li>Making space for the other person's perspective</li>
                    <li>Clarifying next steps before the meeting ends</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-8">
            <button
              onClick={onCancel}
              className="px-8 py-3 bg-slate-700 text-white rounded-lg font-medium hover:bg-slate-800 active:bg-slate-900 transition-all duration-200 shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-slate-700 focus:ring-offset-2"
            >
              Start over
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Nudge state - shown when input is insufficient
  if (showNudge) {
    return (
      <div className="max-w-[720px] mx-auto">
        <div className="flex justify-end mb-4">
          <button
            onClick={onCancel}
            className="text-sm text-slate-400 hover:text-slate-600 transition-colors"
          >
            Start over
          </button>
        </div>
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-900 mb-4">
            Let's get a little more specific.
          </h2>
          <p className="text-base text-slate-600 mb-8 leading-relaxed">
            To be useful, I need a bit more clarity about what matters in this meeting.
            <br />
            One sentence is enough.
          </p>
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-base text-slate-700 mb-4 font-medium">
              What would make this meeting feel like a good use of time for you?
            </p>
            <textarea
              value={nudgeAnswer}
              onChange={(e) => setNudgeAnswer(e.target.value)}
              placeholder="My main goal is..."
              className="w-full min-h-[120px] px-8 py-8 border border-slate-200/40 bg-slate-50/60 rounded-3xl focus:outline-none focus:ring-0 focus:border-slate-300/60 focus:bg-white resize-none text-slate-900 placeholder-slate-400 text-base leading-[1.8] transition-all duration-200"
              autoFocus
            />
          </div>

          <div className="flex justify-center pt-2">
            <button
              onClick={handleNudgeContinue}
              className="px-8 py-3 bg-slate-700 text-white rounded-lg font-medium hover:bg-slate-800 active:bg-slate-900 transition-all duration-200 shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-slate-700 focus:ring-offset-2"
            >
              Go on
            </button>
          </div>
        </div>
      </div>
    );
  }

  // INPUT screen - main conversation input
  return (
    <div className="max-w-[720px] mx-auto">
      <div className="flex justify-end mb-4">
        <button
          onClick={onCancel}
          className="text-sm text-slate-400 hover:text-slate-600 transition-colors"
        >
          Start over
        </button>
      </div>
      <div className="text-center mb-8">
        <h2 className="text-2xl font-semibold text-slate-900 mb-3">
          Let's think through this meeting together.
        </h2>
        <p className="text-base text-slate-600 leading-relaxed">
          A few sentences are enough — we will refine as we go.
        </p>
      </div>

      <div className="space-y-6">
        <textarea
          ref={textareaRef}
          value={input || existingText}
          onChange={handleInputChange}
          placeholder={`You can start anywhere.
What is this meeting really about?
What would make it feel like a win?
How do you want to show up?`}
          className="w-full min-h-[400px] px-8 py-8 border border-slate-200/40 bg-slate-50/60 rounded-3xl focus:outline-none focus:ring-0 focus:border-slate-300/60 focus:bg-white resize-none text-slate-900 placeholder-slate-400 text-base leading-[1.8] transition-all duration-200"
          autoFocus
        />

        <div className="flex justify-center pt-2">
          <button
            onClick={handleReflect}
            className="px-8 py-3 bg-slate-700 text-white rounded-lg font-medium hover:bg-slate-800 active:bg-slate-900 transition-all duration-200 shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-slate-700 focus:ring-offset-2"
          >
            Reflect this back to me
          </button>
        </div>
      </div>
    </div>
  );
}
