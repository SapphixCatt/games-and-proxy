const tabList = document.getElementById('tabs-list');
const frameContainer = document.getElementById('frame-container');
const urlInput = document.getElementById('url-input');
const addTabBtn = document.getElementById('add-tab');
const mainMenu = document.getElementById('main-menu');
const menuSearchInput = document.getElementById('menu-search-input');
const bookmarkBar = document.getElementById('bookmark-bar');

const contextMenu = document.getElementById('context-menu');
const barContextMenu = document.getElementById('bar-context-menu');

let selectedBookmarkId = null;
let currentOpenFolderId = null; 
let draggedItemId = null; 
let activeFolderPopup = null;

let tabs = [];
let activeTabId = null;
let bookmarks = []; 

// --- Tab Cloaking System ---
const originalTitle = "Games and Proxy";
const originalFavicon = "https://upload.wikimedia.org/wikipedia/commons/d/da/Google_Drive_logo.png";
const cloakTitle = "Home";
const cloakFavicon = "https://upload.wikimedia.org/wikipedia/commons/5/59/Google_Classroom_Logo.png";

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        document.title = cloakTitle;
        document.getElementById('favicon').setAttribute('href', cloakFavicon);
    } else {
        document.title = originalTitle;
        document.getElementById('favicon').setAttribute('href', originalFavicon);
    }
});

// --- Robust Manual History Navigation Engines ---
window.goBack = function() {
    const activeTab = tabs.find(tab => tab.id === activeTabId);
    if (activeTab && !activeTab.isMenu && activeTab.historyStack && activeTab.historyIndex > 0) {
        activeTab.isHistoryNavigating = true; // Prevent loop in load listener
        activeTab.historyIndex--;
        const targetUrl = activeTab.historyStack[activeTab.historyIndex];
        
        activeTab.url = targetUrl;
        activeTab.iframe.src = formatProxyUrl(targetUrl);
        urlInput.value = targetUrl;
        updateTabDisplay(activeTab, targetUrl);
        saveSessionState();
    }
};

window.goForward = function() {
    const activeTab = tabs.find(tab => tab.id === activeTabId);
    if (activeTab && !activeTab.isMenu && activeTab.historyStack && activeTab.historyIndex < activeTab.historyStack.length - 1) {
        activeTab.isHistoryNavigating = true; // Prevent loop in load listener
        activeTab.historyIndex++;
        const targetUrl = activeTab.historyStack[activeTab.historyIndex];
        
        activeTab.url = targetUrl;
        activeTab.iframe.src = formatProxyUrl(targetUrl);
        urlInput.value = targetUrl;
        updateTabDisplay(activeTab, targetUrl);
        saveSessionState();
    }
};

window.refreshTab = function() {
    const activeTab = tabs.find(tab => tab.id === activeTabId);
    if (activeTab && !activeTab.isMenu) {
        activeTab.iframe.src = activeTab.iframe.src;
    }
};

window.launchMoviesApp = function() {
    navigateActiveTab('https://dulo.tv');
};

window.launchGamesApp = function() {
    navigateActiveTab('https://sapphixcatt.github.io/unlocked-website2/50/');
};

window.launchAIApp = function() {
    navigateActiveTab('https://gemini.google.com/app');
};

// --- JS Web Animation Engine Helpers ---
function showPopup(element, x, y) {
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    element.style.display = 'flex';
    
    element.animate([
        { opacity: 0, transform: 'scale(0.95)' },
        { opacity: 1, transform: 'scale(1)' }
    ], {
        duration: 150,
        easing: 'ease-out',
        fill: 'forwards'
    });
}

function hidePopup(element) {
    if (!element || element.style.display === 'none' || !element.style.display) return;
    
    const animation = element.animate([
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(0.95)' }
    ], {
        duration: 150,
        easing: 'ease-in',
        fill: 'forwards'
    });

    animation.onfinish = () => {
        element.style.display = 'none';
        if (element.classList.contains('folder-popup-dynamic')) {
            element.remove();
        }
    };
}

