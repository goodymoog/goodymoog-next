// The one film and live player share audio focus.
(() => {
  if (parent === window || !/^https?:$/.test(location.protocol)) return;
  const ping = graphite => parent.postMessage({ graphite }, location.origin);
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent) return;
    const action = event.data?.graphite;
    if (action === 'pause') {
      if (tour) endTour();
      if (playing) toggle();
      return;
    }
    if (!['repair','parts','player','organize','inside','deconstruct'].includes(action)) return;
    if (action === 'repair' && window.graphiteRepair.active) return;
    if (action === 'parts' && el('partShop').open) return;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    if (window.graphiteRepair.active) window.graphiteRepair.finish();
    if (action === 'inside' || action === 'deconstruct') {
      window.graphiteAssembly.begin();
      return;
    }
    if (window.graphiteAssembly.active) window.graphiteAssembly.finish();
    if (action === 'organize') window.openAICollections();
    else if (action === 'repair') window.graphiteRepair.openLink();
    else if (action === 'parts') el('shopOpen').click();
    else { takeOver(); turnTo(0, true); }
  });
  sound.addEventListener('play', () => ping('playing'));
  for (const id of ['swapOpen','swapRear','swapService','tour']) {
    el(id).addEventListener('click', () => ping('playing'));
  }
  el('gmFilms').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    ping('films');
  });
  ping('ready');
})();
