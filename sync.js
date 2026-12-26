import { firebaseConfig } from './firebase-config.js';

const notebook = window.skippyNotebook;
const byId = id => document.getElementById(id);
const show = (id, visible) => { byId(id).hidden = !visible; };
const gateStatus = message => { byId('account-status').textContent = message; };
const encode = value => JSON.stringify({
  version: 1, notes: value.notes, labels: value.labels, theme: value.theme,
});

function status(message) {
  byId('sync-status').textContent = message;
  byId('sync-summary').textContent = message;
}

function download(content, name) {
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function start() {
  const sdk = 'https://www.gstatic.com/firebasejs/12.7.0/';
  const [app, authSdk, db] = await Promise.all([
    import(sdk + 'firebase-app.js'),
    import(sdk + 'firebase-auth.js'),
    import(sdk + 'firebase-database.js'),
  ]);
  const firebase = app.initializeApp(firebaseConfig);
  const auth = authSdk.initializeAuth(firebase, {
    persistence: authSdk.browserSessionPersistence,
    popupRedirectResolver: authSdk.browserPopupRedirectResolver,
  });
  const provider = new authSdk.GoogleAuthProvider();
  const database = db.getDatabase(firebase);
  const location = db.ref(database, 'skippy');
  let session;

  function lock() {
    show('private-app', false);
    show('account-gate', true);
    session?.unsubscribe?.();
    session = undefined;
    window.skippySync = undefined;
    notebook.lock();
  }

  function applyRemote(current) {
    if (session !== current || current.desired !== current.saved
      || current.writing || current.remote === current.saved
      || document.querySelector('#editor[open], #label-dialog[open], #confirm-dialog[open]')) return;
    if (current.remote === null && current.saved !== null) {
      status('Le carnet distant est introuvable. Rechargez la page pour vérifier son accès.');
      return;
    }
    const value = current.remote === null ? notebook.empty() : notebook.decode(current.remote);
    current.desired = current.saved = current.remote;
    notebook.replace(value);
  }

  async function flush(current) {
    if (session !== current || current.writing || current.conflict || current.desired === current.saved) return;
    current.writing = true;
    const expected = current.saved;
    const next = current.desired;
    show('retry-sync', false);
    status('Synchronisation en cours…');
    try {
      if (new Blob([next]).size > 15_000_000) {
        throw new Error('Ce carnet est trop volumineux. Réduisez la taille des images ou exportez une copie.');
      }
      const result = await db.runTransaction(location, remote => {
        // Firebase peut appeler la fonction avant d’avoir chargé la valeur distante.
        if (remote === null || remote === expected) return next;
        return undefined;
      }, {applyLocally:false});
      if (session !== current) return;
      if (!result.committed) {
        current.remote = result.snapshot.val();
        current.conflict = true;
        show('reload-sync', true);
        status('Le carnet a changé sur un autre appareil. Exportez vos modifications avant de charger la version distante.');
        return;
      }
      if (current.remote === expected) current.remote = next;
      current.saved = next;
      if (current.legacyPending === next) {
        try {
          if (notebook.clearLegacy(current.legacySource)) {
            show('export-local', false);
            show('import-local', false);
          }
        } catch { /* The synchronized copy is already stored remotely. */ }
        current.legacyPending = undefined;
      }
      status('Carnet synchronisé');
    } catch (error) {
      if (session === current) {
        status(error.code ? 'Échec de la synchronisation. Réessayez ou exportez votre carnet.' : error.message);
        show('retry-sync', true);
      }
      return;
    } finally {
      current.writing = false;
    }
    if (session !== current) return;
    if (current.desired !== current.saved) void flush(current);
    else applyRemote(current);
  }

  async function open(current) {
    const remote = (await db.get(location)).val();
    if (session !== current) return;
    current.unsubscribe?.();
    const legacy = notebook.legacy();
    const value = remote === null ? legacy || notebook.empty() : notebook.decode(remote);
    current.remote = current.saved = remote;
    current.desired = remote;
    current.conflict = false;
    current.legacyPending = undefined;
    notebook.replace(value);
    window.skippySync = {
      save(next) {
        current.desired = encode(next);
        if (!current.conflict) void flush(current);
      },
    };
    show('retry-sync', false);
    show('reload-sync', false);
    show('export-local', Boolean(legacy));
    show('import-local', Boolean(legacy) && remote !== null);
    show('private-app', true);
    show('account-gate', false);
    status(remote === null ? 'Carnet prêt' : 'Carnet synchronisé');
    current.unsubscribe = db.onValue(location, snapshot => {
      if (session !== current) return;
      current.remote = snapshot.val();
      try { applyRemote(current); }
      catch { status('Le carnet distant est illisible.'); }
    }, () => {
      if (session === current) status('La lecture du carnet distant a échoué.');
    });
    if (remote === null && legacy) {
      current.legacySource = JSON.stringify(legacy);
      current.legacyPending = encode(legacy);
      window.skippySync.save(legacy);
    }
  }

  byId('import-local').onclick = () => {
    const legacy = notebook.legacy();
    if (!session || !legacy || session.conflict || session.writing) return;
    if (!confirm('Ajouter les notes de cet appareil au carnet synchronisé ?')) return;
    session.legacySource = JSON.stringify(legacy);
    notebook.merge(legacy);
    session.legacyPending = session.desired;
    if (session.saved === session.desired) {
      try {
        if (notebook.clearLegacy(session.legacySource)) {
          show('export-local', false);
          show('import-local', false);
        }
      } catch { status('Le carnet local est encore présent dans ce navigateur.'); }
    }
  };
  byId('import-file').onchange = async event => {
    const current = session;
    const file = event.target.files[0];
    event.target.value = '';
    if (!current || !file) return;
    try {
      const value = notebook.decode(await file.text());
      if (session !== current) return;
      if (current.conflict) {
        status('Chargez la version distante avant de réimporter vos modifications.');
        return;
      }
      if (confirm('Ajouter les notes de ce fichier au carnet synchronisé ?')) notebook.merge(value);
    } catch { status('Ce fichier ne contient pas un carnet Skippy valide.'); }
  };
  byId('export-local').onclick = () => {
    const legacy = notebook.legacy();
    if (legacy) download(encode(legacy), 'skippy-ancien-carnet.json');
  };
  byId('export-current').onclick = () => {
    if (session) download(session.desired ?? encode(notebook.empty()), 'skippy-carnet.json');
  };
  byId('retry-sync').onclick = () => { if (session) void flush(session); };
  byId('reload-sync').onclick = async () => {
    const current = session;
    if (!current?.conflict || !confirm('Remplacer vos modifications non synchronisées par le carnet distant ?')) return;
    try {
      await open(current);
      current.conflict = false;
    } catch {
      status('Impossible de charger le carnet distant.');
    }
  };
  for (const id of ['editor','label-dialog','confirm-dialog']) {
    byId(id).addEventListener('close', () => {
      if (!session) return;
      try { applyRemote(session); }
      catch { status('Le carnet distant est illisible.'); }
    });
  }
  window.addEventListener('beforeunload', event => {
    if (session && session.desired !== session.saved) event.preventDefault();
  });
  byId('login').onclick = async () => {
    byId('login').disabled = true;
    try { await authSdk.signInWithPopup(auth, provider); }
    catch { gateStatus('Connexion Google interrompue. Réessayez en autorisant la fenêtre de connexion.'); }
    finally { byId('login').disabled = false; }
  };
  async function logout() {
    if (session && session.desired !== session.saved
      && !confirm('Des modifications ne sont pas synchronisées. Fermer cette session ?')) return;
    try { await authSdk.signOut(auth); }
    catch { announce('Impossible de fermer la session.'); }
  }
  byId('logout').onclick = byId('gate-logout').onclick = logout;
  authSdk.onAuthStateChanged(auth, async user => {
    lock();
    show('gate-logout', Boolean(user));
    show('login', !user);
    if (!user) {
      gateStatus('Connectez-vous avec votre compte Google pour ouvrir votre carnet.');
      return;
    }
    if (!user.emailVerified) {
      gateStatus('Ce compte Google n’a pas accès au carnet. Déconnectez-vous pour changer de compte.');
      return;
    }
    const current = {conflict:false};
    session = current;
    gateStatus('Chargement du carnet…');
    try { await open(current); }
    catch (error) {
      if (session !== current) return;
      const denied = /permission[_ ]denied/i.test(error.code || error.message);
      gateStatus(denied
        ? 'Ce compte Google n’a pas accès au carnet. Déconnectez-vous pour changer de compte.'
        : 'Le carnet est inaccessible. Vérifiez la connexion, puis rechargez la page.');
    }
  });
}

if (firebaseConfig?.apiKey && firebaseConfig.authDomain && firebaseConfig.databaseURL) {
  start().catch(() => gateStatus('Impossible de démarrer la connexion Google. Rechargez la page pour réessayer.'));
} else {
  gateStatus('La connexion Google attend la configuration Firebase.');
}