// --- Custom Bookmark & Folder System ---
window.addBookmark = function() {
    const activeTab = tabs.find(tab => tab.id === activeTabId);
    if (!activeTab || activeTab.isMenu || !activeTab.url) return;

    const currentSiteName = activeTab.titleText || activeTab.url.replace(/^https?:\/\/(www\.)?/, '');
    const currentFavicon = activeTab.faviconUrl || '';
    
    const userChoice = prompt(
        `Add Bookmark\n\nLeave blank for no name,\nor enter a custom name.\n\nDefault site name matches: "${currentSiteName}"`, 
        currentSiteName
    );

    if (userChoice === null) return;
    const finalName = userChoice.trim();
    
    const id = "bmark_" + Date.now() + Math.random().toString(36).substr(2, 4);
    
    bookmarks.push({
        id: id,
        type: 'bookmark',
        url: activeTab.url,
        name: finalName, 
        favicon: currentFavicon,
        parentId: null 
    });
    
    saveSessionState();
    renderBookmarks();
};

window.createFolder = function() {
    const folderName = prompt("Enter a name for the folder\n(Leave blank for no name):", "New Folder");
    if (folderName === null) return;
    
    const id = "folder_" + Date.now() + Math.random().toString(36).substr(2, 4);
    
    bookmarks.push({
        id: id,
        type: 'folder',
        name: folderName.trim(),
        parentId: null
    });
    
    saveSessionState();
    renderBookmarks();
};

