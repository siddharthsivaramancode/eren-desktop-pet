/* Shared settings. Loaded by index.html and by Electron's main.js. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PET_CONFIG = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TITAN_FORMS = ['attack', 'founding', 'warhammer'];
  return {
    NAME: 'Eren Scout',
    GRID_W: 72,          // sprite canvas size in "art pixels"
    GRID_H: 82,
    ORIGIN_X: 36,        // where local x = 0 is drawn
    GROUND_Y: 78,        // where local y = 0 (under the boots) is drawn
    SCALE: 3,            // art pixels -> desktop pixels
    PREVIEW_SCALE: 4,    // art pixels -> preview stage pixels

    TICK: 30,            // desktop physics step, milliseconds
    WALK: 2.2,           // desktop pixels per tick
    CLIMB: 1.8,
    ZIP: 3.2,
    LOWER: 2.4,
    GRAVITY: 0.85,
    MAX_FALL: 20,

    // How long (seconds) the pet spends in each "action" before picking again.
    IDLE_MIN: 2.0, IDLE_MAX: 5.0,
    WALK_MIN: 3.0, WALK_MAX: 8.0,
    SLEEP_MIN: 8.0, SLEEP_MAX: 16.0,
    RAGE_MIN: 4.0, RAGE_MAX: 6.0,
    HAPPY_TIME: 1.4,
    CHANCE_WALK: 0.52,
    CHANCE_SLEEP: 0.14,
    CHANCE_RAGE: 0.08,

    // Idle moods: neutral most of the time, with short flashes of other faces.
    MOODS: ['angry', 'happy', 'sad'],
    MOOD_NEUTRAL_MIN: 5.0, MOOD_NEUTRAL_MAX: 11.0,   // seconds spent neutral
    MOOD_HOLD_MIN: 2.5, MOOD_HOLD_MAX: 5.0,          // seconds a mood lasts

    // Eren's Titan forms. "Titan spark" picks one at random, a Task Desk job
    // nudges him toward the matching form, and idle wandering can trigger one.
    TITAN_FORMS: TITAN_FORMS,
    TITAN_LABELS: {
      attack: 'Attack Titan',
      founding: 'Founding Titan',
      warhammer: 'Warhammer Titan'
    },
    TITAN_TASK_HINTS: {
      attack: 'fix / debug / fight / test tasks',
      founding: 'plan / research / explain / docs tasks',
      warhammer: 'build / create / write / code tasks'
    },
    // Pick a Titan form from a task prompt. Keywords win; otherwise the task
    // text itself decides deterministically so the same task always calls the
    // same Titan.
    titanForTask: function (text) {
      const raw = String(text || '').toLowerCase();
      const rules = [
        ['attack', ['fix', 'bug', 'debug', 'error', 'crash', 'fail', 'failing', 'broken', 'repair', 'patch', 'test', 'tests', 'testing', 'verify', 'audit', 'check', 'diagnose', 'troubleshoot', 'trace', 'inspect', 'review', 'find', 'search', 'investigate', 'hunt', 'kill', 'stop', 'block', 'protect', 'defend', 'fight', 'attack', 'battle', 'security', 'vulnerability', 'crash', 'wrong', 'issue', 'problem']],
        ['founding', ['plan', 'planning', 'roadmap', 'research', 'analyze', 'analyse', 'analysis', 'explain', 'explanation', 'understand', 'learn', 'study', 'compare', 'comparison', 'summary', 'summarize', 'summarise', 'document', 'documentation', 'docs', 'doc', 'readme', 'report', 'architecture', 'strategy', 'idea', 'ideas', 'brainstorm', 'question', 'why', 'how', 'what', 'teach', 'guide', 'notes']],
        ['warhammer', ['build', 'create', 'make', 'write', 'code', 'implement', 'implementation', 'develop', 'program', 'scaffold', 'generate', 'draw', 'design', 'refactor', 'convert', 'migrate', 'setup', 'install', 'configure', 'add', 'new', 'craft', 'forge', 'construct', 'render', 'style', 'layout', 'compose', 'draft', 'ship', 'deploy', 'rename', 'replace', 'update']]
      ];
      const scores = { attack: 0, founding: 0, warhammer: 0 };
      for (const [form, words] of rules) {
        for (const w of words) {
          const re = new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])', 'g');
          const m = raw.match(re);
          if (m) scores[form] += m.length;
        }
      }
      let top = 0;
      let tied = [];
      for (const form of TITAN_FORMS) {
        if (scores[form] > top) { top = scores[form]; tied = [form]; }
        else if (scores[form] === top && scores[form] > 0) tied.push(form);
      }
      if (top > 0 && tied.length === 1) return tied[0];
      let hash = 0;
      for (let i = 0; i < raw.length; i++) hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
      // Tie (or no keyword) falls back to the task text, but only among the
      // forms the task actually matched — never an unrelated one.
      const pool = tied.length ? tied : TITAN_FORMS;
      return pool[hash % pool.length];
    },

    ANIMATIONS: {
      idle:  { ms: 420, frames: ['idle0', 'idle0', 'idle1', 'idle1', 'idle0', 'idle0', 'idle1', 'idle1', 'blink'] },
      walk:  { ms: 140, frames: ['walk0', 'walk1', 'walk2', 'walk3'] },
      climb: { ms: 210, frames: ['climb0', 'climb1'] },
      hang:  { ms: 420, frames: ['hang'] },
      fall:  { ms: 200, frames: ['fall'] },
      drag:  { ms: 200, frames: ['drag'] },
      happy: { ms: 170, frames: ['happy0', 'happy1'] },
      sleep: { ms: 900, frames: ['sleep0', 'sleep1'] },
      attack:    { ms: 120, frames: ['attack0', 'attack1'] },
      founding:  { ms: 130, frames: ['founding0', 'founding1'] },
      warhammer: { ms: 130, frames: ['warhammer0', 'warhammer1'] },
      rage:      { ms: 110, frames: ['attack0', 'attack1'] }
    }
  };
});
