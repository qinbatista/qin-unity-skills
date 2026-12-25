"use strict";

// The Unity fixture records isolated HDR light contributions with a fixed camera.
// Keep the encoded crops local so the same controls also work on file://.
const lightMixer = (() => {
  const width = 1672, height = 941;
  const layers = new Map();
  const linear = new Float32Array(width * height * 3);
  const output = new ImageData(width, height);

  async function load() {
    const source = document.createElement("canvas");
    const ctx = source.getContext("2d", {willReadFrequently:true});
    for (const [name, [x, y, peak, encoded]] of Object.entries(signals)) {
      const image = new Image();
      image.src = "data:image/webp;base64," + encoded;
      await image.decode();
      source.width = image.width;
      source.height = image.height;
      ctx.drawImage(image, 0, 0);
      const {data, width:w, height:h} = ctx.getImageData(0, 0, image.width, image.height);
      const table = Float32Array.from({length:256}, (_, i) => peak * (i / 255) ** 2);
      layers.set(name, {x, y, w, h, data, table});
    }
    source.width = source.height = 0;
  }

  function add(name, weight) {
    if (!weight) return;
    const {x, y, w, h, data, table} = layers.get(name);
    for (let j = 0, p = 0; j < h; ++j) {
      let d = ((y + j) * width + x) * 3;
      for (let end = p + w * 4; p < end; p += 4) {
        linear[d++] += table[data[p]] * weight;
        linear[d++] += table[data[p+1]] * weight;
        linear[d++] += table[data[p+2]] * weight;
      }
    }
  }

  // Convert linear camera radiance to display RGB only after adding the lights.
  function displayCurve(post) {
    const curve = x => (x * (.2*x + .0696) + .00544) / (x * (.2*x + .29) + .0816) - 1/15;
    const white = 1 / curve(5.3);
    return Uint8ClampedArray.from({length:65536}, (_, i) => {
      const v = i / 8192;
      const x = post ? curve(v * white) * white : v;
      return 255 * (x <= .0031308 ? 12.92*x : 1.055*Math.pow(x, 1/2.4) - .055);
    });
  }
  const plain = displayCurve(false), neutral = displayCurve(true);

  // A small browser bloom pass. Extract highlights from the adjusted frame,
  // then blur across several scales so disabled emitters cannot leave a halo.
  const levels = [4, 8, 16, 32, 64, 128].map(scale => {
    const w = Math.ceil(width / scale), h = Math.ceil(height / scale);
    return {w, h, pixels:new Float32Array(w*h*3)};
  });
  function glow() {
    const base = levels[0];
    const threshold = 1.117, knee = threshold / 2;
    base.pixels.fill(0);
    for (let y = 0, p = 0; y < height; y++) {
      const row = (y >> 2) * base.w;
      for (let x = 0; x < width; x++, p+=3) {
        const bright = Math.max(linear[p], linear[p+1], linear[p+2]);
        if (bright <= knee) continue;
        const soft = Math.min(bright - knee, threshold);
        const factor = Math.max(bright - threshold, soft * soft / (4 * knee)) / (bright * 16);
        const q = 3 * (row + (x >> 2));
        base.pixels[q] += linear[p] * factor;
        base.pixels[q+1] += linear[p+1] * factor;
        base.pixels[q+2] += linear[p+2] * factor;
      }
    }
    for (let i = 1; i < levels.length; ++i) {
      const prev = levels[i-1], next = levels[i];
      next.pixels.fill(0);
      for (let y = 0, p = 0; y < prev.h; ++y) {
        for (let x = 0; x < prev.w; x++, p+=3) {
          const q = ((y >> 1)*next.w + (x >> 1))*3;
          for (let c=0; c<3; ++c) next.pixels[q+c] += prev.pixels[p+c] * .25;
        }
      }
    }
    for (let i=levels.length-2; i>=0; --i) {
      const {w,h,pixels} = levels[i], small = levels[i+1];
      expand(small, pixels, w, h, .71, .29);
    }
  }

  function expand(small, target, w, h, gain, keep) {
    const source = small.pixels;
    for (let y=0, p=0; y<h; ++y) {
      const sy = Math.max(0, (y+.5)*small.h/h - .5);
      const row = Math.floor(sy), fy = sy-row;
      const top = row*small.w*3, bottom = Math.min(small.h-1,row+1)*small.w*3;
      for (let x=0; x<w; ++x) {
        const sx = Math.max(0, (x+.5)*small.w/w - .5);
        const col = Math.floor(sx), fx = sx-col;
        const l = col*3, r = Math.min(small.w-1,col+1)*3;
        for (let c=0; c<3; ++c, ++p) {
          const a = source[top+l+c]*(1-fx) + source[top+r+c]*fx;
          const b = source[bottom+l+c]*(1-fx) + source[bottom+r+c]*fx;
          target[p] = target[p]*keep + gain*(a*(1-fy) + b*fy);
        }
      }
    }
  }

  function draw(canvas, stage, values) {
    linear.fill(0);
    const {moon, point, radius, normal, mask, emission, bell, glass, door, bloom} = values;
    add("moon", (stage < 0 ? .045 : moon) / .17);
    if (stage >= 1) {
      const relief = stage >= 2 ? normal / 100 : 0;
      const r = (Math.round(radius * 100) - 14) / 10;
      // Interpolate only between neighboring samples from real Light 2D captures.
      for (let n = 0; n <= 2; ++n) {
        const mix = Math.max(0, 1 - Math.abs(n - relief));
        if (!mix) continue;
        for (let i = 0; i < 5; ++i) {
          add("point" + n + i, mix * point / 4.6 * Math.max(0, 1 - Math.abs(r - i)));
        }
        if (stage === 5) {
          add("lamp" + n + "0", mix * bell / 3.2);
          add("lamp" + n + "1", mix * glass / 2.4);
          add("lamp" + n + "2", mix * door / 3.4);
        }
      }
    }
    if (stage >= 3) add("flash", mask / 2.4);
    if (stage >= 4) add("emission", emission / 6);
    if (stage === 5 && bloom) {
      glow();
      expand(levels[0], linear, width, height, bloom, 1);
    }
    const lut = stage === 5 ? neutral : plain;
    const pixels = output.data;
    for (let i=0, p=0; i<linear.length; i+=3, p+=4) {
      pixels[p] = lut[Math.min(65535, Math.round(linear[i]*8192))];
      pixels[p+1] = lut[Math.min(65535, Math.round(linear[i+1]*8192))];
      pixels[p+2] = lut[Math.min(65535, Math.round(linear[i+2]*8192))];
      pixels[p+3] = 255;
    }
    canvas.getContext("2d", {alpha:false}).putImageData(output, 0, 0);
  }
  return {load, draw};
})();