function renderBookmarks() {
    bookmarkBar.innerHTML = ''; 
    const visibleItems = bookmarks.filter(b => b.parentId === null);

    visibleItems.forEach(item => {
        const btn = document.createElement('span');
        btn.className = 'bookmark-item';
        btn.setAttribute('draggable', 'true');
        btn.setAttribute('data-id', item.id);
        
        if (item.type === 'folder') {
            const hasName = item.name && item.name.trim().length > 0;
            btn.innerHTML = `📁${hasName ? ` <span>${item.name}</span>` : ''}`;
            
            btn.onclick = (e) => {
                e.stopPropagation();
                
                if (activeFolderPopup && activeFolderPopup.dataset.folderId === item.id) {
                    hidePopup(activeFolderPopup);
                    activeFolderPopup = null;
                    return;
                }
                
                if (activeFolderPopup) hidePopup(activeFolderPopup);
                
                const popup = document.createElement('div');
                popup.className = 'folder-popup-dynamic';
                popup.style.position = 'absolute';
                popup.style.background = '#050505';
                popup.style.border = '1px solid #00ffff';
                popup.style.boxShadow = '0 0 10px rgba(0, 255, 255, 0.5)';
                popup.style.display = 'none';
                popup.style.flexDirection = 'column';
                popup.style.zIndex = '1000';
                popup.style.borderRadius = '4px';
                popup.style.padding = '4px 0';
                popup.style.minWidth = '140px';
                popup.dataset.folderId = item.id;
                
                const children = bookmarks.filter(b => b.parentId === item.id);
                if (children.length === 0) {
                    const emptyMsg = document.createElement('div');
                    emptyMsg.className = 'context-menu-item';
                    emptyMsg.style.color = '#006666';
                    emptyMsg.style.cursor = 'default';
                    emptyMsg.textContent = '(Empty Folder)';
                    popup.appendChild(emptyMsg);
                } else {
                    children.forEach(child => {
                        const childItem = document.createElement('div');
                        childItem.className = 'context-menu-item';
                        childItem.setAttribute('draggable', 'true');
                        childItem.setAttribute('data-id', child.id);
                        
                        childItem.addEventListener('dragstart', (event) => {
                            draggedItemId = child.id;
                            event.dataTransfer.effectAllowed = 'move';
                        });
                        
                        if (child.favicon && !child.favicon.startsWith('data:image') && child.favicon !== '🌐') {
                            const iconImg = document.createElement('img');
                            iconImg.className = 'bookmark-icon';
                            iconImg.src = child.favicon;
                            iconImg.style.width = '14px';
                            iconImg.style.height = '14px';
                            iconImg.style.objectFit = 'contain';
                            childItem.appendChild(iconImg);
                        } else {
                            const textIcon = document.createElement('span');
                            textIcon.style.fontSize = '12px';
                            textIcon.textContent = '🌐';
                            childItem.appendChild(textIcon);
                        }
                        
                        if (child.name && child.name.trim().length > 0) {
                            const textLabel = document.createElement('span');
                            textLabel.textContent = child.name;
                            childItem.appendChild(textLabel);
                        }
                        
                        childItem.onclick = (event) => {
                            event.stopPropagation();
                            hidePopup(popup);
                            activeFolderPopup = null;
                            navigateActiveTab(child.url);
                        };
                        popup.appendChild(childItem);
                    });
                }
                
                document.body.appendChild(popup);
                const rect = btn.getBoundingClientRect();
                showPopup(popup, rect.left, rect.bottom + window.scrollY + 4);
                activeFolderPopup = popup;
            };
        } else {
            if (item.favicon && !item.favicon.startsWith('data:image') && item.favicon !== '🌐') {
                const iconImg = document.createElement('img');
                iconImg.className = 'bookmark-icon';
                iconImg.src = item.favicon;
                btn.appendChild(iconImg);
            } else {
                const textIcon = document.createElement('span');
                textIcon.style.marginRight = '4px';
                textIcon.style.fontSize = '12px';
                textIcon.textContent = '🌐';
                btn.appendChild(textIcon);
            }
            
            if (item.name && item.name.trim().length > 0) {
                const labelSpan = document.createElement('span');
                labelSpan.textContent = item.name; 
                btn.appendChild(labelSpan);
            }
            btn.onclick = () => navigateActiveTab(item.url);
        }
        
        btn.oncontextmenu = (e) => {
            e.preventDefault();
            e.stopPropagation(); 
            selectedBookmarkId = item.id; 
            
            const openInNewTabOption = document.getElementById('cm-open');
            if (item.type === 'folder') {
                openInNewTabOption.style.display = 'none';
            } else {
                openInNewTabOption.style.display = 'block';
            }
            
            if (activeFolderPopup) { hidePopup(activeFolderPopup); activeFolderPopup = null; }
            hidePopup(barContextMenu);
            showPopup(contextMenu, e.clientX, e.clientY);
        };

        // --- Drag and Drop Handling Hooks ---
        btn.addEventListener('dragstart', (e) => {
            draggedItemId = item.id;
            e.dataTransfer.effectAllowed = 'move';
        });

        btn.addEventListener('dragover', (e) => {
            e.preventDefault();
            if (draggedItemId === item.id) return;
            
            const draggedItem = bookmarks.find(b => b.id === draggedItemId);
            if (item.type === 'folder' && draggedItem && draggedItem.type === 'bookmark') {
                btn.classList.add('drag-over');
            }
        });

        btn.addEventListener('dragleave', () => {
            btn.classList.remove('drag-over');
        });

        btn.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            btn.classList.remove('drag-over');
            if (!draggedItemId || draggedItemId === item.id) return;

            const targetItem = bookmarks.find(b => b.id === item.id);
            const draggedItem = bookmarks.find(b => b.id === draggedItemId);

            if (targetItem.type === 'folder' && draggedItem.type === 'bookmark') {
                draggedItem.parentId = targetItem.id;
            } else {
                draggedItem.parentId = targetItem.parentId;

                const fromIdx = bookmarks.findIndex(b => b.id === draggedItemId);
                const toIdx = bookmarks.findIndex(b => b.id === item.id);
                if (fromIdx !== -1 && toIdx !== -1) {
                    const [removed] = bookmarks.splice(fromIdx, 1);
                    bookmarks.splice(toIdx, 0, removed);
                }
            }
            
            draggedItemId = null;
            saveSessionState();
            renderBookmarks();
        });

        bookmarkBar.appendChild(btn);
    });
}

