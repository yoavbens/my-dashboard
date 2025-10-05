const { ipcRenderer } = require('electron');

let categories = [];

// --- פונקציות ליבה ---
async function initialize() {
  categories = await ipcRenderer.invoke('get-links');
  buildSidebar();
  // אין צורך להפעיל קישור ראשון, ה-main.js כבר עושה זאת
}

async function saveAndRebuild() {
  await ipcRenderer.invoke('save-links', categories);
  buildSidebar();
}

// --- פונקציות לבניית הממשק (כמעט ללא שינוי) ---
function buildSidebar() {
  const sidebar = document.getElementById('sidebar');
  sidebar.innerHTML = '';
  const addCategoryBtn = document.createElement('button');
  addCategoryBtn.className = 'add-btn';
  addCategoryBtn.textContent = 'הוסף קטגוריה חדשה';
  addCategoryBtn.onclick = addCategory;
  sidebar.appendChild(addCategoryBtn);
  categories.forEach((category, catIndex) => {
    const categoryEl = createCategoryElement(category, catIndex);
    sidebar.appendChild(categoryEl);
  });
}

function createCategoryElement(category, catIndex) {
  const categoryEl = document.createElement('div');
  const titleEl = document.createElement('h3');
  titleEl.className = 'category-title';
  const nameSpan = document.createElement('span');
  nameSpan.textContent = category.name;
  titleEl.appendChild(nameSpan);
  titleEl.appendChild(createControls('category', category, catIndex));
  categoryEl.appendChild(titleEl);
  category.links.forEach((link, linkIndex) => {
    const linkEl = createLinkElement(link, catIndex, linkIndex);
    categoryEl.appendChild(linkEl);
  });
  return categoryEl;
}

function createLinkElement(link, catIndex, linkIndex) {
  const linkEl = document.createElement('a');
  linkEl.href = link.url;
  const content = document.createElement('div');
  content.className = 'link-content';
  const favicon = document.createElement('img');
  favicon.className = 'favicon';
  try {
    favicon.src = `https://www.google.com/s2/favicons?domain=${new URL(link.url).hostname}&sz=16`;
  } catch (e) {}
  const title = document.createElement('span');
  title.textContent = link.title;
  content.appendChild(favicon);
  content.appendChild(title);
  linkEl.appendChild(content);
  linkEl.appendChild(createControls('link', link, catIndex, linkIndex));
  linkEl.onclick = handleLinkClick;
  return linkEl;
}

function createControls(type, item, catIndex, linkIndex = null) {
  const controls = document.createElement('div');
  controls.className = 'item-controls';
  if (type === 'category') {
    const addLinkBtn = document.createElement('span');
    addLinkBtn.textContent = '➕';
    addLinkBtn.className = 'control-btn';
    addLinkBtn.title = 'הוסף קישור לקטגוריה';
    addLinkBtn.onclick = (e) => { e.stopPropagation(); e.preventDefault(); showInlineAddForm(catIndex); };
    controls.appendChild(addLinkBtn);
  }
  const editBtn = document.createElement('span');
  editBtn.textContent = '✏️';
  editBtn.className = 'control-btn';
  editBtn.onclick = (e) => { e.stopPropagation(); e.preventDefault(); const elementToEdit = e.currentTarget.closest(type === 'category' ? 'h3' : 'a'); showInlineEditForm(elementToEdit, item, catIndex, linkIndex); };
  controls.appendChild(editBtn);
  const deleteBtn = document.createElement('span');
  deleteBtn.textContent = '🗑️';
  deleteBtn.className = 'control-btn';
  deleteBtn.onclick = (e) => { e.stopPropagation(); e.preventDefault(); deleteItem(catIndex, linkIndex); };
  controls.appendChild(deleteBtn);
  return controls;
}

// --- לוגיקת האינטראקציה (עם שינוי מרכזי) ---
function handleLinkClick(e) {
  e.preventDefault();
  const targetLink = e.currentTarget;
  
  // הסר 'active' מכל הקישורים והוסף לזה שנלחץ
  document.querySelectorAll('#sidebar a').forEach(a => a.classList.remove('active'));
  targetLink.classList.add('active');
  
  // שלח הודעה ל-main.js לנווט את ה-BrowserView
  ipcRenderer.send('navigate-to', targetLink.href);
}

