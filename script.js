// Change a group's minimum score here and the whole page follows.
const GROUP_MINIMUM_SCORES = {
  A: 42000,
  B: 60000,
  C: 60000,
};

// The group selected when the page opens, also used for the example under "Holding the territory".
const DEFAULT_GROUP = 'B';
const EXAMPLE_SCORE = 180000;

// These match the bot's settings. If they change there, change them here too.
const STAGES_PER_RUN = 3;
const HOURS_BETWEEN_UPDATES = 2;
const LOCKDOWN_HOURS = 6;
const MAX_HOLD_HOURS = 24;
const SCORE_DROP = 12000;
const MAX_SCORE = 195000;
const BASE_COINS = 100;
const BONUS_COINS = 10;
const POINTS_PER_BONUS = 15000;

const getElement = id => document.getElementById(id);
const formatNumber = number => number.toLocaleString('en-US');

function countBonuses(score, minimumScore) {
  return Math.floor((score - minimumScore) / POINTS_PER_BONUS);
}

function coinsForScore(score, minimumScore) {
  return BASE_COINS + BONUS_COINS * countBonuses(score, minimumScore);
}

// Returns every update until the hold ends. Each one pays first, then lowers the score.
function simulateHold(startingScore, minimumScore) {
  const updates = [];
  let score = startingScore;

  for (let hour = HOURS_BETWEEN_UPDATES; hour <= MAX_HOLD_HOURS; hour += HOURS_BETWEEN_UPDATES) {
    const scoreBefore = score;
    const coins = coinsForScore(score, minimumScore);

    if (hour >= LOCKDOWN_HOURS) {
      score -= SCORE_DROP;
    }

    updates.push({ hour, coins, scoreBefore, scoreAfter: score });

    if (score < minimumScore) {
      break;
    }
  }

  return updates;
}

function totalCoins(updates) {
  return updates.reduce((total, update) => total + update.coins, 0);
}


// Group minimum scores

function selectedMinimumScore(menuId) {
  return GROUP_MINIMUM_SCORES[getElement(menuId).value];
}

function fillGroupMenu(id) {
  const menu = getElement(id);
  for (const group of Object.keys(GROUP_MINIMUM_SCORES)) {
    const isSelected = group === DEFAULT_GROUP;
    menu.add(new Option(`Group ${group}`, group, isSelected, isSelected));
  }
}

function createMinimumScoreRow([group, minimumScore]) {
  const stageMinimum = Math.floor(minimumScore / STAGES_PER_RUN);
  return `<tr><td>${group}</td><td>${formatNumber(stageMinimum)}</td><td>${formatNumber(minimumScore)}</td></tr>`;
}

function fillMinimumScores() {
  getElement('minimum-scores').innerHTML =
    Object.entries(GROUP_MINIMUM_SCORES).map(createMinimumScoreRow).join('');
}

function fillPayoutExample() {
  const minimumScore = GROUP_MINIMUM_SCORES[DEFAULT_GROUP];
  getElement('example-points-above').textContent = formatNumber(EXAMPLE_SCORE - minimumScore);
  getElement('example-steps').textContent = countBonuses(EXAMPLE_SCORE, minimumScore);
  getElement('example-coins').textContent = coinsForScore(EXAMPLE_SCORE, minimumScore);
}


// Payout chart

function drawHourLabels() {
  let labels = '';
  for (let hour = HOURS_BETWEEN_UPDATES; hour <= MAX_HOLD_HOURS; hour += HOURS_BETWEEN_UPDATES) {
    labels += `<span>${hour}h</span>`;
  }
  getElement('chart-hours').innerHTML = labels;
}

function createBar(update) {
  const className = update.hour <= LOCKDOWN_HOURS ? 'bar lockdown' : 'bar';
  const height = update.scoreBefore / MAX_SCORE * 100;
  const tooltip = `${update.hour}h: ${formatNumber(update.scoreBefore)} points`;

  return `<div class="${className}" style="height: ${height}%" title="${tooltip}">${update.coins}</div>`;
}

function updateChart() {
  const slider = getElement('chart-score');
  const minimumScore = selectedMinimumScore('chart-group');
  slider.min = minimumScore;

  const score = Number(slider.value);
  const updates = simulateHold(score, minimumScore);
  const coins = formatNumber(totalCoins(updates));
  const endHour = updates.at(-1).hour;

  const emptyBarCount = MAX_HOLD_HOURS / HOURS_BETWEEN_UPDATES - updates.length;
  const emptyBars = '<div class="bar ended">0</div>'.repeat(emptyBarCount);

  getElement('chart-score-label').textContent = formatNumber(score);
  getElement('chart-bars').innerHTML = updates.map(createBar).join('') + emptyBars;
  getElement('chart-summary').textContent = endHour < MAX_HOLD_HOURS
    ? `If nobody takes it, this run earns ${coins} Gear Coins. It drops below the minimum after ${endHour} hours.`
    : `Held for the full ${MAX_HOLD_HOURS} hours, this run earns ${coins} Gear Coins.`;
}