bookmarkBar.addEventListener('contextmenu', (e) => {
    if (e.target === bookmarkBar) {
        e.preventDefault();
        if (activeFolderPopup) { hidePopup(activeFolderPopup); activeFolderPopup = null; }
        hidePopup(contextMenu);
        showPopup(barContextMenu, e.clientX, e.clientY);
    }
});

bookmarkBar.addEventListener('dragover', (e) => {
    e.preventDefault();
});

bookmarkBar.addEventListener('drop', (e) => {
    if (e.target === bookmarkBar && draggedItemId) {
        const draggedItem = bookmarks.find(b => b.id === draggedItemId);
        if (draggedItem) {
            draggedItem.parentId = null; 
            saveSessionState();
            renderBookmarks();
        }
    }
    draggedItemId = null;
});

document.addEventListener('click', (e) => {
    if (!contextMenu.contains(e.target)) hidePopup(contextMenu);
    if (!barContextMenu.contains(e.target)) hidePopup(barContextMenu);
    
    if (activeFolderPopup && !activeFolderPopup.contains(e.target)) {
        hidePopup(activeFolderPopup);
        activeFolderPopup = null;
    }
});

function formatProxyUrl(url) {
    if (!url.startsWith('http://') && !url.startsWith('https://')) url = 'https://' + url;
    return window.location.origin + '/service/' + btoa(url); 
}

function navigateActiveTab(targetUrl) {
    const activeTab = tabs.find(tab => tab.id === activeTabId);
    if (!activeTab || !targetUrl) return;

    const urlPattern = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?($|\?)/i;
    const isDirectUrl = urlPattern.test(targetUrl) || targetUrl.startsWith('localhost') || targetUrl.includes('/') || targetUrl.startsWith('about:');

    activeTab.isMenu = false;
    let finalUrl = targetUrl;
    
    if (isDirectUrl) {
        if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://') && !targetUrl.startsWith('about:')) {
            finalUrl = 'https://' + targetUrl;
        }
        activeTab.url = finalUrl;
        activeTab.iframe.src = formatProxyUrl(finalUrl);
        urlInput.value = finalUrl;
        updateTabDisplay(activeTab, finalUrl);
    } else {
        finalUrl = `https://duckduckgo.com/?q=${encodeURIComponent(targetUrl)}`;
        activeTab.url = finalUrl;
        activeTab.iframe.src = formatProxyUrl(finalUrl);
        urlInput.value = targetUrl;
        
        activeTab.titleText = `${targetUrl} - Search`;
        activeTab.tabElement.querySelector('.tab-text').textContent = `${targetUrl} - Search`;
        activeTab.tabElement.querySelector('.tab-icon-container').innerHTML = `<img class="tab-icon" src="https://duckduckgo.com/favicon.ico" style="width:16px; height:16px; object-fit:contain; flex-shrink:0;">`;
        activeTab.faviconUrl = "https://duckduckgo.com/favicon.ico";
    }

    // Record navigation into stack if not triggered via back/forward buttons
    if (!activeTab.isHistoryNavigating) {
        activeTab.historyStack = activeTab.historyStack.slice(0, activeTab.historyIndex + 1);
        activeTab.historyStack.push(finalUrl);
        activeTab.historyIndex = activeTab.historyStack.length - 1;
    }
    activeTab.isHistoryNavigating = false;

    renderActiveView();
    saveSessionState();
}

