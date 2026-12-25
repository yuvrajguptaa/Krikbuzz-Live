import { TEAMS, PLAYERS, BOWLER_INDICES } from './players.js';
import { defaultRng } from '../utils/rng.js';

export function formatOvers(legalBalls) {
  const completedOvers = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completedOvers}.${rem}`;
}

export function calculateRunRate(runs, legalBalls) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number((runs / (legalBalls / 6)).toFixed(2));
}

export function calculateRequiredRunRate(runsNeeded, ballsRemaining) {
  if (runsNeeded === null || runsNeeded === undefined || runsNeeded <= 0) return 0;
  if (!ballsRemaining || ballsRemaining <= 0) return 0;
  return Number((runsNeeded / (ballsRemaining / 6)).toFixed(2));
}

export function createInitialInningsScorecard(inningsNum, battingTeamObj, battingPlayers, bowlingTeamObj, bowlingPlayers) {
  const batters = battingPlayers.map((name, idx) => ({
    name,
    team: battingTeamObj.name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    isOut: false,
    dismissal: '',
    isOnStrike: idx === 0,
    isAtCrease: idx === 0 || idx === 1,
    order: idx + 1,
  }));

  const bowlerNames = BOWLER_INDICES.map((i) => bowlingPlayers[i]).filter(Boolean);
  const bowlers = bowlerNames.map((name) => ({
    name,
    team: bowlingTeamObj.name,
    legalBalls: 0,
    overs: '0.0',
    maidens: 0,
    runs: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
    economy: 0,
  }));

  const striker = battingPlayers[0];
  const nonStriker = battingPlayers[1];
  const openingBowler = bowlerNames[0];

  return {
    innings: inningsNum,
    battingTeam: battingTeamObj.name,
    bowlingTeam: bowlingTeamObj.name,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    extras: { wides: 0, noBalls: 0, total: 0 },
    fours: 0,
    sixes: 0,
    batters,
    bowlers,
    oversSummary: [],
    partnerships: [],
    currentPartnership: {
      batters: [striker, nonStriker],
      runs: 0,
      balls: 0,
      wicketNumber: 1,
    },
    fallOfWickets: [],
    striker,
    nonStriker,
    currentBowler: openingBowler,
    previousBowler: '',
    nextBatterIndex: 2,
    isComplete: false,
  };
}

export function createInitialMatchState(matchId = 'demo', options = {}) {
  const maxOvers = options.maxOvers ?? 20;
  const cycle = options.cycle ?? 1;
  const lastSeq = options.lastSeq ?? 0;

  const firstInnings = createInitialInningsScorecard(
    1,
    TEAMS.teamA,
    PLAYERS.teamA,
    TEAMS.teamB,
    PLAYERS.teamB
  );

  return {
    matchId,
    title: `${TEAMS.teamA.name} vs ${TEAMS.teamB.name} — Simulated T20`,
    format: 'T20',
    maxOvers,
    isSimulated: true,
    venue: 'Simulated Stadium (Virtual Match Centre)',
    teams: TEAMS,
    players: PLAYERS,
    currentInnings: 1,
    cycle,
    currentScore: {
      battingTeam: firstInnings.battingTeam,
      bowlingTeam: firstInnings.bowlingTeam,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: 0,
      requiredRunRate: 0,
      runsNeeded: null,
      ballsRemaining: maxOvers * 6,
      target: null,
      striker: firstInnings.striker,
      nonStriker: firstInnings.nonStriker,
      currentBowler: firstInnings.currentBowler,
      recentBalls: [],
    },
    inningsScorecards: [firstInnings],
    lastSeq,
    currentOver: 0,
    predictionWindow: {
      innings: 1,
      over: 1,
      isOpen: true,
      lockedOvers: [],
    },
    status: 'live',
    statusText: `${TEAMS.teamA.name} batting first (Cycle #${cycle} · Simulated)`,
    result: '',
    winner: '',
    target: null,
  };
}

export function pickNextBowler(scorecard) {
  const candidates = scorecard.bowlers.filter(
    (b) => b.name !== scorecard.currentBowler && b.legalBalls < 24
  );
  if (candidates.length === 0) {
    const anyAvailable = scorecard.bowlers.find((b) => b.name !== scorecard.currentBowler);
    return anyAvailable ? anyAvailable.name : scorecard.currentBowler;
  }
  // Prefer bowler with fewest balls bowled for balanced T20 rotation
  candidates.sort((a, b) => a.legalBalls - b.legalBalls);
  return candidates[0].name;
}

