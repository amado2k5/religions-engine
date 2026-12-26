// Sound never plays by itself and never stands without its words. The page holds the player, who sings, where,
// the licence, and the words as a list; this part ties the words to the time, and says so when the sound is away.
//   <figure data-ui="sound"> <audio controls preload="none" src="…"></audio> <ol data-words><li data-t="12.5">…</li></ol>
//     <p data-sound-away hidden>…</p> </figure>
export function init(fig) {
  const audio = fig.querySelector('audio'); if (!audio) return;
  const words = [...fig.querySelectorAll('[data-words] [data-t]')];
  audio.removeAttribute('autoplay'); audio.preload = 'none';
  audio.addEventListener('timeupdate', () => {
    let cur = null; for (const w of words) if (Number(w.dataset.t) <= audio.currentTime) cur = w;
    for (const w of words) w.toggleAttribute('data-on', w === cur);
  });
  for (const w of words) { w.tabIndex = 0; w.setAttribute('role', 'button'); const go = () => { audio.currentTime = Number(w.dataset.t); audio.play().catch(() => {}); }; w.addEventListener('click', go); w.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); }
  const away = () => { const p = fig.querySelector('[data-sound-away]'); if (p) p.hidden = false; fig.dataset.state = 'away'; audio.hidden = true; };
  audio.addEventListener('error', away); for (const s of audio.querySelectorAll('source')) s.addEventListener('error', away);
}