async function updateTabDisplay(tab, text) {
    let fallbackText = text.replace(/^https?:\/\/(www\.)?/, '');
    let displayTitle = fallbackText.length > 40 ? fallbackText.substring(0, 40) : fallbackText;
    
    tab.tabElement.querySelector('.tab-text').textContent = displayTitle;
    tab.titleText = displayTitle;

    try {
        const targetUrl = text.startsWith('http') ? text : 'https://' + text;
        const encodedUrl = encodeURIComponent(targetUrl);
        const response = await fetch(`https://api.microlink.io?url=${encodedUrl}`);
        const data = await response.json();
        
        if (data.status === 'success' && data.data) {
            if (data.data.title) {
                let siteTitle = data.data.title.trim();
                tab.titleText = siteTitle; 
                displayTitle = siteTitle.length > 40 ? siteTitle.substring(0, 40) : siteTitle;
                tab.tabElement.querySelector('.tab-text').textContent = displayTitle;
            }
            if (data.data.logo && data.data.logo.url) {
                const iconContainer = tab.tabElement.querySelector('.tab-icon-container');
                iconContainer.innerHTML = `<img class="tab-icon" src="${data.data.logo.url}" style="width:16px; height:16px; object-fit:contain; flex-shrink:0;">`;
                tab.faviconUrl = data.data.logo.url;
                saveSessionState();
                return;
            }
        }
    } catch(e) {}
    
    try {
        const urlObj = new URL(text.startsWith('http') ? text : 'https://' + text);
        const googleFav = `https://www.google.com/s2/favicons?sz=64&domain=${urlObj.hostname}`;
        const iconContainer = tab.tabElement.querySelector('.tab-icon-container');
        iconContainer.innerHTML = `<img class="tab-icon" src="${googleFav}" style="width:16px; height:16px; object-fit:contain; flex-shrink:0;">`;
        tab.faviconUrl = googleFav;
    } catch(e) {
        const iconContainer = tab.tabElement.querySelector('.tab-icon-container');
        iconContainer.innerHTML = `<span class="tab-globe-emoji" style="font-size:14px; line-height:1; display:flex; align-items:center;">🌐</span>`;
        tab.faviconUrl = '🌐';
    }
    saveSessionState();
}

function createTab(initialUrl = '', isMenu = true, existingTitle = 'New Tab', existingFavicon = '') {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const tabElement = document.createElement('div');
    tabElement.className = 'tab';
    tabElement.id = `tab-${id}`;
    
    const cleanDisplayTitle = existingTitle.length > 40 ? existingTitle.substring(0, 40) : existingTitle;
    
    let iconMarkup = `<span class="tab-globe-emoji" style="font-size:14px; line-height:1; display:flex; align-items:center;">🌐</span>`;
    if (existingFavicon && existingFavicon !== '🌐') {
        iconMarkup = `<img class="tab-icon" src="${existingFavicon}" style="width:16px; height:16px; object-fit:contain; flex-shrink:0;">`;
    }
    
    tabElement.innerHTML = `
        <div class="tab-title-container">
            <div class="tab-icon-container" style="display:flex; align-items:center; flex-shrink:0;">${iconMarkup}</div>
            <span class="tab-text">${cleanDisplayTitle}</span>
        </div>
        <span class="close-tab">&times;</span>
    `;
    
    const iframe = document.createElement('iframe');
    iframe.id = `frame-${id}`;
    iframe.src = initialUrl ? formatProxyUrl(initialUrl) : 'about:blank';
    
    // Setup history array structures directly on object creation
    const tabObj = { 
        id, 
        tabElement, 
        iframe, 
        url: initialUrl, 
        isMenu, 
        titleText: existingTitle, 
        faviconUrl: existingFavicon || '🌐',
        historyStack: initialUrl ? [initialUrl] : [],
        historyIndex: initialUrl ? 0 : -1,
        isHistoryNavigating: false
    };

    iframe.addEventListener('load', () => {
        try {
            const currentInternalUrl = iframe.contentWindow.location.href;
            if (currentInternalUrl && currentInternalUrl !== 'about:blank') {
                const proxySegment = currentInternalUrl.split('/service/');
                if (proxySegment.length > 1) {
                    const originalUrl = atob(proxySegment[1]);
                    
                    if (tabObj) {
                        tabObj.url = originalUrl;
                        if (id === activeTabId) urlInput.value = originalUrl;
                        updateTabDisplay(tabObj, originalUrl);

                        // Capture clicks/sub-navigation inside frame window
                        if (!tabObj.isHistoryNavigating && tabObj.historyStack[tabObj.historyIndex] !== originalUrl) {
                            tabObj.historyStack = tabObj.historyStack.slice(0, tabObj.historyIndex + 1);
                            tabObj.historyStack.push(originalUrl);
                            tabObj.historyIndex = tabObj.historyStack.length - 1;
                        }
                        tabObj.isHistoryNavigating = false;
                    }
                }
            }
        } catch(err) {}
    });
    
    frameContainer.appendChild(iframe);
    tabList.appendChild(tabElement);

    requestAnimationFrame(() => {
        tabElement.classList.add('visible');
    });

    tabs.push(tabObj);

    tabElement.addEventListener('click', (e) => {
        if (e.target.classList.contains('close-tab')) { 
            e.stopPropagation(); 
            closeTab(id); 
        } else { 
            switchTab(id); 
        }
    });

    return id;
}

