const { ipcRenderer } = require('electron');

const text = document.getElementById('text');
const count = document.getElementById('count');

function find(forward, isNew) {
  if (!text.value) {
    count.textContent = '';
  }
  ipcRenderer.send('find', text.value, forward, isNew);
}

text.addEventListener('input', () => find(true, true));
document.getElementById('bar').addEventListener('submit', (event) => {
  event.preventDefault();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    ipcRenderer.send('find-close');
  } else if (event.key === 'Enter' && event.target === text) {
    event.preventDefault();
    find(!event.shiftKey, false);
  }
});
document
  .getElementById('previous')
  .addEventListener('click', () => find(false, false));
document
  .getElementById('next')
  .addEventListener('click', () => find(true, false));
document
  .getElementById('close')
  .addEventListener('click', () => ipcRenderer.send('find-close'));

ipcRenderer.on('find-result', (_event, active, matches) => {
  count.textContent = text.value ? `${active}/${matches}` : '';
});
ipcRenderer.on('find-select', () => {
  text.focus();
  text.select();
});
text.focus();