export function rollDeliveryOutcome(rng = defaultRng) {
  const r = rng();
  if (r < 0.04) {
    return { batterRuns: 0, extras: 1, extrasType: 'wide', isLegal: false, isWicket: false, dismissalType: '' };
  }
  if (r < 0.06) {
    const nbRoll = rng();
    const batterRuns = nbRoll < 0.45 ? 0 : nbRoll < 0.72 ? 1 : nbRoll < 0.88 ? 4 : 6;
    return { batterRuns, extras: 1, extrasType: 'noball', isLegal: false, isWicket: false, dismissalType: '' };
  }
  if (r < 0.32) {
    return { batterRuns: 0, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  if (r < 0.64) {
    return { batterRuns: 1, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  if (r < 0.745) {
    return { batterRuns: 2, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  if (r < 0.76) {
    return { batterRuns: 3, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  if (r < 0.885) {
    return { batterRuns: 4, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  if (r < 0.95) {
    return { batterRuns: 6, extras: 0, extrasType: 'none', isLegal: true, isWicket: false, dismissalType: '' };
  }
  const dismissals = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];
  const dismissalType = dismissals[Math.floor(rng() * dismissals.length)];
  return { batterRuns: 0, extras: 0, extrasType: 'none', isLegal: true, isWicket: true, dismissalType };
}

function makeBallLabel(outcome) {
  if (outcome.isWicket) return 'W';
  if (outcome.extrasType === 'wide') return outcome.extras > 1 ? `WD+${outcome.extras - 1}` : 'WD';
  if (outcome.extrasType === 'noball') return outcome.batterRuns > 0 ? `NB+${outcome.batterRuns}` : 'NB';
  return String(outcome.batterRuns);
}

/**
 * Pure, deterministic state transition for a single cricket delivery.
 * Does NOT mutate the input matchState object; returns { nextState, ballEvent, settledOver, inningsEnded, matchEnded }.
 */
export function applyDelivery(matchState, options = {}) {
  const rng = options.rng ?? defaultRng;
  const forcedOutcome = options.forcedOutcome ?? null;
  // JSON clone guarantees plain JS objects even when passed a Mongoose lean doc
  const state = JSON.parse(JSON.stringify(matchState));

  if (state.status === 'completed') {
    throw new Error('Cannot apply delivery to a completed match. Restart cycle first.');
  }

  // Ensure second innings exists if we were in innings_break
  if (state.status === 'innings_break') {
    state.status = 'live';
    state.currentInnings = 2;
    const secondInnings = createInitialInningsScorecard(
      2,
      state.teams.teamB,
      state.players.teamB,
      state.teams.teamA,
      state.players.teamA
    );
    state.inningsScorecards.push(secondInnings);
    state.predictionWindow = {
      innings: 2,
      over: 1,
      isOpen: true,
      lockedOvers: state.predictionWindow.lockedOvers || [],
    };
    state.currentScore.recentBalls = [];
  }

  const inningsIdx = state.currentInnings - 1;
  const scorecard = state.inningsScorecards[inningsIdx];
  if (!scorecard) {
    throw new Error(`Missing scorecard for innings ${state.currentInnings}`);
  }

  const outcome = forcedOutcome ? { ...forcedOutcome } : rollDeliveryOutcome(rng);
  const totalRuns = outcome.batterRuns + outcome.extras;
  const maxBalls = (state.maxOvers ?? 20) * 6;

  // Determine the 1-indexed over BEFORE incrementing legalBalls
  const activeOver = Math.floor(scorecard.legalBalls / 6) + 1;

  // Lock the prediction window for this over on its VERY FIRST delivery (including illegal deliveries!)
  const alreadyLocked = state.predictionWindow.lockedOvers.some(
    (entry) => entry.innings === state.currentInnings && entry.over === activeOver
  );
  let overJustLocked = null;
  if (!alreadyLocked) {
    state.predictionWindow.lockedOvers.push({
      innings: state.currentInnings,
      over: activeOver,
      lockedAt: new Date().toISOString(),
    });
    // Next over becomes the upcoming open window if within match overs
    const nextOpenOver = activeOver + 1;
    if (nextOpenOver <= state.maxOvers) {
      state.predictionWindow.innings = state.currentInnings;
      state.predictionWindow.over = nextOpenOver;
      state.predictionWindow.isOpen = true;
    } else {
      state.predictionWindow.isOpen = false;
    }
    overJustLocked = { innings: state.currentInnings, over: activeOver };
  }

  // Locate active batter and bowler
  const batter = scorecard.batters.find((b) => b.name === scorecard.striker);
  const nonStriker = scorecard.batters.find((b) => b.name === scorecard.nonStriker);
  const bowler = scorecard.bowlers.find((b) => b.name === scorecard.currentBowler);

  const label = makeBallLabel(outcome);

  // Update runs & extras
  scorecard.runs += totalRuns;
  if (outcome.extras > 0) {
    scorecard.extras.total += outcome.extras;
    if (outcome.extrasType === 'wide') {
      scorecard.extras.wides += outcome.extras;
      if (bowler) bowler.wides += 1;
    } else if (outcome.extrasType === 'noball') {
      scorecard.extras.noBalls += outcome.extras;
      if (bowler) bowler.noBalls += 1;
    }
  }

  if (batter) {
    batter.runs += outcome.batterRuns;
    if (outcome.isLegal) {
      batter.balls += 1;
    }
    if (outcome.batterRuns === 4) {
      batter.fours += 1;
      scorecard.fours += 1;
    } else if (outcome.batterRuns === 6) {
      batter.sixes += 1;
      scorecard.sixes += 1;
    }
    batter.strikeRate = batter.balls > 0 ? Number(((batter.runs / batter.balls) * 100).toFixed(2)) : 0;
  }

  if (bowler) {
    bowler.runs += totalRuns;
    if (outcome.isLegal) {
      bowler.legalBalls += 1;
      bowler.overs = formatOvers(bowler.legalBalls);
    }
    if (outcome.isWicket) {
      bowler.wickets += 1;
    }
    bowler.economy = calculateRunRate(bowler.runs, bowler.legalBalls);
  }

  // Update legalBalls count
  if (outcome.isLegal) {
    scorecard.legalBalls += 1;
  }
  const ballInOver = scorecard.legalBalls % 6 === 0 && scorecard.legalBalls > 0 && outcome.isLegal
    ? 6
    : scorecard.legalBalls % 6;

  scorecard.overs = formatOvers(scorecard.legalBalls);
  scorecard.runRate = calculateRunRate(scorecard.runs, scorecard.legalBalls);

  // Update partnership
  if (!scorecard.currentPartnership) {
    scorecard.currentPartnership = {
      batters: [scorecard.striker, scorecard.nonStriker],
      runs: 0,
      balls: 0,
      wicketNumber: scorecard.wickets + 1,
    };
  }
  scorecard.currentPartnership.runs += totalRuns;
  if (outcome.isLegal) {
    scorecard.currentPartnership.balls += 1;
  }

  // Update over summary
  let overSummary = scorecard.oversSummary.find((o) => o.over === activeOver);
  if (!overSummary) {
    overSummary = {
      over: activeOver,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: 0,
      bowler: scorecard.currentBowler,
      isComplete: false,
      events: [],
    };
    scorecard.oversSummary.push(overSummary);
  }
  overSummary.runs += totalRuns;
  overSummary.extras += outcome.extras;
  if (outcome.isLegal) overSummary.legalBalls += 1;
  if (outcome.isWicket) overSummary.wickets += 1;
  overSummary.events.push(label);

  // Handle wicket
  const battingPlayers = state.currentInnings === 1 ? state.players.teamA : state.players.teamB;
  if (outcome.isWicket) {
    scorecard.wickets += 1;
    if (batter) {
      batter.isOut = true;
      batter.isAtCrease = false;
      batter.isOnStrike = false;
      batter.dismissal = `${outcome.dismissalType} b ${scorecard.currentBowler}`;
    }
    scorecard.fallOfWickets.push({
      wicket: scorecard.wickets,
      runs: scorecard.runs,
      overs: scorecard.overs,
      batter: batter?.name || scorecard.striker,
    });
    // Record completed partnership
    scorecard.partnerships.push({ ...scorecard.currentPartnership });

    if (scorecard.wickets < 10 && scorecard.nextBatterIndex < battingPlayers.length) {
      const newBatterName = battingPlayers[scorecard.nextBatterIndex];
      scorecard.nextBatterIndex += 1;
      const newBatter = scorecard.batters.find((b) => b.name === newBatterName);
      if (newBatter) {
        newBatter.isAtCrease = true;
        newBatter.isOnStrike = true;
      }
      scorecard.striker = newBatterName;
      scorecard.currentPartnership = {
        batters: [scorecard.striker, scorecard.nonStriker],
        runs: 0,
        balls: 0,
        wicketNumber: scorecard.wickets + 1,
      };
    } else {
      scorecard.striker = '';
      scorecard.currentPartnership = null;
    }
  } else if (outcome.batterRuns % 2 === 1) {
    // Rotate strike on odd batter runs
    if (batter && nonStriker) {
      batter.isOnStrike = false;
      nonStriker.isOnStrike = true;
      const prevStriker = scorecard.striker;
      scorecard.striker = scorecard.nonStriker;
      scorecard.nonStriker = prevStriker;
    }
  }

  // Check over completion
  const overCompleted = outcome.isLegal && scorecard.legalBalls > 0 && scorecard.legalBalls % 6 === 0;
  let settledOver = null;
  if (overCompleted) {
    overSummary.isComplete = true;
    if (overSummary.runs === 0 && bowler) {
      bowler.maidens += 1;
    }
    settledOver = {
      cycle: state.cycle,
      innings: state.currentInnings,
      over: activeOver,
      actualRuns: overSummary.runs,
    };

    // Rotate strike at end of over
    if (scorecard.striker && scorecard.nonStriker) {
      const sObj = scorecard.batters.find((b) => b.name === scorecard.striker);
      const nsObj = scorecard.batters.find((b) => b.name === scorecard.nonStriker);
      if (sObj) sObj.isOnStrike = false;
      if (nsObj) nsObj.isOnStrike = true;
      const tmp = scorecard.striker;
      scorecard.striker = scorecard.nonStriker;
      scorecard.nonStriker = tmp;
    }

    // Rotate bowler
    scorecard.previousBowler = scorecard.currentBowler;
    scorecard.currentBowler = pickNextBowler(scorecard);
    state.currentOver = activeOver;
  }

  // Check innings / match completion
  const ballsRemaining = Math.max(0, maxBalls - scorecard.legalBalls);
  const targetReached = state.currentInnings === 2 && state.target !== null && scorecard.runs >= state.target;
  const allOut = scorecard.wickets >= 10;
  const oversFinished = scorecard.legalBalls >= maxBalls;
  const inningsCompleted = targetReached || allOut || oversFinished;
  let matchCompleted = false;

  if (inningsCompleted && !overCompleted) {
    // Incomplete final over (all out or target reached mid-over) — finalize its summary
    overSummary.isComplete = true;
    settledOver = {
      cycle: state.cycle,
      innings: state.currentInnings,
      over: activeOver,
      actualRuns: overSummary.runs,
      incompleteOver: true,
    };
  }

  if (inningsCompleted) {
    scorecard.isComplete = true;
    if (scorecard.currentPartnership) {
      scorecard.partnerships.push({ ...scorecard.currentPartnership });
      scorecard.currentPartnership = null;
    }

    if (state.currentInnings === 1) {
      state.target = scorecard.runs + 1;
      state.status = 'innings_break';
      state.statusText = `Innings break · ${state.teams.teamB.name} need ${state.target} runs to win`;
      state.predictionWindow = {
        innings: 2,
        over: 1,
        isOpen: true,
        lockedOvers: state.predictionWindow.lockedOvers || [],
      };
    } else {
      matchCompleted = true;
      state.status = 'completed';
      state.predictionWindow.isOpen = false;
      const innings1Runs = state.inningsScorecards[0]?.runs ?? 0;
      const innings2Runs = scorecard.runs;
      if (innings2Runs >= state.target) {
        const wicketsLeft = Math.max(1, 10 - scorecard.wickets);
        state.winner = state.teams.teamB.name;
        state.result = `${state.teams.teamB.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
      } else if (innings2Runs === innings1Runs) {
        state.winner = 'Tie';
        state.result = 'Match tied!';
      } else {
        const runsMargin = innings1Runs - innings2Runs;
        state.winner = state.teams.teamA.name;
        state.result = `${state.teams.teamA.name} won by ${runsMargin} run${runsMargin === 1 ? '' : 's'}`;
      }
      state.statusText = `${state.result} (Simulated · Cycle #${state.cycle})`;
    }
  } else if (state.currentInnings === 2 && state.target !== null) {
    const runsNeeded = Math.max(0, state.target - scorecard.runs);
    state.statusText = `${scorecard.battingTeam} need ${runsNeeded} runs in ${ballsRemaining} balls`;
  } else {
    state.statusText = `${scorecard.battingTeam} ${scorecard.runs}/${scorecard.wickets} (${scorecard.overs} ov) · Simulated`;
  }

  // Strictly increasing global sequence number (NEVER resets across cycles)
  const nextSeq = (state.lastSeq ?? 0) + 1;
  state.lastSeq = nextSeq;

  const runsNeeded = state.currentInnings === 2 && state.target !== null
    ? Math.max(0, state.target - scorecard.runs)
    : null;
  const requiredRunRate = state.currentInnings === 2 && state.target !== null
    ? calculateRequiredRunRate(runsNeeded, ballsRemaining)
    : 0;

  const recentBalls = [...(state.currentScore.recentBalls || []), label].slice(-12);

  state.currentScore = {
    battingTeam: scorecard.battingTeam,
    bowlingTeam: scorecard.bowlingTeam,
    runs: scorecard.runs,
    wickets: scorecard.wickets,
    legalBalls: scorecard.legalBalls,
    overs: scorecard.overs,
    runRate: scorecard.runRate,
    requiredRunRate,
    runsNeeded,
    ballsRemaining,
    target: state.target,
    striker: scorecard.striker,
    nonStriker: scorecard.nonStriker,
    currentBowler: scorecard.currentBowler,
    recentBalls,
  };

  const ballEvent = {
    matchId: state.matchId,
    seq: nextSeq,
    cycle: state.cycle,
    innings: state.currentInnings,
    over: activeOver,
    ball: ballInOver,
    battingTeam: scorecard.battingTeam,
    bowlingTeam: scorecard.bowlingTeam,
    batter: batter?.name || scorecard.striker || 'Batter',
    bowler: bowler?.name || scorecard.currentBowler || 'Bowler',
    batterRuns: outcome.batterRuns,
    extras: outcome.extras,
    extrasType: outcome.extrasType,
    totalRuns,
    isLegal: outcome.isLegal,
    isWicket: outcome.isWicket,
    dismissalType: outcome.dismissalType,
    isBoundary: outcome.batterRuns === 4 || outcome.batterRuns === 6,
    overCompleted,
    inningsCompleted,
    matchCompleted,
    scoreSnapshot: {
      runs: scorecard.runs,
      wickets: scorecard.wickets,
      legalBalls: scorecard.legalBalls,
      overs: scorecard.overs,
      runRate: scorecard.runRate,
      requiredRunRate,
      target: state.target,
      runsNeeded,
      battingTeam: scorecard.battingTeam,
      bowlingTeam: scorecard.bowlingTeam,
    },
    label,
    commentary: '',
    commentaryStatus: 'pending',
    commentaryAttempts: 0,
    commentaryProvider: '',
    generatedAt: new Date(),
  };

  return {
    nextState: state,
    ballEvent,
    settledOver,
    overJustLocked,
    inningsCompleted,
    matchCompleted,
  };
}

/**
 * Starts a brand new cycle while strictly preserving lastSeq.
 */
export function restartMatchCycle(previousMatchState) {
  return createInitialMatchState(previousMatchState.matchId, {
    maxOvers: previousMatchState.maxOvers ?? 20,
    cycle: (previousMatchState.cycle ?? 1) + 1,
    lastSeq: previousMatchState.lastSeq ?? 0,
  });
}

export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predictedBucket === actualBucket) {
    return { actualBucket, points: 10, outcome: 'exact' };
  }
  const order = ['0-5', '6-10', '11+'];
  const diff = Math.abs(order.indexOf(predictedBucket) - order.indexOf(actualBucket));
  if (diff === 1) {
    return { actualBucket, points: 3, outcome: 'adjacent' };
  }
  return { actualBucket, points: 0, outcome: 'miss' };
}