function renderActiveView() {
    tabs.forEach(tab => {
        if (tab.id === activeTabId) {
            tab.tabElement.classList.add('active');
            urlInput.value = tab.url || '';
            
            if (tab.isMenu) {
                tab.iframe.classList.remove('active');
                
                if (!mainMenu.classList.contains('active')) {
                    mainMenu.classList.add('active');
                    const title = mainMenu.querySelector('.animated-title');
                    const line = mainMenu.querySelector('.animated-line');
                    const searchBox = mainMenu.querySelector('.menu-search-container');
                    
                    title.style.animation = 'none';
                    line.style.animation = 'none';
                    searchBox.style.animation = 'none';
                    
                    setTimeout(() => {
                        title.style.animation = '';
                        line.style.animation = '';
                        searchBox.style.animation = '';
                    }, 10);
                }

                menuSearchInput.value = '';
            } else {
                mainMenu.classList.remove('active');
                tab.iframe.classList.add('active');
            }
        } else {
            tab.tabElement.classList.remove('active');
            tab.iframe.classList.remove('active');
        }
    });
}

function switchTab(id) {
    activeTabId = id;
    renderActiveView();
    saveSessionState();
}

function closeTab(id) {
    const index = tabs.findIndex(tab => tab.id === id);
    if (index === -1) return;

    const targetTab = tabs[index];
    targetTab.tabElement.classList.remove('visible');

    setTimeout(() => {
        targetTab.tabElement.remove();
        targetTab.iframe.remove();
        tabs.splice(index, 1);

        if (tabs.length === 0) {
            const fallbackId = createTab();
            switchTab(fallbackId);
        } else if (activeTabId === id) {
            switchTab(tabs[tabs.length - 1].id);
        } else {
            renderActiveView();
        }
        saveSessionState();
    }, 200);
}

function saveSessionState() {
    const simplifiedTabs = tabs.map(t => ({
        url: t.url,
        isMenu: t.isMenu,
        titleText: t.titleText,
        faviconUrl: t.faviconUrl,
        isActive: t.id === activeTabId,
        historyStack: t.historyStack,
        historyIndex: t.historyIndex
    }));
    localStorage.setItem('browser_tabs_session', JSON.stringify(simplifiedTabs));
    localStorage.setItem('browser_bookmarks_v2', JSON.stringify(bookmarks));
}

