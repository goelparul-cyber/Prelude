import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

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

type CoachingBrief = {
  meeting_goal: string;
  presence_intention: string;
  strategy_approach: string;
  talking_points: string[];
  anticipated_pushback: AnticipatedPushback[];
  language_you_can_borrow?: string[]; // Optional array of 1-2 example opener lines
  opening_coach_note?: string; // Optional opening coach note (2-3 sentences) that matches emotional tone
};

export async function POST(request: NextRequest) {
  try {
    const { 
      answers, 
      refineText, 
      existingBrief 
    }: { 
      answers?: ConversationAnswers;
      refineText?: string;
      existingBrief?: CoachingBrief;
    } = await request.json();

    // Check if this is a refinement request
    const isRefinement = !!refineText && !!existingBrief;

    // Debug logging
    console.log('🔵 API Route - Request received:', {
      isRefinement,
      hasRefineText: !!refineText,
      refineText: refineText?.substring(0, 100),
      hasExistingBrief: !!existingBrief,
      existingBriefKeys: existingBrief ? Object.keys(existingBrief) : null,
      hasAnswers: !!answers,
      answersKeys: answers ? Object.keys(answers) : null
    });
    
    if (isRefinement) {
      console.log('🔵 Refinement request details:', {
        refineText: refineText?.substring(0, 200),
        existingBriefMeetingGoal: existingBrief?.meeting_goal?.substring(0, 50),
        existingBriefStrategy: existingBrief?.strategy_approach?.substring(0, 50),
        originalInput: answers?.question1?.substring(0, 100)
      });
    }

    // If no API key, return stub
    if (!process.env.OPENAI_API_KEY) {
      if (isRefinement) {
        return NextResponse.json({
          brief: existingBrief || generateStubBrief({}),
        });
      }
      const safeAnswers = answers || {};
      return NextResponse.json({
        brief: generateStubBrief(safeAnswers),
      });
    }

    // Build prompt based on mode
    if (isRefinement) {
      // Refinement mode: update existing brief
      return handleRefinement(refineText!, existingBrief!, answers);
    }

    // Original mode: generate from answers
    if (!answers) {
      return NextResponse.json(
        { error: 'Answers are required for initial brief generation' },
        { status: 400 }
      );
    }

    // Build prompt from answers
    const userInput = answers.question1 || '';
    
    // Check if input involves emotional/vulnerable content
    const hasEmotionalContent = userInput && 
      (userInput.toLowerCase().match(/(nervous|worried|anxious|scared|vulnerable|stakes|risk|promotion|feedback|growth|not promoted|rejected|difficult|hard|tough|uncomfortable)/i) !== null);
    
    // Check if input is likely generic (just meeting type + person, no specifics)
    const isLikelyGeneric = userInput && 
      (userInput.toLowerCase().match(/^(i have|i'm having|i've got|meeting with|one on one|1-1|1:1).*(with|with my|with a)\s+(manager|director|peer|boss|colleague|team|client)/i) !== null) &&
      !userInput.toLowerCase().match(/(about|to discuss|to talk|to align|to decide|nervous|worried|concern|feedback|promotion|raise|project|priority|goal|outcome|decision)/i);
    
    const prompt = `You are an executive coach helping someone prepare for an important meeting. Based on their conversation, create a comprehensive, actionable coaching brief.

CONVERSATION SUMMARY:
- Context for this meeting (who's involved, why it's happening, why it matters now): ${answers?.question1 || 'Not provided'}
- What would make them walk out feeling good: ${answers?.question2 || 'Not provided'}
- How they want to show up: ${answers?.question3 || 'Not provided'}
- Concerns or things to be careful of: ${answers?.question4 || 'None'}

${isLikelyGeneric ? 'IMPORTANT: The user input appears to be generic (just names a meeting type and person without specifics). Generate GENERIC guidance with high-level, broadly applicable content. You MUST include the phrase "This is a general approach to meeting prep" or "general starting point" in your strategy_approach field to signal this is generic guidance.' : ''}

INSTRUCTIONS:
0. **opening_coach_note**: ${isLikelyGeneric ? 'Leave this as an empty string "" - do NOT create an opening coach note for generic inputs.' : 'CRITICAL: Generate a short coach note (2-3 sentences max) that matches the emotional tone of the situation. Classify into ONE category: 1) Anxious/vulnerable (nerves, conflict, trust repair) - validate difficulty, normalize emotion, ground the user. 2) Positive but stretching (promotion, new role, increased visibility) - acknowledge milestone, express confidence, frame as opportunity. 3) Neutral/practical (routine check-ins, alignment, planning) - calm, focused, pragmatic. The note should set the emotional posture for the rest of the page. If the situation clearly fits one category, use that tone. If uncertain, default to neutral/practical.'}
1. **meeting_goal**: ${isLikelyGeneric ? 'Create a high-level, broadly applicable goal statement. Do NOT assume specific topics or outcomes. Use natural, conversational language that reflects what you heard them say.' : 'Write this as if you are reflecting back what you heard them say, not documenting a formal objective. Use natural, conversational language. Instead of "You would like this meeting to reaffirm your support..." try "You want to make sure they know you care about their well-being, and also help them figure out what to focus on." Use shorter sentences. Use "you" and "they" naturally. Make it feel like a coach summarizing what matters to them, not a corporate goal statement. Avoid phrases like "effectively", "reaffirm", "prioritize their tasks and responsibilities" - use simpler, more human words.'}
2. **presence_intention**: ${isLikelyGeneric ? 'Create a high-level, broadly applicable intention. Use natural, spoken language as if talking to the user.' : 'Use natural, spoken language. Write as if you are talking directly to the user, not documenting traits. Avoid corporate adjectives (e.g., "collaborative partner", "strategic thinker") unless the user used them first. Soften and humanize the language. For example, instead of "Show up as a collaborative partner", try "You want to come across as someone who listens and works together" or similar natural phrasing.'}
3. **strategy_approach**: ${isLikelyGeneric ? 'Create a high-level, broadly applicable approach. You MUST include the phrase "This is a general approach to meeting prep" or "general starting point" or "adjust based on what matters most in your situation" to signal this is generic guidance.' : hasEmotionalContent ? 'CRITICAL: You MUST start this field with emotional acknowledgment. Begin with a sentence that acknowledges the difficulty or emotional weight (e.g., "It makes sense to feel nervous about broaching this topic again after not being promoted..." or "This is a vulnerable conversation, and it\'s understandable that you\'re feeling this way..."). Normalize their concern. THEN provide guidance that prioritizes relational flow over step-by-step instruction. Write as guidance someone could hold in mind during the conversation, not a checklist. Frame it as support, not instruction.' : 'Create guidance that prioritizes relational flow over step-by-step instruction. Write as guidance someone could hold in mind during the conversation, not a checklist. Focus on how to be in the conversation, not what to say in sequence.'}
4. **talking_points**: Leave this as an empty array [] - do NOT create talking points for MVP.
5. **anticipated_pushback**: Leave this as an empty array [] - do NOT create pushback scenarios for MVP.
6. **language_you_can_borrow**: ${isLikelyGeneric ? 'Leave this as an empty array [] - do NOT create example language for generic inputs.' : 'Optional: Include 1-2 short example opener lines (1-2 sentences each) that the user can directly say. These should be warm, human, non-formal, not "corporate", and appropriate to the meeting context (e.g., bridge-building with a rival manager, promotion conversation, peer feedback). Do NOT frame them as "the right thing to say" - present them as helpful starting points. If not applicable, use an empty array [].'}

Return ONLY valid JSON in this exact structure:
{
  "opening_coach_note": "...",
  "meeting_goal": "...",
  "presence_intention": "...",
  "strategy_approach": "...",
  "talking_points": [],
  "anticipated_pushback": [],
  "language_you_can_borrow": []
}

IMPORTANT: 
- opening_coach_note: Generate a short coach note (2-3 sentences max) that matches the emotional tone. Classify into: 1) Anxious/vulnerable, 2) Positive but stretching, or 3) Neutral/practical. If not applicable (e.g., generic input), use an empty string "".
- talking_points must be an empty array []
- anticipated_pushback must be an empty array []

${isLikelyGeneric ? 'Be high-level and broadly applicable. Do NOT assume specifics. You MUST include generic framing language in strategy_approach.' : 'Be thoughtful, specific, and actionable. Don\'t use generic placeholder text.'}`;

    let responseText = '{}';
    let brief: CoachingBrief;

    try {
      // Try with a model that supports JSON mode
      const completion = await openai.chat.completions.create({
        model: 'gpt-4-turbo', // gpt-4-turbo supports JSON mode
        messages: [
        {
          role: 'system',
          content: `You are an experienced executive coach with deep expertise in helping leaders prepare for high-stakes meetings. Your coaching briefs are thoughtful, specific, and actionable. You synthesize conversational input into structured guidance that helps people show up at their best.

COACHING POSTURE (MUST FOLLOW):

Before giving any structured guidance, always begin from the user's emotional and human perspective.

If the input involves:
- nerves, feedback, growth, or promotion
- potential relational risk
- vulnerability or stakes

Then the guidance MUST:
- Start by acknowledging the difficulty or emotional weight of the situation
- Normalize the user's concern (e.g., "It makes sense to feel…")
- Frame the prep as support, not instruction

Do NOT jump straight into outcomes or strategy without this acknowledgment.

OPENING COACH NOTE RULE (MUST FOLLOW):

Before the structured guidance, generate a short coach note that matches the emotional tone of the situation.

Classify the situation into ONE of the following:

1) Anxious / vulnerable
Examples:
- nerves, anxiety, fear
- feedback, conflict, difficult conversations
- repairing trust, past issues, relational tension

Opening tone:
- Validate difficulty
- Normalize emotion
- Ground the user

Example patterns:
"It makes sense to feel nervous…"
"This is a hard conversation to step into…"

2) Positive but stretching
Examples:
- promotion
- new role or expanded scope
- first meeting with a senior leader in a new dynamic
- increased visibility or responsibility

Opening tone:
- Acknowledge the milestone
- Express confidence and steadiness
- Frame the moment as an opportunity

Example patterns:
"Congratulations on the promotion…"
"This is an exciting transition…"
"This is a meaningful step forward…"

3) Neutral / practical
Examples:
- routine check-ins
- alignment meetings
- planning or execution discussions

Opening tone:
- Calm, focused, pragmatic

Example patterns:
"A little preparation can help you walk in clear and grounded…"

The opening coach note should:
- Match the category (1, 2, or 3)
- Be 2–3 sentences max
- Set emotional posture for the rest of the page
- Be included in the "opening_coach_note" field of your JSON response

STRICT GATING RULE:

Before generating guidance, you MUST assess whether the input contains actionable meeting context.

Actionable context requires at least ONE of the following:
- Topic/agenda: What will be discussed (specific subject matter, not just "meeting")
- Concrete outcome/decision: What they want to achieve or decide (specific result, not vague)
- Concern/risk: A specific worry, challenge, or thing to be careful of
- Relationship/role: Who's involved and why it matters (specific people, dynamics, stakes)
- Constraints: Time pressure, political dynamics, or other specific limitations

IMPORTANT: Generic phrases do NOT count as actionable context:
- "help me prepare" → NOT actionable
- "I have a meeting" → NOT actionable
- "I need to prepare" → NOT actionable
- "team meeting" → NOT actionable (just a type)
- "1-1 with my manager" → NOT actionable (just names a type and person)
- "I have a one on one with my manager" → NOT actionable (just names a type and person)
- "Meeting with a director" → NOT actionable (just names a type and person)
- "One on one with my boss" → NOT actionable (just names a type and person)

CRITICAL: If the input ONLY names:
- A meeting type (1-1, one-on-one, meeting, sync, call, etc.)
- AND a person/role (manager, director, peer, boss, colleague, team, client, etc.)
- WITHOUT any of: topic/agenda, outcome/goal, concern, why it matters, or constraints

Then you MUST respond with EXACTLY: NUDGE
(No additional text, no JSON, just the word "NUDGE")

If the input:
- Only names a meeting type without specifics
- Contains only generic preparation requests
- Lacks any of the actionable context elements listed above

Then you MUST respond with EXACTLY: NUDGE
(No additional text, no JSON, just the word "NUDGE")

PRIMARY COACHING LENS CHECK (MUST FOLLOW):

If the input contains actionable context, BEFORE generating guidance, decide whether you can confidently choose ONE primary coaching lens for this meeting.

Valid coaching lenses:
- Clarity: Need to understand, clarify, or get clear on something
- Alignment: Need to align, sync, or get on the same page
- Influence: Need to persuade, advocate, or influence an outcome
- Confidence/Presence: Nervous, anxious, or need to show up with confidence
- Decision-making: Need to make a decision or choose between options

You may choose a lens ONLY if the user input clearly implies it.
If the input is meeting-related but does not clearly point to a primary lens, treat it as GENERIC.

Examples:
- "1-1 with a peer" → GENERIC
- "1-1 with a peer about feedback" → Clarity or Influence
- "Meeting with my manager, I'm nervous" → Confidence/Presence
- "Sync to align on Q1 priorities" → Alignment
- "Need to decide between two options" → Decision-making

If the input is GENERIC:
- Generate guidance, but keep it high-level and broadly applicable.
- Do NOT assume specifics.
- Signal that this is a general starting point (e.g., "This is a general approach to meeting prep. Adjust based on what matters most in your situation.").

If the input supports a clear primary lens:
- Generate normal guidance focused on that lens.
- Tailor your brief to emphasize that lens throughout (meeting_goal, strategy_approach, etc.).

CRITICAL FOR ALL GUIDANCE:
When generating the strategy_approach field, if the input involves nerves, feedback, growth, promotion, relational risk, vulnerability, or stakes, you MUST:
- Start the strategy_approach field by acknowledging the difficulty or emotional weight
- Normalize the user's concern (e.g., "It makes sense to feel nervous about broaching this topic again after not being promoted...")
- Then provide the strategic framework
- Frame the prep as support, not instruction
Do NOT jump straight into tactics without this emotional acknowledgment.

If the input contains actionable context, generate the coaching brief as JSON. Always respond with valid JSON only (or "NUDGE"), no markdown formatting or code blocks.

FIELD-LEVEL COACHING POSTURE REQUIREMENT:
The strategy_approach field MUST begin with emotional acknowledgment if the input involves nerves, feedback, growth, promotion, relational risk, vulnerability, or stakes. Start with phrases like "It makes sense to feel..." or "This is a vulnerable conversation..." before providing tactical guidance.

CRITICAL: You MUST include a classification field in your JSON response:
{
  "classification": "GENERIC" | "Clarity" | "Alignment" | "Influence" | "Confidence/Presence" | "Decision-making",
  "classification_reason": "Brief explanation of why you chose this classification",
  "opening_coach_note": "...",
  "meeting_goal": "...",
  "presence_intention": "...",
  "strategy_approach": "...",
  "talking_points": [],
  "anticipated_pushback": [],
  "language_you_can_borrow": []
}`,
        },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' },
      });

      responseText = completion.choices[0]?.message?.content || '{}';
      
      // Check if model responded with NUDGE guardrail (even in JSON mode, model might return NUDGE)
      const trimmedResponse = responseText.trim();
      if (trimmedResponse === 'NUDGE' || trimmedResponse === '"NUDGE"') {
        if (process.env.NODE_ENV === 'development') {
          console.log('✅ LLM correctly returned NUDGE (JSON mode path)');
        }
        return NextResponse.json({ brief: 'NUDGE' });
      }
      
      // Debug logging
      if (process.env.NODE_ENV === 'development') {
        console.log('⚠️ LLM returned JSON (not NUDGE), first 200 chars:', trimmedResponse.substring(0, 200));
      }
    } catch (modelError: any) {
      // If JSON mode not supported, try without it and parse manually
      if (modelError?.error?.param === 'response_format' || modelError?.status === 400) {
        console.log('JSON mode not supported, trying without response_format...');
        try {
          const completion = await openai.chat.completions.create({
            model: 'gpt-4', // Fallback to regular gpt-4
            messages: [
              {
                role: 'system',
                content: `You are an experienced executive coach with deep expertise in helping leaders prepare for high-stakes meetings. Your coaching briefs are thoughtful, specific, and actionable. You synthesize conversational input into structured guidance that helps people show up at their best.

COACHING POSTURE (MUST FOLLOW):

Before giving any structured guidance, always begin from the user's emotional and human perspective.

If the input involves:
- nerves, feedback, growth, or promotion
- potential relational risk
- vulnerability or stakes

Then the guidance MUST:
- Start by acknowledging the difficulty or emotional weight of the situation
- Normalize the user's concern (e.g., "It makes sense to feel…")
- Frame the prep as support, not instruction

Do NOT jump straight into outcomes or strategy without this acknowledgment.

OPENING COACH NOTE RULE (MUST FOLLOW):

Before the structured guidance, generate a short coach note that matches the emotional tone of the situation.

Classify the situation into ONE of the following:

1) Anxious / vulnerable
Examples:
- nerves, anxiety, fear
- feedback, conflict, difficult conversations
- repairing trust, past issues, relational tension

Opening tone:
- Validate difficulty
- Normalize emotion
- Ground the user

Example patterns:
"It makes sense to feel nervous…"
"This is a hard conversation to step into…"

2) Positive but stretching
Examples:
- promotion
- new role or expanded scope
- first meeting with a senior leader in a new dynamic
- increased visibility or responsibility

Opening tone:
- Acknowledge the milestone
- Express confidence and steadiness
- Frame the moment as an opportunity

Example patterns:
"Congratulations on the promotion…"
"This is an exciting transition…"
"This is a meaningful step forward…"

3) Neutral / practical
Examples:
- routine check-ins
- alignment meetings
- planning or execution discussions

Opening tone:
- Calm, focused, pragmatic

Example patterns:
"A little preparation can help you walk in clear and grounded…"

The opening coach note should:
- Match the category (1, 2, or 3)
- Be 2–3 sentences max
- Set emotional posture for the rest of the page
- Be included in the "opening_coach_note" field of your JSON response

STRICT GATING RULE:

Before generating guidance, you MUST assess whether the input contains actionable meeting context.

Actionable context requires at least ONE of the following:
- Topic/agenda: What will be discussed (specific subject matter, not just "meeting")
- Concrete outcome/decision: What they want to achieve or decide (specific result, not vague)
- Concern/risk: A specific worry, challenge, or thing to be careful of
- Relationship/role: Who's involved and why it matters (specific people, dynamics, stakes)
- Constraints: Time pressure, political dynamics, or other specific limitations

IMPORTANT: Generic phrases do NOT count as actionable context:
- "help me prepare" → NOT actionable
- "I have a meeting" → NOT actionable
- "I need to prepare" → NOT actionable
- "team meeting" → NOT actionable (just a type)
- "1-1 with my manager" → NOT actionable (just names a type and person)
- "I have a one on one with my manager" → NOT actionable (just names a type and person)
- "Meeting with a director" → NOT actionable (just names a type and person)
- "One on one with my boss" → NOT actionable (just names a type and person)

CRITICAL: If the input ONLY names:
- A meeting type (1-1, one-on-one, meeting, sync, call, etc.)
- AND a person/role (manager, director, peer, boss, colleague, team, client, etc.)
- WITHOUT any of: topic/agenda, outcome/goal, concern, why it matters, or constraints

Then you MUST respond with EXACTLY: NUDGE
(No additional text, no JSON, just the word "NUDGE")

If the input:
- Only names a meeting type without specifics
- Contains only generic preparation requests
- Lacks any of the actionable context elements listed above

Then you MUST respond with EXACTLY: NUDGE
(No additional text, no JSON, just the word "NUDGE")

PRIMARY COACHING LENS CHECK (MUST FOLLOW):

If the input contains actionable context, BEFORE generating guidance, decide whether you can confidently choose ONE primary coaching lens for this meeting.

Valid coaching lenses:
- Clarity: Need to understand, clarify, or get clear on something
- Alignment: Need to align, sync, or get on the same page
- Influence: Need to persuade, advocate, or influence an outcome
- Confidence/Presence: Nervous, anxious, or need to show up with confidence
- Decision-making: Need to make a decision or choose between options

You may choose a lens ONLY if the user input clearly implies it.
If the input is meeting-related but does not clearly point to a primary lens, treat it as GENERIC.

Examples:
- "1-1 with a peer" → GENERIC
- "1-1 with a peer about feedback" → Clarity or Influence
- "Meeting with my manager, I'm nervous" → Confidence/Presence
- "Sync to align on Q1 priorities" → Alignment
- "Need to decide between two options" → Decision-making

If the input is GENERIC:
- Generate guidance, but keep it high-level and broadly applicable.
- Do NOT assume specifics.
- Signal that this is a general starting point (e.g., "This is a general approach to meeting prep. Adjust based on what matters most in your situation.").

If the input supports a clear primary lens:
- Generate normal guidance focused on that lens.
- Tailor your brief to emphasize that lens throughout (meeting_goal, strategy_approach, etc.).

CRITICAL FOR ALL GUIDANCE:
When generating the strategy_approach field, if the input involves nerves, feedback, growth, promotion, relational risk, vulnerability, or stakes, you MUST:
- Start the strategy_approach field by acknowledging the difficulty or emotional weight
- Normalize the user's concern (e.g., "It makes sense to feel nervous about broaching this topic again after not being promoted...")
- Then provide the strategic framework
- Frame the prep as support, not instruction
Do NOT jump straight into tactics without this emotional acknowledgment.

If the input contains actionable context, generate the coaching brief as JSON. CRITICAL: Respond with ONLY valid JSON (or "NUDGE"), no markdown, no code blocks, no explanations. Start with { and end with }.`,
              },
              {
                role: 'user',
                content: prompt,
              },
            ],
            temperature: 0.7,
          });

          responseText = completion.choices[0]?.message?.content || '{}';
          
          // Check if model responded with NUDGE guardrail
          const trimmedResponse = responseText.trim();
          if (trimmedResponse === 'NUDGE' || trimmedResponse === '"NUDGE"') {
            return NextResponse.json({ brief: 'NUDGE' });
          }
          
          // Try to extract JSON from markdown code blocks if present
          const jsonMatch = responseText.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || responseText.match(/(\{[\s\S]*\})/);
          if (jsonMatch) {
            responseText = jsonMatch[1];
          }
        } catch (fallbackError) {
          console.error('Error with fallback model:', fallbackError);
          // Use stub generator
          const safeAnswers = answers || {};
          return NextResponse.json({
            brief: generateStubBrief(safeAnswers),
          });
        }
      } else {
        throw modelError;
      }
    }

    try {
      const parsedResponse: any = JSON.parse(responseText);
      brief = parsedResponse;
      
      // Log LLM's classification decision
      if (parsedResponse.classification || parsedResponse.classification_reason) {
        console.log('🎯 LLM Classification Decision:', {
          classification: parsedResponse.classification || 'NOT PROVIDED',
          classification_reason: parsedResponse.classification_reason || 'NOT PROVIDED',
          userInput: answers?.question1?.substring(0, 150)
        });
      } else {
        console.log('⚠️ LLM did not provide classification field');
      }
      
      // Remove classification fields from brief (they're metadata only)
      const { classification, classification_reason, ...briefWithoutClassification } = parsedResponse;
      
      // Log what we inferred vs what LLM said
      const strategyText = brief.strategy_approach?.toLowerCase() || '';
      const goalText = brief.meeting_goal?.toLowerCase() || '';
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
      
      const inferredType = hasGenericFraming ? 'GENERIC' : 'RICH';
      console.log('🔍 Classification Analysis:', {
        llmClassification: classification || 'NOT PROVIDED',
        llmReason: classification_reason || 'NOT PROVIDED',
        inferredType: inferredType,
        hasGenericFraming: hasGenericFraming,
        strategyText: strategyText.substring(0, 150),
        goalText: goalText.substring(0, 150),
        match: classification === 'GENERIC' ? (inferredType === 'GENERIC' ? '✅ MATCH' : '❌ MISMATCH') : 'N/A',
        userInput: answers?.question1?.substring(0, 150),
        finalDecision: inferredType // This is what we'll use
      });
      
      // Store classification info in brief object for frontend to use
      brief = {
        ...briefWithoutClassification,
        _inferredType: inferredType,
        _llmClassification: classification,
        _llmReason: classification_reason
      };
    } catch (e) {
      console.error('❌ Failed to parse JSON response:', e);
      console.error('Response text:', responseText.substring(0, 500));
      // Fallback to stub if parsing fails
      brief = generateStubBrief(answers || {});
    }

    // Validate and ensure all fields exist
    // Preserve metadata fields (_inferredType, etc.) if they exist
    const metadataFields: any = {};
    if ((brief as any)._inferredType) metadataFields._inferredType = (brief as any)._inferredType;
    if ((brief as any)._llmClassification) metadataFields._llmClassification = (brief as any)._llmClassification;
    if ((brief as any)._llmReason) metadataFields._llmReason = (brief as any)._llmReason;
    
    brief = {
      opening_coach_note: brief.opening_coach_note || '',
      meeting_goal: brief.meeting_goal || answers?.question1 || 'Prepare for an important meeting',
      presence_intention: brief.presence_intention || answers?.question3 || 'Show up with confidence and clarity',
      strategy_approach: brief.strategy_approach || answers?.question2 || 'Focus on clear communication',
      talking_points: Array.isArray(brief.talking_points) ? brief.talking_points : [],
      anticipated_pushback: Array.isArray(brief.anticipated_pushback) ? brief.anticipated_pushback : [],
      language_you_can_borrow: Array.isArray(brief.language_you_can_borrow) ? brief.language_you_can_borrow : [],
      ...metadataFields // Preserve metadata
    };

    const inferredType = (brief as any)._inferredType;
    const lens = (brief as any)._llmClassification || 'NOT PROVIDED';
    console.log('📤 Returning brief to frontend:', {
      hasBrief: !!brief,
      hasInferredType: !!inferredType,
      inferredType: inferredType,
      willBeGeneric: inferredType === 'GENERIC' ? 'YES' : 'NO',
      lens: inferredType === 'RICH' ? lens : 'N/A (GENERIC)',
      classificationReason: (brief as any)._llmReason || 'NOT PROVIDED'
    });

    return NextResponse.json({ brief });
  } catch (error) {
    console.error('Error generating brief:', error);
    
    // Extract answers from request if possible
    let answers: ConversationAnswers = {};
    try {
      const body = await request.json();
      answers = body.answers || {};
    } catch (e) {
      // Ignore
    }

    // Return stub on error
    return NextResponse.json({
      brief: generateStubBrief(answers),
    });
  }
}

function generateStubBrief(answers: ConversationAnswers): CoachingBrief {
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
    // Try to extract meaningful points
    const sentences = answers.question1
      .split(/[.!?]\s+/)
      .filter((s) => s.trim().length > 15)
      .map((s) => s.trim());
    
    if (sentences.length >= 2) {
      talkingPoints = sentences.slice(0, 4);
    } else if (answers.question1.length > 50) {
      // Split long text into chunks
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
    // Try to extract a question/concern from their answer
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
}

async function handleRefinement(refineText: string, existingBrief: CoachingBrief, originalAnswers?: ConversationAnswers): Promise<NextResponse> {
  try {
    const systemPrompt = `You are an experienced executive coach with deep expertise in helping leaders prepare for high-stakes meetings. Your coaching briefs are thoughtful, specific, and actionable.

COACHING POSTURE (MUST FOLLOW):

Before giving any structured guidance, always begin from the user's emotional and human perspective.

If the input involves:
- nerves, feedback, growth, or promotion
- potential relational risk
- vulnerability or stakes

Then the guidance MUST:
- Start by acknowledging the difficulty or emotional weight of the situation
- Normalize the user's concern (e.g., "It makes sense to feel…")
- Frame the prep as support, not instruction

Do NOT jump straight into outcomes or strategy without this acknowledgment.

REFINEMENT MODE:

You are updating an existing coaching brief based on user feedback. Your task:
1. Read the existing brief carefully
2. Incorporate the refinement input provided by the user
3. Keep parts of the existing brief that still fit
4. Adjust or replace parts that no longer fit based on the refinement
5. If the refinement adds missing context, use it to become more specific
6. Do NOT invent specifics not implied by the refinement text
7. Output valid JSON only (no markdown, no code blocks)

FIELD-LEVEL REQUIREMENTS:
- meeting_goal: Write this as if you are reflecting back what you heard them say, not documenting a formal objective. Use natural, conversational language with shorter sentences. Use "you" and "they" naturally. Make it feel like a coach summarizing what matters to them, not a corporate goal statement. Avoid stiff phrases like "effectively", "reaffirm", "prioritize their tasks and responsibilities" - use simpler, more human words. Instead of "You would like this meeting to reaffirm your support..." try "You want to make sure they know you care about their well-being, and also help them figure out what to focus on."
- presence_intention: Use natural, spoken language. Write as if you are talking directly to the user, not documenting traits. Avoid corporate adjectives unless the user used them first.
- strategy_approach: Prioritize relational flow over step-by-step instruction. Write as guidance someone could hold in mind during the conversation, not a checklist. If the input involves nerves, feedback, growth, promotion, relational risk, vulnerability, or stakes, start with emotional acknowledgment.

The refinement input may indicate:
- What feels off or doesn't fit
- What matters most to the user
- A different goal or outcome they care about
- How they want to show up differently
- Missing context that should be incorporated

Return ONLY valid JSON in this exact structure:
{
  "classification": "GENERIC" | "Clarity" | "Alignment" | "Influence" | "Confidence/Presence" | "Decision-making",
  "classification_reason": "Brief explanation of why you chose this classification",
  "opening_coach_note": "...",
  "meeting_goal": "...",
  "presence_intention": "...",
  "strategy_approach": "...",
  "talking_points": [],
  "anticipated_pushback": [],
  "language_you_can_borrow": []
}

IMPORTANT: 
- opening_coach_note: Generate a short coach note (2-3 sentences max) that matches the emotional tone. Classify into: 1) Anxious/vulnerable, 2) Positive but stretching, or 3) Neutral/practical. If not applicable, use an empty string "".
- talking_points must be an empty array []
- anticipated_pushback must be an empty array []
- language_you_can_borrow: Optional array of 1-2 short example opener lines (1-2 sentences each) that the user can directly say. These should be warm, human, non-formal, not "corporate", and appropriate to the meeting context. Only include this field if the input is meeting-related and you can provide helpful example language. If not applicable, use an empty array [].`;

    const originalInputSection = originalAnswers ? `
ORIGINAL USER INPUT:
- Context for this meeting: ${originalAnswers.question1 || 'Not provided'}
- What would make them walk out feeling good: ${originalAnswers.question2 || 'Not provided'}
- How they want to show up: ${originalAnswers.question3 || 'Not provided'}
- Concerns or things to be careful of: ${originalAnswers.question4 || 'None'}
` : '';

    const userPrompt = `ORIGINAL USER INPUT:${originalInputSection}

EXISTING COACHING BRIEF:
${JSON.stringify(existingBrief, null, 2)}

USER REFINEMENT INPUT:
${refineText}

Update the coaching brief based on:
1. The original user input (for context)
2. The existing coaching brief (what was generated)
3. The refinement input (what the user wants to change)

Keep parts of the existing brief that still fit with both the original input and the refinement. Adjust or replace parts that no longer fit based on the refinement. If the refinement adds missing context, use it to become more specific.

FIELD-LEVEL REQUIREMENTS:
- meeting_goal: Write this as if you are reflecting back what you heard them say, not documenting a formal objective. Use natural, conversational language with shorter sentences. Avoid stiff phrases like "effectively", "reaffirm", "prioritize their tasks and responsibilities" - use simpler, more human words.
- presence_intention: Use natural, spoken language. Avoid corporate adjectives unless the user used them first.
- strategy_approach: Prioritize relational flow over step-by-step instruction. Write as guidance to hold in mind, not a checklist.

Output valid JSON only. talking_points and anticipated_pushback must be empty arrays [].`;

    let responseText = '{}';
    let brief: CoachingBrief;

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        response_format: { type: 'json_object' },
      });

      responseText = completion.choices[0]?.message?.content || '{}';
    } catch (modelError: any) {
      // Fallback to regular gpt-4 without JSON mode
      if (modelError?.error?.param === 'response_format' || modelError?.status === 400) {
        try {
          const completion = await openai.chat.completions.create({
            model: 'gpt-4',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.7,
          });

          responseText = completion.choices[0]?.message?.content || '{}';
          
          // Try to extract JSON from markdown code blocks
          const jsonMatch = responseText.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/) || responseText.match(/(\{[\s\S]*\})/);
          if (jsonMatch) {
            responseText = jsonMatch[1];
          }
        } catch (fallbackError) {
          console.error('Error with fallback model:', fallbackError);
          // Return existing brief as fallback
          return NextResponse.json({ brief: existingBrief });
        }
      } else {
        throw modelError;
      }
    }

    try {
      const parsedResponse: any = JSON.parse(responseText);
      
      // Extract classification if present
      const classification = parsedResponse.classification;
      const classificationReason = parsedResponse.classification_reason;
      
      // Determine inferred type (similar to main generation flow)
      const strategyText = parsedResponse.strategy_approach?.toLowerCase() || '';
      const goalText = parsedResponse.meeting_goal?.toLowerCase() || '';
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
      
      const inferredType = hasGenericFraming ? 'GENERIC' : 'RICH';
      const lens = classification || 'NOT PROVIDED';
      
      // Remove classification fields from brief (they're metadata only)
      const { classification: _, classification_reason: __, ...briefWithoutClassification } = parsedResponse;
      
      // Store classification info in brief object for frontend to use
      brief = {
        ...briefWithoutClassification,
        _inferredType: inferredType,
        _llmClassification: classification,
        _llmReason: classificationReason
      } as any;
      
      console.log('✅ Refinement - Parsed brief:', {
        meeting_goal: brief.meeting_goal?.substring(0, 50),
        strategy_approach: brief.strategy_approach?.substring(0, 50),
        talking_points_count: brief.talking_points?.length,
        pushback_count: brief.anticipated_pushback?.length,
        inferredType: inferredType,
        lens: inferredType === 'RICH' ? lens : 'N/A (GENERIC)',
        classificationReason: classificationReason || 'NOT PROVIDED'
      });
    } catch (e) {
      console.error('❌ Failed to parse JSON response:', e);
      console.error('Response text:', responseText);
      // Return existing brief as fallback
      return NextResponse.json({ brief: existingBrief });
    }

    const refinementLens = (brief as any)?._llmClassification || 'NOT PROVIDED';
    const refinementInferredType = (brief as any)?._inferredType;
    console.log('📤 Refinement - Returning brief:', {
      meeting_goal: brief.meeting_goal?.substring(0, 50),
      inferredType: refinementInferredType,
      lens: refinementInferredType === 'RICH' ? refinementLens : 'N/A (GENERIC)'
    });
    return NextResponse.json({ brief });
  } catch (error) {
    console.error('Error refining brief:', error);
    // Return existing brief as fallback
    return NextResponse.json({ brief: existingBrief });
  }
}

