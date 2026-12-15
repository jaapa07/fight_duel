// Ronin v4. Coordenadas em pixels a partir do ponto de apoio dos pés.
// Cabeça do atlas original (deslocamento, largura, altura), manto, sombra, luz, detalhe.
window.RoninPoses = (heroes,atlas,meta) => {
const styles={
 ren:[0,36,37,'ba1837','530f2b','ff5343','ffd684'],
 yuki:[5,32,37,'2755bd','20215d','60cfff','e3ffff'],
 kuro:[0,42,37,'3f7755','172941','95c86c','f6db93'],
 akira:[-1,36,33,'d52533','5c0d29','ff6745','ffb950'],
 hotaru:[2,28,28,'20469c','171754','579ef9','bcfaff'],
 nami:[1,32,28,'5e298d','301747','c14fea','ffb3fc'],
 hayate:[3,36,33,'23785e','132e34','64d983','ffee98'],
 raiden:[-5,36,31,'48508a','1a1c43','9ba7fb','ffec6b'],
 hana:[-4,34,31,'c7bbdd','553769','fffafa','ffb66b'],
 tsubaki:[1,30,28,'3168c4','232358','64c4ff','d4faff'],
 shiro:[0,41,31,'84aadd','303364','e3ffff','6affff'],
 sakura:[4,32,29,'d83170','661746','ff80ae','fff5e3'],
 daichi:[-2,36,33,'915032','412335','e89052','ffd681'],
 rin:[-2,43,34,'98253f','44162e','ff535f','ffe1ab'],
 jun:[-2,31,32,'b03c22','401526','ff812d','ffdf87'],
 touya:[8,32,31,'814531','352135','d99646','a1f773'],
 goro:[-31,31,35,'962238','41192e','fb473d','ffbf62']
};
const states=['idle','run','jump','dash','guard','charge','hurt','dead','cut','back','finish','lift','sweep','air','rush','dive','cast','power'];
const cache=new Map(), W=176,H=144,X=72,Y=110;
function make(d,state,j,lv=1,wear=[-1,-1,-1]){
 const tier=lv>=20?3:lv>=10?2:lv>=3?1:0;
 if(cache.size>340)cache.delete(cache.keys().next().value);
 const key=wear.join(',')+'_'+tier+'_'+d.key+'_'+state+'_'+j;
 if(cache.has(key))return cache.get(key);
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;g.translate(X,Y);
 const k=d.key, [off,hw,hh,...pal]=styles[k], [main,dark,light,gold]=pal.map(v=>'#'+v);
 const ink='#110e24', navy='#24203b', edge='#4c4863', cream='#ffddae';
 const R=Math.round, sin=Math.sin,cos=Math.cos, pi=Math.PI, a=j*pi/4,u=j/7;
 function box(c,x,y,w,h){g.fillStyle=c;g.fillRect(R(x),R(y),w,h)}
 function line(c,x,y,r,s,w=1){
   let n=Math.ceil(Math.max(Math.abs(r-x),Math.abs(s-y)))||1;
   for(let i=0;i<=n;i++)box(c,x+(r-x)*i/n-(w>>1),y+(s-y)*i/n-(w>>1),w,w)
 }
 function gem(x,y,r,c){
   for(let l=-r;l<=r;l++)box(c,x-r+Math.abs(l),y+l,2*(r-Math.abs(l))+1,1);
 }
 function limb(x,y,r,s,w,c,h){
   line(ink,x,y,r,s,w+2);line(c,x,y,r,s,w);line(h,x-1,y-1,r-1,s-1,Math.max(1,w-3));
 }
 const run=state==='run',dash=state==='dash',jump=state==='jump',dead=state==='dead',hurt=state==='hurt';
 const power=state==='power',cast=state==='cast'||power,guard=state==='guard',charge=state==='charge';
 const attack=states.indexOf(state)>=8&&!cast, sweep=state==='sweep', dive=state==='dive', air=jump||dive||state==='air';
 const heavy=['daichi','jun','goro'].includes(k),robe=['yuki','hana','tsubaki','hotaru','sakura'].includes(k);
 const P=attack?[-.12,-.32,-.16,.58,1,.91,.45,.08][j]:0;
 const drive=state==='rush'||dash;
 const lean=R(drive?14:run?7:hurt?-7*(1-u):guard?-3:charge?-4:cast?sin(pi*u)*4:P*9);
 const drop=R(dash?9:sweep?Math.max(0,10*P):guard||charge?5:run?2*cos(2*a):air?1:attack?Math.abs(P*4):cast?-3*sin(pi*u):sin(a));
 const hip=-18+drop,bx=R(lean*.36),ty=hip-15,neck=ty-3,wide=heavy?3:0;
 if(dead){const fall=Math.min(1,(j+1)/7);g.translate(23*fall,-19*fall);g.rotate(-pi*.5*fall);}
 // Silhuetas próprias. As formas adicionam forro, bordado e emblemas.
 const alloy=['#eddbbd','#55caff','#df73ff','#ffca3f'];
 const trim=tier>=2?'#ffcf64':gold;
 const flutter=R(3*sin(a)), capeLen=robe?28:heavy?20:24;
 if(!dead){
   if(wear[1]>=0||tier>=1||['ren','akira','rin','goro'].includes(k)){
     for(let n=0;n<capeLen;n++){
       const u=n/capeLen,x=lean-8-R((run||drive?38:16)*u+sin(u*4+a)*u*4),y=neck+n-(run||drive?R(u*14):0);
       const w=R(5+u*(tier>=2?16:9));
       box(ink,x-w,y,w+4,1);box(dark,x-w+1,y,w+2,1);
       box(wear[1]>=0?alloy[wear[1]%4]:main,x-w+3,y,Math.max(1,R(w*.36)),1);
       box(tier>=2?trim:light,x-w+1,y,1,1);
       if(n===capeLen-3)box(trim,x-w+1,y,w,1);
     }
   }
   if(tier>=2){
     const ox=lean-29,oy=neck-12+flutter;
     for(let n=0;n<3;n++){
       const z=oy-n*6,xx=ox-n*3;
       line(ink,xx+2,z+6,xx-3,z-3,4);line(n===1?trim:light,xx+2,z+6,xx-3,z-3,2);
     }
     gem(ox,oy+4,5,ink);gem(ox,oy+4,4,trim);gem(ox,oy+4,2,main);
   }
   if(tier===3){
     // Insígnia elemental. Cada herói recebe um desenho diferente.
     const icons={
       ren:['...#...','..##...','..###.#','.#.####','###.###','##..##.','.####..'],
       yuki:['#..#..#','.#.#.#.','..###..','#######','..###..','.#.#.#.','#..#..#'],
       kuro:['.#####.','##...##','#.###.#','..#.#..','..###..','...#...','..##...'],
       akira:['#..#..#','##.#.##','.#####.','..#.#..','.#.#.#.','..###..','...#...'],
       hotaru:['...#...','..#.#..','.#.#.#.','#.###.#','.#.#.#.','..#.#..','...#...'],
       nami:['..####.','.##....','##..#..','##.###.','##..#..','.##....','..####.'],
       hayate:['.....#.','.######','....##.','.####..','...##..','####...','..##...'],
       raiden:['...###.','..###..','.###...','######.','..###..','.###...','.#.....'],
       hana:['...#...','..###..','.#.#.#.','#######','.#.#.#.','..###..','...#...'],
       tsubaki:['.##.##.','#..#..#','#..#..#','.##.##.','..###..','...#...','..#.#..'],
       shiro:['..###..','.##.##.','#.###.#','##...##','.#.#.#.','..###..','...#...'],
       sakura:['..###..','..#.#..','##.#.##','#.###.#','.##.##.','.#.#.#.','.##.##.'],
       daichi:['...#...','..###..','.##.##.','##.#.##','...#...','.#####.','#######'],
       rin:['...#...','...#...','..###..','..###..','.###.#.','.#####.','..###..'],
       jun:['.##.##.','..###..','.#####.','##.#.##','.#####.','..#.#..','...#...'],
       touya:['..###..','...#...','..#.#..','..#.#..','.#.#.#.','#.###.#','#######'],
       goro:['#.....#','##...##','#######','#.#.#.#','.#####.','..#.#..','..###..']
     };
     const xx=lean-44,yy=neck-26+flutter;
     gem(xx,yy,12,ink);gem(xx,yy,11,trim);gem(xx,yy,10,dark);
     icons[k].forEach((row,r)=>[...row].forEach((v,c)=>{if(v==='#')box(r<3?'#fff9d4':light,xx-7+c*2,yy-7+r*2,2,2)}));
     for(let s of [-1,1])gem(xx+s*15,yy,1,trim);
   }
 }

 // Faixas e cabelo comprido, com atraso em relação à passada.
 for(let l=0;l<(dead?0:2);l++){
   let px=lean-5,py=neck+2;
   for(let i=1;i<=8;i++){
     const x=lean-5-i*(drive||run?6:4)+l*i, y=neck+2+i*(drive?-1:run?0:1+l*.55)+sin(i*.71-a+l)*i*.62;
     line(ink,px,py,x,y,7-l*2);line(l?dark:main,px,py,x,y,5-l*2);line(l?main:light,px,py-2+l,x,y-2+l);
     px=x;py=y;
   }
 }
 for(const side of [1,-1]){
   const stride=side*sin(a),rise=Math.max(0,side*cos(a));
   const foot=R(run?stride*16-2:air?side*(7+4*cos(pi*u))-4:drive?side*20-6:side*(10+wide+Math.max(0,P*7)));
   const fy=R(run?-3-rise*10:air?(side===1?-9-5*cos(pi*u):-10+5*cos(pi*u)):-3);
   const knee=R(foot*.54+4+(air?6:run?rise*8:0)),ky=R((hip+fy)/2-(run?rise*4:0));
   limb(bx+side*4,hip,knee,ky,7+wide,navy,side<0?edge:dark);
   limb(knee,ky,foot,fy,5+wide,ink,main);
   box(gold,foot-2,fy-3,5,1);box(ink,foot-3,fy,10,3);box(dark,foot-2,fy,8,2);box(light,foot+2,fy,3,1)
 }
 if(robe){
   for(let n=-7;n<=7;n++){
     const hem=hip+11-Math.abs(n)*.4;
     line(dark,bx+n,hip,bx+n*2-3,hem,2);
     line(n%3===0?light:main,bx+n,hip,bx+n*2-3,hem-2);
     box(gold,bx+n*2-3,hem,2,1);
   }
 }
 const handY=ty+(run?sin(a)*6:attack?6-P*9:guard?-4:8);
 const far=lean+(run?sin(a)*15:cast?17:guard?13:attack?10-22*P:13);
 limb(lean+5,ty+1,far,handY,6+wide,dark,main);gem(far,handY,4+wide,ink);gem(far,handY,3+wide,cream);
 if(k==='kuro'||k==='nami'){line(ink,far,handY,far+15,handY-8,4);line('#adceee',far,handY,far+15,handY-8,2)}
 // Casaco, placas de ombro, gola cruzada e cinto.
 for(let i=0;i<15;i++){
   let x=R(lean+(bx-lean)*i/14),w=9+wide-~~(i/6);
   box(ink,x-w-1,ty+i,2*w+3,1);box(dark,x-w,ty+i,2*w+1,1);box(robe?main:navy,x-3,ty+i,w+2,1)
 }
 for(let s of [-1,1]){
   let r=bx+s*(11+wide)-(run||drive?8:0),v=hip+(robe?13:8)-Math.abs(sin(a))*2;
   limb(bx+4*s,hip-2,r,v,6,dark,main);line(gold,r-2,v,r+2,v);
 }
 line(light,lean-6,neck+3,bx+4,hip-5,3);line(gold,lean+6,neck+3,bx-2,hip-4,2);
 box(ink,bx-10-wide,hip-4,21+wide*2,5);box(main,bx-9-wide,hip-3,19+wide*2,3);
 box(gold,bx-9-wide,hip-3,19+wide*2,1);gem(bx+2,hip-2,3,ink);gem(bx+2,hip-2,2,gold);
 const m=meta[d.fr?d.fr.idle[0]:d.s+'_idle0'];
 let hx=lean+1,hy=neck+2;
 g.drawImage(atlas[m[6]],m[0]+Math.floor(m[2]/2)+off-Math.floor(hw/2),m[1],hw,hh,hx-Math.floor(hw/2),hy-hh,hw,hh);
 line(ink,lean-7,neck,lean+6,neck+2,6);line(main,lean-7,neck,lean+6,neck+2,4);line(light,lean-7,neck-1,lean+5,neck+1);
 if(k==='nami'||k==='kuro')line(dark,lean,neck-2,lean+10,neck-3,4);
 // Detalhes de cada traje e progressão visível durante a luta.
 if(k==='ren'||k==='akira'){
   line(ink,hx-10,hy-24,hx-20,hy-29+flutter,4);
   line(light,hx-10,hy-24,hx-20,hy-29+flutter,2);
   gem(hx-11,hy-23,2,gold);
 }
 if(k==='yuki'||k==='hotaru'||k==='shiro'){
   for(let n=0;n<3;n++)gem(hx-13-n*2,hy-18+n*4,n===1?3:2,n===1?gold:light);
 }
 if(k==='kuro'||k==='nami'||k==='hayate'){
   line(ink,hx-8,hy-17,hx-23,hy-25+flutter,5);
   line(light,hx-8,hy-17,hx-23,hy-25+flutter,2);line(gold,hx-12,hy-17,hx-22,hy-22+flutter);
 }
 if(k==='touya'){
   for(const s of [-6,5]){gem(hx+s,hy-19,5,ink);gem(hx+s,hy-19,4,gold);gem(hx+s,hy-19,3,dark);box('#ffffff',hx+s,hy-21,2,1)}
 }
 if(k==='jun'||k==='daichi')for(let n=0;n<6;n++)gem(hx-8+3*n,hy+R(4*sin(n*.62)),2,n%2?gold:main);
 if(tier>=1){
   gem(hx-9,hy-2,4,ink);gem(hx-9,hy-2,3,trim);gem(hx-9,hy-2,1,light);
 }
 if(tier>=2){
   line(ink,hx-13,hy-22,hx+9,hy-21,4);line(trim,hx-13,hy-22,hx+9,hy-21,2);
   gem(hx+3,hy-22,4,ink);gem(hx+3,hy-22,3,trim);gem(hx+3,hy-22,2,main);
 }
 if(tier===3)for(let s of [-1,1]){
   const x=hx+s*10;
   line(ink,x,hy-22,x+s*8,hy-36,5);line(trim,x,hy-22,x+s*8,hy-36,3);
   line('#fffae3',x,hy-22,x+s*8,hy-36,1);
   line(light,x,hy-23,x+s*10,hy-29,2);
 }

 const shx=lean-7,shy=ty+3;
 let dx=run?-sin(a)*14-3:drive?-15:attack?(j===0?-8:j===1?-16:j===2?-13:P*25-5):guard?9:cast?(power?u*36-9:u*30-6):charge?-10:-12;
 let dy=run?9+cos(a)*3:guard?-7:cast?-(power?22:11)*sin(pi*u):charge?9:attack?([5,1,-9,-9,-2,5,9,9][j]):9+sin(a);
 if(state==='lift')dy-=P*15;if(state==='finish')dy-=5;
 if(sweep||dive)dy+=P*8;
 if(state==='rush'){dx=-9+P*30;dy=2;}
 if(state==='back')dy+=6*cos(pi*u);
 if(state==='air')dy+=6;
 if(k==='hayate'&&attack){dx=-11+P*9;dy=-2;}
 if(attack||cast){
   // Deslocamentos específicos do braço no instante de impacto.
   const q=attack?P:sin(pi*u);
   const [reach,rise]=({ren:[2,-2],yuki:[-3,-8],kuro:[5,3],akira:[4,-3],hotaru:[0,-11],nami:[6,2],hayate:[-3,-3],raiden:[0,-6],hana:[-4,-8],tsubaki:[2,-10],shiro:[3,-4],sakura:[4,-5],daichi:[3,4],rin:[4,-1],jun:[6,0],touya:[-2,-7],goro:[1,-5]})[k];
   dx+=q*reach;dy+=q*rise;
 }
 const fx=R(lean+dx),fy=R(ty+dy),ex=R((fx+shx)/2-4),ey=R((fy+shy)/2+4);
 limb(shx,shy,ex,ey,7+wide,dark,main);limb(ex,ey,fx,fy,5+wide,navy,edge);
 box(ink,shx-5,shy-4,11+wide,8);box(main,shx-4,shy-3,9+wide,5);box(light,shx-3,shy-3,7+wide,2);box(gold,shx-4,shy+1,9+wide,1);
 if(k==='akira'||k==='raiden'||k==='goro'){
   for(let l=0;l<3;l++){
     const xx=shx-7+l,yy=shy-3+3*l;
     box(ink,xx,yy,13,4);box(l===1?main:dark,xx+1,yy,11,3);box(gold,xx+1,yy,10,1);box(light,xx+2,yy+1,2,1);
   }
 }
 if(k==='hana'||k==='sakura'||k==='tsubaki'){
   const xx=hx-10,yy=hy-16;
   for(let l=0;l<5;l++)gem(xx+3*cos(l*1.26),yy+3*sin(l*1.26),2,light);
   gem(xx,yy,2,gold);
 }
 if(k==='shiro'||k==='rin'||k==='hotaru'){
   line(dark,hx-10,hy-12,hx-17,hy+3,6);line(main,hx-11,hy-12,hx-18,hy+3,3);
   line(main,hx-18,hy+2,hx-24+cos(a)*4,hy+12,3);box(gold,hx-20,hy+3,5,2);
 }
 let angle=attack?[.23,-2.15,-1.89,-.32,-.12,.41,.59,.35][j]:run?2.85:dash?3:guard?-1.32:charge?2.6:.42;
 if(state==='lift'||state==='back')angle=[.23,.62,.74,.35,-.22,-1.04,-.48,.18][j];
 if(state==='finish'){angle-=.45;}if(state==='air')angle+=.32;if(sweep)angle=.09;if(dive)angle=1.26;if(state==='rush')angle=0;
 if(cast)angle=-.28+u*.6;if(dead)angle=-.23;
 const sword=(len)=>{
   const x=cos(angle),y=sin(angle),tipX=fx+x*len,tipY=fy+y*len;
   line(ink,fx-x*6,fy-y*6,tipX,tipY,k==='goro'?10:5);
   line(k==='goro'?'#8a70ce':'#87a5cf',fx+x*6,fy+y*6,tipX,tipY,k==='goro'?8:3);
   line('#f0ffff',fx+x*6+y,fy+y*6-x,tipX+y,tipY-x,1);
   line(gold,fx+x*6-y*4,fy+y*6+x*4,fx+x*6+y*4,fy+y*6-x*4,2);
   line(main,fx-x*6,fy-y*6,fx+x*4,fy+y*4,2)
 };
 if(dead){gem(fx,fy,4,ink);gem(fx,fy,3,cream);cache.set(key,canvas);return canvas;}else if(k==='hayate'){
   const xx=far+3;for(let s of [-1,1]){limb(xx,handY,xx-8,handY+s*18,2,main,gold);line('#fff7bd',xx-8,handY+s*18,fx,fy)}
 }else if(k==='touya'||robe&&k!=='sakura'){
   const r=k==='touya'?7:5;gem(fx,fy-8,r+2,ink);gem(fx,fy-8,r+1,dark);gem(fx,fy-9,r,light);gem(fx-1,fy-10,2,'#fff');
 }else if(k==='jun'||k==='daichi'){
   gem(fx,fy,10,ink);gem(fx,fy,9,main);gem(fx+1,fy-2,7,gold);
   for(let n=-1;n<=1;n++)line(dark,fx+4*n,fy-4,fx+4*n+1,fy,2);
 }else if(k==='sakura'){
   for(let n=0;n<7;n++){const q=angle-.75+n*.25;line(n%2?main:light,fx,fy,fx+18*cos(q),fy+18*sin(q),4)}
 }else sword(k==='goro'?44:k==='nami'||k==='kuro'?19:33);
 if(heavy){
   for(const x of [shx-3,shx,shx+3])box(gold,x,shy,1,2);
   line(main,shx-4,shy+4,shx+4,shy+4,2)
 }
 if(k==='jun'||k==='daichi'){gem(far,handY,7,ink);gem(far,handY,6,main);gem(far+1,handY-1,4,gold)}
 gem(fx,fy,4,ink);gem(fx,fy,3,cream);box(gold,fx-3,fy+1,6,2);
 if(wear[0]>=0){
   const c=alloy[wear[0]%4];line(ink,fx,fy,fx+(ex-fx)*.4,fy+(ey-fy)*.4,7);
   line(c,fx,fy,fx+(ex-fx)*.4,fy+(ey-fy)*.4,5);gem(fx,fy,2,'#ffffff');
 }
 if(wear[2]>=0){
   const c=alloy[wear[2]%4],x=lean+4,y=ty+7;
   line('#ffe5a1',lean+8,ty+2,x,y);gem(x,y,5,ink);gem(x,y,4,c);gem(x,y-1,1,'#ffffff');
 }
 cache.set(key,canvas);return canvas;
}
return {make,states,W,H,X,Y};
};
