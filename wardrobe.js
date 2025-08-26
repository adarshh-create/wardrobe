        let wardrobeData = [];
        let currentOutfit = [];
        let savedOutfits = [];
        let weekPlan = {};
        let isDarkMode = false;
        let doorsOpen = false;
        let currentTab = 'current';
        let compressionQuality = 0.7;
        let maxImageSize = 300;

        const STORAGE_KEYS = {
            wardrobe: 'wardrobeData_v2',
            outfits: 'savedOutfits_v2',
            weekPlan: 'weekPlan_v2',
            notes: 'wardrobeNotes_v2',
            theme: 'isDarkMode_v2',
            settings: 'appSettings_v2'
        };

        document.addEventListener('DOMContentLoaded', function() {
            initializeApp();
        });

        function initializeApp() {
            try {
                loadAllData();
                setTheme();
                displayClothes();
                displaySavedOutfits();
                updateCategoryCounters();
                updateStorageIndicator();
                loadNotes();
                generateWeekPlanGrid();
                showNotification('App loaded successfully!', 'success');
            } catch (error) {
                console.error('Initialization error:', error);
                showNotification('Error loading app data. Some features may not work.', 'error');
            }
        }

        function loadAllData() {
            wardrobeData = loadFromStorage(STORAGE_KEYS.wardrobe, []);
            savedOutfits = loadFromStorage(STORAGE_KEYS.outfits, []);
            weekPlan = loadFromStorage(STORAGE_KEYS.weekPlan, {});
            isDarkMode = loadFromStorage(STORAGE_KEYS.theme, false);
        }

        function loadFromStorage(key, defaultValue) {
            try {
                const data = localStorage.getItem(key);
                return data ? JSON.parse(data) : defaultValue;
            } catch (error) {
                console.error(`Error loading ${key}:`, error);
                return defaultValue;
            }
        }

        function saveToStorage(key, data) {
            try {
                localStorage.setItem(key, JSON.stringify(data));
                updateStorageIndicator();
                return true;
            } catch (error) {
                console.error(`Error saving ${key}:`, error);
                if (error.name === 'QuotaExceededError') {
                    showNotification('Storage limit exceeded! Please clear some items.', 'error');
                }
                return false;
            }
        }

        function updateStorageIndicator() {
            try {
                const used = JSON.stringify(localStorage).length;
                const limit = 5000000; 
                const percentage = Math.round((used / limit) * 100);
                
                const storageText = document.getElementById('storageText');
                const storageFill = document.getElementById('storageFill');
                
                storageText.textContent = `${percentage}%`;
                storageFill.style.width = `${Math.min(percentage, 100)}%`;
                
                storageFill.className = 'storage-fill';
                if (percentage > 80) storageFill.classList.add('danger');
                else if (percentage > 60) storageFill.classList.add('warning');
                
            } catch (error) {
                console.error('Error updating storage indicator:', error);
            }
        }

        function optimizeStorage() {
            if (confirm('This will compress all images and optimize storage. Continue?')) {
                let optimized = 0;
                
                wardrobeData.forEach(item => {
                    if (item.image && item.image.length > 50000) {
                        const compressed = compressImage(item.image, 0.5);
                        if (compressed.length < item.image.length) {
                            item.image = compressed;
                            optimized++;
                        }
                    }
                });
                
                saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData);
                displayClothes();
                showNotification(`Optimized ${optimized} images!`, 'success');
            }
        }

        function compressImage(base64, quality = 0.7, maxWidth = 300) {
            return new Promise((resolve) => {
                const img = new Image();
                img.onload = function() {
                    const canvas = document.createElement('canvas');
                    const ctx = canvas.getContext('2d');
                    
                    let { width, height } = this;
                    if (width > maxWidth) {
                        height = (height * maxWidth) / width;
                        width = maxWidth;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    
                    ctx.drawImage(this, 0, 0, width, height);
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.src = base64;
            });
        }

        function showNotification(message, type = 'info', duration = 3000) {
            const notification = document.getElementById('notification');
            notification.textContent = message;
            notification.className = `notification ${type}`;
            notification.classList.add('show');
            
            setTimeout(() => {
                notification.classList.remove('show');
            }, duration);
        }

        function toggleTheme() {
            isDarkMode = !isDarkMode;
            setTheme();
            saveToStorage(STORAGE_KEYS.theme, isDarkMode);
        }

        function setTheme() {
            if (isDarkMode) {
                document.documentElement.setAttribute('data-theme', 'dark');
            } else {
                document.documentElement.removeAttribute('data-theme');
            }
        }

        async function previewImage(input) {
            const preview = document.getElementById('imagePreview');
            
            if (input.files && input.files[0]) {
                const file = input.files[0];
                if (file.size > 10 * 1024 * 1024) {
                    showNotification('Image too large. Please choose a smaller image.', 'error');
                    input.value = '';
                    preview.innerHTML = '';
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = async function(e) {
                    try {
                        const compressed = await compressImage(e.target.result, compressionQuality, maxImageSize);
                        const originalSize = Math.round(file.size / 1024);
                        const compressedSize = Math.round(compressed.length * 0.75 / 1024);
                        
                        preview.innerHTML = `
                            <img src="${compressed}" alt="Preview" class="preview-img">
                            <div class="compression-info">
                                Compressed: ${originalSize}KB → ${compressedSize}KB
                            </div>
                        `;
                    } catch (error) {
                        showNotification('Error processing image', 'error');
                        preview.innerHTML = '';
                    }
                };
                reader.readAsDataURL(file);
            }
        }

        async function addClothes() {
            const addBtn = document.getElementById('addClothesBtn');
            const fileInput = document.getElementById('clothesFile');
            const name = document.getElementById('clothesName').value.trim();
            const category = document.getElementById('clothesCategory').value;
            const color = document.getElementById('clothesColor').value;
            const season = document.getElementById('clothesSeason').value;
            const tags = document.getElementById('clothesTags').value.trim();

            if (!fileInput.files[0]) {
                showNotification('Please select an image file', 'error');
                return;
            }
            if (!name) {
                showNotification('Please enter a name for the clothing item', 'error');
                return;
            }
            if (!category) {
                showNotification('Please select a category', 'error');
                return;
            }

            addBtn.disabled = true;
            addBtn.textContent = 'Adding...';
            
            try {
                const file = fileInput.files[0];
                const reader = new FileReader();
                
                reader.onload = async function(e) {
                    try {
                        const compressed = await compressImage(e.target.result, compressionQuality, maxImageSize);
                        
                        const clothesItem = {
                            id: Date.now(),
                            name: name,
                            category: category,
                            color: color,
                            season: season,
                            tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
                            image: compressed,
                            dateAdded: new Date().toISOString(),
                            timesWorn: 0
                        };

                        wardrobeData.push(clothesItem);
                        
                        if (saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData)) {
                            resetUploadForm();
                            
                            displayClothes();
                            updateCategoryCounters();
                            
                            if (!doorsOpen) toggleDoors();
                            
                            showNotification('Clothing item added successfully!', 'success');
                        } else {
                            wardrobeData.pop();
                        }
                    } catch (error) {
                        console.error('Error processing clothing item:', error);
                        showNotification('Error adding clothing item', 'error');
                    } finally {
                        addBtn.disabled = false;
                        addBtn.textContent = 'Add to Wardrobe';
                    }
                };
                
                reader.readAsDataURL(file);
                
            } catch (error) {
                console.error('Error reading file:', error);
                showNotification('Error reading image file', 'error');
                addBtn.disabled = false;
                addBtn.textContent = 'Add to Wardrobe';
            }
        }

        function resetUploadForm() {
            document.getElementById('clothesFile').value = '';
            document.getElementById('clothesName').value = '';
            document.getElementById('clothesCategory').value = '';
            document.getElementById('clothesColor').value = '';
            document.getElementById('clothesSeason').value = '';
            document.getElementById('clothesTags').value = '';
            document.getElementById('imagePreview').innerHTML = '';
        }

        function displayClothes(filteredData = null) {
            const clothesGrid = document.getElementById('clothesGrid');
            const dataToShow = filteredData || wardrobeData;

            if (dataToShow.length === 0) {
                clothesGrid.innerHTML = '<div class="empty-state">No clothes found. Upload some items to get started!</div>';
                return;
            }

            clothesGrid.innerHTML = dataToShow.map(item => `
                <div class="clothes-item" draggable="true" ondragstart="dragStart(event)" data-id="${item.id}" tabindex="0">
                    <button class="delete-btn" onclick="deleteClothes(${item.id})" aria-label="Delete item">×</button>
                    <img src="${item.image}" alt="${item.name}" class="clothes-img" onerror="handleImageError(this)">
                    <div class="clothes-info">
                        <div class="clothes-name">${item.name}</div>
                        <div class="clothes-category">${item.category}</div>
                        ${item.color ? `<div style="font-size: 10px; color: var(--text-color); opacity: 0.7;">${item.color}</div>` : ''}
                        ${item.season ? `<div style="font-size: 10px; color: var(--text-color); opacity: 0.7;">${item.season}</div>` : ''}
                        ${item.tags && item.tags.length ? `<div class="clothes-tags">${item.tags.map(tag => `<span class="clothes-tag">${tag}</span>`).join('')}</div>` : ''}
                        ${item.timesWorn ? `<div style="font-size: 9px; opacity: 0.5;">Worn ${item.timesWorn} times</div>` : ''}
                    </div>
                </div>
            `).join('');

            makeClothesAccessible();
        }

        function handleImageError(img) {
            img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDEwMCAxMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiBmaWxsPSIjZjFmNWY5Ii8+Cjx0ZXh0IHg9IjUwIiB5PSI1NSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiIGZpbGw9IiM2Njc4OGEiIHRleHQtYW5jaG9yPSJtaWRkbGUiPkltYWdlPC90ZXh0Pgo8L3N2Zz4=';
        }

        function filterClothes() {
            const searchTerm = document.getElementById('searchClothes').value.toLowerCase();
            const categoryFilter = document.getElementById('filterCategory').value;
            const colorFilter = document.getElementById('filterColor').value;
            const seasonFilter = document.getElementById('filterSeason').value;

            let filteredData = wardrobeData.filter(item => {
                const matchesSearch = item.name.toLowerCase().includes(searchTerm) || 
                                    (item.tags && item.tags.some(tag => tag.toLowerCase().includes(searchTerm)));
                const matchesCategory = !categoryFilter || item.category === categoryFilter;
                const matchesColor = !colorFilter || item.color === colorFilter;
                const matchesSeason = !seasonFilter || item.season === seasonFilter;

                return matchesSearch && matchesCategory && matchesColor && matchesSeason;
            });

            displayClothes(filteredData);
        }

        function debounce(func, wait) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        }

        const debouncedFilter = debounce(filterClothes, 300);

        function smartOutfit() {
            if (wardrobeData.length < 3) {
                showNotification('Need at least 3 items for smart outfit generation', 'warning');
                return;
            }

            currentOutfit = [];

            const categories = ['tops', 'bottoms', 'shoes', 'accessories', 'outerwear'];
            const currentSeason = getCurrentSeason();
            
            categories.forEach(category => {
                let categoryItems = wardrobeData.filter(item => item.category === category);
                
                const seasonItems = categoryItems.filter(item => 
                    item.season === currentSeason || item.season === 'all-season'
                );
                
                if (seasonItems.length > 0) {
                    categoryItems = seasonItems;
                }
                
                categoryItems.sort((a, b) => (a.timesWorn || 0) - (b.timesWorn || 0));
                
                if (categoryItems.length > 0) {
                    const topChoices = categoryItems.slice(0, Math.min(3, categoryItems.length));
                    const selectedItem = topChoices[Math.floor(Math.random() * topChoices.length)];
                    currentOutfit.push(selectedItem);
                }
            });

            displayOutfit();
            showNotification('Smart outfit generated based on season and wear frequency!', 'success');
        }

        function getCurrentSeason() {
            const month = new Date().getMonth();
            if (month >= 2 && month <= 4) return 'spring';
            if (month >= 5 && month <= 7) return 'summer';
            if (month >= 8 && month <= 10) return 'fall';
            return 'winter';
        }

        function switchOutfitTab(tabName) {
            document.querySelectorAll('.outfit-tab').forEach(tab => tab.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(content => content.style.display = 'none');
            
            event.target.classList.add('active');
            document.getElementById(`${tabName}${tabName === 'current' ? 'Outfit' : tabName === 'saved' ? 'Outfits' : ''}Tab`).style.display = 'block';
            
            currentTab = tabName;
        }

        function saveOutfit() {
            const outfitName = document.getElementById('outfitName').value.trim();
            const outfitCategory = document.getElementById('outfitCategory').value;
            const outfitSeason = document.getElementById('outfitSeason').value;
            const outfitTags = document.getElementById('outfitTags').value.trim();
            
            if (!outfitName) {
                showNotification('Please enter a name for your outfit', 'error');
                return;
            }
            
            if (currentOutfit.length === 0) {
                showNotification('Please add some clothes to your outfit first', 'error');
                return;
            }

            const outfit = {
                id: Date.now(),
                name: outfitName,
                category: outfitCategory,
                season: outfitSeason,
                tags: outfitTags ? outfitTags.split(',').map(tag => tag.trim()) : [],
                items: [...currentOutfit],
                dateSaved: new Date().toISOString(),
                timesWorn: 0
            };

            savedOutfits.push(outfit);
            
            if (saveToStorage(STORAGE_KEYS.outfits, savedOutfits)) {
                document.getElementById('outfitName').value = '';
                document.getElementById('outfitCategory').value = '';
                document.getElementById('outfitSeason').value = '';
                document.getElementById('outfitTags').value = '';
                
                displaySavedOutfits();
                showNotification('Outfit saved successfully!', 'success');
            }
        }

        function displaySavedOutfits() {
            const savedOutfitsContainer = document.getElementById('savedOutfits');
            
            if (savedOutfits.length === 0) {
                savedOutfitsContainer.innerHTML = '<div class="empty-state" style="padding: 20px;">No saved outfits yet</div>';
                return;
            }

            savedOutfitsContainer.innerHTML = savedOutfits.map(outfit => `
                <div class="saved-outfit">
                    <div class="saved-outfit-info">
                        <div class="saved-outfit-name">${outfit.name}</div>
                        <div class="saved-outfit-meta">
                            ${outfit.category ? outfit.category + ' • ' : ''}
                            ${outfit.season ? outfit.season + ' • ' : ''}
                            ${outfit.items.length} items
                            ${outfit.timesWorn ? ` • Worn ${outfit.timesWorn} times` : ''}
                        </div>
                        ${outfit.tags && outfit.tags.length ? `<div class="clothes-tags">${outfit.tags.map(tag => `<span class="clothes-tag">${tag}</span>`).join('')}</div>` : ''}
                    </div>
                    <div>
                        <button onclick="loadOutfit(${outfit.id})">Load</button>
                        <button onclick="deleteSavedOutfit(${outfit.id})" class="btn-error">Delete</button>
                    </div>
                </div>
            `).join('');
        }

        function generateWeekPlanGrid() {
            const plannerGrid = document.getElementById('plannerGrid');
            const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
            
            plannerGrid.innerHTML = days.map(day => `
                <div class="planner-day" style="border: 1px solid var(--border-color); border-radius: 10px; padding: 10px; margin: 5px 0; min-height: 60px;">
                    <div style="font-weight: 600; margin-bottom: 5px;">${day}</div>
                    <div class="planner-outfit" id="planner-${day.toLowerCase()}" style="display: flex; gap: 5px; flex-wrap: wrap;">
                        ${weekPlan[day.toLowerCase()] ? weekPlan[day.toLowerCase()].items.map(item => 
                            `<img src="${item.image}" alt="${item.name}" style="width: 30px; height: 30px; object-fit: cover; border-radius: 5px;" title="${item.name}">`
                        ).join('') : '<span style="color: var(--text-color); opacity: 0.5; font-size: 12px;">No outfit planned</span>'}
                    </div>
                </div>
            `).join('');
        }

        function generateWeekPlan() {
            if (savedOutfits.length < 7) {
                showNotification('Need at least 7 saved outfits for week planning', 'warning');
                return;
            }
            
            const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const shuffled = [...savedOutfits].sort(() => 0.5 - Math.random());
            
            days.forEach((day, index) => {
                if (shuffled[index]) {
                    weekPlan[day] = shuffled[index];
                }
            });
            
            saveToStorage(STORAGE_KEYS.weekPlan, weekPlan);
            generateWeekPlanGrid();
            showNotification('Week plan generated!', 'success');
        }

        function clearWeekPlan() {
            weekPlan = {};
            saveToStorage(STORAGE_KEYS.weekPlan, weekPlan);
            generateWeekPlanGrid();
            showNotification('Week plan cleared', 'info');
        }

        function loadOutfit(id) {
            const outfit = savedOutfits.find(o => o.id === id);
            if (outfit) {
                currentOutfit = outfit.items.filter(item => 
                    wardrobeData.some(wardrobeItem => wardrobeItem.id === item.id)
                );
                
                outfit.timesWorn = (outfit.timesWorn || 0) + 1;
                saveToStorage(STORAGE_KEYS.outfits, savedOutfits);
                
                currentOutfit.forEach(item => {
                    const wardrobeItem = wardrobeData.find(w => w.id === item.id);
                    if (wardrobeItem) {
                        wardrobeItem.timesWorn = (wardrobeItem.timesWorn || 0) + 1;
                    }
                });
                saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData);
                
                displayOutfit();
                displaySavedOutfits();
                
                if (currentOutfit.length !== outfit.items.length) {
                    showNotification('Some items from this outfit are no longer in your wardrobe', 'warning');
                } else {
                    showNotification('Outfit loaded successfully!', 'success');
                }
            }
        }

        function openImportModal() {
            document.getElementById('importModal').classList.add('show');
        }

        function closeImportModal() {
            document.getElementById('importModal').classList.remove('show');
            document.getElementById('importFile').value = '';
        }

        function handleImportFile(input) {
            const file = input.files[0];
            if (file && file.type === 'application/json') {
                const reader = new FileReader();
                reader.onload = function(e) {
                    try {
                        const data = JSON.parse(e.target.result);
                        if (data.wardrobe || data.outfits || data.notes) {
                            showNotification('File validated successfully', 'success');
                        } else {
                            showNotification('Invalid backup file format', 'error');
                        }
                    } catch (error) {
                        showNotification('Invalid JSON file', 'error');
                    }
                };
                reader.readAsText(file);
            }
        }

        function importWardrobe() {
            const fileInput = document.getElementById('importFile');
            const mergeData = document.getElementById('mergeData').checked;
            
            if (!fileInput.files[0]) {
                showNotification('Please select a file to import', 'error');
                return;
            }
            
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const importData = JSON.parse(e.target.result);
                    
                    if (mergeData) {
                        if (importData.wardrobe) {
                            const newItems = importData.wardrobe.filter(item => 
                                !wardrobeData.some(existing => existing.id === item.id)
                            );
                            wardrobeData.push(...newItems);
                        }
                        
                        if (importData.outfits) {
                            const newOutfits = importData.outfits.filter(outfit => 
                                !savedOutfits.some(existing => existing.id === outfit.id)
                            );
                            savedOutfits.push(...newOutfits);
                        }
                    } else {
                        if (importData.wardrobe) wardrobeData = importData.wardrobe;
                        if (importData.outfits) savedOutfits = importData.outfits;
                        if (importData.weekPlan) weekPlan = importData.weekPlan;
                    }
                    
                    saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData);
                    saveToStorage(STORAGE_KEYS.outfits, savedOutfits);
                    saveToStorage(STORAGE_KEYS.weekPlan, weekPlan);
                    
                    if (importData.notes) {
                        localStorage.setItem(STORAGE_KEYS.notes, importData.notes);
                        document.getElementById('notesTextarea').value = importData.notes;
                    }
                    
                    displayClothes();
                    displaySavedOutfits();
                    updateCategoryCounters();
                    generateWeekPlanGrid();
                    
                    closeImportModal();
                    showNotification('Data imported successfully!', 'success');
                    
                } catch (error) {
                    console.error('Import error:', error);
                    showNotification('Error importing data', 'error');
                }
            };
            reader.readAsText(fileInput.files[0]);
        }

        function exportWardrobe() {
            const data = {
                version: '2.0',
                wardrobe: wardrobeData,
                outfits: savedOutfits,
                weekPlan: weekPlan,
                notes: localStorage.getItem(STORAGE_KEYS.notes) || '',
                exportDate: new Date().toISOString(),
                stats: {
                    totalItems: wardrobeData.length,
                    totalOutfits: savedOutfits.length,
                    categories: getItemCounts()
                }
            };
            
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
            const downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", `wardrobe-backup-${new Date().toISOString().split('T')[0]}.json`);
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
            
            showNotification('Backup file downloaded!', 'success');
        }

        function getItemCounts() {
            const counts = {};
            wardrobeData.forEach(item => {
                counts[item.category] = (counts[item.category] || 0) + 1;
            });
            return counts;
        }

        function updateCategoryCounters() {
            const counts = getItemCounts();
            
            document.getElementById('topsCount').textContent = counts.tops || 0;
            document.getElementById('bottomsCount').textContent = counts.bottoms || 0;
            document.getElementById('shoesCount').textContent = counts.shoes || 0;
            document.getElementById('accessoriesCount').textContent = counts.accessories || 0;
            document.getElementById('totalCount').textContent = wardrobeData.length;
        }

        function toggleDoors() {
            const doors = document.querySelector('.wardrobe-doors');
            doorsOpen = !doorsOpen;
            
            if (doorsOpen) {
                doors.classList.add('doors-open');
                doors.setAttribute('aria-expanded', 'true');
            } else {
                doors.classList.remove('doors-open');
                doors.setAttribute('aria-expanded', 'false');
            }
        }

        function deleteClothes(id) {
            if (confirm('Are you sure you want to delete this item?')) {
                wardrobeData = wardrobeData.filter(item => item.id !== id);
                saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData);
                displayClothes();
                updateCategoryCounters();
                showNotification('Item deleted', 'info');
            }
        }

        function deleteSavedOutfit(id) {
            if (confirm('Are you sure you want to delete this saved outfit?')) {
                savedOutfits = savedOutfits.filter(outfit => outfit.id !== id);
                saveToStorage(STORAGE_KEYS.outfits, savedOutfits);
                displaySavedOutfits();
                showNotification('Outfit deleted', 'info');
            }
        }

        function clearWardrobe() {
            if (confirm('Are you sure you want to clear your entire wardrobe? This action cannot be undone.')) {
                wardrobeData = [];
                savedOutfits = [];
                currentOutfit = [];
                weekPlan = {};
                
                saveToStorage(STORAGE_KEYS.wardrobe, wardrobeData);
                saveToStorage(STORAGE_KEYS.outfits, savedOutfits);
                saveToStorage(STORAGE_KEYS.weekPlan, weekPlan);
                
                displayClothes();
                displaySavedOutfits();
                displayOutfit();
                updateCategoryCounters();
                generateWeekPlanGrid();
                
                showNotification('Wardrobe cleared', 'info');
            }
        }

        function clearFilters() {
            document.getElementById('searchClothes').value = '';
            document.getElementById('filterCategory').value = '';
            document.getElementById('filterColor').value = '';
            document.getElementById('filterSeason').value = '';
            displayClothes();
        }

        function randomOutfit() {
            const categories = ['tops', 'bottoms', 'shoes', 'accessories'];
            currentOutfit = [];

            categories.forEach(category => {
                const categoryItems = wardrobeData.filter(item => item.category === category);
                if (categoryItems.length > 0) {
                    const randomItem = categoryItems[Math.floor(Math.random() * categoryItems.length)];
                    currentOutfit.push(randomItem);
                }
            });

            displayOutfit();
            showNotification('Random outfit generated!', 'success');
        }
        function dragStart(event) {
            const clothesItem = event.target.closest('.clothes-item');
            clothesItem.classList.add('dragging');
            event.dataTransfer.setData('text/plain', clothesItem.getAttribute('data-id'));
        }

        function allowDrop(event) {
            event.preventDefault();
            document.getElementById('outfitPreview').classList.add('drag-over');
        }

        function dragLeave(event) {
            if (!event.currentTarget.contains(event.relatedTarget)) {
                document.getElementById('outfitPreview').classList.remove('drag-over');
            }
        }

        function dropClothes(event) {
            event.preventDefault();
            const outfitPreview = document.getElementById('outfitPreview');
            outfitPreview.classList.remove('drag-over');

            const itemId = parseInt(event.dataTransfer.getData('text/plain'));
            const clothesItem = wardrobeData.find(item => item.id === itemId);

            if (clothesItem && !currentOutfit.some(item => item.id === itemId)) {
                currentOutfit.push(clothesItem);
                displayOutfit();
            }

            document.querySelectorAll('.clothes-item.dragging').forEach(item => {
                item.classList.remove('dragging');
            });
        }

        function displayOutfit() {
            const outfitPreview = document.getElementById('outfitPreview');
            
            if (currentOutfit.length === 0) {
                outfitPreview.innerHTML = `
                    <div class="empty-state">
                        <p>Drag clothes here to create an outfit</p>
                        <p style="font-size: 12px; margin-top: 5px;">Or use the "Random Outfit" or "Smart Outfit" buttons</p>
                    </div>
                `;
                return;
            }

            outfitPreview.innerHTML = currentOutfit.map(item => `
                <div class="outfit-item">
                    <button class="delete-btn" onclick="removeFromOutfit(${item.id})" aria-label="Remove from outfit">×</button>
                    <img src="${item.image}" alt="${item.name}" onerror="handleImageError(this)">
                    <div style="font-size: 12px; margin-top: 4px;">${item.name}</div>
                </div>
            `).join('');
        }

        function removeFromOutfit(id) {
            currentOutfit = currentOutfit.filter(item => item.id !== id);
            displayOutfit();
        }

        function clearOutfit() {
            currentOutfit = [];
            displayOutfit();
        }

        function toggleNotes() {
            const notesContent = document.getElementById('notesContent');
            const notesToggle = document.getElementById('notesToggle');
            
            if (notesContent.classList.contains('expanded')) {
                notesContent.classList.remove('expanded');
                notesToggle.textContent = '▼';
                notesContent.setAttribute('aria-expanded', 'false');
            } else {
                notesContent.classList.add('expanded');
                notesToggle.textContent = '▲';
                notesContent.setAttribute('aria-expanded', 'true');
            }
        }

        function saveNotes() {
            const notes = document.getElementById('notesTextarea').value;
            localStorage.setItem(STORAGE_KEYS.notes, notes);
        }

        function loadNotes() {
            const savedNotes = localStorage.getItem(STORAGE_KEYS.notes);
            if (savedNotes) {
                document.getElementById('notesTextarea').value = savedNotes;
            }
        }

        
        function handleKeyPress(event, callback) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                callback();
            }
        }

        function makeClothesAccessible() {
            const clothesItems = document.querySelectorAll('.clothes-item');
            clothesItems.forEach(item => {
                item.setAttribute('role', 'button');
                item.setAttribute('aria-label', `${item.querySelector('.clothes-name').textContent} - ${item.querySelector('.clothes-category').textContent}`);
                
                item.addEventListener('click', function() {
                    const itemId = parseInt(this.getAttribute('data-id'));
                    const clothesItem = wardrobeData.find(item => item.id === itemId);
                    if (clothesItem && !currentOutfit.some(item => item.id === itemId)) {
                        currentOutfit.push(clothesItem);
                        displayOutfit();
                    }
                });
                
                item.addEventListener('keydown', function(event) {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        this.click();
                    } else if (event.key === 'Delete' || event.key === 'Backspace') {
                        const itemId = parseInt(this.getAttribute('data-id'));
                        deleteClothes(itemId);
                        event.preventDefault();
                    }
                });
            });
        }

        document.addEventListener('keydown', function(event) {
            const focusedElement = document.activeElement;
            
            if (focusedElement.classList.contains('clothes-item')) {
                let nextElement = null;
                
                switch(event.key) {
                    case 'ArrowRight':
                        nextElement = focusedElement.nextElementSibling;
                        break;
                    case 'ArrowLeft':
                        nextElement = focusedElement.previousElementSibling;
                        break;
                    case 'ArrowDown':
                        const currentIndex = Array.from(focusedElement.parentNode.children).indexOf(focusedElement);
                        const itemsPerRow = window.innerWidth > 768 ? 4 : 2;
                        const nextRowIndex = currentIndex + itemsPerRow;
                        if (nextRowIndex < focusedElement.parentNode.children.length) {
                            nextElement = focusedElement.parentNode.children[nextRowIndex];
                        }
                        break;
                    case 'ArrowUp':
                        const currentIdx = Array.from(focusedElement.parentNode.children).indexOf(focusedElement);
                        const itemsPer = window.innerWidth > 768 ? 4 : 2;
                        const prevRowIndex = currentIdx - itemsPer;
                        if (prevRowIndex >= 0) {
                            nextElement = focusedElement.parentNode.children[prevRowIndex];
                        }
                        break;
                }
                
                if (nextElement) {
                    nextElement.focus();
                    event.preventDefault();
                }
            }
        });

        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape') {
                const openModal = document.querySelector('.modal.show');
                if (openModal) {
                    openModal.classList.remove('show');
                }
            }
        });

        document.addEventListener('click', function(event) {
            if (event.target.classList.contains('modal')) {
                event.target.classList.remove('show');
            }
        });

        console.log('Wardrobe fully loaded!');