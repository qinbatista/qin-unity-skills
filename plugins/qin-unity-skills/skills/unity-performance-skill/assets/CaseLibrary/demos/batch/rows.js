// A page holds one row per case. The gallery asks for one case at a time.
for (const section of document.querySelectorAll('[data-case]')) {
  section.hidden = !!shown && section.dataset.case !== shown;
}

const camera = `<svg class="eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v10H3zM14 11l7-4v10l-7-4z"/></svg>`;

// Number the draws of one side across all of its pictures. A frame is one draw for everything inside.
for (const figure of document.querySelectorAll('.scene-story figure')) {
  let draw = 0;
  for (const shot of figure.querySelectorAll('[data-marks]')) {
    const put = (box, [x, y]) => {
      box.style.left = x + '%';
      box.style.top = y + '%';
      shot.append(box);
      return box;
    };
    for (const mark of sceneMarks[shot.dataset.marks] || []) {
      const number = document.createElement('i');
      if (mark.length === 4) {
        const frame = put(document.createElement('em'), mark);
        frame.style.width = mark[2] + '%';
        frame.style.height = mark[3] + '%';
        number.textContent = ++draw;
        frame.append(number);
      } else if (!mark[2]) {
        put(document.createElement('b'), mark);
      } else {
        number.textContent = shot.matches('.ringed') ? '' : ++draw;
        put(number, mark);
      }
    }
    for (const mark of sceneMarks[shot.dataset.marks + '-eye'] || []) {
      put(document.createElement('span'), mark).innerHTML = camera;
    }
  }
}

// The small map's own camera, running and switched off.
for (const shot of document.querySelectorAll('.unseen,.off')) {
  const eye = document.createElement('span');
  eye.innerHTML = shot.matches('.effect') ? '' : camera;
  shot.append(eye);
}
