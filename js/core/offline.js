const Offline = {
  show(scene) {
    if (!window.isSecureContext || !window.KRAMPUS_FILES || !('caches' in window)) return;
    let sw;
    try { sw = navigator.serviceWorker; } catch { return; } // blocked site data
    if (!sw) return;
    const scope = new URL('./', location.href).href;
    const size = (KRAMPUS_FILES.bytes / 1e6).toFixed(1) + ' MB';
    const panel = document.createElement('aside');
    panel.id = 'offline';
    panel.innerHTML = '<div role="status"></div><button></button><button>Remove download</button>';
    const [status, action, remove] = panel.children;
    panel.onkeydown = e => e.stopPropagation();
    document.getElementById('ui').prepend(panel);
    const listeners = new AbortController();
    const { signal } = listeners;
    let busy = false, cancel;

    function render(text, label, task, removable = false) {
      status.textContent = text;
      action.hidden = !label;
      action.textContent = label || '';
      action.onclick = () => { action.blur(); run(task); };
      remove.hidden = !removable;
    }
    const install = text => render(text || 'Full game · ' + size, 'Make available offline', 'install');
    const repair = text => render(text, 'Repair download', 'repair', true);
    const check = () => run('check');

    // Only one step can be pending. A late browser result cannot resume a timed-out run.
    async function wait(job, worker, cleanup) {
      const stopped = new Promise((_, reject) => { cancel = () => reject(Error('timeout')); });
      let timer = setTimeout(cancel, 30000), last = -1;
      function progress(e) {
        const value = e.data?.krampusProgress;
        if (e.source !== worker || !(value > last)) return;
        last = value;
        status.textContent = 'Downloading · ' + value + '%';
        clearTimeout(timer);
        timer = setTimeout(cancel, 30000);
      }
      if (worker) sw.addEventListener('message', progress);
      try { return await Promise.race([job, stopped]); }
      finally {
        clearTimeout(timer);
        cancel = null;
        sw.removeEventListener('message', progress);
        cleanup?.();
      }
    }
    function request(worker, task) {
      const { port1, port2 } = new MessageChannel();
      return wait(new Promise((resolve, reject) => {
        port1.onmessage = ({ data }) => data === 'error' ? reject(Error(task)) : resolve(data);
        worker.postMessage(task, [port2]);
      }), worker, () => port1.close());
    }
    function transition(worker, observed) {
      render('Downloading · ' + size);
      let changed;
      return wait(new Promise(resolve => {
        changed = resolve;
        worker.addEventListener('statechange', changed);
        // The change may already have fired between the snapshot and subscription.
        if (worker.state !== observed) return resolve();
        if (observed === 'installing') worker.postMessage('progress');
      }), worker, () => worker.removeEventListener('statechange', changed));
    }

    async function run(task) {
      if (busy || !panel.isConnected) return;
      busy = true;
      let reg;
      render('Checking files…');
      try {
        const current = await wait(sw.getRegistration(scope));
        if (current?.scope === scope && (current.installing || current.waiting || current.active)) reg = current;
        if (!reg && task === 'install') reg = await wait(sw.register('./sw.js', { updateViaCache: 'none' }));
        if (!reg) return install();
        const worker = reg.installing || reg.waiting || reg.active;
        if (!worker) throw Error('Installation failed');
        if (worker.scriptURL !== scope + 'sw.js') return render('Offline play unavailable');
        reg.addEventListener('updatefound', check, { signal });
        if (task === 'remove') {
          if (reg.installing || !reg.active || await request(reg.active, task) === 'busy') {
            return render('Close other game tabs and try again', 'Check again', 'check', true);
          }
          return install();
        }
        if (task === 'update' && !reg.installing && !reg.waiting) await wait(reg.update());

        // Re-read the registration after every transition or reply. A background
        // update can replace the worker while a check is still in flight.
        let checked, complete;
        while (reg.installing || reg.waiting || reg.active !== checked) {
          const { installing, waiting, active } = reg;
          if (waiting && active && !installing) return render('Update ready · Close all game tabs to switch', null, null, true);
          const next = installing || waiting || active;
          const state = next?.state;
          if (!state || state === 'redundant') throw Error('Installation failed');
          if (state !== 'activated') {
            await transition(next, state);
            if (next.state === 'redundant') throw Error('Installation failed');
          } else {
            checked = next;
            complete = await request(next, task === 'repair' ? 'repair' : 'check');
            if (complete === 'busy') throw Error('Removal in progress');
          }
        }
        if (!complete) return repair('Missing or damaged files');
        const ready = task === 'update' ? 'Up to date · Ready offline' : 'Ready offline';
        render(ready, 'Check for updates', 'update', true);
      } catch (error) {
        const timeout = error.message === 'timeout';
        if (task === 'repair') return repair((timeout ? 'Repair timed out' : 'Repair failed') + ' · Check connection and retry');
        if (task === 'install') return install(timeout ? 'Download timed out' : 'Download failed · Check connection and space');
        if (task === 'remove') return render('Could not confirm removal', 'Check again', 'check', true);
        const message = task === 'update' ? 'Download failed · Current copy kept' : 'Offline check failed';
        render(timeout ? 'Offline check timed out' : message, 'Retry', task, !!reg?.active);
      } finally { busy = false; }
    }
    remove.onclick = () => {
      remove.blur();
      if (confirm('Remove the offline game? Your saves and settings will stay on this device.')) run('remove');
    };
    window.addEventListener('focus', check, { signal });
    window.addEventListener('online', check, { signal });
    scene.events.once('shutdown', () => {
      panel.remove();
      cancel?.();
      listeners.abort();
    });
    check();
  }
};
