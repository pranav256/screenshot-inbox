import { formatSize, matches, safeTags, saveWithFeedback } from './library.mjs';

const $ = (selector) => document.querySelector(selector);
const databaseName = 'stillroom-library';
const fileLimit = 25 * 1024 * 1024;
let db, items = [], selected = null, view = 'all', galleryUrls = [], detailURL;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('screenshots', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
}
function transaction(mode, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('screenshots', mode); const store = tx.objectStore('screenshots');
    const request = action(store);
    tx.oncomplete = () => resolve(request?.result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
  });
}
async function loadItems() { items = (await transaction('readonly', (store) => store.getAll())) ?? []; render(); }
async function persist(item) { await transaction('readwrite', (store) => store.put(item)); const index = items.findIndex((row) => row.id === item.id); if (index < 0) items.push(item); else items[index] = item; render(); }

function render() {
  for (const url of galleryUrls) URL.revokeObjectURL(url); galleryUrls = [];
  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);
  $('#item-count').textContent = items.length; $('#all-count').textContent = items.length;
  $('#star-count').textContent = items.filter((item) => item.starred).length;
  $('#storage-size').textContent = formatSize(totalBytes);
  const filtered = items.filter((item) => matches(item, $('#search').value, view === 'starred'));
  filtered.sort((a, b) => $('#sort').value === 'oldest' ? a.createdAt - b.createdAt : $('#sort').value === 'name' ? a.name.localeCompare(b.name) : b.createdAt - a.createdAt);
  const gallery = $('#gallery'); gallery.replaceChildren();
  for (const item of filtered) {
    const card = document.createElement('article'); card.className = 'shot-card';
    const image = document.createElement('img'); image.className = 'shot-image'; image.src = URL.createObjectURL(item.blob); image.alt = item.alt || item.name; galleryUrls.push(image.src);
    const footer = document.createElement('div'); footer.className = 'shot-footer'; const open = document.createElement('button'); open.className = 'shot-open'; open.type = 'button'; open.setAttribute('aria-label', `Open ${item.name}`); const caption = document.createElement('div'); caption.className = 'shot-caption';
    const name = document.createElement('div'); name.className = 'shot-name'; name.textContent = item.name;
    const note = document.createElement('div'); note.className = 'shot-note'; note.textContent = item.note || `${formatSize(item.size)} · ${new Date(item.createdAt).toLocaleDateString()}`; caption.append(name, note);
    const star = document.createElement('button'); star.className = `shot-star${item.starred ? ' active' : ''}`; star.type = 'button'; star.textContent = '✳'; star.setAttribute('aria-label', item.starred ? 'Remove from Kept close' : 'Add to Kept close');
    star.addEventListener('click', async () => { await saveWithFeedback(() => persist({ ...item, starred: !item.starred }), (error) => alert(`Could not save this change: ${error.message}`)); }); open.append(image, caption); footer.append(open, star); card.append(footer);
    if (item.tags.length) { const tags = document.createElement('div'); tags.className = 'shot-tags'; for (const tag of item.tags.slice(0, 3)) { const chip = document.createElement('span'); chip.className = 'tag-chip'; chip.textContent = `#${tag}`; tags.append(chip); } card.append(tags); }
    open.addEventListener('click', () => openDetails(item.id)); gallery.append(card);
  }
  $('#empty').classList.toggle('visible', items.length === 0);
  if (items.length && !filtered.length) gallery.innerHTML = '<p class="empty-search">Nothing in this view matches. Try another word or switch filters.</p>';
}

async function importFiles(fileList) {
  const files = [...fileList].filter((file) => file.type.startsWith('image/'));
  if (!files.length) { alert('Choose an image file to add it to your library.'); return; }
  const tooLarge = files.find((file) => file.size > fileLimit);
  if (tooLarge) { alert(`${tooLarge.name} is larger than the 25 MB per-image limit.`); return; }
  try {
    for (const file of files) await persist({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, blob: file, createdAt: Date.now(), note: '', alt: '', tags: [], starred: false });
    $('#save-status').textContent = `${files.length} ${files.length === 1 ? 'image' : 'images'} saved in this browser.`;
  } catch (error) { alert(`This browser could not save the image: ${error.message}`); }
}

