// The progression: one tile per chord, and what goes with it.
import * as T from '../theory.js';
import { $, body, calm, paint, CROSS } from './dom.js';
import { st, ui } from './state.js';
import { name } from './words.js';

export function drawDeck() {
  const tiles = st.chords.map((ch, i) => { const n = name(ch), on = i === st.sel, num = T.numeral(ch, ui.ans) + (ui.ans.blues ? '7' : '');
    return `<li class="${on ? 'sel' : ''}"><button type="button" class="name" data-act="select" data-i="${i}" aria-current="${on}">${n}<small>${num}</small></button><button type="button" class="x" data-act="remove" data-i="${i}" aria-label="Remove ${n}"${on && !ui.playing ? '' : ' tabindex="-1" aria-hidden="true"'}>${CROSS}</button><i></i></li>`; });
  if (ui.undo && tiles.length) tiles.splice(ui.undo.i, 0, '<li class="undo"><button type="button" class="name" data-act="undo">Undo</button></li>');
  paint($('chips'), tiles.join(''));
  const box = $('chips'), sel = box.querySelector('.sel');
  if (sel) box.scrollTo({ left: sel.offsetLeft - box.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2, behavior: calm.matches || !body.classList.contains('ready') ? 'auto' : 'smooth' });
  $('typed').placeholder = st.chords.length ? `Type the next: ${st.latin ? 'Sol7' : 'G7'}` : `Type it: ${st.latin ? 'Lam Fa Do Sol' : 'Am F C G'}`;
  $('typed').parentNode.classList.toggle('bad', ui.wrong); $('typed').setAttribute('aria-invalid', ui.wrong);
  $('bpm').innerHTML = `${st.bpm} <small>bpm</small>`;
  $('clear').textContent = st.chords.length ? 'Clear' : ui.undo ? 'Undo clear' : '';
  $('play').setAttribute('aria-label', ui.playing ? 'Stop' : 'Play');
  body.classList.toggle('playing', ui.playing);
}
