// Merge events by ID so concurrent tabs can exchange state without disk storage.
export function shoppingSession(onChange, current) {
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('shopping-demo-v1:' + new URL('.',location.href).pathname) : null;
  const events = new Map();
  let epoch = '', clock = 0, joining = true;
  const id = () => String(clock = Math.max(Date.now(),clock+1)) + '-' + crypto.randomUUID();
  const state = () => {
    const ordered = [...events.values()].sort((a,b)=>a.id.localeCompare(b.id));
    const turns = ordered.filter(e=>e.question);
    const visits = ordered.filter(e=>e.visit).map(e=>e.visit);
    const saved = new Map(), hints = new Set();
    for (const event of ordered) {
      if (event.drop) saved.delete(event.drop);
      if (event.save && saved.size < 3) saved.set(event.save.key,event.save);
      if (event.hint) hints.add(event.hint);
    }
    return {turns,visits:[...new Set(visits.reverse())],saved:[...saved.values()],hints:[...hints]};
  };
  function add(payload) {
    const event = {id:id(),...payload};
    events.set(event.id,event);
    channel?.postMessage({epoch,entries:[event]});
    return event;
  }
  function reset() {
    events.clear();
    epoch = id();
    channel?.postMessage({epoch,entries:[]});
    if (current) add({visit:current});
  }
  function join() {
    joining = true;
    channel?.postMessage({join:true});
    if (current) add({visit:current});
  }
  if (channel) channel.onmessage = ({data})=>{
    if (data.join) {
      channel.postMessage({epoch,entries:[...events.values()],welcome:true});
      return;
    }
    const cleared = data.epoch > epoch;
    if (data.epoch < epoch) return;
    if (cleared) {
      epoch = data.epoch;
      events.clear();
      clock = Math.max(clock,parseInt(epoch,10));
    }
    const fresh = data.entries.filter(e=>!events.has(e.id));
    for (const entry of fresh) {
      events.set(entry.id,entry);
      clock = Math.max(clock,parseInt(entry.id,10));
    }
    const initial = joining && data.welcome;
    if (initial && cleared && current) add({visit:current});
    if (data.welcome) joining = false;
    if (cleared || fresh.length) onChange(state(),cleared && !initial);
  };
  window.addEventListener('pageshow',event=>{ if(event.persisted) join(); });
  join();
  return {state,add,reset};
}
