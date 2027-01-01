// Each look is one lighting state. Angles are in degrees; azimuth 0 is out to sea (north).
const dir = (az, el) => {
  const a = az * Math.PI / 180, e = el * Math.PI / 180
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
}
export const LOOKS = {
  sunset: {
    sun: dir(17, 10), sunPower: 2.1, sunColor: [1, .56, .33],
    sky: [[.80, .41, .31], [.64, .35, .43], [.39, .27, .45], [.17, .16, .32]],
    glow: [.17, .065, .015], core: [.22, .10, .03],
    fill: .62, fillColor: [1, .84, .74], ambient: .92, exposure: 1.30, fog: .0042, grade: 1, lamp: .75, cloud: .30
  },
  'after rain': {
    sun: dir(24, 30), sunPower: .85, sunColor: [1, .90, .76],
    sky: [[.62, .575, .48], [.455, .435, .395], [.285, .285, .285], [.140, .150, .165]],
    glow: [.15, .12, .06], core: [.12, .10, .05],
    fill: .55, fillColor: [.93, .95, .92], ambient: 1.0, exposure: 1.38, fog: .0095, grade: 1, lamp: 1, rain: 1, cloud: .85
  },
  dusk: {
    sun: dir(14, 5), sunPower: .35, sunColor: [1, .5, .35],
    sky: [[.30, .17, .17], [.20, .16, .25], [.10, .125, .23], [.03, .05, .12]],
    glow: [.10, .035, .02], core: [.12, .045, .02],
    fill: .10, fillColor: [.7, .7, 1], ambient: 1.1, exposure: 2.0, fog: .008, grade: 1, lamp: .62
  },
  night: {
    sun: dir(52, 27), sunPower: .62, sunColor: [.50, .62, 1],
    sky: [[.052, .050, .086], [.034, .038, .076], [.017, .022, .052], [.006, .010, .028]],
    glow: [.020, .024, .040], core: [.055, .062, .082],
    fill: .05, fillColor: [.6, .7, 1], ambient: 1.5, exposure: 1.75, fog: .0068, grade: 1, lamp: 1.55, night: 1, cloud: .35
  },
  day: {
    sun: dir(-128, 42), sunPower: 4, sunColor: [1, .95, .86],
    sky: [[.62, .74, .86], [.46, .63, .85], [.22, .40, .73], [.09, .20, .50]],
    glow: [.12, .10, .06], core: [.1, .08, .05],
    fill: .25, fillColor: [1, .95, .9], ambient: 1, exposure: 1.15, fog: .0022, grade: .25, lamp: .35
  }
}
