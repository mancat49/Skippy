const $ = id => document.getElementById(id);
const paths = {
  notebook:'<rect x="5" y="3" width="15" height="18" rx="3"/><path d="M9 3v18m3-12h5m-5 4h4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  moon:'<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  notes:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8m-8 4h8m-8 4h4"/>',
  trash:'<path d="M4 6h16m-14 0 1 14h10l1-14M9 6V3h6v3m-5 4v6m4-6v6"/>',
  tag:'<path d="M3 4v7l9 9 8-8-9-8H3Z"/><circle cx="7.5" cy="8" r="1"/>',
  device:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  cloud:'<path d="M7 18a4 4 0 1 1 .6-8A5 5 0 0 1 17 9a4.5 4.5 0 1 1 1 9H7Z"/><path d="M12 16v-6m-2 2 2-2 2 2"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  pin:'<path d="m10 3 8 8-3 1-3 5-5-5-1-1 5-3-1-5Zm0 12-6 6"/>',
  edit:'<path d="m4 20 4-1L20 7l-4-4L4 15v5Zm10-15 4 4"/>',
  restore:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
$('menu').innerHTML = icon('menu');

const colors = { lilas:['Lilas','#e8dbfa'], menthe:['Menthe','#d5eddf'], peche:['Pêche','#fae2cf'],
  ciel:['Ciel','#dbeaf8'], rose:['Rose','#f7dce7'], citron:['Citron','#f7edc4'] };
const initial = {
  labels:[
    { id:'travail', name:'Travail', color:'lilas' }, { id:'perso', name:'Personnel', color:'menthe' },
    { id:'idees', name:'Idées', color:'peche' }, { id:'courses', name:'Courses', color:'ciel' },
  ],
  notes:[
    { id:'n1', title:'Priorités de la semaine', body:'Finaliser la présentation.\nBloquer un créneau pour préparer la réunion.', labels:['travail'], pinned:true },
    { id:'n2', title:'Liste de courses', tasks:[{text:'Pain au levain',done:false},{text:'Citrons',done:false},{text:'Café',done:true}], labels:['courses'], pinned:true },
    { id:'n3', title:'Un week-end à Lyon', body:'Passer aux Halles, flâner dans les pentes et réserver une table pour samedi soir.', labels:['perso'] },
    { id:'n4', title:'Idées pour le balcon', body:'Des aromates près de la cuisine, deux pots de lavande et une guirlande solaire.', labels:['idees'] },
    { id:'n5', title:'À lire', tasks:[{text:'Les Années — Annie Ernaux',done:false},{text:'L’Usage du monde — Nicolas Bouvier',done:false}], labels:['perso'] },
    { id:'n6', title:'Retour sur la réunion', body:'Envoyer le compte rendu et ajouter les prochaines échéances au calendrier.', labels:['travail'] },
    { id:'n7', title:'Dîner de dimanche', body:'Tarte aux légumes, salade verte et poires au chocolat.', labels:['courses','perso'] },
    { id:'n8', title:'Petites envies', body:'Essayer la poterie, imprimer quelques photos et visiter la librairie du quartier.', labels:['idees'] },
  ],
  theme:'auto',
};
const key = 'margot-notes-v1';
let state;
try { state = JSON.parse(localStorage.getItem(key)) || initial; } catch { state = initial; }
for (const note of state.notes) {
  if (note.status === 'archive') note.status = 'notes';
  if (note.previousStatus === 'archive') note.previousStatus = 'notes';
}
let view = 'notes';
let draft, editedLabel, timer;
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const media = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const dark = state.theme === 'sombre' || (state.theme === 'auto' && media.matches);
  document.documentElement.dataset.theme = dark ? 'sombre' : 'clair';
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('theme').setAttribute('aria-label', dark ? 'Activer le thème clair' : 'Activer le thème sombre');
  $('theme').title = $('theme').getAttribute('aria-label');
}
media.addEventListener('change', applyTheme);
$('theme').onclick = () => {
  state.theme = document.documentElement.dataset.theme === 'sombre' ? 'clair' : 'sombre';
  save();
  applyTheme();
};

