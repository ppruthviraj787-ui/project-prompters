/**
 * Mock Health API
 * Simulates sleep, steps, heart rate data with realistic patterns
 * Designed to be swapped with real API (Fitbit/Apple Health/etc.)
 */

function randomInRange(min, max) {
  return Math.round(Math.random() * (max - min) + min);
}

function getTimeOfDay() {
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 6) return 'night';
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  return 'evening';
}

// Simulate daily step data (steps increase throughout the day)
function generateSteps() {
  const hour = new Date().getHours();
  const maxPossible = Math.floor((hour / 24) * 10000);
  return randomInRange(Math.max(500, maxPossible - 2000), maxPossible + 1000);
}

// Generate 7-day sleep history
function generateSleepHistory() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days.map(day => ({
    day,
    hours: parseFloat((randomInRange(45, 90) / 10).toFixed(1)),
    quality: ['Poor', 'Fair', 'Good', 'Great'][randomInRange(0, 3)]
  }));
}

// Generate 24h heart rate timeline
function generateHRTimeline() {
  const data = [];
  for (let h = 0; h < 24; h++) {
    let base = 65;
    if (h >= 6 && h <= 8) base = 80;   // morning rise
    if (h >= 12 && h <= 13) base = 85; // lunch walk
    if (h >= 17 && h <= 19) base = 90; // commute/exercise
    if (h >= 22 || h < 6) base = 60;   // sleep
    data.push({ hour: h, bpm: randomInRange(base - 5, base + 10) });
  }
  return data;
}

let cachedData = null;

export function fetchHealthData(forceRefresh = false) {
  if (cachedData && !forceRefresh) return Promise.resolve(cachedData);

  const timeOfDay = getTimeOfDay();
  const steps = generateSteps();
  const stepGoal = 10000;
  const sleepLast = parseFloat((randomInRange(50, 85) / 10).toFixed(1));
  const hrCurrent = randomInRange(62, 95);
  const hrResting = randomInRange(58, 72);
  const sleepHistory = generateSleepHistory();
  const hrTimeline = generateHRTimeline();

  // Derive insights
  const insights = [];
  if (steps < 2000) insights.push({ type: 'warn', text: 'You\'ve been quite sedentary today. A short walk could boost your mood.' });
  if (sleepLast < 6) insights.push({ type: 'warn', text: 'You got less than 6 hours last night — that can affect your emotional resilience.' });
  if (hrCurrent > 90) insights.push({ type: 'info', text: 'Your heart rate seems elevated. Let\'s try a breathing exercise.' });
  if (sleepLast >= 7.5) insights.push({ type: 'good', text: 'Great sleep last night! Well-rested minds are resilient minds.' });
  if (steps >= 8000) insights.push({ type: 'good', text: 'Excellent step count today — movement is medicine.' });

  cachedData = {
    steps,
    stepGoal,
    stepPercent: Math.min(100, Math.round((steps / stepGoal) * 100)),
    sleepLast,
    sleepQuality: sleepLast >= 7.5 ? 'Great' : sleepLast >= 6 ? 'Fair' : 'Poor',
    hrCurrent,
    hrResting,
    timeOfDay,
    insights,
    sleepHistory,
    hrTimeline,
    fetchedAt: new Date()
  };

  return Promise.resolve(cachedData);
}

export function clearHealthCache() {
  cachedData = null;
}
