// Commands use the same atlas and integer pixel bounds in both paths.
// Only the selected operation changes. Count actual calls separately from scene totals.
function flightRenderer(canvas,art) {
  const {width:W,height:H}=canvas;
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
  if(!gl)return canvasPlayer(canvas,art);
  const program=gl.createProgram();
  function shader(kind,source) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec4 rect;
    uniform vec2 size;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(rect.xy / size * vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
      uv=rect.zw;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D sheet;
    uniform float flash;
    varying vec2 uv;
    void main(){
      vec4 color=texture2D(sheet,uv);
      gl_FragColor=vec4(mix(color.rgb,vec3(1.,.085,.05),flash),color.a);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const rect=gl.getAttribLocation(program,'rect'),flash=gl.getUniformLocation(program,'flash');
  gl.uniform2f(gl.getUniformLocation(program,'size'),W,H);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.enableVertexAttribArray(rect);
  gl.vertexAttribPointer(rect,4,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  function texture() {
    const t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    return t;
  }
  const atlas=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art.atlas);
  function target(){
    const image=texture(),buffer=gl.createFramebuffer();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,image,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer incomplete');
    return {image,buffer};
  }
  const scene=target(),copy=target();
  let vertices=new Float32Array(24*128);
  function quad(i,x,y,w,h,u,v,s,t){
    const right=x+w,bottom=y+h;
    vertices.set([x,y,u,v,right,y,s,v,x,bottom,u,t,x,bottom,u,t,right,y,s,v,right,bottom,s,t],i*24);
  }
  function draw(count){
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,count*24),gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,count*6);
  }
  function render(frame){
    let calls=0;
    gl.bindFramebuffer(gl.FRAMEBUFFER,frame.post?scene.buffer:null);
    gl.bindTexture(gl.TEXTURE_2D,atlas);
    gl.uniform1f(flash,0);
    gl.enable(gl.BLEND);
    for(const {images,watch} of frame.groups) {
      if(images.length*24>vertices.length)vertices=new Float32Array(images.length*24);
      images.forEach(([key,x,y,w,h,dy=0,dh],i)=>{
        const {sx,sy,w:sw,h:sh}=art.sprites[key];
        quad(i,x,y,w||sw,h||sh,sx/1024,(sy+dy)/1024,(sx+sw)/1024,(sy+dy+(dh||sh))/1024);
      });
      draw(images.length);
      if(watch)calls++;
    }
    if(frame.post) {
      // Copy camera colour, then composite damage. Neither pass is needed in neutral flight.
      gl.disable(gl.BLEND);
      quad(0,0,0,W,H,0,1,1,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,copy.buffer);
      gl.bindTexture(gl.TEXTURE_2D,scene.image);
      draw(1);
      if(frame.watchPost)calls++;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,copy.image);
      gl.uniform1f(flash,frame.flash);
      draw(1);
      if(frame.watchPost)calls++;
    }
    return calls;
  }
  return {render,webgl:true,read(){
    if(gl.isContextLost())throw Error('WebGL context lost');
    const pixels=new Uint8Array(W*H*4);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed');
    return pixels;
  }};
}

// Keep the game usable on devices that disable WebGL. Group counts are labelled as such.
function canvasPlayer(canvas,art) {
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=false;
  return {webgl:false,render(frame){
    let groups=0;
    for(const {images,watch} of frame.groups){
      if(watch)groups++;
      for(const [key,x,y,w,h,dy=0,dh] of images){
        const sprite=art.sprites[key];
        ctx.drawImage(sprite.source,0,dy,sprite.w,dh||sprite.h,x,y,w||sprite.w,h||sprite.h);
      }
    }
    if(frame.post){
      ctx.fillStyle='rgba(255,22,13,'+frame.flash+')';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      if(frame.watchPost)groups+=2;
    }
    return groups;
  },read:()=>ctx.getImageData(0,0,canvas.width,canvas.height).data};
}
