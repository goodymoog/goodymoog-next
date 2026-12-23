// Keep sound, the interactive player and the two films in sync.
(() => {
  if (parent === window || !/^https?:$/.test(location.protocol)) return;
  const ping = graphite => parent.postMessage({ graphite }, location.origin);
  const actions = {
    repair: ['exchange', 'swapOpen'],
    parts: ['partShop', 'shopOpen']
  };
  function quiet() {
    if (tour) endTour();
    if (playing) toggle();
    const pause = document.querySelector('#exchange[open] #swToggle');
    if (pause && pause.getAttribute('aria-label') === tr('Pause animation')) pause.click();
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent) return;
    const action = event.data?.graphite;
    if (action === 'pause') { quiet(); return; }
    if (action === 'inside' || action === 'deconstruct') {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      window.graphiteAssembly.begin();
      return;
    }
    if (action !== 'player' && action !== 'organize' && !Object.prototype.hasOwnProperty.call(actions, action)) return;
    const target = actions[action];
    if (target && el(target[0]).open) return;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    if (window.graphiteAssembly.active) window.graphiteAssembly.finish();
    if (action === 'organize') window.openAICollections();
    else if (target) el(target[1]).click();
    else { takeOver(); turnTo(0, true); }
  });
  sound.addEventListener('play', () => ping('playing'));
  for (const id of ['swapOpen','swapRear','swapService','swToggle','swAgain','swFigure','tour']) {
    el(id).addEventListener('click', () => ping('playing'));
  }
  el('gmFilms').addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    ping('films');
  });
  ping('ready');
})();
