// helpers/busyCursor.js
// Toggle a global busy cursor class on document.body
function setBusy(val) {
  try {
    if (typeof document !== 'undefined' && document.body) {
      if (val) document.body.classList.add('busy-cursor');
      else document.body.classList.remove('busy-cursor');
    }
  } catch (e) {
    // no-op
  }
}

if (typeof window !== 'undefined') window.setBusy = setBusy;

module.exports = { setBusy };