// ... שאר הפונקציות (removeAnyOpenForms, showInlineAddForm, showInlineEditForm, וכו') נשארות ללא שינוי ...

// אתחול האפליקציה
document.addEventListener('DOMContentLoaded', initialize);

// ==================================================================
// |             העתק את הפונקציות הבאות כמו שהן                  |
// ==================================================================
function removeAnyOpenForms(rebuild = false) { document.querySelector('.inline-form')?.remove(); document.querySelectorAll('.editing-hidden').forEach(el => { el.classList.remove('editing-hidden'); el.style.display = ''; }); if (rebuild) { buildSidebar(); } }
function showInlineAddForm(catIndex) { removeAnyOpenForms(); const categoryEl = document.querySelectorAll('.category-title')[catIndex]; const form = document.createElement('div'); form.className = 'inline-form'; form.innerHTML = `<input type="text" placeholder="שם הקישור" class="add-title-input"><input type="text" placeholder="כתובת הקישור (URL)" class="add-url-input"><div class="inline-form-buttons"><button class="form-cancel-btn">ביטול</button><button class="form-save-btn">שמור</button></div>`; categoryEl.after(form); form.querySelector('.add-title-input').focus(); form.querySelector('.form-save-btn').onclick = () => { const title = form.querySelector('.add-title-input').value.trim(); const url = form.querySelector('.add-url-input').value.trim(); if (title && url) { categories[catIndex].links.push({ id: Date.now(), title, url }); saveAndRebuild(); } }; form.querySelector('.form-cancel-btn').onclick = () => removeAnyOpenForms(true); }
function showInlineEditForm(elementToReplace, item, catIndex, linkIndex) { removeAnyOpenForms(); elementToReplace.style.display = 'none'; elementToReplace.classList.add('editing-hidden'); const isCategory = linkIndex === null; const form = document.createElement('div'); form.className = 'inline-form'; if (isCategory) { form.innerHTML = `<input type="text" class="edit-input" value="${item.name}">`; elementToReplace.after(form); const input = form.querySelector('input'); input.focus(); input.select(); const save = () => { const newValue = input.value.trim(); if (newValue) categories[catIndex].name = newValue; saveAndRebuild(); }; input.onkeydown = (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') removeAnyOpenForms(true); }; input.onblur = save; } else { form.innerHTML = `<input type="text" placeholder="שם הקישור" class="edit-title-input" value="${item.title}"><input type="text" placeholder="כתובת הקישור (URL)" class="edit-url-input" value="${item.url}"><div class="inline-form-buttons"><button class="form-cancel-btn">ביטול</button><button class="form-save-btn">שמור</button></div>`; elementToReplace.after(form); form.querySelector('.edit-title-input').focus(); form.querySelector('.form-save-btn').onclick = () => { const newTitle = form.querySelector('.edit-title-input').value.trim(); const newUrl = form.querySelector('.edit-url-input').value.trim(); if (newTitle && newUrl) { categories[catIndex].links[linkIndex].title = newTitle; categories[catIndex].links[linkIndex].url = newUrl; saveAndRebuild(); } }; form.querySelector('.form-cancel-btn').onclick = () => removeAnyOpenForms(true); } }
async function addCategory() { removeAnyOpenForms(); categories.push({ id: Date.now(), name: "קטגוריה חדשה", links: [] }); await saveAndRebuild(); const allCategoryElements = document.querySelectorAll('.category-title'); const newCategoryEl = allCategoryElements[allCategoryElements.length - 1]; if (newCategoryEl) { setTimeout(() => { showInlineEditForm(newCategoryEl, categories[categories.length - 1], categories.length - 1, null); }, 50); } }
async function deleteItem(catIndex, linkIndex) { const isCategory = linkIndex === null; const confirmMsg = isCategory ? 'האם למחוק את כל הקטגוריה?' : 'למחוק את הקישור?'; if (confirm(confirmMsg)) { if (isCategory) { categories.splice(catIndex, 1); } else { categories[catIndex].links.splice(linkIndex, 1); } saveAndRebuild(); } }