// The small robot in the Send button: which pose belongs to what the chat does.
// The frames of src/assets/pet.png, 20 x 20 pixels each, from left to right.
export const FRAMES = ['still', 'blink', 'look', 'lookRight', 'crouch', 'jump', 'think1', 'think2', 'work1', 'work2', 'wave1', 'wave2', 'happy', 'sad'];

// pose -> [frame, ms] steps. A pose with `for` is a reaction: it plays for that time, then the chat's own pose comes back.
export const POSES = {
  idle: { steps: [['still', 5200], ['blink', 140]] },
  type: { steps: [['look', 2400], ['blink', 140]] },
  think: { steps: [['think1', 600], ['think2', 600]] },
  work: { steps: [['work1', 320], ['work2', 320]] },
  read: { steps: [['look', 700], ['lookRight', 700]] },
  wait: { steps: [['wave1', 450], ['wave2', 450]] },
  sent: { steps: [['crouch', 90], ['jump', 200], ['crouch', 90], ['still', 300]], for: 680 },
  done: { steps: [['jump', 200], ['happy', 1600]], for: 1800 },
  error: { steps: [['sad', 4000]], for: 4000 },
};

// Modes of activity() -> pose.
const POSE = { idle: 'idle', wait: 'wait', think: 'think', compact: 'think', read: 'read', search: 'read', web: 'read' };
export const poseOf = (mode) => POSE[mode] || 'work';
