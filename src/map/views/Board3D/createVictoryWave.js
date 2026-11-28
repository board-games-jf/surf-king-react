import * as THREE from 'three'
import { sampleVictoryWave, WAVE_HALF_WIDTH, WAVE_SECTION_END } from './victoryWaveProfile'

// Studio-only opaque curled wave, with irregular foam patches on its surface.
// Existing card attack meshes are intentionally not used here.
export function createVictoryWave(scene) {
  const group=new THREE.Group()
  group.name='victory-shoreward-wave'
  group.visible=false
  const deep=new THREE.Color('#07546b'), face=new THREE.Color('#159f9e'), crest=new THREE.Color('#94e0ce'), color=new THREE.Color()
  function patch(nx,ns,sample,paint,material) {
    const positions=[],colors=[],indices=[]
    for(let i=0;i<=nx;i++)for(let j=0;j<=ns;j++){
      const u=i/nx,v=j/ns,p=sample(u,v)
      positions.push(p.x,p.y,p.z)
      paint(p,u,v).toArray(colors,colors.length)
      if(i<nx&&j<ns){const a=i*(ns+1)+j,b=a+ns+1;indices.push(a,b,a+1,b,b+1,a+1)}
    }
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    group.add(new THREE.Mesh(geometry,material))
  }
  const water=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:58,specular:new THREE.Color('#4aa9a2')})
  patch(96,112,(u,v)=>sampleVictoryWave((u*2-1)*WAVE_HALF_WIDTH,v*WAVE_SECTION_END),(p,u,v)=>{
    const h=Math.max(0,Math.min(1,p.y/2.1))
    return color.copy(deep).lerp(face,Math.min(1,h*1.6)).lerp(crest,Math.max(0,h-.53)*1.55).multiplyScalar(1+.035*Math.sin(u*95+v*18)+.025*Math.sin(u*197-v*29))
  },water)
  const foam=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:12,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const white=new THREE.Color('#eaf9e9'),pale=new THREE.Color('#83cfc5')
  for(let i=0;i<24;i++){
    const center=-3.55+7.1*i/23,width=.18+.28*(.5+.5*Math.sin(i*2.31)),at=6.5+.75*Math.sin(i*1.7),seed=i
    patch(8,8,(u,v)=>{const p=sampleVictoryWave(center+(u-.5)*width*2,at+(v-.5)*(.95+.35*Math.sin(u*6+seed))+.14*Math.sin(u*8+seed));p.y+=.022;p.z-=.014;return p},
      (p,u,v)=>color.copy(pale).lerp(white,Math.sin(v*Math.PI)*(.7+.3*Math.sin(u*Math.PI))),foam)
  }
  scene.add(group)
  return {update(motion){group.visible=motion.wave>.015;group.position.set(motion.waveCenterX,.015,motion.waveCenterZ);group.scale.set(1,motion.wave,1)}}
}
