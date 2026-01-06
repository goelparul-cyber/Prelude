'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import MeetingPrepConversation from '@/components/MeetingPrepConversation';
import CoachingBrief from '@/components/CoachingBrief';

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
};

type ViewState = 'start' | 'conversation' | 'brief';

export default function ThreadPage() {
  const params = useParams();
  const threadId = params.id as string;

  const [viewState, setViewState] = useState<ViewState>('start');
  const [conversationAnswers, setConversationAnswers] = useState<ConversationAnswers>({});
  const [brief, setBrief] = useState<CoachingBriefData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(`prep-${threadId}`);
    if (saved) {
      const data = JSON.parse(saved);
      setConversationAnswers(data.answers || {});
      setBrief(data.brief || null);
      if (data.viewState) {
        setViewState(data.viewState);
      }
    }
  }, [threadId]);

  // Save to localStorage whenever state changes
  useEffect(() => {
    if (viewState !== 'start' || Object.keys(conversationAnswers).length > 0 || brief) {
      localStorage.setItem(`prep-${threadId}`, JSON.stringify({
        answers: conversationAnswers,
        brief,
        viewState,
      }));
    }
  }, [conversationAnswers, brief, viewState, threadId]);

  const handleStartPrep = () => {
    setViewState('conversation');
  };

  const handleConversationComplete = (answers: ConversationAnswers) => {
    setConversationAnswers(answers);
    // Generate brief
    generateBrief(answers);
  };

  const generateBrief = async (answers: ConversationAnswers) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });

      if (response.ok) {
        const data = await response.json();
        setBrief(data.brief);
        setViewState('brief');
      } else {
        // Fallback to stub generator
        const stubBrief = generateStubBrief(answers);
        setBrief(stubBrief);
        setViewState('brief');
      }
    } catch (error) {
      // Fallback to stub generator
      const stubBrief = generateStubBrief(answers);
      setBrief(stubBrief);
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
    setViewState('conversation');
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
    localStorage.removeItem(`prep-${threadId}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 p-6">
      <div className="max-w-4xl mx-auto">
        {viewState === 'start' && (
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg shadow-slate-200/50 p-8">
            <h1 className="text-2xl font-semibold text-slate-900 mb-4">Meeting Prep</h1>
            <p className="text-slate-600 mb-6">
              Let's prepare for this meeting together. I'll guide you through a few questions to help you show up at your best.
            </p>
            <button
              onClick={handleStartPrep}
              className="px-7 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-blue-700 transition-all duration-200 shadow-md shadow-blue-500/30 hover:shadow-lg hover:shadow-blue-500/40"
            >
              Prep for this meeting
            </button>
          </div>
        )}

        {viewState === 'conversation' && !isLoading && (
          <MeetingPrepConversation
            initialAnswers={conversationAnswers}
            onComplete={handleConversationComplete}
            onCancel={handleCancel}
          />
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

        {viewState === 'brief' && brief && !isLoading && (
          <CoachingBrief
            brief={brief}
            onBriefChange={setBrief}
            onRefineWithCoach={handleRefineWithCoach}
            onSaveSession={handleSaveSession}
            onCancel={handleCancel}
          />
        )}
      </div>
    </div>
  );
}

