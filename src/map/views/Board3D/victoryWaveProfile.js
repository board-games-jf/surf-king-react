// A world-space swell: X follows the crest, negative Z points to shore.
export const WAVE_HALF_WIDTH = 4.5
export const WAVE_RIDER_OFFSET = 1.48
const section = [[-2.9,-.04],[-2.25,.02],[-1.48,.28],[-.90,.79],[-.55,1.35],[-.63,1.77],[-.98,1.91],[-1.22,1.72],[-1.17,2],[-.68,2.16],[.05,2.10],[.85,1.59],[1.65,.78],[2.55,.15],[3.2,-.04]]
export const WAVE_SECTION_END = section.length - 1
const clamp = v => Math.max(0,Math.min(1,v))
const smooth = v => { const t=clamp(v); return t*t*(3-2*t) }
const cubic = (a,b,c,d,t) => .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
export function sampleVictoryWave(x, position) {
  const p=Math.max(0,Math.min(WAVE_SECTION_END,position))
  const i=Math.min(WAVE_SECTION_END-1,Math.floor(p)), t=p-i
  const a=section[Math.max(0,i-1)], b=section[i], c=section[i+1], d=section[Math.min(WAVE_SECTION_END,i+2)]
  const envelope=(1-smooth((Math.abs(x)/WAVE_HALF_WIDTH-.48)/.52))*(.92+.08*Math.cos(x*1.3))
  return {x,z:cubic(a[0],b[0],c[0],d[0],t),y:cubic(a[1],b[1],c[1],d[1],t)*envelope}
}
// Invert only the leading face, not the rolled lip.
export function sampleVictoryWaveFace(x,z,amplitude) {
  let lo=0, hi=4
  for(let i=0;i<18;i++){const mid=(lo+hi)/2;if(sampleVictoryWave(x,mid).z<z)lo=mid;else hi=mid}
  const p=(lo+hi)/2,a=sampleVictoryWave(x,Math.max(0,p-.025)),b=sampleVictoryWave(x,Math.min(4,p+.025))
  return {y:Math.max(0,sampleVictoryWave(x,p).y*amplitude),slope:(b.y-a.y)/Math.max(.001,b.z-a.z)*amplitude}
}