function loadSessionState() {
    try {
        const savedBookmarks = localStorage.getItem('browser_bookmarks_v2');
        if (savedBookmarks) {
            bookmarks = JSON.parse(savedBookmarks);
            renderBookmarks();
        } else {
            const legacyBookmarks = localStorage.getItem('browser_bookmarks');
            if (legacyBookmarks) {
                const oldData = JSON.parse(legacyBookmarks);
                bookmarks = oldData.map((b, i) => ({
                    id: "bmark_legacy_" + i,
                    type: 'bookmark',
                    url: b.url,
                    name: b.name || '',
                    favicon: b.favicon || '',
                    parentId: null
                }));
                renderBookmarks();
            }
        }

        const savedTabs = localStorage.getItem('browser_tabs_session');
        if (savedTabs) {
            const parsedTabs = JSON.parse(savedTabs);
            if (parsedTabs && parsedTabs.length > 0) {
                let targetActiveIndex = 0;
                
                parsedTabs.forEach((t, index) => {
                    const createdId = createTab(t.url, t.isMenu, t.titleText, t.faviconUrl);
                    const matchingTab = tabs.find(tab => tab.id === createdId);
                    if (matchingTab && t.historyStack) {
                        matchingTab.historyStack = t.historyStack;
                        matchingTab.historyIndex = t.historyIndex;
                    }
                    if (t.isActive) {
                        targetActiveIndex = index;
                    }
                });
                
                switchTab(tabs[targetActiveIndex].id);
                return;
            }
        }
    } catch (e) {
        console.error("Failed to restore session states:", e);
    }
    
    const freshId = createTab();
    switchTab(freshId);
}

addTabBtn.addEventListener('click', () => {
    const id = createTab();
    switchTab(id);
});

urlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') navigateActiveTab(urlInput.value.trim());
});

menuSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') navigateActiveTab(menuSearchInput.value.trim());
});

document.getElementById('cm-open').addEventListener('click', () => {
    if (!selectedBookmarkId) return;
    const targetBmark = bookmarks.find(b => b.id === selectedBookmarkId);
    if (targetBmark && targetBmark.type === 'bookmark') {
        const newTabId = createTab(targetBmark.url, false, targetBmark.url, '🌐');
        switchTab(newTabId);
        
        const newlyCreatedTabObj = tabs.find(t => t.id === newTabId);
        if (newlyCreatedTabObj) updateTabDisplay(newlyCreatedTabObj, targetBmark.url);
    }
    hidePopup(contextMenu);
});

document.getElementById('cm-rename').addEventListener('click', () => {
    if (!selectedBookmarkId) return;
    const targetBmark = bookmarks.find(b => b.id === selectedBookmarkId);
    if (targetBmark) {
        const newName = prompt(`Rename:`, targetBmark.name);
        if (newName !== null) {
            targetBmark.name = newName.trim();
            saveSessionState();
            renderBookmarks();
        }
    }
    hidePopup(contextMenu);
});

document.getElementById('cm-remove').addEventListener('click', () => {
    if (!selectedBookmarkId) return;
    
    function removeRecursive(id) {
        bookmarks = bookmarks.filter(b => b.id !== id);
        const children = bookmarks.filter(b => b.parentId === id);
        children.forEach(c => removeRecursive(c.id));
    }
    
    removeRecursive(selectedBookmarkId);
    saveSessionState();
    renderBookmarks();
    hidePopup(contextMenu);
});

document.getElementById('cm-create-folder').addEventListener('click', () => {
    hidePopup(barContextMenu);
    createFolder();
});

loadSessionState();

// --- Force Recover Display Hook ---
(function diagnostics() {
    if (tabs.length === 0) {
        localStorage.removeItem('browser_tabs_session');
        const freshId = createTab();
        switchTab(freshId);
    }
    const activeTab = tabs.find(t => t.id === activeTabId);
    if (activeTab && activeTab.isMenu) {
        mainMenu.classList.add('active');
    }
})();