// Gear Coin calculator

function readNumber(id) {
  const text = getElement(id).value.replace(/[,\s]/g, '');
  const isNumber = /^\d+(\.\d+)?$/.test(text);
  return isNumber ? Number(text) : NaN;
}

function showMessage(id, message) {
  getElement(id).innerHTML = `<small>${message}</small>`;
}

function showCoins(id, updates, details) {
  const lines = [...details];
  if (updates.length > 0) {
    lines.push('Payments: ' + updates.map(update => update.coins).join(' + '));
  }

  getElement(id).innerHTML =
    `<b>${formatNumber(totalCoins(updates))} coins</b>` +
    lines.map(line => `<small>${line}</small>`).join('');
}

function showCoinsUntilScore(updates, startingScore, minimumScore) {
  const lowerScore = readNumber('lower-score');
  if (!(lowerScore < startingScore)) {
    showMessage('lower-score-result', 'Enter a score lower than the starting score.');
    return;
  }

  const index = updates.findIndex(update => update.scoreAfter <= lowerScore);
  if (index === -1) {
    const finalScore = formatNumber(updates.at(-1).scoreBefore);
    showCoins('lower-score-result', updates, [
      `It never gets that low. The hold ends at ${MAX_HOLD_HOURS} hours, and the score is ${finalScore} at the last payment.`,
    ]);
    return;
  }

  const { hour, scoreBefore, scoreAfter } = updates[index];
  const details = [];

  if (scoreAfter === lowerScore) {
    details.push(`It drops to ${formatNumber(lowerScore)} at the ${hour}-hour update.`);
  } else {
    details.push(`Scores drop ${formatNumber(SCORE_DROP)} at a time, so it goes from ${formatNumber(scoreBefore)} to ${formatNumber(scoreAfter)} at the ${hour}-hour update.`);
  }

  if (scoreAfter < minimumScore) {
    details.push("That's below the group minimum, so the hold ends there.");
  } else if (hour === MAX_HOLD_HOURS) {
    details.push('The hold also ends there.');
  }

  showCoins('lower-score-result', updates.slice(0, index + 1), details);
}

function showCoinsAfterTime(updates, startingScore) {
  const hoursHeld = readNumber('hours-held');
  if (Number.isNaN(hoursHeld)) {
    showMessage('hours-held-result', 'Enter the hours as a number, such as 12 or 7.5.');
    return;
  }

  const finalUpdate = updates.at(-1);
  const finishedUpdates = updates.filter(update => update.hour <= hoursHeld);
  const details = [];

  if (hoursHeld >= finalUpdate.hour) {
    const reason = finalUpdate.hour < MAX_HOLD_HOURS
      ? 'when the score dropped below the group minimum'
      : 'the longest a run can hold';
    details.push(`The hold ended at ${finalUpdate.hour} hours, ${reason}. The score was ${formatNumber(finalUpdate.scoreBefore)} at the last payment.`);
  } else {
    const score = finishedUpdates.at(-1)?.scoreAfter ?? startingScore;
    const lockdownNote = hoursHeld < LOCKDOWN_HOURS ? ', still in lockdown' : '';
    details.push(`The score is ${formatNumber(score)}${lockdownNote}.`);
  }

  if (finishedUpdates.length === 0) {
    details.push(`The first payment is at ${HOURS_BETWEEN_UPDATES} hours.`);
  }

  showCoins('hours-held-result', finishedUpdates, details);
}

function updateCalculator() {
  const minimumScore = selectedMinimumScore('calculator-group');
  const startingScore = readNumber('starting-score');
  const isValidScore = startingScore >= minimumScore && startingScore <= MAX_SCORE;

  if (!isValidScore) {
    const message = `Enter a starting score from ${formatNumber(minimumScore)} to ${formatNumber(MAX_SCORE)}.`;
    showMessage('lower-score-result', message);
    showMessage('hours-held-result', message);
    return;
  }

  const updates = simulateHold(startingScore, minimumScore);
  showCoinsUntilScore(updates, startingScore, minimumScore);
  showCoinsAfterTime(updates, startingScore);
}


for (const id of ['chart-score', 'chart-group']) {
  getElement(id).addEventListener('input', updateChart);
}

for (const id of ['calculator-group', 'starting-score', 'lower-score', 'hours-held']) {
  getElement(id).addEventListener('input', updateCalculator);
}

fillGroupMenu('chart-group');
fillGroupMenu('calculator-group');
fillMinimumScores();
fillPayoutExample();
drawHourLabels();
updateChart();
updateCalculator();
