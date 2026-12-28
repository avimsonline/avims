const q = new URLSearchParams(location.search);
if (q.get('status') === 'approved') document.getElementById('msg').textContent = 'Request submitted. Check your email.';
else if (q.get('status') === 'pending') document.getElementById('msg').textContent = 'Request submitted. You will get an email once it is approved.';
const id = q.get('page'), again = document.getElementById('again');
if (id && /^[\w-]+$/.test(id)) {
  // The server's waiting time between requests is shown before another can be sent
  const note = document.getElementById('wait'), end = Date.now() + Math.min(Number(q.get('wait')) || 0, 3600) * 1000;
  again.href = '/?page=' + id;
  const tick = () => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left > 0) { note.textContent = 'You can send another request in ' + left + ' seconds.'; setTimeout(tick, 1000); }
    else { note.textContent = ''; again.hidden = false; }
  };
  tick();
}
