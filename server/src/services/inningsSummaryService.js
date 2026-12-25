import { InningsSummary } from '../models/InningsSummary.js';
import { generateCompletion, getAIStatus } from './aiProvider.js';
import { eventBus } from './eventBus.js';
import { logger } from '../config/logger.js';

function buildFallbackSummary(scorecard) {
  const topBatter = [...scorecard.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const keyBowler = [...scorecard.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  )[0];
  const bestOver = [...scorecard.oversSummary].sort((a, b) => b.runs - a.runs)[0];

  const scoreSummary = `${scorecard.battingTeam} posted ${scorecard.runs}/${scorecard.wickets} in ${scorecard.overs} overs (RR ${scorecard.runRate}).`;
  const highlights = [
    scoreSummary,
    topBatter
      ? `Top batter: ${topBatter.name} scored ${topBatter.runs} off ${topBatter.balls} balls (${topBatter.fours}x4, ${topBatter.sixes}x6).`
      : `Team hit ${scorecard.fours} fours and ${scorecard.sixes} sixes.`,
    keyBowler && keyBowler.wickets > 0
      ? `Key bowler: ${keyBowler.name} took ${keyBowler.wickets}/${keyBowler.runs} in ${keyBowler.overs} overs.`
      : bestOver
        ? `Highest scoring over: Over ${bestOver.over} produced ${bestOver.runs} runs.`
        : `Extras conceded: ${scorecard.extras.total}.`,
  ];

  return {
    scoreSummary,
    highlights,
    topBatter: topBatter
      ? {
          name: topBatter.name,
          runs: topBatter.runs,
          balls: topBatter.balls,
          fours: topBatter.fours,
          sixes: topBatter.sixes,
          strikeRate: topBatter.strikeRate,
        }
      : null,
    keyBowler: keyBowler
      ? {
          name: keyBowler.name,
          wickets: keyBowler.wickets,
          runs: keyBowler.runs,
          overs: keyBowler.overs,
          economy: keyBowler.economy,
        }
      : null,
    source: 'fallback',
  };
}

export async function generateAndBroadcastInningsSummary(matchState, inningsNumber) {
  const scorecard = matchState.inningsScorecards.find((i) => i.innings === inningsNumber);
  if (!scorecard) return null;

  const base = buildFallbackSummary(scorecard);
  let highlights = base.highlights;
  let source = 'fallback';

  const aiStatus = getAIStatus();
  if (aiStatus.configured && aiStatus.mode === 'live') {
    try {
      const res = await generateCompletion({
        systemPrompt:
          'Generate exactly 3 short factual cricket innings highlights as JSON: {"highlights":["...","...","..."]}. Use ONLY the provided stats.',
        userPrompt: JSON.stringify({
          team: scorecard.battingTeam,
          runs: scorecard.runs,
          wickets: scorecard.wickets,
          overs: scorecard.overs,
          topBatter: base.topBatter,
          keyBowler: base.keyBowler,
          fours: scorecard.fours,
          sixes: scorecard.sixes,
        }),
        jsonMode: true,
        maxTokens: 160,
        purpose: 'innings_summary',
      });
      const parsed = JSON.parse(res.text);
      if (Array.isArray(parsed?.highlights) && parsed.highlights.length === 3) {
        highlights = parsed.highlights.map((h) => String(h).slice(0, 180));
        source = 'ai';
      }
    } catch {
      // Keep verified fallback summary
    }
  }

  try {
    const doc = await InningsSummary.findOneAndUpdate(
      { matchId: matchState.matchId, cycle: matchState.cycle, innings: inningsNumber },
      {
        $set: {
          battingTeam: scorecard.battingTeam,
          bowlingTeam: scorecard.bowlingTeam,
          scoreSummary: base.scoreSummary,
          highlights,
          topBatter: base.topBatter,
          keyBowler: base.keyBowler,
          source,
          dataSeq: matchState.lastSeq,
          generatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    eventBus.publish(matchState.matchId, {
      type: 'innings_summary',
      matchId: matchState.matchId,
      summary: doc,
    });

    logger.info({ matchId: matchState.matchId, innings: inningsNumber }, 'Published innings summary');
    return doc;
  } catch (err) {
    logger.warn({ err: err.message }, 'Failed to persist innings summary');
    return null;
  }
}
