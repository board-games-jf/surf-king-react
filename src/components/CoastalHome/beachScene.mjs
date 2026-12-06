// Procedural artwork from the owner-approved Day/Sunset preview (2026-12-06).
// Coordinates describe the scenery, not gameplay or its random stream.
export const WIDTH = 1440
export const HEIGHT = 900
export const WAVE_PERIOD = 23
export const TIDE_AMPLITUDE = 7
const DAY = {sky:'#a6e5f8',horizon:'#fff3d4',sun:'#ffe49a',far:'#8fc9d0',island:'#6cb6bd',sea:'#45b9d1',water:'#73d4dc',shallow:'#a1e2d9',sand:'#f9e9c9',wet:'#dbcdb0',fore:'#edd7ab',foam:'#fffdf3',reflection:'#e0ffff'}
const DUSK = {sky:'#243b63',horizon:'#efac8b',sun:'#ffd099',far:'#77788f',island:'#465b76',sea:'#21536f',water:'#347d8d',shallow:'#659b9d',sand:'#a19598',wet:'#777780',fore:'#756a80',foam:'#e7ded2',reflection:'#d0e4e6'}
const lerp = (a,b,k) => a+(b-a)*k
const color = (a,b,k) => '#'+[1,3,5].map(i=>Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),k)).toString(16).padStart(2,'0')).join('')
export const themeMix = theme => theme === 'dark' ? 1 : 0
export const sunAt = mix => ({x:lerp(1080,810,mix),y:lerp(170,342,mix),radius:lerp(72,52,mix)})
export const tideAt = time => TIDE_AMPLITUDE*Math.sin(time*.32)
export const shoreAt = x => 690-15*Math.sin(x/260)-12*Math.cos(x/410)
export function advanceScene(scene, elapsed, target, still = false) {
    const dt = Math.max(0,Math.min(elapsed,.05))
    const mix = still ? target : lerp(scene.mix,target,1-Math.exp(-dt*1.9))
    return { time:scene.time+(still?0:dt), mix:Math.abs(mix-target)<.001?target:mix }
}
function smooth(pts) {
    let d='M'+pts[0].join(' ')
    for(let i=1;i<pts.length-1;i++){
        const p=pts[i],n=pts[i+1]
        d+=' Q'+p.join(' ')+' '+((p[0]+n[0])/2)+' '+((p[1]+n[1])/2)
    }
    return d+' L'+pts[pts.length-1].join(' ')
}
export function drawBeach(g,width,height,time,mix) {
    const p={}
    Object.keys(DAY).forEach(k=>p[k]=color(DAY[k],DUSK[k],mix))
    const sxScale=width/WIDTH,syScale=height/HEIGHT
    g.setTransform(sxScale,0,0,syScale,0,0)
    const gradient=(y1,y2,stops)=>{
        const grad=g.createLinearGradient(0,y1,0,y2)
        stops.forEach(([s,v])=>grad.addColorStop(s,v))
        return grad
    }
    const fill=(d,col,a=1)=>{g.globalAlpha=a;g.fillStyle=col;g.fill(new Path2D(d));g.globalAlpha=1}
    const stroke=(d,col,w,a=1)=>{g.globalAlpha=a;g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.stroke(new Path2D(d));g.globalAlpha=1}
    const band=(upper,lower,col,a)=>{
        g.beginPath();g.moveTo(...upper[0]);upper.slice(1).forEach(v=>g.lineTo(...v))
        lower.slice().reverse().forEach(v=>g.lineTo(...v));g.closePath()
        g.globalAlpha=a;g.fillStyle=col;g.fill();g.globalAlpha=1
    }
    g.fillStyle=gradient(0,760,[[0,p.sky],[.5,p.horizon],[1,p.sand]])
    g.fillRect(0,0,WIDTH,HEIGHT)
    const {x:sx,y:sy,radius:r}=sunAt(mix)
    // Keep the solar disc circular even on portrait and very short viewports.
    g.save()
    g.setTransform(1,0,0,1,0,0)
    const scale=Math.min(sxScale,syScale),x=sx*sxScale,y=sy*syScale
    const halo=g.createRadialGradient(x,y,r*.3*scale,x,y,lerp(235,310,mix)*scale)
    halo.addColorStop(0,p.sun);halo.addColorStop(.4,color('#fff1bd','#f2a479',mix)+'62');halo.addColorStop(1,'transparent')
    g.fillStyle=halo;g.fillRect(0,0,width,height)
    g.beginPath();g.arc(x,y,r*scale,0,Math.PI*2);g.fillStyle=p.sun;g.fill()
    g.restore()
    fill('M0 368Q70 318 155 350Q220 308 289 360L350 390H0Z',p.far)
    fill('M950 390Q1020 360 1060 338Q1100 317 1150 355Q1200 311 1270 355Q1370 320 1440 353V410H950Z',p.island)
    const ocean='M0 385Q720 373 1440 385V900H0Z'
    fill(ocean,gradient(380,780,[[0,p.sea],[.49,p.water],[1,p.shallow]]))
    g.save();g.clip(new Path2D('M0 385Q720 373 1440 385V740H0Z'))
    const reflection=g.createRadialGradient(sx,400,0,sx,460,260)
    reflection.addColorStop(0,color('#fff5cc','#ffcf98',mix)+'70');reflection.addColorStop(1,'transparent')
    g.fillStyle=reflection;g.fillRect(sx-300,380,600,300)
    for(let i=0;i<50;i++){
        const depth=(i*.137+time*.007)%1,y=387+depth*depth*280
        const spread=15+depth*lerp(75,175,mix),x=sx+Math.sin(i*37.21)*spread
        const len=7+depth*lerp(22,52,mix)*(1+(i%3)*.25)
        const a=Math.sin(depth*Math.PI)*lerp(.13,.5,mix)*(.75+.25*Math.sin(time*.45+i))
        stroke(`M${x-len/2} ${y} Q${x} ${y-1.6} ${x+len/2} ${y}`,color('#fff9dc','#ffd2a0',mix),.7+depth*1.6,a)
    }
    for(let i=0;i<85;i++){
        const depth=(i*.137+time*.008*(1+(i%3)*.1))%1,y=392+depth*depth*276,x=((Math.sin(i*17.27)*23423%1+1)%1)*WIDTH
        const len=12+depth*70+(i%5)*6
        stroke(`M${x} ${y} q${len*.5} ${-1-depth*2} ${len} ${Math.sin(time*.3+i)*depth*1.5}`,p.reflection,.7+depth*1.3,Math.sin(Math.PI*depth)*(.13+.12*(i%4)/3))
    }
    for(let i=0;i<5;i++){
        const phase=(time/WAVE_PERIOD+i/5)%1,depth=phase*phase,base=398+depth*270,amp=1+depth*6
        const pts=[]
        for(let x=-30;x<=1470;x+=24)pts.push([x,base+amp*Math.sin(x/(115+depth*85)+i*1.8+time*.09)+amp*.22*Math.sin(x/56+i)])
        const a=Math.sin(phase*Math.PI)*.34
        band(pts,pts.map(([x,y])=>[x,y+4+depth*10]),p.sea,a*.45)
        stroke(smooth(pts),p.reflection,.8+depth*1.5,a)
    }
    g.restore()
    const base=[]
    for(let x=-24;x<=1464;x+=12)base.push([x,shoreAt(x)])
    fill(smooth(base)+' L1464 900 L-24 900Z',gradient(650,900,[[0,p.wet],[.3,p.sand],[1,p.fore]]))
    const tide=tideAt(time)
    const pts=base.map(([x,y])=>[x,y+tide+2.6*Math.sin(x/85-time*.19)+1.2*Math.sin(x/24+time*.27)])
    const wet=pts.map(([x,y])=>[x,y+19+2*Math.sin(x/95)])
    band(pts,wet,p.wet,.53)
    const upper=pts.map(([x,y])=>[x,y-34-4*Math.sin(x/120+time*.12)])
    band(upper,pts,gradient(620,710,[[0,'transparent'],[.7,p.shallow],[1,p.foam]]),.62)
    stroke(smooth(pts),p.foam,2.5,.74)
    for(let i=0;i<pts.length-3;i++){
        const [x,y]=pts[i],a=(Math.sin(i*2.18+time*.21)+1)*.5
        if(a>.42)stroke(`M${x} ${y-4-a*6} q7 ${-a*3} 12 ${1-a*2}`,p.foam,.9,a*.39)
    }
    stroke('M34 782Q92 773 140 778M300 811Q340 802 402 809M610 766Q660 758 728 761M1020 786Q1100 767 1170 779M1270 842Q1340 829 1410 835',p.wet,2,.22)
    stroke('M188 852Q205 847 227 849M475 866Q504 858 546 861M815 835Q858 826 897 831',p.wet,1.2,.22)
}