function announce(message) {
  $('status').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { $('status').textContent = ''; }, 2500);
}
function save(message) {
  try { localStorage.setItem(key, JSON.stringify(state)); }
  catch { announce('Le navigateur n’a pas pu enregistrer les changements.'); return; }
  if (message) announce(message);
  return true;
}
function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function iconButton(name, label, action) {
  const button = element('button','icon');
  button.type = 'button';
  button.innerHTML = icon(name);
  button.title = label;
  button.setAttribute('aria-label',label);
  button.onclick = action;
  return button;
}
function chip(label) {
  const node = element('span','chip',label.name);
  node.style.setProperty('--swatch', colors[label.color][1]);
  return node;
}
function setMenu(open) {
  $('sidebar').classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',String(open));
}
$('menu').onclick = () => setMenu(!$('sidebar').classList.contains('open'));
function navigate(id) {
  view = id;
  $('search').value = '';
  setMenu(false);
  render();
}
function renderNav() {
  const nav = $('nav');
  nav.replaceChildren();
  function link(id, title, symbol, label) {
    const button = element('button','nav-item');
    const glyph = element('span',label ? 'dot' : '');
    if (label) glyph.style.setProperty('--swatch',colors[label.color][1]);
    else glyph.innerHTML = icon(symbol);
    button.append(glyph,element('span','',title));
    button.setAttribute('aria-current',String(view === id));
    button.onclick = () => navigate(id);
    nav.append(button);
  }
  link('notes','Mes notes','notes');
  link('trash','Corbeille','trash');
  const labelHeader = element('div','nav-labels');
  labelHeader.append(element('span','','Libellés'),iconButton('tag','Gérer les libellés',openLabels));
  nav.append(labelHeader);
  state.labels.forEach(label => link(label.id,label.name,null,label));
}
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('fr');
function renderBoard() {
  const query = normalize($('search').value.trim());
  const label = state.labels.find(item => item.id === view);
  const title = {notes:'Mes notes',trash:'Corbeille'}[view] || label?.name || 'Mes notes';
  $('heading').textContent = query ? 'Résultats de recherche' : title;
  $('new').hidden = view === 'trash';
  const notes = state.notes.filter(note => {
    const status = note.status || 'notes';
    if (status !== (label ? 'notes' : view)) return false;
    if (label && !note.labels.includes(label.id)) return false;
    const labelNames = state.labels.filter(item => note.labels.includes(item.id)).map(item => item.name);
    const searchable = [note.title,note.body,...(note.tasks || []).map(task => task.text),...labelNames].join(' ');
    return normalize(searchable).includes(query);
  });
  $('count').textContent = notes.length + (notes.length > 1 ? ' notes' : ' note');
  const board = $('board');
  board.replaceChildren();
  if (!notes.length) {
    const empty = element('div','empty');
    empty.innerHTML = icon(query ? 'search' : 'notes');
    const message = view === 'trash' ? 'La corbeille est vide.' : 'Aucune note pour le moment.';
    empty.append(element('p','',query ? 'Aucun résultat pour cette recherche.' : message));
    board.append(empty);
    return;
  }
  const pinned = notes.filter(note => note.pinned);
  if (pinned.length && view !== 'trash') {
    section(pinned,'Épinglées','pin');
    section(notes.filter(note => !note.pinned),'Autres notes');
  } else section(notes, view === 'trash' ? '' : 'Toutes les notes');
  function section(items, label, symbol) {
    if (!items.length) return;
    const section = element('section','note-section');
    if (label) {
      const heading = element('h2','section-title');
      if (symbol) heading.innerHTML = icon(symbol);
      heading.append(label);
      section.append(heading);
    }
    const grid = element('div','grid');
    grid.append(...items.map(renderCard));
    section.append(grid);
    board.append(section);
  }
}
function renderCard(note) {
  const card = element('article','card');
  const labels = note.labels.map(id => state.labels.find(label => label.id === id)).filter(Boolean);
  const tint = labels.find(label => label.id === view) || labels[0];
  if (tint) {
    card.dataset.pastel = '';
    card.style.setProperty('--note-pastel',colors[tint.color][1]);
  }
  const heading = element('h3');
  if (view === 'trash') heading.textContent = note.title || 'Sans titre';
  else {
    const button = element('button','',note.title || 'Sans titre');
    button.onclick = () => openEditor(note);
    heading.append(button);
  }
  card.append(heading);
  if (note.tasks) {
    const list = element('div','tasks');
    note.tasks.forEach(task => {
      const row = element('label','task');
      const check = element('input');
      check.type = 'checkbox';
      check.checked = task.done;
      check.disabled = view === 'trash';
      check.onchange = () => { task.done = check.checked; save(); };
      row.append(check,element('span','',task.text));
      list.append(row);
    });
    card.append(list);
  } else if (note.body || note.content?.length) {
    const preview = element('p','preview');
    renderContent(preview,note);
    if (view !== 'trash') preview.onclick = () => openEditor(note);
    card.append(preview);
  }
  const chips = element('div','chips');
  chips.append(...labels.map(chip));
  card.append(chips);
  const tools = element('div','tools');
  function move(status,message) {
    note.status = status;
    save(message);
    renderBoard();
  }
  if (view === 'trash') {
    tools.append(iconButton('restore','Restaurer la note',() => move(note.previousStatus || 'notes','Note restaurée')));
    tools.append(iconButton('trash','Supprimer définitivement',() => {
      const dialog = $('confirm-dialog');
      dialog.returnValue = 'cancel';
      dialog.onclose = () => {
        if (dialog.returnValue !== 'delete') return;
        state.notes = state.notes.filter(item => item.id !== note.id);
        save('Note supprimée');
        renderBoard();
      };
      dialog.showModal();
    }));
  } else {
    const pin = iconButton('pin',note.pinned ? 'Désépingler la note' : 'Épingler la note',() => {
      note.pinned = !note.pinned;
      save();
      renderBoard();
    });
    pin.setAttribute('aria-pressed',String(Boolean(note.pinned)));
    tools.append(pin);
    tools.append(iconButton('edit','Modifier la note',() => openEditor(note)));
    tools.append(iconButton('trash','Mettre à la corbeille',() => {
      note.previousStatus = note.status || 'notes';
      move('trash','Note mise à la corbeille');
    }));
  }
  card.append(tools);
  return card;
}
const rasterImage = /^data:image\/(?:png|jpe?g|gif|webp|bmp|avif);base64,/i;
function noteImage(src) {
  const img = element('img');
  img.src = src;
  img.alt = 'Image collée';
  return img;
}
function renderContent(target,note) {
  target.replaceChildren();
  for (const part of note.content || [note.body || '']) {
    if (typeof part === 'string') target.append(part);
    else if (rasterImage.test(part.image)) target.append(noteImage(part.image));
  }
}
function readContent(editor) {
  const parts = [];
  let text = '';
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) text += node.data;
    else if (node.tagName === 'BR') text += '\n';
    else if (node.tagName === 'IMG' && rasterImage.test(node.src)) {
      parts.push(text,{image:node.src});
      text = '';
    } else {
      if (node.tagName === 'DIV' && (parts.length || text) && !text.endsWith('\n')) text += '\n';
      node.childNodes.forEach(visit);
    }
  }
  editor.childNodes.forEach(visit);
  parts.push(text);
  return parts;
}
$('note-body').addEventListener('drop',event => event.preventDefault());
$('note-body').addEventListener('paste',event => {
  event.preventDefault();
  const editor = event.currentTarget;
  const selection = getSelection();
  if (!selection.rangeCount || !editor.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
  const range = selection.getRangeAt(0);
  const file = [...event.clipboardData.files].find(item => item.type.startsWith('image/'));
  const inserted = file ? element('span','', 'Chargement de l’image…')
    : document.createTextNode(event.clipboardData.getData('text/plain'));
  if (file) inserted.dataset.pending = '';
  range.deleteContents();
  range.insertNode(inserted);
  range.setStartAfter(inserted);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  if (!file) return;
  const reader = new FileReader();
  const fail = () => {
    if (!inserted.isConnected) return;
    inserted.remove();
    $('note-error').textContent = 'Cette image ne peut pas être collée.';
  };
  reader.onload = () => {
    if (!inserted.isConnected) return;
    if (rasterImage.test(reader.result)) inserted.replaceWith(noteImage(reader.result));
    else fail();
  };
  reader.onerror = fail;
  reader.readAsDataURL(file);
});
function openEditor(note) {
  const selected = state.labels.find(label => label.id === view);
  draft = note ? structuredClone(note) : { title:'', body:'', labels:selected ? [selected.id] : [] };
  $('editor-title').textContent = note ? 'Modifier la note' : 'Nouvelle note';
  $('note-title').value = draft.title;
  renderContent($('note-body'),draft);
  $('note-error').textContent = '';
  renderAssignedLabels();
  renderTaskEditor();
  $('editor').showModal();
  $('note-title').focus();
}
function renderAssignedLabels() {
  $('assign').replaceChildren(...state.labels.map(label => {
    const row = element('label','assign-option');
    const check = element('input');
    check.type = 'checkbox';
    check.checked = draft.labels.includes(label.id);
    check.onchange = () => {
      draft.labels = check.checked ? [...draft.labels,label.id] : draft.labels.filter(id => id !== label.id);
    };
    row.append(check,chip(label));
    return row;
  }));
  const manage = element('button','quiet','Gérer les libellés');
  manage.type = 'button';
  manage.onclick = openLabels;
  $('assign').append(manage);
}
function renderTaskEditor() {
  $('body-label').hidden = Boolean(draft.tasks);
  $('check-editor').hidden = !draft.tasks;
  $('list-mode').textContent = draft.tasks ? 'Convertir en texte' : 'Convertir en liste à cocher';
  if (!draft.tasks) return;
  const container = $('check-editor');
  container.replaceChildren(...draft.tasks.map((task,index) => {
    const row = element('div','check-row');
    const check = element('input');
    check.type = 'checkbox';
    check.checked = task.done;
    check.setAttribute('aria-label','Élément terminé');
    check.onchange = () => { task.done = check.checked; };
    const field = element('input');
    field.type = 'text';
    field.value = task.text;
    field.setAttribute('aria-label','Élément '+(index+1));
    field.oninput = () => { task.text = field.value; };
    row.append(check,field,iconButton('close','Retirer cet élément',() => {
      draft.tasks.splice(index,1);
      renderTaskEditor();
    }));
    return row;
  }));
  const add = element('button','quiet','Ajouter un élément');
  add.type = 'button';
  add.onclick = () => {
    draft.tasks.push({text:'',done:false});
    renderTaskEditor();
    [...container.querySelectorAll('input[type=text]')].at(-1).focus();
  };
  container.append(add);
}
$('list-mode').onclick = () => {
  if ($('note-body').querySelector('img, [data-pending]')) {
    $('note-error').textContent = 'Retirez les images pour convertir la note en liste à cocher.';
    return;
  }
  $('note-error').textContent = '';
  if (draft.tasks) {
    $('note-body').textContent = draft.tasks.map(task => task.text).join('\n');
    delete draft.tasks;
  } else {
    draft.tasks = $('note-body').innerText.split('\n').map(text => ({text,done:false}));
  }
  renderTaskEditor();
};
$('note-form').onsubmit = event => {
  event.preventDefault();
  if ($('note-body').querySelector('[data-pending]')) return;
  draft.title = $('note-title').value.trim();
  const content = draft.tasks ? [] : readContent($('note-body'));
  draft.body = content.filter(part => typeof part === 'string').join('').trim();
  if (content.some(part => typeof part !== 'string')) draft.content = content;
  else delete draft.content;
  if (draft.tasks) draft.tasks = draft.tasks.map(task => ({...task,text:task.text.trim()})).filter(task => task.text);
  if (!draft.title && !draft.body && !draft.content && !draft.tasks?.length) {
    $('note-error').textContent = 'Ajoutez un titre ou du contenu.';
    renderTaskEditor();
    return;
  }
  const previous = state.notes;
  if (draft.id) state.notes = state.notes.map(item => item.id === draft.id ? draft : item);
  else {
    draft.id = uid();
    state.notes = [draft,...state.notes];
  }
  if (!save('Note enregistrée')) {
    if (!previous.some(item => item.id === draft.id)) delete draft.id;
    state.notes = previous;
    $('note-error').textContent = 'Enregistrement impossible. Essayez de retirer une image ou de coller une image plus petite.';
    return;
  }
  $('editor').close();
  renderBoard();
};
$('new').onclick = () => openEditor();
$('search').oninput = renderBoard;

for (const [value,[name]] of Object.entries(colors)) $('label-color').add(new Option(name,value));
function openLabels() {
  resetLabelForm();
  $('label-dialog').showModal();
}
function resetLabelForm() {
  editedLabel = null;
  $('label-form').reset();
  $('label-error').textContent = '';
  $('label-submit').textContent = 'Ajouter';
  renderLabelRows();
}
function refreshAssignedLabels() {
  if (!$('editor').open) return;
  draft.labels = draft.labels.filter(id => state.labels.some(label => label.id === id));
  renderAssignedLabels();
}
function renderLabelRows() {
  $('label-rows').replaceChildren(...state.labels.map(label => {
    const row = element('div','label-row');
    row.append(chip(label),iconButton('edit','Modifier '+label.name,() => {
      editedLabel = label;
      $('label-name').value = label.name;
      $('label-color').value = label.color;
      $('label-submit').textContent = 'Enregistrer';
      $('label-name').focus();
    }),iconButton('trash','Supprimer le libellé '+label.name,() => {
      state.labels = state.labels.filter(item => item.id !== label.id);
      state.notes.forEach(note => { note.labels = note.labels.filter(id => id !== label.id); });
      if (view === label.id) view = 'notes';
      save('Libellé supprimé');
      resetLabelForm();
      render();
    }));
    return row;
  }));
}
$('label-form').onsubmit = event => {
  event.preventDefault();
  const name = $('label-name').value.trim();
  if (!name || state.labels.some(label => label !== editedLabel && normalize(label.name) === normalize(name))) {
    $('label-error').textContent = name ? 'Ce libellé existe déjà.' : 'Saisissez un nom.';
    return;
  }
  const values = {name,color:$('label-color').value};
  if (editedLabel) Object.assign(editedLabel,values);
  else state.labels.push({id:uid(),...values});
  save('Libellé enregistré');
  resetLabelForm();
  render();
};
$('label-dialog').addEventListener('close',refreshAssignedLabels);
document.querySelectorAll('[data-close]').forEach(button => { button.onclick = () => $(button.dataset.close).close(); });
document.addEventListener('keydown',event => {
  const editing = event.target.closest('input, textarea, select, [contenteditable], dialog');
  if (event.key === '/' && !editing && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    $('search').focus();
  }
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setMenu(false);
});
function render() { renderNav(); renderBoard(); }

const githubDialog = $('github-dialog');
const backupPath = '/contents/skippy-notes.json';
const backupRepoKey = key + '-github-repo';
let backingUp = false;

$('github').onclick = () => {
  $('github-repo').value = localStorage.getItem(backupRepoKey) || '';
  $('github-status').textContent = '';
  githubDialog.showModal();
};
githubDialog.addEventListener('close', () => { $('github-token').value = ''; });
githubDialog.addEventListener('cancel', event => { if (backingUp) event.preventDefault(); });

function isBackup(value) {
  return value?.version === 1 && Array.isArray(value.labels) && Array.isArray(value.notes)
    && value.labels.every(label => typeof label?.id === 'string' && typeof label.name === 'string'
      && Object.hasOwn(colors,label.color))
    && value.notes.every(note => typeof note?.id === 'string' && typeof note.title === 'string'
      && (note.body === undefined || typeof note.body === 'string')
      && Array.isArray(note.labels) && note.labels.every(id => typeof id === 'string')
      && (note.tasks === undefined || (Array.isArray(note.tasks)
        && note.tasks.every(task => typeof task?.text === 'string' && typeof task.done === 'boolean')))
      && (note.content === undefined || (Array.isArray(note.content)
        && note.content.every(part => typeof part === 'string' || (typeof part?.image === 'string' && rasterImage.test(part.image))))));
}
function encodeBackup(snapshot) {
  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 16384) {
    binary += String.fromCharCode(...bytes.subarray(offset,offset + 16384));
  }
  return btoa(binary);
}
function decodeBackup(content) {
  const bytes = Uint8Array.from(atob(content),ch => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
$('github-form').onsubmit = async event => {
  event.preventDefault();
  if (backingUp) return;
  const status = $('github-status');
  const repo = $('github-repo').value.trim().toLowerCase();
  const token = $('github-token').value.trim();
  const action = event.submitter?.value;
  if (!/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repo) || !token.startsWith('github_pat_')) {
    status.textContent = 'Saisissez le dépôt sous la forme compte/nom et un jeton GitHub à accès limité.';
    return;
  }
  if (!['upload','download'].includes(action)) return;
  if (action === 'download' && !confirm('Remplacer les notes et libellés de ce navigateur par la sauvegarde GitHub ?')) return;
  const controls = [...$('github-form').querySelectorAll('button,input')];
  const shaKey = key + '-github-sha-' + repo;
  backingUp = true;
  controls.forEach(control => { control.disabled = true; });
  status.textContent = 'Connexion à GitHub…';
  async function github(path, options = {}) {
    const response = await fetch('https://api.github.com/repos/' + repo + path,{
      method:options.method || 'GET',
      headers:{Accept:'application/vnd.github+json',Authorization:'Bearer ' + token,'Content-Type':'application/json'},
      body:options.payload && JSON.stringify(options.payload),
      redirect:'error',
      signal:AbortSignal.timeout(30000),
    });
    if (response.status === 404 && options.allowMissing) return null;
    if (response.status === 409 || response.status === 422) {
      throw new Error('GitHub a refusé la mise à jour. Vérifiez que le dépôt contient un README et téléchargez la dernière sauvegarde si elle existe.');
    }
    if (!response.ok) throw new Error('GitHub a refusé l’accès (' + response.status + '). Vérifiez le dépôt et les autorisations du jeton.');
    return response.json();
  }
  try {
    const repository = await github('');
    if (repository.visibility !== 'private' || repository.has_pages) {
      throw new Error('Choisissez un dépôt privé sans GitHub Pages pour stocker vos notes.');
    }
    const remote = await github(backupPath,{allowMissing:true});
    if (action === 'upload') {
      const lastSha = localStorage.getItem(shaKey);
      if (remote && remote.sha !== lastSha) {
        throw new Error('Une autre sauvegarde existe sur GitHub. Téléchargez-la avant de publier une nouvelle version.');
      }
      if (!remote && lastSha) throw new Error('La sauvegarde a disparu de GitHub. Vérifiez le dépôt avant de continuer.');
      const content = encodeBackup({version:1,notes:state.notes,labels:state.labels});
      const result = await github(backupPath,{method:'PUT',payload:{
        message:'Sauvegarde Skippy',content,...(remote ? {sha:remote.sha} : {}),
      }});
      localStorage.setItem(shaKey,result.content.sha);
      status.textContent = 'Notes et libellés sauvegardés sur GitHub.';
    } else {
      if (!remote) throw new Error('Ce dépôt ne contient pas encore de sauvegarde Skippy.');
      if (remote.type !== 'file' || typeof remote.sha !== 'string') throw new Error('La sauvegarde GitHub est introuvable.');
      const blob = await github('/git/blobs/' + encodeURIComponent(remote.sha));
      const backup = decodeBackup(blob.content);
      if (!isBackup(backup)) throw new Error('Ce fichier ne contient pas une sauvegarde Skippy valide.');
      const restored = {...state,notes:backup.notes,labels:backup.labels};
      localStorage.setItem(key,JSON.stringify(restored));
      state = restored;
      navigate('notes');
      localStorage.setItem(shaKey,remote.sha);
      status.textContent = 'Notes et libellés téléchargés.';
    }
    localStorage.setItem(backupRepoKey,repo);
  } catch (error) {
    status.textContent = error.name === 'QuotaExceededError'
      ? 'Le navigateur manque de place pour enregistrer la sauvegarde.'
      : error.message;
  } finally {
    backingUp = false;
    controls.forEach(control => { control.disabled = false; });
  }
};

applyTheme();
render();

