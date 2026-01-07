'use client';

import { useState, useEffect } from 'react';
import MeetingPrepConversation from '@/components/MeetingPrepConversation';
import CoachingBrief from '@/components/CoachingBrief';
import RefineScreen from '@/components/RefineScreen';
import Logo6 from '@/components/Logo6';

type ConversationAnswers = {
  question1?: string;
  question2?: string;
  question3?: string;
  question4?: string;
};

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

type ViewState = 'start' | 'conversation' | 'brief' | 'refine';

export default function HomePage() {
  const [viewState, setViewState] = useState<ViewState>('start');
  const [conversationAnswers, setConversationAnswers] = useState<ConversationAnswers>({});
  const [brief, setBrief] = useState<CoachingBriefData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [forceNudge, setForceNudge] = useState(false);
  const [prepState, setPrepState] = useState<'REFLECTION_GENERIC' | 'REFLECTION_RICH' | null>(null);
  const [lastRefinementText, setLastRefinementText] = useState<string>('');

  // Load from localStorage on mount and restore view state
  useEffect(() => {
    const saved = localStorage.getItem('prelude-prep');
    const savedPrepState = localStorage.getItem('prelude-prep-state');
    
    let restoredViewState: ViewState = 'start';
    let restoredAnswers: ConversationAnswers = {};
    let restoredBrief: CoachingBriefData | null = null;
    
    if (saved) {
      const data = JSON.parse(saved);
      restoredAnswers = data.answers || {};
      restoredBrief = data.brief || null;
      
      // Restore viewState from saved data if available
      if (data.viewState && (data.viewState === 'conversation' || data.viewState === 'brief')) {
        restoredViewState = data.viewState;
      }
    }
    
    // If we have prepState but no viewState in saved data, determine view from prepState
    if (restoredViewState === 'start' && savedPrepState) {
      if (savedPrepState === 'REFLECTION_GENERIC' || savedPrepState === 'REFLECTION_RICH') {
        // Restore to brief view if we have a brief
        if (restoredBrief) {
          restoredViewState = 'brief';
        } else {
          restoredViewState = 'conversation';
        }
      } else {
        // INPUT, NUDGE, or GENERAL_PREP -> conversation view
        restoredViewState = 'conversation';
      }
    }
    
    // Only restore brief view if we actually have a brief
    if (restoredViewState === 'brief' && !restoredBrief) {
      restoredViewState = 'start';
    }
    
    // Restore state
    setConversationAnswers(restoredAnswers);
    setBrief(restoredBrief);
    setViewState(restoredViewState);
  }, []);

  // Save to localStorage whenever state changes
  useEffect(() => {
    if (viewState !== 'start' || Object.keys(conversationAnswers).length > 0 || brief) {
      localStorage.setItem('prelude-prep', JSON.stringify({
        answers: conversationAnswers,
        brief,
        viewState,
      }));
    }
  }, [conversationAnswers, brief, viewState]);

  const handleStartPrep = () => {
    setViewState('conversation');
    setForceNudge(false);
  };

  const handleConversationComplete = (answers: ConversationAnswers, isFromNudge: boolean = false) => {
    setConversationAnswers(answers);
    setForceNudge(false);
    // Generate brief
    generateBrief(answers, isFromNudge);
  };

  const generateBrief = async (answers: ConversationAnswers, isFromNudge: boolean = false) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // CRITICAL: Check if model responded with NUDGE guardrail
        // NUDGE is a control signal and must NEVER render in the reflections UI
        const rawResponse = typeof data.brief === 'string' ? data.brief.trim() : '';
        if (rawResponse === 'NUDGE' || data.brief === 'NUDGE') {
          setIsLoading(false);
          
          if (isFromNudge) {
            // On NUDGE screen: route to GENERAL_PREP (do not loop nudges)
            setConversationAnswers({});
            setBrief(null);
            localStorage.setItem('prelude-prep-state', 'GENERAL_PREP');
            setViewState('conversation');
          } else {
            // On INPUT screen: route to NUDGE
            setConversationAnswers({});
            setBrief(null);
            setForceNudge(true);
            localStorage.setItem('prelude-prep-state', 'NUDGE');
            setViewState('conversation');
          }
          return;
        }
        
        // Parse JSON (strict)
        let parsedBrief: CoachingBriefData;
        let apiInferredType: string | null = null;
        
        try {
          // If data.brief is already an object, use it
          if (typeof data.brief === 'object' && data.brief !== null) {
            const apiBrief: any = data.brief;
            
            // Check if API provided inferred type
            if (apiBrief._inferredType) {
              apiInferredType = apiBrief._inferredType;
              console.log('📥 Frontend received API inference:', {
                apiInferredType: apiInferredType,
                llmClassification: apiBrief._llmClassification,
                llmReason: apiBrief._llmReason
              });
              
              // Clean up metadata fields
              const { _inferredType, _llmClassification, _llmReason, ...cleanBrief } = apiBrief;
              parsedBrief = cleanBrief as CoachingBriefData;
            } else {
              parsedBrief = apiBrief as CoachingBriefData;
            }
          } else if (typeof data.brief === 'string') {
            // Try to parse as JSON
            parsedBrief = JSON.parse(data.brief);
          } else {
            throw new Error('Invalid brief format');
          }
        } catch (parseError) {
          console.error('JSON parsing failed:', parseError);
          // Fallback routing based on source
          if (isFromNudge) {
            localStorage.setItem('prelude-prep-state', 'GENERAL_PREP');
            setViewState('conversation');
          } else {
            setForceNudge(true);
            localStorage.setItem('prelude-prep-state', 'NUDGE');
            setViewState('conversation');
          }
          setIsLoading(false);
          return;
        }
        
        // Determine GENERIC vs RICH - prefer API inference if available
        let prepState: 'REFLECTION_GENERIC' | 'REFLECTION_RICH';
        
        if (apiInferredType) {
          // Use API's inference
          prepState = apiInferredType === 'GENERIC' ? 'REFLECTION_GENERIC' : 'REFLECTION_RICH';
          const lens = (data.brief as any)?._llmClassification || 'NOT PROVIDED';
          console.log('✅ Using API inference:', {
            prepState,
            lens: prepState === 'REFLECTION_RICH' ? lens : 'N/A (GENERIC)',
            classificationReason: (data.brief as any)?._llmReason || 'NOT PROVIDED'
          });
        } else {
          // Fall back to frontend inference
          console.log('⚠️ No API inference, using frontend logic');
          
          // Check if the model included the "general starting point" message
          const strategyText = parsedBrief.strategy_approach?.toLowerCase() || '';
          const goalText = parsedBrief.meeting_goal?.toLowerCase() || '';
          
          // Check for generic framing phrases
          const hasGenericFraming = 
            strategyText.includes('general approach') ||
            strategyText.includes('general starting point') ||
            strategyText.includes('adjust based on what matters') ||
            strategyText.includes('broadly applicable') ||
            strategyText.includes('high-level') ||
            goalText.includes('general approach') ||
            goalText.includes('general starting point') ||
            goalText.includes('broadly applicable') ||
            goalText.includes('high-level');
          
          // Also check if content seems generic (no specific topics, very general language)
          const hasGenericContent = 
            !strategyText.match(/(specific|particular|concrete|exact|precise)/) &&
            (strategyText.includes('generally') || strategyText.includes('typically') || strategyText.includes('usually')) &&
            parsedBrief.talking_points?.length <= 3 &&
            parsedBrief.anticipated_pushback?.length === 0;
          
          prepState = (hasGenericFraming || hasGenericContent)
            ? 'REFLECTION_GENERIC' 
            : 'REFLECTION_RICH';
          
          // Enhanced debug logging
          console.log('📊 Frontend Classification Analysis:', {
            userInput: conversationAnswers.question1?.substring(0, 100),
            hasGenericFraming,
            hasGenericContent,
            prepState,
            strategyText: strategyText.substring(0, 150),
            goalText: goalText.substring(0, 150),
            talkingPointsCount: parsedBrief.talking_points?.length,
            pushbackCount: parsedBrief.anticipated_pushback?.length
          });
        }
        
        // Store parsed JSON and prepState
        console.log('💾 Setting prepState:', prepState);
        setBrief(parsedBrief);
        setPrepState(prepState);
        localStorage.setItem('prelude-prep-state', prepState);
        localStorage.setItem('prelude-brief-draft', JSON.stringify(parsedBrief));
        setViewState('brief');
        
        // Verify state was set
        setTimeout(() => {
          console.log('🔍 State verification:', {
            prepState: prepState,
            storedPrepState: localStorage.getItem('prelude-prep-state'),
            currentPrepState: prepState
          });
        }, 100);
      } else {
        // Fallback to stub generator
        const stubBrief = generateStubBrief(answers);
        setBrief(stubBrief);
        localStorage.setItem('prelude-prep-state', 'REFLECTION_GENERIC');
        setViewState('brief');
      }
    } catch (error) {
      console.error('Error generating brief:', error);
      // Fallback to stub generator
      const stubBrief = generateStubBrief(answers);
      setBrief(stubBrief);
      localStorage.setItem('prelude-prep-state', 'REFLECTION_GENERIC');
      setViewState('brief');
    } finally {
      setIsLoading(false);
    }
  };

  const generateStubBrief = (answers: ConversationAnswers): CoachingBriefData => {
    // Synthesize meeting goal from question 1
    const meetingGoal = answers.question1
      ? answers.question1.length > 100
        ? answers.question1.substring(0, 150).trim() + (answers.question1.length > 150 ? '...' : '')
        : `Successfully navigate ${answers.question1.toLowerCase()}`
      : 'Prepare for and execute a productive meeting';

    // Create presence intention from question 3
    const presenceIntention = answers.question3
      ? answers.question3.length > 80
        ? answers.question3.substring(0, 120).trim() + (answers.question3.length > 120 ? '...' : '')
        : `Show up ${answers.question3.toLowerCase()}`
      : 'Show up with confidence, clarity, and presence';

    // Build strategy from question 2 (what would make it good)
    const strategyApproach = answers.question2
      ? `Focus on ${answers.question2.toLowerCase()}. Approach the conversation with clear objectives, active listening, and a collaborative mindset. Be prepared to adapt while staying aligned with your core goals.`
      : 'Approach with clear objectives, active listening, and a collaborative mindset. Stay focused on outcomes while remaining flexible to the conversation flow.';

    // Extract talking points from question 1
    let talkingPoints: string[] = [];
    if (answers.question1) {
      const sentences = answers.question1
        .split(/[.!?]\s+/)
        .filter((s) => s.trim().length > 15)
        .map((s) => s.trim());
      
      if (sentences.length >= 2) {
        talkingPoints = sentences.slice(0, 4);
      } else if (answers.question1.length > 50) {
        const words = answers.question1.split(/\s+/);
        const chunkSize = Math.ceil(words.length / 3);
        for (let i = 0; i < words.length; i += chunkSize) {
          const chunk = words.slice(i, i + chunkSize).join(' ');
          if (chunk.trim().length > 10) {
            talkingPoints.push(chunk.trim());
          }
        }
        talkingPoints = talkingPoints.slice(0, 4);
      } else {
        talkingPoints = [answers.question1];
      }
    }
    
    if (talkingPoints.length === 0) {
      talkingPoints = [
        'Clarify the main objectives and desired outcomes',
        'Address any questions or concerns proactively',
        'Ensure alignment on next steps and follow-up actions',
      ];
    }

    // Create anticipated pushback from question 4
    const anticipatedPushback: AnticipatedPushback[] = [];
    if (answers.question4) {
      const concern = answers.question4.trim();
      const isQuestion = concern.includes('?');
      
      anticipatedPushback.push({
        question: isQuestion
          ? concern.length > 100
            ? concern.substring(0, 100).trim() + '...'
            : concern
          : `What if ${concern.toLowerCase()}?`,
        goal: 'Address the concern directly while maintaining a constructive, solution-oriented approach',
        suggested_response: concern.length > 200
          ? `Acknowledge the concern: "${concern.substring(0, 100)}..." Then pivot to a solution-focused response that addresses the underlying need while staying aligned with your meeting goals.`
          : `Acknowledge this concern thoughtfully: "${concern}". Respond with empathy and clarity, focusing on finding a path forward that addresses both their concern and your objectives.`,
      });
    }

    return {
      meeting_goal: meetingGoal,
      presence_intention: presenceIntention,
      strategy_approach: strategyApproach,
      talking_points: talkingPoints,
      anticipated_pushback: anticipatedPushback,
    };
  };

  const handleRefineWithCoach = () => {
    setViewState('refine');
  };

  const handleRefine = async (refineText: string) => {
    if (!brief) {
      console.error('❌ handleRefine: No brief available');
      return;
    }
    
    const currentLens = (brief as any)?._llmClassification || 'NOT PROVIDED';
    const currentInferredType = (brief as any)?._inferredType;
    console.log('🔄 handleRefine called with:', {
      refineText: refineText.substring(0, 100),
      hasBrief: !!brief,
      briefMeetingGoal: brief.meeting_goal?.substring(0, 50),
      hasAnswers: Object.keys(conversationAnswers).length > 0,
      currentInferredType: currentInferredType,
      currentLens: currentInferredType === 'RICH' ? currentLens : 'N/A (GENERIC)'
    });
    
    setIsLoading(true);
    try {
      const requestBody = { 
        refineText,
        existingBrief: brief,
        answers: conversationAnswers // Include original input for context
      };
      
      console.log('📤 API Request:', {
        hasRefineText: !!refineText,
        refineTextLength: refineText.length,
        hasExistingBrief: !!requestBody.existingBrief,
        existingBriefKeys: Object.keys(requestBody.existingBrief || {}),
        hasAnswers: !!requestBody.answers,
        answersKeys: Object.keys(requestBody.answers || {})
      });
      
      const response = await fetch('/api/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      console.log('📥 API Response status:', response.status, response.ok);

      if (response.ok) {
        const data = await response.json();
        const responseLens = (data.brief as any)?._llmClassification || 'NOT PROVIDED';
        const responseInferredType = (data.brief as any)?._inferredType;
        console.log('📥 API Response data:', {
          hasBrief: !!data.brief,
          briefType: typeof data.brief,
          briefKeys: data.brief ? Object.keys(data.brief) : null,
          meetingGoal: data.brief?.meeting_goal?.substring(0, 50),
          strategyApproach: data.brief?.strategy_approach?.substring(0, 50),
          inferredType: responseInferredType,
          lens: responseInferredType === 'RICH' ? responseLens : 'N/A (GENERIC)'
        });
        
        const parsedBrief: CoachingBriefData = data.brief;
        
        if (!parsedBrief) {
          console.error('❌ No brief in response data');
          return;
        }
        
        // Get lens from API response metadata
        const parsedLens = (data.brief as any)?._llmClassification || 'NOT PROVIDED';
        const parsedInferredType = (data.brief as any)?._inferredType;
        console.log('✅ Parsed brief:', {
          meeting_goal: parsedBrief.meeting_goal?.substring(0, 50),
          presence_intention: parsedBrief.presence_intention?.substring(0, 50),
          strategy_approach: parsedBrief.strategy_approach?.substring(0, 50),
          talking_points_count: parsedBrief.talking_points?.length,
          pushback_count: parsedBrief.anticipated_pushback?.length,
          inferredType: parsedInferredType,
          lens: parsedInferredType === 'RICH' ? parsedLens : 'N/A (GENERIC)'
        });
        
        // Re-classify as generic or rich
        const strategyText = parsedBrief.strategy_approach?.toLowerCase() || '';
        const goalText = parsedBrief.meeting_goal?.toLowerCase() || '';
        const talkingPointsText = parsedBrief.talking_points?.join(' ').toLowerCase() || '';
        
        const hasGenericFraming = 
          strategyText.includes('general approach') ||
          strategyText.includes('general starting point') ||
          strategyText.includes('adjust based on what matters') ||
          strategyText.includes('broadly applicable') ||
          strategyText.includes('high-level') ||
          goalText.includes('general approach') ||
          goalText.includes('general starting point') ||
          goalText.includes('broadly applicable') ||
          goalText.includes('high-level');
        
        const hasGenericContent = 
          !strategyText.match(/(specific|particular|concrete|exact|precise)/) &&
          (strategyText.includes('generally') || strategyText.includes('typically') || strategyText.includes('usually')) &&
          parsedBrief.talking_points?.length <= 3 &&
          parsedBrief.anticipated_pushback?.length === 0;
        
        const newPrepState: 'REFLECTION_GENERIC' | 'REFLECTION_RICH' = (hasGenericFraming || hasGenericContent)
          ? 'REFLECTION_GENERIC' 
          : 'REFLECTION_RICH';
        
        // Get lens from stored brief metadata if available (for refinement flow)
        const stateLens = (parsedBrief as any)?._llmClassification || (data.brief as any)?._llmClassification || 'NOT PROVIDED';
        console.log('🔄 Updating state:', {
          newPrepState,
          lens: newPrepState === 'REFLECTION_RICH' ? stateLens : 'N/A (GENERIC)',
          briefMeetingGoal: parsedBrief.meeting_goal?.substring(0, 50)
        });
        
        setBrief(parsedBrief);
        setPrepState(newPrepState);
        localStorage.setItem('prelude-prep-state', newPrepState);
        
        // Save updated brief to localStorage
        const saved = localStorage.getItem('prelude-prep');
        if (saved) {
          const data = JSON.parse(saved);
          data.brief = parsedBrief;
          data.prepState = newPrepState;
          localStorage.setItem('prelude-prep', JSON.stringify(data));
          console.log('💾 Saved to localStorage');
        }
        
        console.log('🔄 Setting viewState to brief');
        setLastRefinementText(refineText); // Store refinement text for coach note generation
        setViewState('brief');
        
        // Force a re-render check
        setTimeout(() => {
          console.log('🔍 State check after update:', {
            currentBrief: brief?.meeting_goal?.substring(0, 50),
            viewState: 'brief'
          });
        }, 100);
      } else {
        console.error('Failed to refine brief');
      }
    } catch (error) {
      console.error('Error refining brief:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefineBack = () => {
    setViewState('brief');
  };

  const handleSaveSession = () => {
    console.log('Brief:', brief);
    console.log('Answers:', conversationAnswers);
    // TODO: Save to database
  };

  const handleCancel = () => {
    setConversationAnswers({});
    setBrief(null);
    setViewState('start');
    setForceNudge(false);
    // Clear all Prelude localStorage keys
    localStorage.removeItem('prelude-prep');
    localStorage.removeItem('prelude-prep-state');
    localStorage.removeItem('prelude-input-draft');
    localStorage.removeItem('prelude-nudge-draft');
    localStorage.removeItem('prelude-brief-draft');
    localStorage.removeItem('prelude-view-state');
  };

  // Check if there are saved sessions
  const hasSavedSessions = typeof window !== 'undefined' && localStorage.getItem('prelude-prep') !== null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-50/50">
      {/* Main Content */}
      <main className="pt-20 md:pt-28 lg:pt-32 px-6 pb-12">
        {viewState === 'start' && (
          <div className="max-w-[720px] mx-auto text-center">
            {/* Logo at top center */}
            <div className="mb-12 md:mb-16">
              <Logo6 className="text-lg font-normal text-slate-400" />
            </div>

            {/* Main heading */}
            <h1 className="text-4xl md:text-5xl font-semibold text-slate-800 leading-tight tracking-tight">
              Prepare for your next meeting with clarity and presence.
            </h1>

            {/* Descriptive paragraph */}
            <p className="mt-6 md:mt-8 text-base md:text-lg text-slate-600 leading-relaxed">
              Prelude helps you slow down, get clear on what matters, and walk into the room grounded and intentional.
            </p>
            
            {/* CTA block */}
            <div className="mt-12 md:mt-16 flex flex-col items-center gap-3">
              <button
                onClick={handleStartPrep}
                className="px-8 py-3 bg-slate-700 text-white rounded-lg font-normal hover:bg-slate-800 transition-all duration-200"
              >
                Prep for this meeting
              </button>
              <p className="text-xs text-slate-500">
                Takes - 2-3 minutes
              </p>
            </div>
          </div>
        )}

        {viewState === 'conversation' && !isLoading && (
          <div className="w-full max-w-4xl mx-auto">
            <MeetingPrepConversation
              initialAnswers={conversationAnswers}
              onComplete={handleConversationComplete}
              onCancel={handleCancel}
              forceNudge={forceNudge}
            />
          </div>
        )}

        {isLoading && (
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-12">
            <div className="flex flex-col items-center justify-center space-y-6">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <div className="text-center">
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  Thinking this through with you…
                </h3>
                <p className="text-slate-600 text-sm">
                  This will just take a moment...
                </p>
              </div>
            </div>
          </div>
        )}

        {viewState === 'brief' && brief && !isLoading && (() => {
          if (typeof window !== 'undefined') {
            console.log('🎨 Rendering CoachingBrief with:', {
              briefMeetingGoal: brief.meeting_goal?.substring(0, 50),
              briefStrategy: brief.strategy_approach?.substring(0, 50),
              isGeneric: prepState === 'REFLECTION_GENERIC',
              viewState,
              isLoading,
              briefKeys: Object.keys(brief)
            });
          }
          return (
            <div className="w-full max-w-4xl">
              <CoachingBrief
                brief={brief}
                onBriefChange={setBrief}
                onRefineWithCoach={handleRefineWithCoach}
                onCancel={handleCancel}
                isGeneric={prepState === 'REFLECTION_GENERIC'}
                originalInput={conversationAnswers.question1 || ''}
                refinementText={lastRefinementText}
              />
            </div>
          );
        })()}

        {viewState === 'refine' && !isLoading && (
          <div className="w-full max-w-4xl">
            <RefineScreen
              onRefine={handleRefine}
              onBack={handleRefineBack}
              isLoading={isLoading}
            />
          </div>
        )}
      </main>
    </div>
  );
}
