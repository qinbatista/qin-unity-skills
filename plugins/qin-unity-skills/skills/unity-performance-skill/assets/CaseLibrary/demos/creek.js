// Original illustration for the guide. No textures from the game or a remote catalog.
function goldCreek(page) {
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const group=(x,y,s,art)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+art+'</g>';
  const path=(d,fill,stroke='none',w=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  const line=(d,stroke,w=2)=>path(d,'none',stroke,w);
  const circle=(x,y,r,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
  const shadow=(x,y,rx,ry,fill)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+fill+'"/>';
  const use=(id,x,y,s)=>group(x,y,s,'<use href="#'+id+'"/>');
  const gradient=(id,...colors)=>'<linearGradient id="'+id+'" x2="0" y2="1">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
  let seed=390;
  const next=n=>{seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)};
  const pine=(x,y,s,color,lit)=>group(x,y,s,
    path('M-5 0L-3-28 -34-20 -18-41 -27-37 -14-60 -20-57 -7-84 -12-81 0-112 12-85 8-87 22-58 13-63 28-36 19-41 37-19 4-26 5 0Z',color)+
    path('M0-112L-2-80 -7-77 0-80 -3-55 -15-45 -8-48 -22-33 -12-35 -28-22 -18-41 -27-37 -14-60 -20-57 -7-84 -12-81Z',lit));
  const stone=(x,y,s)=>group(x,y,s,path('M-21-3L-11-16 8-17 17-11 24 0 0 3 -25 2Z','#324458')+path('M-21-3L-11-16 8-17 3-9Z','#c3936e')+path('M3-9L8-17 17-11 23-1 8-3Z','#796371'));
  const trees=(n,start,range,y,scale,col,shine)=>repeat(n,()=>pine(start+next(range),y+next(32),scale*(.55+next(55)/100),col,shine));
  const shrubs=(x,y,n)=>repeat(n,i=>{
    const v=x+i*9,k=y-next(16);
    return line('M'+v+' '+(y+7)+'l-5 -13m5 13l4 -18','#549678',3)+circle(v,k,2+next(3),i%3?'#ffcc58':'#fff1be');
  });
  const creek=page==='preload';
  const sky=creek?['#508ec8','#87e4f2','#fff4c0']:page==='distribution'?['#525499','#e29291','#ffe589']:['#377fa7','#ffd39a','#ffedaa'];
  return '<svg viewBox="0 0 720 450" role="presentation" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">'+
    '<defs>'+gradient('dawn',...sky)+gradient('water','#b1f2d7','#3fb9bb','#176588','#113c5b')+
    gradient('sand','#f8bd65','#bf6542','#673638')+gradient('gold','#fffabe','#ffc139','#cc6926')+
    gradient('grass','#b4c964','#598250','#23494a')+gradient('canvas','#ffdc73','#ff953a','#bb4926')+
    '<radialGradient id="sun"><stop stop-color="#fffad4"/><stop offset=".4" stop-color="#ffe77b" stop-opacity=".53"/><stop offset="1" stop-color="#ffce66" stop-opacity="0"/></radialGradient>'+
    '<g id="spark">'+path('M0-11Q1-1 8 0Q1 1 0 11Q-1 1-8 0Q-1-1 0-11','#fffbd7')+'</g>'+
    '<g id="crate">'+path('M0 0L48 0V40H0Z','#a6532c','#4d3030',4)+line('M3 35L44 5M5 4L43 35M0 0H48V39H0Z','#e79443',5)+line('M1 0H47M1 39H47','#fed077',2)+repeat(4,i=>circle(i%2?44:4,i>1?36:4,2,'#573a33'))+'</g>'+
    '<g id="nugget">'+path('M-10 2L-5-7 3-9 11-2 9 5-3 7Z','url(#gold)','#9c5a1a',1.4)+path('M-9 1L-5-7 3-9 0-2Z','#fff6a5')+'</g></defs>'+
    '<rect width="720" height="251" fill="url(#dawn)"/>'+circle(428,130,138,'url(#sun)')+circle(428,130,48,'#fff8d2')+
    repeat(15,()=>group(next(714),40+next(123),.4+next(110)/100,path('M-55 0Q-50-6-35-6Q-22-21-12-12Q4-41 26-16Q34-21 44-8Q60-7 64 0Z','#fff7cf66')))+
    path('M0 175L67 105 102 134 162 79 233 133 282 74 318 106 338 91 402 160 437 149 470 131 515 77 540 94 568 57 720 133V255H0Z','#847c95')+
    path('M162 79L229 131 185 112 175 118 163 93 148 111 121 117Z M238 128L282 74 318 106 338 91 378 135 339 112 332 123 289 98 289 112 278 101Z M479 122L515 77 539 95 568 57 616 83 571 76 578 93 555 85 559 105 524 92 512 112 509 102Z','#ffedcc')+
    path('M0 83L89 118 145 168 205 138 289 190 330 176 421 215 505 153 543 167 657 70 720 95V250H0Z','#4d7790')+
    path('M0 135Q182 184 291 188L409 219 505 204 590 150 636 163 720 119V255H0Z','#416a78')+
    trees(46,0,364,212,.47,'#33586a','#537986')+trees(38,466,280,209,.61,'#315367','#4d8087')+
    path('M0 209L377 225 478 214 720 208V450H0Z','url(#water)')+
    path('M482 223Q609 219 589 243Q568 267 423 273Q597 292 720 267V170L631 203Z','#2f655d')+
    path('M523 217Q663 204 720 184V242L576 246 607 235Z','#7aa862')+
    trees(13,628,104,219,1.27,'#1d4355','#327071')+
    repeat(50,()=>{const x=352+next(385),y=225+next(191);return line('M'+x+' '+y+'h'+(6+next(39)),y<265?'#fff3b8ad':'#9cebd696',1+next(3))})+
    repeat(7,i=>stone(411+47*i,243+32*(i%3)+12*i,.45+i*.08))+
    '<g class="camp">'+path('M0 190L149 205 340 235 444 278 468 311 386 352 494 376 423 412 0 457Z','#28474a')+
    path('M0 205Q230 211 378 254L429 277 456 304 367 338 458 374 371 398 0 435Z','url(#grass)')+
    path('M61 284Q134 240 309 267L407 306 332 333 423 370 278 411 112 406Z','url(#sand)')+
    trees(11,-50,215,226,1.71,'#214052','#386564')+pine(35,276,2.8,'#183347','#29605d')+pine(114,253,1.39,'#214052','#44735a')+
    group(196,257,1,
      shadow(11,15,130,21,'#2a3433a6')+
      line('M-115 29L-37-87M-37-87L78 18M130 10L61-72','#633735',3)+
      path('M-110 12Q-70-32-37-87L57-77Q90-13 124 12L22 23Z','url(#canvas)','#742f25',4)+
      path('M-37-87L-104 14 21 23Z','#ffbe51','#fff1a6',3)+
      path('M-35-68L-83 16 4 19Z','#522c2c')+path('M-36-67Q-47-18-35 19L-84 16Z','#8c402b')+
      line('M-38-84L57-75M-20-74L71-64M-16-19L100-24','#ffec9d',3)+
      line('M-36-97V-117','#5e393d',5)+path('M-35-119L8-113 -35-99Z','#dc3e31','#ffb854',2)+
      line('M-42-94L31 31M-33-94L-108 22','#643d35',6)+line('M-43-95L30 29M-33-95L-107 20','#ffd883',2)+
      circle(-32,-18,28,'url(#sun)')+path('M-38-31H-25V-10H-38Z','#fff688','#542d25',3))+
    use('crate',64,259,1.1)+use('crate',107,278,.83)+use('crate',270,250,.91)+
    (page==='distribution'?group(525,309,.87,
        shadow(0,12,94,9,'#22526999')+use('crate',-57,-47,1.1)+use('crate',3,-42,.95)+use('crate',-23,-79,.81)+
        path('M-92-11L91-18 68 10Q8 20-69 14Z','#a94725','#542f2c',4)+line('M-86-9L87-16','#fbc977',6)+
        line('M-84 18H35M54 15H91','#d0f8df',3)):'')+
    repeat(14,()=>stone(next(148),332+next(77),.42+next(83)/100))+
    group(194,328,1,shadow(0,4,39,11,'#4f3039')+line('M-22-5L22 8M22-5L-22 8','#75402a',12)+
      '<g class="fire">'+circle(0,-19,56,'url(#sun)')+path('M0 3Q-24-8-12-32Q-9-22-6-24Q-11-36-1-51Q3-34 12-30L15-38Q31-8 0 3Z','#ff7824')+
      path('M0 1Q-15-7-7-19L-5-13 2-30Q18-9 0 1Z','#fffabe')+'</g>')+
    shrubs(70,331,10)+shrubs(35,276,4)+shrubs(367,298,6)+'</g>'+
    '<g class="bank">'+path('M0 167L145 199 204 253 153 281 212 304 112 310 50 379 0 382Z','#4d8357')+
    pine(77,265,2.22,'#234955','#4a8867')+pine(9,292,2.8,'#173a49','#265854')+
    repeat(7,i=>stone(i*23,344-i*9,1.8-i*.13))+group(331,370,1,stone(0,0,3)+stone(-56,-8,1.9)+stone(41,-9,1.4))+'</g>'+
    '<g class="miner">'+group(309,343,1.12,
      shadow(2,1,51,10,'#1a263c77')+
      path('M-20-38L-24 0H-4L1-19 10 0H30L20-37Z','#264968','#402f34',4)+
      path('M-25-10H-10L-1-4V2H-29ZM9-11H24L35-3V3H8Z','#62352e','#362b33',3)+
      path('M-24-69Q5-79 23-65L26-28Q4-19-23-28Z','#ef5937','#512d2a',3)+
      path('M-19-69L-8-70 -5-45H11L14-71 22-69 22-27H-19Z','#367e98')+
      path('M-33-70Q-44-83-30-98L28-105Q44-58 11-53Z','#ffa767','#4f2e30',3)+
      path('M-37-94L-22-89 -21-76 -13-77 -6-67Q11-82 25-68L32-78Q36-54 15-44L9-49 2-44Q-23-47-37-76Z','#874126','#482c30',3)+
      path('M-15-64Q-4-54 23-59Q15-48 2-53Z','#e28942')+circle(7,-84,3.3,'#252538')+circle(26,-85,3.3,'#252538')+
      shadow(19,-74,10,6,'#eb8050')+line('M3-91L9-92M23-92L28-91','#683425',3)+
      path('M-35-103Q-34-137-9-131L11-127Q26-138 34-102Z','url(#canvas)','#58332b',4)+
      path('M-36-111L35-108V-97H-36Z','#894332')+shadow(0,-99,49,9,'#5e3026')+shadow(0,-102,48,8,'#ffb842')+
      circle(16,-108,12,'#543b32')+circle(16,-108,8,'#fff8c4')+circle(16,-108,23,'url(#sun)')+
      path('M-20-59Q-35-38 4-31L9-45 -6-55Z','#ff7044','#713731',3)+circle(8,-38,8,'#ffbf73')+
      '<g class="pan">'+path('M8-45Q41 0 76-51Z','#426078','#1a3546',3)+shadow(42,-50,35,8,'#c9f6ed')+
      shadow(42,-49,31,6,'#25617a')+use('nugget',46,-54,.64)+use('spark',55,-62,.75)+'</g>')+'</g>'+
    '<g class="treasure">'+use('nugget',345,227,2)+use('nugget',379,192,1.45)+use('nugget',419,221,1)+use('spark',332,188,1.2)+use('spark',399,188,.91)+'</g>'+
    path('M0 355Q87 369 120 410L270 448 550 404 629 368 720 352V455H0Z','#193a43')+
    stone(22,422,3.6)+stone(664,399,2.1)+stone(708,418,3.1)+pine(724,369,2.24,'#153042','#224959')+
    shrubs(9,394,9)+shrubs(544,412,13)+shrubs(91,421,13)+
    '<g class="pack">'+group(361,195,1.04,shadow(0,0,125,110,'#10222de6')+use('crate',-49,-26,2)+
      repeat(6,i=>use('nugget',i*15-38,-33-(i%3)*8,1.55))+use('spark',-33,-70,1.4)+use('spark',57,-46,1))+'</g></svg>';
}
