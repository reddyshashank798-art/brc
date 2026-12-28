// The road behind the page: seen from your own bike, with three friends riding ahead.
// Everything is worked out per pixel on the graphics chip. Distances are in metres.
// Road.to({...}) says where things should be; the scene glides there.
const Road = (() => {
  const canvas = document.getElementById('road');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const EYE = 1.42; // height of your eyes above the road

  // ---- drawings of the riders and a truck from behind, lit by your headlight ----
  const both = d => `${d}<g transform="translate(400 0) scale(-1 1)">${d}</g>`; // the same on the left and the right
  const behind = (kind, { shell, stripe, jacket, paint, plate }) => {
    const tyre = (w, y) => `<rect x="${200 - w / 2}" y="${y}" width="${w}" height="${514 - y}" rx="${w * .42}" fill="url(#t)"/><path d="M${200 - w * .2} ${y + 14}V500M200 ${y + 10}V506M${200 + w * .2} ${y + 14}V500" stroke="#0a0b0c" stroke-width="3"/>`;
    const tag = y => `<path d="M166 ${y}h68l3 36h-74z" fill="#dfe0da" stroke="#1a1c1e" stroke-width="3"/><text x="200" y="${y + 27}" font-family="Arial,sans-serif" font-weight="700" font-size="${plate.length > 4 ? 17 : 20}" text-anchor="middle" fill="#17191b">${plate}</text>`;
    const jackets = (y, k) => `<g transform="translate(0 ${y}) translate(200 200) scale(${k}) translate(-200 -200)"><path d="M156 120Q200 106 244 120q26 6 32 30l-8 66-12 66H144l-12-66-8-66q6-24 32-30z" fill="url(#j)"/><path d="M200 128v150" stroke="#000" stroke-width="3" opacity=".4"/><path d="M138 160q62 18 124 0" stroke="#000" stroke-width="3" fill="none" opacity=".4"/><path d="M131 196q69 16 138 0l-2 17q-67 15-134 0z" fill="${stripe}"/><path d="M160 122l-6 74M240 122l6 74" stroke="${stripe}" stroke-width="7"/></g>`;
    const head = y => `<g transform="translate(0 ${y})"><path d="M168 112q32 16 64 0l4 16q-36 14-72 0z" fill="#0a0b0c"/><path d="M146 66Q148 12 200 10q52 2 54 56 2 34-14 50-40 14-80 0-16-16-14-50z" fill="url(#h)"/><path d="M152 78q48 16 96 0l-2 13q-46 14-92 0z" fill="${stripe}"/><path d="M172 30q28-12 56 0l-4 8q-24-9-48 0z" fill="#000" opacity=".45"/><path d="M160 50Q168 24 190 20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/></g>`;
    const KINDS = {
      // a superbike: high sharp tail, clip-on bars down low, the rider tucked in behind the fairing
      superbike: () => tyre(82, 344) + `<path d="M240 408L300 366a17 17 0 0 1 20 27L254 434z" fill="url(#m)"/><circle cx="311" cy="379" r="15" fill="#0b0c0d" stroke="#8d959b" stroke-width="4"/>` +
        both(`<path d="M122 196L88 226 80 300 104 352 140 330 146 240z" fill="${paint}"/><path d="M122 196L88 226 86 246 128 216z" fill="#fff" opacity=".22"/><path d="M28 196l52-14 10 20-46 16q-18 0-16-22z" fill="#0e1113" stroke="#565d63" stroke-width="3"/><path d="M36 199l40-10 5 10-38 12z" fill="#33424e"/><path d="M84 270L58 278 60 294 92 290z" fill="#0d0f11"/><path d="M152 300L88 322 92 398 128 424 138 410 116 384 118 350 178 330z" fill="#15181b"/><path d="M94 402h36v24h-42z" fill="#0a0b0c"/><path d="M128 178Q92 194 80 236L70 276 98 288 118 256 134 218z" fill="${jacket}"/><path d="M128 178Q92 194 80 236L70 276 84 280 100 240 132 206z" fill="#000" opacity=".42"/><path d="M90 226l28 12" stroke="${stripe}" stroke-width="8"/>`) +
        jackets(44, .97) + `<path d="M146 300h108l8 22q-62 14-124 0z" fill="#121416"/><path d="M152 296L200 274 248 296 236 350 200 364 164 350z" fill="${paint}"/><path d="M168 292L200 278 232 292 226 306H174z" fill="#0f1214"/><path d="M160 322L200 334 240 322 237 337 200 350 163 337z" fill="#ff2a18"/>` + both('<path d="M150 340l-30 5v7l31-3z" fill="#c26a1a"/>') + `<path d="M190 360h20l6 14h-32z" fill="#0d0f10"/>` + tag(372) + head(50),
      // a cruiser: fat tyre under a big fender, round lamp, leather bags, high wide bars
      cruiser: () => tyre(98, 372) + `<path d="M250 440h62a12 12 0 0 1 0 24h-58z" fill="url(#m)"/><path d="M250 412h58a12 12 0 0 1 0 24h-54z" fill="url(#m)"/><circle cx="314" cy="452" r="11" fill="#0b0c0d" stroke="#a9b1b6" stroke-width="3"/><circle cx="310" cy="424" r="11" fill="#0b0c0d" stroke="#a9b1b6" stroke-width="3"/>` +
        both(`<path d="M108 226L56 190 26 196" stroke="#9aa2a7" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 190L22 194 24 206 54 204z" fill="#0d0f11"/><path d="M40 190L28 150" stroke="#8d959b" stroke-width="5"/><circle cx="26" cy="136" r="23" fill="#0e1113" stroke="#8d959b" stroke-width="4"/><circle cx="26" cy="136" r="16" fill="#33424e"/><path d="M148 304L96 322 84 372 60 430 98 440 116 390 150 340z" fill="#15181b"/><path d="M52 426h46v28H44z" fill="#0a0b0c"/><path d="M62 338q0-14 16-14h54q13 0 13 14v62q0 22-24 22H86q-24 0-24-22z" fill="#2c2019"/><path d="M62 338q0-14 16-14h54q13 0 13 14v14q-42 16-83 0z" fill="#3b2b21"/><path d="M92 344v34M118 344v34" stroke="#a9b1b6" stroke-width="5"/><path d="M130 142Q92 152 68 184L42 192 48 216 84 212 134 188z" fill="${jacket}"/><path d="M130 142Q92 152 68 184L42 192 45 203 78 198 132 162z" fill="#000" opacity=".4"/><path d="M84 172l14 26" stroke="${stripe}" stroke-width="8"/>`) +
        jackets(20, 1.08) + `<path d="M140 304h120l10 26q-70 20-140 0z" fill="#121416"/><path d="M146 340Q200 304 254 340L252 446Q200 462 148 446z" fill="${paint}"/><path d="M168 334Q200 318 226 332L224 344Q198 334 170 346z" fill="#fff" opacity=".35"/><circle cx="200" cy="374" r="22" fill="#a9b1b6"/><circle cx="200" cy="374" r="17" fill="#ff2a18"/>` + both('<path d="M146 356h-24" stroke="#a9b1b6" stroke-width="4"/><circle cx="118" cy="356" r="10" fill="#c26a1a" stroke="#a9b1b6" stroke-width="3"/>') + tag(402) + head(16),
      // a naked bike: no fairing and no bags, short tail, everything open
      naked: () => tyre(72, 338) + `<path d="M238 392l62 0a17 17 0 0 1 0 34l-62-6z" fill="url(#m)"/><circle cx="301" cy="409" r="15" fill="#0b0c0d" stroke="#8d959b" stroke-width="4"/>` +
        both(`<path d="M100 236L48 230" stroke="#23272b" stroke-width="8" stroke-linecap="round"/><path d="M70 230L50 178" stroke="#23272b" stroke-width="6" stroke-linecap="round"/><path d="M16 160q0-15 17-16l34-2q14 0 11 15l-5 13q-4 12-17 12H33q-16 0-17-22z" fill="#0e1113" stroke="#565d63" stroke-width="3"/><path d="M27 157q2-6 10-6h26q6 0 5 6l-3 11H30z" fill="#33424e"/><path d="M88 224L56 228 52 246 90 246z" fill="#0d0f11"/><path d="M146 278L98 316 102 398 136 418 142 408 122 388 124 336 174 314z" fill="#15181b"/><path d="M100 396h36v24h-42z" fill="#0a0b0c"/><path d="M150 330L128 356 134 392 158 372z" fill="${paint}"/><path d="M130 144Q96 158 88 200L74 238 102 252 122 224 134 186z" fill="${jacket}"/><path d="M130 144Q96 158 88 200L74 238 88 244 104 206 134 172z" fill="#000" opacity=".45"/><path d="M96 190l28 12" stroke="${stripe}" stroke-width="8"/>`) +
        jackets(13, 1) + `<path d="M144 284h112l8 24q-64 18-128 0z" fill="#121416"/><path d="M150 304Q200 290 250 304L238 338 200 348 162 338z" fill="${paint}"/><path d="M160 318q40 11 80 0l-3 13q-37 10-74 0z" fill="#ff2a18"/>` + both('<path d="M156 338l-34 6v8l36-4z" fill="#c26a1a"/>') + `<path d="M186 346h28l5 22h-38z" fill="#0d0f10"/>` + tag(364) + head(14)
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 400 520" preserveAspectRatio="none"><defs><linearGradient id="j" x1="0" x2="1"><stop offset="0" stop-color="#0b0c0e"/><stop offset=".22" stop-color="${jacket}"/><stop offset=".78" stop-color="${jacket}"/><stop offset="1" stop-color="#0b0c0e"/></linearGradient><radialGradient id="h" cx=".42" cy=".3" r=".8"><stop offset="0" stop-color="${shell}"/><stop offset=".6" stop-color="${shell}" stop-opacity=".82"/><stop offset="1" stop-color="#08090a"/></radialGradient><linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#050506"/><stop offset=".5" stop-color="#26292d"/><stop offset="1" stop-color="#050506"/></linearGradient><linearGradient id="m" y2="1"><stop offset="0" stop-color="#9aa2a8"/><stop offset=".5" stop-color="#4c5358"/><stop offset="1" stop-color="#202428"/></linearGradient></defs>${KINDS[kind]()}</svg>`;
  };
  const lorry = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 500 640" preserveAspectRatio="none">
<defs><linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="#1b2023"/><stop offset=".5" stop-color="#3a4145"/><stop offset="1" stop-color="#191d20"/></linearGradient></defs>
<path d="M20 20h460v470H20z" fill="#14181a"/><path d="M34 34h206v440H34zM260 34h206v440H260z" fill="url(#d)"/>
<path d="M34 130h206M34 250h206M34 370h206M260 130h206M260 250h206M260 370h206" stroke="#0c0f10" stroke-width="6"/>
<path d="M226 60v400M274 60v400" stroke="#6e767b" stroke-width="7"/><path d="M214 240h72v22h-72z" fill="#8b9499"/>
<text x="137" y="206" font-family="Arial,sans-serif" font-weight="700" font-size="46" text-anchor="middle" fill="#a78b3c">HORN</text><text x="363" y="206" font-family="Arial,sans-serif" font-weight="700" font-size="46" text-anchor="middle" fill="#a78b3c">PLEASE</text>
<path d="M20 474h460v18H20z" fill="#d8d2c4"/><path d="M20 474h46v18H20zM112 474h46v18h-46zM204 474h46v18h-46zM296 474h46v18h-46zM388 474h46v18h-46z" fill="#c23a2c"/>
<path d="M30 492h440v64H30z" fill="#0f1214"/><path d="M60 506h70v26H60zM370 506h70v26h-70z" fill="#ff2a18"/><path d="M140 506h30v26h-30zM330 506h30v26h-30z" fill="#b8651c"/><path d="M205 502h90v34h-90z" fill="#d9d9d2"/>
<path d="M44 548h96v84q-48 12-96 0zM360 548h96v84q-48 12-96 0z" fill="#070809"/><path d="M52 556v72M92 556v78M132 556v72M368 556v72M408 556v78M448 556v72" stroke="#1d2124" stroke-width="5"/>
</svg>`;

  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  // Two ways of seeing. By eye: a dark road and what your headlight reaches. With BRC: a radio wave draws the land in light.
  // "reach" is how many metres out the wave has drawn. "tint" is the signal colour. "talk" is who is speaking.
  const FRAG = `precision highp float;
uniform vec2 R;uniform vec3 talk;uniform vec3 tint;uniform float T,D,F,Y,dawn,link,bend,lean,sway,reach;uniform vec4 A,B,C,K;uniform sampler2D tA,tB,tC,tK;
const float H=${EYE};const vec3 ICE=vec3(.27,.66,1.);
float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float cx(float z){return bend*z*z*.001-sway;}
vec2 pj(vec3 p){return vec2((p.x+cx(p.z))*F/p.z,(p.y-H)*F/p.z);}
// the land on both sides of the road, in metres
float hill(float X,float s){float d=abs(X-1.9)-6.5;if(d<=0.)return 0.;return (1.-exp(-d*d*.0055))*(ns(vec2(X*.05+3.,s*.030))*10.+ns(vec2(X*.16,s*.10+7.))*2.6);}
// how strongly the wave lights a point r metres away
float wave(float r){float w=mod(T*24.,150.),b=r-w;return .20+1.5*exp(-b*b*.05)+.55*exp(b*.09)*step(b,0.);}
vec4 pic(sampler2D t,vec2 u){return texture2D(t,clamp(vec2(u.x,1.-u.y),0.,1.));}
float lum(vec4 c){return dot(sqrt(c.rgb),vec3(.35,.45,.2))+c.a*.35;}
// one drawing standing on the road. o: metres from our line, distance, how visible, brake
vec4 stand(sampler2D t,vec2 q,vec4 o,vec2 size,vec3 amb,vec3 fog,float speaks){
  float s=F/o.y;vec2 b=pj(vec3(o.x,0.,o.y)),u=vec2((q.x-b.x)/(size.x*s)+.5,(q.y-b.y)/(size.y*s));
  vec4 c=pic(t,u);if(u.x<.01||u.x>.99||u.y<.004||u.y>.99||o.z<.01)return vec4(0.);
  float e=max(.005,.8/(size.y*s*R.y));
  vec2 g=vec2(lum(pic(t,u+vec2(e,0.)))-lum(pic(t,u-vec2(e,0.))),lum(pic(t,u+vec2(0.,e)))-lum(pic(t,u-vec2(0.,e))));
  float a=c.a;vec3 k=a>0.?c.rgb/a:vec3(0.);k*=k;
  float red=smoothstep(.55,.9,k.r)*step(k.g*6.,k.r);
  float lamp=1.5/(1.+pow(o.y/17.,2.));vec3 l=k*(vec3(1.,.95,.84)*lamp+amb)+vec3(1.,.06,.02)*red*(1.+o.w*1.6);
  l=mix(l,fog,(1.-red)*(1.-exp(-o.y*mix(.006,.003,dawn))));
  // drawn in light: only its edges
  float line=smoothstep(.10,.62,length(g)),band=exp(-pow((u.y-fract(T*.35)*1.3+.1)*9.,2.));
  vec3 h=mix(ICE,tint,speaks)*(line*(.75+.9*band)+.035+.10*band)+vec3(1.,.06,.02)*red*.8;
  return vec4(mix(l,h,smoothstep(reach,reach-3.,o.y)),a*o.z);}
vec3 lampAt(vec2 q,vec3 p,float v,float power){
  vec2 l=pj(p);float d=length(q-l),r=max(.075*F/p.z,1.3/R.y);
  return vec3(1.,.085,.03)*v*power*(pow(r/(d+r),2.4)*1.5+.055*exp(-d*13.)*min(1.,16./p.z))*mix(1.,.45,smoothstep(reach,reach-3.,p.z));}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;float cl=cos(lean),sl=sin(lean);p=mat2(cl,-sl,sl,cl)*p;vec2 q=vec2(p.x,p.y-Y);
  vec3 hz=mix(vec3(.0125,.0165,.030),vec3(.86,.45,.23),dawn),top=mix(vec3(.0012,.0018,.0048),vec3(.075,.155,.27),dawn);
  vec3 amb=mix(vec3(.0045,.006,.010),vec3(.40,.37,.36),dawn),col,lit=vec3(0.);vec3 warm=vec3(1.,.93,.80);
  vec2 van=pj(vec3(0.,H,260.));float r=1e4;
  if(q.y>=0.){
    float t=q.y;r=96.+t*190.;col=mix(hz,top,smoothstep(0.,.42,t));
    float town=ns(vec2(q.x*2.3+7.,1.));col+=vec3(.16,.085,.032)*exp(-t*16.)*town*town*(1.-dawn);
    vec2 sun=vec2(van.x*.4+.17,.035);float sd=length((q-sun)*vec2(1.,1.25));col+=dawn*(vec3(1.,.50,.18)*exp(-sd*4.2)*.75+vec3(1.,.86,.6)*smoothstep(.034,.030,sd)*1.6);
    vec2 g=floor(gl_FragCoord.xy/(R.y/520.)),gf=fract(gl_FragCoord.xy/(R.y/520.))-.5;float st=h1(g+3.);vec3 star=step(.9978,st)*smoothstep(.5,.0,length(gf))*vec3(.75,.82,1.)*smoothstep(.06,.3,t)*(.35+.65*h1(g))*(1.-dawn);col+=star;
    float mx=q.x+bend*.06,m1=.050+.062*ns(vec2(mx*2.6+4.,0.))+.018*ns(vec2(mx*11.,3.)),m2=.012+.045*ns(vec2(mx*4.7+9.,5.))+.010*ns(vec2(mx*34.,8.));
    vec3 c1=mix(vec3(.0085,.0115,.019),vec3(.34,.235,.215),dawn),c2=mix(vec3(.0035,.0045,.0075),vec3(.085,.075,.085),dawn);
    col=mix(col,mix(c1,hz,smoothstep(m1,0.,t)*.55),smoothstep(m1+.0016,m1-.0016,t));
    vec2 tl=vec2(mx*150.,t*210.),tf=fract(tl)-.5;float lh=h1(floor(tl)+11.),li=step(.93,lh)*exp(-dot(tf,tf)*26.)*smoothstep(.026,.006,t);
    col=mix(col,c2,smoothstep(m2+.0016,m2-.0016,t));col+=li*mix(vec3(1.,.55,.2),vec3(.9,.95,1.),step(.985,lh))*.9*(1.-dawn)*step(t,m2+.004);
    float px=1./R.y,arc=length(q-vec2(van.x*.3,-.05));
    lit=mix(vec3(.0025,.0065,.011),vec3(.0008,.0014,.003),smoothstep(0.,.5,t))+star*.8+ICE*.20*smoothstep(px*1.6,0.,abs(t-m1))
      +ICE*.05*smoothstep(px*1.8,0.,abs(fract(arc*5.-T*.12)-.5)/5.)*smoothstep(.75,.1,arc);
  }else{
    float z=H*F/-q.y,X=q.x*z/F-cx(z),w=z/F/R.y,s=z+D;r=length(vec2(X,z));
    float far=exp(-z*.045),n=mix(.5,ns(vec2(X*11.,s*4.))*.55+ns(vec2(X*47.,s*17.))*.45,far),big=ns(vec2(X*.8+3.,s*.12));
    float beam=exp(-pow((X-.1)/(1.25+z*.12),2.))*smoothstep(1.8,8.,z)*1.35/(1.+pow(z/17.,2.))+.035*exp(-pow(X/5.,2.))/(1.+z*.05);
    float onroad=smoothstep(-2.75-w,-2.75+w,X)*smoothstep(6.55+w,6.55-w,X);
    vec3 tar=mix(vec3(.046,.046,.050),vec3(.085,.082,.082),dawn)*(.55+.75*n)*(.8+.4*big),dirt=mix(vec3(.050,.040,.028),vec3(.11,.085,.058),dawn)*(.35+1.1*mix(.5,ns(vec2(X*3.,s*1.4)),exp(-z*.03)));
    vec3 light=warm*beam*2.6+amb*1.15;
    col=mix(dirt,tar,onroad)*light;
    float dash=smoothstep(.0,.06,fract(s/9.))*smoothstep(.40,.34,fract(s/9.));dash=mix(dash,.37,smoothstep(60.,190.,z));
    float edge=smoothstep(.06+w,.06-w*.5,abs(X+2.25))+smoothstep(.06+w,.06-w*.5,abs(X-6.05)),mid=smoothstep(.075+w,.075-w*.5,abs(X-1.85))*dash,pa=mid+edge;
    col+=min(pa,1.)*(.62+.3*n)*mix(1.,.6,dawn)*(warm*(beam*2.4+.010)+amb*.8)*exp(-z*.006);
    // the same road, drawn in light
    float wv=wave(r);lit=vec3(.0012,.0028,.0048)+ICE*onroad*(.010+.018*beam)+ICE*(edge*.55+mid*.42)*(.35+.5*wv)*exp(-z*.012);
    // the open line between riders, with voices running along it
    float zb=C.y,tx=z<A.y?mix(0.,A.x,smoothstep(2.,A.y,z)):z<B.y?mix(A.x,B.x,(z-A.y)/max(.5,B.y-A.y)):mix(B.x,C.x,clamp((z-B.y)/max(.5,zb-B.y),0.,1.)),gw=.045+w*.9,say=max(talk.x,max(talk.y,talk.z));
    float gl=smoothstep(gw+w,gw*.2,abs(X-tx))+.10*exp(-abs(X-tx)*3.2),dir=talk.x>.5?sign(z-A.y):talk.y>.5?sign(z-B.y):talk.z>.5?-1.:1.;
    float run=.22+(.45+.9*say)*pow(.5+.5*sin((z-dir*T*mix(9.,20.,say))*.62),5.);
    float hold=step(h1(vec2(floor(z*.9),floor(T*9.))),link*1.02);vec3 ray=tint*gl*run*hold*link*step(z,zb)*smoothstep(2.4,5.,z)*mix(1.7,1.1,dawn);col+=ray;lit+=ray*1.25;
    // rings spread over the ground from whoever is talking
    float ra=length(vec2(X-A.x,z-A.y)),rb=length(vec2(X-B.x,z-B.y)),rc=length(vec2(X-C.x,z-C.y));
    lit+=tint*(talk.x*exp(-ra*.13)*pow(.5+.5*sin(ra*1.5-T*9.),20.)+talk.y*exp(-rb*.13)*pow(.5+.5*sin(rb*1.5-T*9.),20.)+talk.z*exp(-rc*.13)*pow(.5+.5*sin(rc*1.5-T*9.),20.))*.55;
    // lamps shine on the tar
    for(int i=0;i<3;i++){vec4 o=i==0?A:i==1?B:C;vec2 g=pj(vec3(o.x,0.,o.y));float dx=(q.x-g.x)/(.34*F/o.y+.004),dy=max(0.,g.y-q.y);
      vec3 red=vec3(1.,.07,.02)*o.z*exp(-dx*dx*1.6)*exp(-dy*10.)*step(q.y,g.y)*(1.+o.w)*min(1.,26./o.y);
      col+=red*(.10+.25*n)*mix(1.,.35,dawn);lit+=red*.05;
      col*=1.-.55*o.z*exp(-pow((X-o.x)/.5,2.)-pow((z-o.y)/.9,2.));
      col+=warm*.5*o.z*tar*exp(-pow((X-o.x)/(1.+max(0.,z-o.y)*.16),2.))*smoothstep(o.y+1.,o.y+6.,z)*exp(-max(0.,z-o.y)*.045)*(1.-dawn);}
    vec2 gk=pj(vec3(K.x,0.,K.y));col+=vec3(1.,.07,.02)*K.z*.3*exp(-pow((q.x-gk.x)/(1.1*F/K.y),2.))*exp(-max(0.,gk.y-q.y)*8.)*step(q.y,gk.y)*(.3+.7*n);
    col=mix(col,mix(vec3(.0035,.0045,.0075),vec3(.30,.20,.16),dawn),1.-exp(-z*mix(.010,.0045,dawn)));
  }
  float seen=smoothstep(reach,reach-2.,r);col=mix(col,lit,seen);
  // the land, as thin slices of light from near to far; nearer hills hide what is behind them
  if(reach>1.){float crest=-9.,px=1./R.y,on=0.,shade=0.;
    for(int i=0;i<30;i++){float z=(float(i)+1.)*3.4-mod(D,3.4),s=z+D;if(z<2.2)continue;
      float X=q.x*z/F-cx(z),m=abs(X-1.9)-6.5;if(((m>0.?12.7*(1.-exp(-m*m*.0055)):0.)-H)*F/z<q.y-px*3.)continue;
      float y=(hill(X,s)-H)*F/z,rr=length(vec2(X,z)),out1=step(4.6,abs(X-1.9)),vis=step(crest,y);
      float th=px*mix(1.5,1.,smoothstep(8.,60.,z)),ln=smoothstep(th*1.6,th*.3,abs(q.y-y))*step(crest-px,q.y);
      float dots=mix(smoothstep(.32,.18,abs(fract(X*(z<12.?6.:z<26.?3.:1.5))-.5)),1.,smoothstep(34.,70.,z));
      on+=ln*dots*(out1+.10*(1.-out1))*wave(rr)*smoothstep(reach,reach-2.,rr)*exp(-z*.010);
      shade=max(shade,step(q.y,y-px)*step(4.6,abs(X-1.9))*step(rr,reach));crest=max(crest,mix(-9.,y,step(rr,reach)));if(crest>q.y+px)break;}
    if(q.y>0.)col=mix(col,vec3(.0012,.0028,.0048),shade*.9);
    col+=ICE*on*.8;
    col+=mix(ICE,tint,.6)*exp(-abs(r-reach)*.55)*smoothstep(4.,20.,reach)*(1.-smoothstep(150.,168.,reach))*(q.y<0.?.8:.25);}
  // posts at the road's edge shine back when your light reaches them
  if(q.y<0.)for(int i=0;i<9;i++){float z=float(i)*16.-mod(D,16.)+5.,sc=smoothstep(reach,reach-2.,z);for(int k=0;k<2;k++){float x=k==0?-3.25:7.05;vec2 b=pj(vec3(x,0.,z)),t=pj(vec3(x,.92,z));float w=.055*F/z;
    if(q.y>b.y&&q.y<t.y&&abs(q.x-b.x)<w+1./R.y){float v=(q.y-b.y)/(t.y-b.y),e=exp(-pow(x/(2.4+z*.2),2.))/(1.+pow(z/26.,2.));vec3 c=mix(vec3(.55),vec3(.02),step(.62,v)*step(v,.86));vec3 g=(k==0?vec3(1.,.24,.10):vec3(1.,.9,.7))*step(.68,v)*step(v,.80);
      float a=smoothstep(w+1./R.y,w,abs(q.x-b.x));col=mix(col,mix(c*(amb+warm*e*1.3)+g*(e*5.+.02),ICE*(.10+.55*step(.68,v)*step(v,.80))*(.4+wave(z)),sc),a);}}}
  vec3 fog=hz*mix(.5,.8,dawn);
  vec4 a=stand(tA,q,A,vec2(1.18,1.62),amb*1.2,fog,talk.x),b=stand(tB,q,B,vec2(1.18,1.62),amb*1.2,fog,talk.y),c=stand(tC,q,C,vec2(1.18,1.62),amb*1.2,fog,talk.z),k=stand(tK,q,K,vec2(2.6,3.35),amb*1.2,fog,0.);
  vec3 lA=lampAt(q,vec3(A.x,.60,A.y),A.z,1.+A.w),lB=lampAt(q,vec3(B.x,.455,B.y),B.z,1.+B.w),lC=lampAt(q,vec3(C.x,.58,C.y),C.z,1.+C.w);
  col=mix(col,c.rgb,c.a);col+=lC*mix(1.,.4,dawn);col=mix(col,b.rgb,b.a);col+=lB*mix(1.,.4,dawn);
  if(K.y>A.y){col=mix(col,k.rgb,k.a);col=mix(col,a.rgb,a.a);}else{col=mix(col,a.rgb,a.a);col=mix(col,k.rgb,k.a);}
  col+=lA*mix(1.,.4,dawn);
  col+=lampAt(q,vec3(K.x-.8,.72,K.y),K.z,.9)+lampAt(q,vec3(K.x+.8,.72,K.y),K.z,.9);
  col*=1.-.32*dot(p*vec2(R.y/max(R.x,R.y),1.),p*vec2(R.y/max(R.x,R.y),1.));
  col=1.-exp(-col*1.55);col=pow(col,vec3(1./2.2));col+=(h1(gl_FragCoord.xy+fract(T)*61.)-.5)*.012;
  gl_FragColor=vec4(col,1.);}`;

  // where everything is now, and where it is going
  const START = { ax: 1.12, az: 6.8, bx: -1.2, bz: 8.6, cx: -.02, cz: 11.8, kx: 4, kz: 300, kv: 0, av: 1, bv: 1, cv: 1, brake: 0, dawn: 0, link: 1, bend: .12, speed: 1, reach: 170, ta: 0, tb: 0, tc: 0 };
  const now = { ...START, reach: still.matches ? 170 : 0 }, goal = { ...START };
  let gl, u = {}, share = 1, asked = 0, D = 40, T = 0, last = 0, on = true, slow = 0, frames = 0, mx = 0, sway = 0, watch = () => {}, ready = 0, level = -.12, tint = [.82, .45, .012];
  const RATE = { link: 5, reach: 1.7, ta: 9, tb: 9, tc: 9 };

  const eye = () => { const r = canvas.width / canvas.height; return { F: r > 1 ? .95 : .62 + .33 * r, Y: level } };
  // metres on the road -> pixels on the page, for the name tags
  const place = (x, h, z) => { const { F, Y } = eye(), H = canvas.clientHeight, cx = now.bend * z * z * .001 - sway; return [canvas.clientWidth / 2 + (x + cx) * F / z * H, H / 2 - (Y + (h - EYE) * F / z) * H, F / z * H] };

  function program() {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s };
    const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['R', 'T', 'D', 'F', 'Y', 'dawn', 'link', 'bend', 'lean', 'sway', 'reach', 'talk', 'tint', 'A', 'B', 'C', 'K', 'tA', 'tB', 'tC', 'tK']) u[n] = gl.getUniformLocation(p, n);
  }
  function picture(i, svg) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (++ready === 4) { canvas.dataset.ready = 1; draw() }
    }; img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  // As sharp as the screen, up to two dots per pixel and 4.6 million dots in all. A slow phone may take a smaller share of that
  const sharp = () => { const w = canvas.clientWidth, h = canvas.clientHeight, best = Math.min(Math.max(devicePixelRatio || 1, 1), 2, Math.sqrt(4.6e6 / (w * h || 1))); return Math.max(best * share, Math.min(best, .9)) };
  // How long one picture really takes to draw. Slow frames alone prove nothing: a window in the background is slow too
  const cost = () => { const px = new Uint8Array(4), one = () => { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }, time = () => { const t = performance.now(); one(); return performance.now() - t }; one(); return Math.min(time(), time()) };
  function size() {
    const q = sharp(), w = Math.round(canvas.clientWidth * q), h = Math.round(canvas.clientHeight * q);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
  }
  function draw() {
    if (!gl || gl.isContextLost()) return; size(); const { F, Y } = eye(), m = now;
    gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform1f(u.T, T); gl.uniform1f(u.D, D % 14400); gl.uniform1f(u.F, F); gl.uniform1f(u.Y, Y);
    for (const k of ['dawn', 'link', 'bend', 'reach']) gl.uniform1f(u[k], m[k]);
    gl.uniform3f(u.talk, m.ta, m.tb, m.tc); gl.uniform3f(u.tint, ...tint);
    gl.uniform1f(u.sway, sway); gl.uniform1f(u.lean, still.matches ? 0 : -m.bend * .02 * m.speed - sway * .03);
    gl.uniform4f(u.A, m.ax, m.az, m.av, m.brake); gl.uniform4f(u.B, m.bx, m.bz, m.bv, m.brake); gl.uniform4f(u.C, m.cx, m.cz, m.cv, m.brake); gl.uniform4f(u.K, m.kx, m.kz, m.kv, 0);
    gl.uniform1i(u.tA, 0); gl.uniform1i(u.tB, 1); gl.uniform1i(u.tK, 2); gl.uniform1i(u.tC, 3); gl.drawArrays(gl.TRIANGLES, 0, 3); watch(now, place);
  }
  function step(t) {
    if (!on || document.hidden) { last = 0; return }
    const dt = last ? Math.min(.5, (t - last) / 1000) : .016;
    // on slow phones, draw fewer dots, and go back to sharp when there is time again
    if (last && ready === 4 && t - last < 120) { slow += t - last; if (++frames === 45) {
      const late = slow / frames > 22; slow = frames = 0;
      if (late && t - asked > 1500) { asked = t; const c = cost(); if (c > 13) share = Math.max(.35, Math.min(share * .85, share * Math.sqrt(11 / c))) } else if (share < 1 && t - asked > 6000) { asked = t; if (cost() < 8) share = Math.min(1, share / .85) } } }
    last = t; T += dt; D += dt * 15 * now.speed;
    for (const k in goal) now[k] += (goal[k] - now[k]) * (1 - Math.exp(-dt * (RATE[k] || 7)));
    sway += ((mx * .5 + Math.sin(T * .5) * .12) * now.speed - sway) * (1 - Math.exp(-dt * 2));
    draw(); requestAnimationFrame(step);
  }
  const wake = () => { if (on && !last && gl && !still.matches) requestAnimationFrame(step) };

  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) throw Error('no WebGL');
    program();
    picture(0, behind('naked', { shell: '#d2d5d1', stripe: '#f1efe6', jacket: '#23302a', paint: '#2f7d62', plate: 'SUMMS' }));
    picture(1, behind('cruiser', { shell: '#2b2f33', stripe: '#cfd4d7', jacket: '#26231f', paint: '#234a80', plate: 'YASH' }));
    picture(3, behind('superbike', { shell: '#b3262c', stripe: '#f4f1e2', jacket: '#25292d', paint: '#a5212a', plate: 'SAK' }));
    picture(2, lorry);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.classList.add('flat') });
  } catch (e) { gl = null; canvas.classList.add('flat'); console.info('Road drawn as a plain picture:', e.message) }
  addEventListener('resize', () => { if (still.matches) draw() });
  document.addEventListener('visibilitychange', wake);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = e.clientX / innerWidth - .5 }, { passive: true });

  return {
    to(o) { Object.assign(goal, o); if (still.matches) { Object.assign(now, goal); draw() } },
    show(v) { if (on === v) return; on = v; if (v) { last = 0; wake(); if (still.matches) draw() } },
    tint(hex) { tint = [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); if (still.matches) draw() },
    horizon(y) { level = y; if (still.matches) draw() },
    follow(f) { watch = f }, start: wake, now
  };
})();
