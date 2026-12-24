"use strict";

// The same atlas coordinates select color, normals, mask and emission. A partition
// of integer texels preserves the source even where two curved boundaries meet.
const atlas = (() => {
  const parts = [
    {id:"fox", title:"Fox", cn:"狐狸", rect:[409.5,537.5,285,285], focus:[552,674,715], src:"../Courier.png"},
    {id:"bell", title:"Bell", cn:"风铃灯", focus:[230,410,392],
      path:"M225 375 Q218 375 213 383 L209 387 Q205 392 210 394 Q205 400 204 416 Q202 431 187 439 Q188 447 203 445 Q210 451 226 451 Q230 461 235 451 Q248 451 256 446 Q271 446 274 439 Q259 431 257 418 Q256 401 251 394 Q255 390 247 384 Q243 375 235 375 Z"},
    {id:"window", title:"Window", cn:"圆窗", focus:[1283,255,533],
      path:"M1283 155 A102 101 0 1 1 1282.99 155 Z"},
    {id:"lantern", title:"Lantern", cn:"门灯", focus:[1521,398,405],
      path:"M1513 333 Q1504 332 1501 342 L1493 347 L1494 355 Q1471 371 1470 396 Q1470 425 1497 439 L1496 445 L1514 451 Q1513 460 1520 460 Q1528 461 1525 451 L1542 447 L1543 439 Q1568 423 1569 395 Q1569 367 1546 356 L1546 348 L1533 342 Q1530 333 1525 333 Z"},
    {id:"pot", title:"Teapot", cn:"茶壶", focus:[1039,565,362],
      path:"M996 548 Q1000 538 1015 550 L1020 544 L1021 539 L1042 535 Q1037 525 1048 526 Q1058 527 1051 535 Q1074 535 1076 545 C1100 532 1105 574 1074 583 L1066 591 L1066 596 L1026 596 L1025 592 Q1009 581 1008 565 L1004 554 Z M1077 551 Q1081 564 1077 573 C1091 566 1093 542 1077 551 Z"},
    {id:"cat", title:"Cat", cn:"小猫", focus:[1134,583,288],
      path:"M1090 594 Q1090 588 1097 584 L1098 580 L1097 567 L1107 572 L1115 572 L1125 561 L1126 567 C1149 552 1179 571 1176 594 Q1174 600 1153 599 L1104 599 Q1091 599 1090 594 Z"},
    {id:"path", title:"Path", cn:"石路", focus:[928,836,779],
      path:"M0 764 L92 748 L158 746 L213 737 L319 734 L470 733 L571 747 L692 742 L717 734 L875 759 L926 763 L983 758 L1085 755 L1175 758 L1237 758 L1350 758 L1481 758 L1569 743 L1672 747 V941 H0 Z"},
    {id:"shop", title:"Tea house", cn:"茶屋", focus:[1153,425,1197],
      path:"M727 0 L1672 0 V941 H400 L438 725 L476 699 L507 691 L539 645 L560 620 L590 609 L620 607 L657 577 L694 552 L697 502 L714 474 L758 429 L761 400 L747 395 L742 416 L707 442 L647 448 L598 379 L620 284 L757 288 L762 265 L795 262 L824 238 L831 184 L805 152 L767 123 Z"},
    {id:"forest", title:"Forest", cn:"森林", focus:[381,373,837]},
    {id:"bolt", title:"Bolt", cn:"闪电", rect:[288,110,336,360], focus:[452,281,695], src:"maps/TeaHouseBolt.png"}
  ];
  const width = 1672, height = 941;
  const plate = parts.filter(p => !p.src);
  const canvas = (w,h) => Object.assign(document.createElement("canvas"), {width:w,height:h});

  function partition() {
    const ctx = canvas(width,height).getContext("2d",{willReadFrequently:true});
    const covered = new Uint8Array(width*height);
    for (const [n,part] of plate.entries()) {
      ctx.clearRect(0,0,width,height);
      if (part.path) ctx.fill(new Path2D(part.path),"evenodd");
      else ctx.fillRect(0,0,width,height);
      // Read only locally drawn geometry. Local file inputs never need pixel access.
      const {data} = ctx.getImageData(0,0,width,height);
      let x0=width, x1=0, y0=height, y1=0;
      for (let i=0; i<covered.length; i++) {
        if (covered[i] || data[i*4+3]<128) continue;
        const x=i%width, y=(i-x)/width;
        x0=Math.min(x0,x); x1=Math.max(x1,x);
        y0=Math.min(y0,y); y1=Math.max(y1,y);
        covered[i]=n+1;
      }
      const w=x1-x0+1, h=y1-y0+1;
      part.rect=[x0,y0,w,h];
      part.matte=canvas(w,h);
      const cut=part.matte.getContext("2d");
      const pixels=cut.createImageData(w,h);
      const id=n+1;
      for (let y=0; y<h; y++) for (let x=0; x<w; x++)
        if (covered[(y0+y)*width+x0+x]===id) pixels.data[(y*w+x)*4+3]=255;
      cut.putImageData(pixels,0,0);
    }
  }

  function texture(part, channel) {
    if (channel==="base") return part.src || "../TeaHouse.png";
    if (part.id==="bolt") return null;
    if (channel==="emission" && part.src) return null;
    const owner = part.src ? "Courier" : "TeaHouse";
    return "maps/" + owner + {normal:"Normal",mask:"Mask",emission:"Emission"}[channel]+".png";
  }

  function slice(part, image, alpha) {
    const [x,y,w,h]=part.rect;
    const tile=part.src ? canvas(alpha.width,alpha.height) : canvas(w,h);
    const ctx=tile.getContext("2d");
    if (part.src) ctx.drawImage(image,0,0);
    else ctx.drawImage(image,x,y,w,h,0,0,w,h);
    if (image!==alpha || !part.src) {
      ctx.globalCompositeOperation="destination-in";
      ctx.drawImage(part.matte || alpha,0,0);
    }
    return tile;
  }
  partition();
  return {parts,texture,slice};
})();
