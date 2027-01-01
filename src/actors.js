// Which body each character uses. Everything else (walking, sitting, petting, shadows, reflections) reads the body itself,
// so a new model only has to be named here. See "Swapping a character" in web/README.md.
//
//   file   a .glb in public/world/models/, or null for the built-in body
//   height metres from the ground to the top of the head when standing; the model is scaled to it. null keeps its own size
//   turn   degrees to turn the model so that it faces away from you in Blender's front view (forward is +Y in Blender)
//   bones  only for joints whose names are not recognised: { ourName: 'Name in your file' }
export const ACTORS = {
  dog: { file: null, height: null, turn: 0, bones: {} },
  cat: { file: null, height: null, turn: 0, bones: {} },
  egret: { file: null, height: null, turn: 0, bones: {} },
  person: { file: null, height: null, turn: 0, bones: {} },
  arm: { file: null, height: null, turn: 0, bones: {} }
}

// Names that are recognised without any setting. "L" is the character's +X side. Capitals, dots, dashes and underscores do not matter.
const SIDE = s => (s === 'L' ? ['l', 'left'] : ['r', 'right'])
const pair = (key, names) => ['L', 'R'].map(s => [key + s, names.flatMap(n => SIDE(s).flatMap(d => [n + d, d + n]))])
export const NAMES = Object.fromEntries([
  ['body', ['body', 'pelvis', 'hips', 'hip', 'root', 'spine']], ['chest', ['chest', 'spine2', 'spine02', 'spine002', 'spine3', 'ribcage', 'upperchest']], ['neck', ['neck', 'neck1', 'neck01']], ['head', ['head']], ['jaw', ['jaw']],
  ['tail', ['tail', 'tail1', 'tail01', 'tail001']], ['tail2', ['tail2', 'tail02', 'tail002']], ['tail3', ['tail3', 'tail03', 'tail003']], ['neck2', ['neck2', 'neck02']],
  ['hips', ['hips', 'pelvis', 'hip']], ['spine', ['spine', 'spine1', 'spine01', 'abdomen']], ['upper', ['upper', 'upperarmr', 'rupperarm', 'rightarm', 'armr']], ['palm', ['palm', 'handr', 'rhand', 'righthand']],
  ...pair('ear', ['ear']), ...pair('lid', ['lid', 'eyelid', 'uppereyelid']), ...pair('fore', ['fore', 'frontleg', 'frontupperleg', 'foreupperleg', 'upperarm', 'shoulder']), ...pair('shin', ['shin', 'frontlowerleg', 'forelowerleg', 'forearm', 'lowerarm']), ...pair('paw', ['paw', 'frontpaw', 'frontfoot', 'hand']),
  ...pair('hind', ['hind', 'backleg', 'rearleg', 'hindupperleg', 'backupperleg', 'thigh', 'upleg']), ...pair('hock', ['hock', 'backlowerleg', 'hindlowerleg', 'rearlowerleg', 'calf', 'shin', 'leg']), ...pair('toe', ['toe', 'backpaw', 'hindpaw', 'rearpaw', 'backfoot', 'foot']),
  ...pair('arm', ['arm', 'upperarm']), ...pair('hand', ['forearm', 'lowerarm']), ...pair('mit', ['mit', 'hand']), ...pair('leg', ['leg', 'thigh', 'upleg', 'upperleg']), ...pair('knee', ['knee', 'shin', 'calf', 'lowerleg']), ...pair('foot', ['foot'])
])
