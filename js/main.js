'use strict';
/* Inicialização */
function readInvite() {
  const m = location.hash.match(/casa=([\w-]+)/);
  if (!m) return false;
  const old = LS.get('household', '');
  if (old && old !== m[1]) {
    // trocando de casa: guarda os perfis pessoais deste aparelho e não deixa que eles sobrescrevam os da casa nova
    LS.set('env-backup:' + old, { thais: LS.get('env:thais', null), romulo: LS.get('env:romulo', null), at: Date.now() });
    PEOPLE.forEach(p => DB.pending.delete(p)); LS.set('pending', [...DB.pending]);
  }
  LS.set('household', m[1]); history.replaceState(null, '', location.pathname);
  setTimeout(() => toast('Aparelho conectado à nossa casa'), 600);
  return true;
}
window.addEventListener('hashchange', () => { if (readInvite()) { render(); Sync.schedule(50); } });
(function start() {
  readInvite();
  render();
  Sync.schedule(300);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      const check = () => reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
    // quando uma versão nova assume, recarrega sozinho (os dados ficam salvos no aparelho)
    const hadCtrl = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl || reloaded || document.querySelector('#modal-root .modal')) return; reloaded = true; location.reload(); });
  }
})();
