(()=>{
const host=document.querySelector('#home .hero-duel');
if(!host)return;
const $=s=>host.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce), (update: slow)');
if(!ctx)return;
const {sin,cos,PI,exp,pow,abs,min,max,floor}=Math,TAU=PI*2;
let seed=3043;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const grid=Float32Array.from({length:65536},rand),ease=t=>t*t*(3-2*t),clamp=v=>max(0,min(1,v));
function noise(x,y){
 let a=floor(x),b=floor(y),u=ease(x-a),v=ease(y-b),i=(a&255)+(b&255)*256;
 return (grid[i]*(1-u)+grid[(i+1)&65535]*u)*(1-v)+(grid[(i+256)&65535]*(1-u)+grid[(i+257)&65535]*u)*v
}
function fb(x,y){let v=0,a=.54;for(let k=0;k<6;k++){v+=a*noise(x,y);let z=x*1.72-y*1.11;y=x*1.11+y*1.72;x=z;a*=.49}return v}
function cloud(side){
 const c=document.createElement('canvas'),w=c.width=580,h=c.height=320,k=c.getContext('2d'),d=k.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
 let x=2*i/w-1,y=2*j/h-1,u=x*side,xx=x*2.45+side*22,yy=y*2.1-16,r=fb(xx,yy),q=fb(xx+r*2,yy+r*3),n=fb(xx+q*3,yy+q*3);
 let z=y+.29*sin(x*3.7)+.35*(q-.5)+.26*(n-.5);
 let amp=exp(-z*z*5)*exp(-((u-.45)**2)*5)*ease(clamp((1-abs(x))*4))*ease(clamp((1-abs(y))*4));
 let wisp=pow(clamp(n*1.3),3)+.6*exp(-abs(z+.19*(r-.5))*38)+.22*exp(-abs(z+.18*sin(q*9))*62);
 let f=amp*(.15+1.35*wisp),o=4*(j*w+i);
 d.data[o]=side<0?28+96*f:145+57*f;d.data[o+1]=side<0?147+72*f:77+85*f;d.data[o+2]=255;d.data[o+3]=255*f
 }
 k.putImageData(d,0,0);return c
}
const stars=Array.from({length:105},()=>[rand()*TAU,.07+rand()*.38,rand(),rand()]);
const layers=[cloud(-1),cloud(1)];
let W,H,raf=0,started=0;
function size(){let ratio=min(2,devicePixelRatio||1);W=canvas.width=Math.round(canvas.clientWidth*ratio);H=canvas.height=Math.round(canvas.clientHeight*ratio);ctx.setTransform(1,0,0,1,W/2,H/2)}
function paint(t){
 let c=ctx,m=min(H,W*.54),rise=ease(clamp(t/1.65)),release=ease(clamp((t-1.65)/2.15)),flash=exp(-(((t-1.76)/.27)**2)),power=rise-release;
 c.clearRect(-W/2,-H/2,W,H);c.globalCompositeOperation='lighter';
 for(let i=0;i<2;i++){
 const s=i?1:-1;c.save();c.globalAlpha=(i?.43:.26)+.45*power+.13*flash;c.translate(s*W*(.17*(1-rise)-.145*power),-s*H*.08*(1-rise));c.scale(.93+.1*power,.86+.16*power);c.drawImage(layers[i],-W/2,-H/2,W,H);c.restore()
 }
 function glow(x,y,a,b,color){c.save();c.translate(x,y);c.scale(a,b);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
 glow(0,0,W*.39,m*.46,'rgba(79,117,244,'+(.13+.18*power)+')');
 for(let s of [-1,1]){
 let x=s*W*(.34*(1-rise)+.23*release),y=-s*m*(.18*(1-rise)+.10*release);
 glow(x,y,W*.155,m*.3,s<0?'rgba(53,181,255,'+(.13+.31*power)+')':'rgba(162,78,255,'+(.15+.28*power)+')')
 }
 c.globalCompositeOperation='source-over';
 for(let [a,r,b,l] of stars){
 let rr=r*(1-.62*rise+.62*release),x=cos(a)*W*rr,y=sin(a)*m*rr;
 c.fillStyle='rgba(202,224,255,'+((.18+b*.52)*clamp((.46-rr)*6))+')';c.beginPath();c.arc(x,y,m*(.001+l*.0026),0,TAU);c.fill()
 }
 c.save();c.scale(m,m);c.lineWidth=.002;
 for(let s of [-1,1]){
 c.beginPath();c.arc(0,0,.34,s*PI/2-1.08,s*PI/2+1.08);c.strokeStyle='rgba(179,205,255,.38)';c.stroke();
 c.fillStyle='#deecff';c.beginPath();c.moveTo(0,s*.39);c.lineTo(.013,s*.34);c.lineTo(0,s*.29);c.lineTo(-.013,s*.34);c.fill()
 }
 c.restore();
 if(flash>.001){c.globalCompositeOperation="lighter";glow(0,0,W*.39,m*.42,'rgba(165,201,255,'+flash*.39+')');glow(0,0,W*.42,m*.024,'rgba(241,248,255,'+flash*.82+')')}
 let wave=clamp((t-1.72)/1.12);
 if(wave>0&&wave<1){c.globalAlpha=(1-wave)**2;c.strokeStyle='#ddeeff';c.lineWidth=m*.006;c.beginPath();c.arc(0,0,m*.48*ease(wave),0,TAU);c.stroke();c.globalAlpha=1}
 c.globalCompositeOperation='destination-in';let mask=c.createRadialGradient(0,0,0,0,0,1);mask.addColorStop(0,'black');mask.addColorStop(.67,'black');mask.addColorStop(1,'transparent');c.save();c.scale(W*.5,H*.5);c.fillStyle=mask;c.fillRect(-1,-1,2,2);c.restore();c.globalCompositeOperation='source-over'
}
function frame(now){let t=(now-started)/1000;paint(t);raf=t<3.85?requestAnimationFrame(frame):0}
function replay(){cancelAnimationFrame(raf);raf=0;size();if(!W||!H)return;if(motion.matches||navigator.hardwareConcurrency<=2){paint(4);return}started=performance.now();raf=requestAnimationFrame(frame)}
motion.addEventListener('change',replay);
new ResizeObserver(()=>{const hidden=!W||!H;size();if(!W||!H){cancelAnimationFrame(raf);raf=0;return}if(hidden)replay();else if(!raf)paint(4)}).observe(canvas);replay()
})();
