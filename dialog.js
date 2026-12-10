(function () {
  'use strict';
  const dlg = document.getElementById('guideDlg'), btn = document.getElementById('help');
  if (!dlg || !btn) return;
  btn.addEventListener('click', () => { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); });
  dlg.querySelector('.dclose').addEventListener('click', () => dlg.close());
  // click on the dimmed backdrop (the dialog element itself, outside the content box) closes it
  dlg.addEventListener('click', e => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
})();