function openDetails(id) {
  selected = items.find((item) => item.id === id); if (!selected) return;
  if (detailURL) URL.revokeObjectURL(detailURL);
  detailURL = URL.createObjectURL(selected.blob); $('#detail-image').src = detailURL;
  $('#detail-image').alt = selected.alt || selected.name;
  $('#detail-name').textContent = selected.name;
  $('#detail-size').textContent = `${formatSize(selected.size)} · Added ${new Date(selected.createdAt).toLocaleString()}`;
  $('#note').value = selected.note; $('#tags').value = selected.tags.join(', '); $('#alt-text').value = selected.alt;
  $('#star-item').classList.toggle('active', selected.starred); $('#star-item').textContent = selected.starred ? '✳ Kept close' : '✳ Keep close';
  const download = $('#download-item'); download.href = detailURL; download.download = selected.name;
  $('#save-status').textContent = 'Changes save as you go.'; $('#detail-dialog').showModal();
}
let saveTimer;
async function saveDetails() {
  if (!selected) return true;
  const item = { ...selected, note: $('#note').value, tags: safeTags($('#tags').value), alt: $('#alt-text').value };
  selected = item; $('#detail-image').alt = item.alt || item.name; $('#save-status').textContent = 'Saving…';
  return saveWithFeedback(async () => { await transaction('readwrite', (store) => store.put(item)); items = items.map((row) => row.id === item.id ? item : row); render(); $('#save-status').textContent = 'Saved on this device.'; }, (error) => { $('#save-status').textContent = `Could not save: ${error.message}`; });
}

$('#detail-form').addEventListener('input', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveDetails, 350); });
$('#detail-form').addEventListener('submit', (event) => { event.preventDefault(); clearTimeout(saveTimer); saveDetails(); });
$('#star-item').addEventListener('click', async () => { if (!selected) return; const item = { ...selected, starred: !selected.starred }; if (await saveWithFeedback(() => persist(item), (error) => { $('#save-status').textContent = `Could not save: ${error.message}`; })) { selected = item; $('#star-item').classList.toggle('active', selected.starred); $('#star-item').textContent = selected.starred ? '✳ Kept close' : '✳ Keep close'; } });
$('#delete-item').addEventListener('click', async () => {
  if (!selected || !confirm(`Remove “${selected.name}” from this browser? This also removes its saved notes.`)) return;
  const id = selected.id;
  if (!await saveWithFeedback(() => transaction('readwrite', (store) => store.delete(id)), (error) => { $('#save-status').textContent = `Could not remove: ${error.message}`; })) return;
  items = items.filter((item) => item.id !== id); selected = null; $('#detail-dialog').close(); render();
});
async function closeDetails() { clearTimeout(saveTimer); if (await saveDetails()) $('#detail-dialog').close(); }
$('#detail-close').addEventListener('click', closeDetails);
$('#detail-dialog').addEventListener('cancel', (event) => { event.preventDefault(); closeDetails(); });
$('#detail-dialog').addEventListener('close', () => { clearTimeout(saveTimer); if (detailURL) URL.revokeObjectURL(detailURL); detailURL = undefined; });
$('#search').addEventListener('input', render); $('#sort').addEventListener('change', render);
document.querySelectorAll('.view-tab').forEach((button) => button.addEventListener('click', () => { view = button.dataset.view; document.querySelectorAll('.view-tab').forEach((tab) => { const active = tab === button; tab.classList.toggle('active', active); tab.setAttribute('aria-pressed', String(active)); }); render(); }));
function browse() { $('#file-input').click(); }
$('#browse').addEventListener('click', browse); $('#add-top').addEventListener('click', browse); $('#empty-add').addEventListener('click', browse);
$('#file-input').addEventListener('change', async (event) => { await importFiles(event.target.files); event.target.value = ''; });
const dropzone = $('#dropzone');
dropzone.addEventListener('dragover', (event) => { event.preventDefault(); dropzone.classList.add('dragging'); });
dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragging'));
dropzone.addEventListener('drop', async (event) => { event.preventDefault(); dropzone.classList.remove('dragging'); await importFiles(event.dataTransfer.files); });
$('#dropzone').addEventListener('click', (event) => { if (!event.target.closest('button')) browse(); });

try { db = await openDatabase(); await loadItems(); }
catch (error) { $('#empty').classList.add('visible'); $('#empty').querySelector('p:not(.eyebrow)').textContent = `This browser could not open local storage: ${error.message}`; }
