// Reject missing or malformed module output before replacing either side of a comparison.
function comparisonScenes(state) {
  const pair = window.qinCaseDemo?.(state);
  if (!Array.isArray(pair) || pair.length !== 2) {
    throw new Error('Missing comparison pair for ' + state.id);
  }
  return pair.map(markup => {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const svg = template.content.firstElementChild;
    if (template.content.childElementCount !== 1 || !svg.matches('svg.scene') ||
        svg.getAttribute('viewBox') !== '0 0 240 154' || !svg.childElementCount) {
      throw new Error('Invalid comparison scene for ' + state.id);
    }
    return svg;
  });
}
