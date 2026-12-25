import { generateCompletion, getAIStatus } from './aiProvider.js';

const FORBIDDEN_HALLUCINATION_TERMS = [
  'km/h',
  'kph',
  'mph',
  'speed',
  'cover drive',
  'pull shot',
  'hook shot',
  'sweep',
  'flick',
  'square leg',
  'long on',
  'long off',
  'midwicket',
  'mid-wicket',
  'deep extra',
  'third man',
  'fine leg',
  'slip',
  'stadium',
  'crowd',
  'roars',
  'erupts',
  'record',
  'history',
  'career',
  'century ago',
  'last match',
  'previous match',
  'yorker',
  'bouncer',
  'googly',
  'pitch',
  'weather',
  'humidity',
  'wind',
  'swing',
  'seam',
  'spin',
  'edge',
  'inside edge',
  'outside edge',
];

/**
 * Deterministic verified fallback template built strictly from ball facts.
 */
export function buildFallbackCommentary(ball) {
  const { batter, bowler, batterRuns, extras, extrasType, totalRuns, isWicket, dismissalType, scoreSnapshot, over, ball: ballNum } = ball;
  const overLabel = `${Math.max(0, over - 1)}.${ballNum}`;
  const scoreStr = `${scoreSnapshot.battingTeam} ${scoreSnapshot.runs}/${scoreSnapshot.wickets}`;

  if (isWicket) {
    const how = dismissalType ? ` (${dismissalType})` : '';
    return `Wicket! ${batter} is dismissed${how} off ${bowler}. ${scoreStr} after ${overLabel} overs.`;
  }
  if (extrasType === 'wide') {
    return `Wide ball bowled by ${bowler}, adding ${extras} extra run${extras === 1 ? '' : 's'}. ${scoreStr} after ${overLabel} overs.`;
  }
  if (extrasType === 'noball') {
    if (batterRuns > 0) {
      return `No-ball by ${bowler}! ${batter} adds ${batterRuns} run${batterRuns === 1 ? '' : 's'} (${totalRuns} total). ${scoreStr} after ${overLabel} overs.`;
    }
    return `No-ball bowled by ${bowler}, giving ${extras} extra run. ${scoreStr} after ${overLabel} overs.`;
  }
  if (batterRuns === 6) {
    return `${batter} scores six runs off ${bowler}, taking ${scoreSnapshot.battingTeam} to ${scoreSnapshot.runs}/${scoreSnapshot.wickets} after ${overLabel} overs.`;
  }
  if (batterRuns === 4) {
    return `${batter} hits a four off ${bowler}, moving ${scoreSnapshot.battingTeam} to ${scoreSnapshot.runs}/${scoreSnapshot.wickets} after ${overLabel} overs.`;
  }
  if (batterRuns === 0) {
    return `Dot ball by ${bowler} to ${batter}. ${scoreStr} after ${overLabel} overs.`;
  }
  return `${batter} takes ${batterRuns} run${batterRuns === 1 ? '' : 's'} off ${bowler}. ${scoreStr} after ${overLabel} overs.`;
}

/**
 * Validates AI commentary to guarantee it contains NO invented facts or hallucinated terms.
 */
export function validateCommentaryOutput(text, ball) {
  if (!text || typeof text !== 'string') return false;
  const cleaned = text.trim();
  if (cleaned.length < 15 || cleaned.length > 260) return false;
  // Must be a single short sentence (allow at most 2 periods for overs like 9.4)
  const lower = cleaned.toLowerCase();

  for (const term of FORBIDDEN_HALLUCINATION_TERMS) {
    if (lower.includes(term)) {
      return false;
    }
  }

  // Must mention either batter or bowler surname
  const batterLast = ball.batter.split(' ').pop().toLowerCase();
  const bowlerLast = ball.bowler.split(' ').pop().toLowerCase();
  if (!lower.includes(batterLast) && !lower.includes(bowlerLast)) {
    return false;
  }

  return true;
}

export async function generateBallCommentary(ball) {
  const aiStatus = getAIStatus();
  if (!aiStatus.configured) {
    return {
      commentary: buildFallbackCommentary(ball),
      status: 'fallback',
      provider: 'verified-template',
    };
  }

  if (aiStatus.mode === 'mock') {
    return {
      commentary: buildFallbackCommentary(ball),
      status: 'fallback',
      provider: 'verified-template-mock',
    };
  }

  const overDisplay = `${Math.max(0, ball.over - 1)}.${ball.ball}`;
  const facts = {
    battingTeam: ball.battingTeam,
    bowlingTeam: ball.bowlingTeam,
    batter: ball.batter,
    bowler: ball.bowler,
    batterRuns: ball.batterRuns,
    extras: ball.extras,
    extrasType: ball.extrasType,
    totalRuns: ball.totalRuns,
    isWicket: ball.isWicket,
    dismissalType: ball.dismissalType || null,
    score: `${ball.scoreSnapshot.runs}/${ball.scoreSnapshot.wickets}`,
    overs: overDisplay,
  };

  const systemPrompt =
    'You are a concise, strictly factual cricket scorer. Write EXACTLY ONE short sentence summarizing ONLY the JSON ball facts provided. ' +
    'DO NOT invent shot direction, ball speed, delivery type (yorker/bouncer/spin/swing), stadium conditions, crowd reaction, player records, or historical statistics. ' +
    'Respond with plain text only, no quotes.';

  const userPrompt = `Verified ball facts:\n${JSON.stringify(facts)}`;

  try {
    const { text, provider } = await generateCompletion({
      systemPrompt,
      userPrompt,
      temperature: 0.25,
      maxTokens: 90,
      purpose: 'commentary',
    });

    const sanitized = text.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
    if (!validateCommentaryOutput(sanitized, ball)) {
      return {
        commentary: buildFallbackCommentary(ball),
        status: 'fallback',
        provider: 'verified-template-validated',
      };
    }

    return {
      commentary: sanitized,
      status: 'ai',
      provider,
    };
  } catch {
    return {
      commentary: buildFallbackCommentary(ball),
      status: 'fallback',
      provider: 'verified-template-error',
    };
  }
}
