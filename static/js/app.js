/**
 * BigQuery Release Notes Tracker - Client Script
 */

// Application State
let allUpdates = [];
let activeCategory = 'all';
let searchQuery = '';
let sortOrder = 'newest';

let selectedUpdate = null;
let activeTweetStyle = 'professional';

// DOM Elements
const elements = {
    // Controls
    btnRefresh: document.getElementById('btn-refresh'),
    refreshSpinner: document.getElementById('refresh-spinner'),
    searchInput: document.getElementById('search-input'),
    filterPills: document.querySelectorAll('.filter-pill'),
    sortSelect: document.getElementById('sort-select'),
    
    // Feed States
    feedLoader: document.getElementById('feed-loader'),
    feedEmpty: document.getElementById('feed-empty'),
    feedGrid: document.getElementById('feed-grid'),
    
    // Sidebar Stats
    statTotal: document.getElementById('stat-total'),
    statFeatures: document.getElementById('stat-features'),
    statAnnouncements: document.getElementById('stat-announcements'),
    statIssues: document.getElementById('stat-issues'),
    cacheTimeText: document.getElementById('cache-time-text'),
    
    // Modal Elements
    tweetModal: document.getElementById('tweet-modal'),
    modalCloseBtn: document.getElementById('btn-modal-close'),
    modalCancelBtn: document.getElementById('btn-modal-cancel'),
    modalTweetBtn: document.getElementById('btn-modal-tweet'),
    modalCategory: document.getElementById('modal-update-category'),
    modalDate: document.getElementById('modal-update-date'),
    modalText: document.getElementById('modal-update-text'),
    templateChips: document.querySelectorAll('.template-chip'),
    tweetTextarea: document.getElementById('tweet-textarea'),
    charCounter: document.getElementById('char-counter'),
    progressCircle: document.getElementById('progress-circle'),
    charWarning: document.getElementById('char-warning')
};

// Initialize Application
function init() {
    setupEventListeners();
    fetchFeed(false);
}

// Bind Events
function setupEventListeners() {
    // Refresh button
    elements.btnRefresh.addEventListener('click', () => fetchFeed(true));

    // Live search
    elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderFeed();
    });

    // Category pills filter
    elements.filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            elements.filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeCategory = pill.dataset.category;
            renderFeed();
        });
    });

    // Sort order selection
    elements.sortSelect.addEventListener('change', (e) => {
        sortOrder = e.target.value;
        renderFeed();
    });

    // Tweet Composer Modal Events
    elements.modalCloseBtn.addEventListener('click', closeTweetModal);
    elements.modalCancelBtn.addEventListener('click', closeTweetModal);
    elements.modalTweetBtn.addEventListener('click', postTweet);
    
    // Close modal when clicking overlay background
    elements.tweetModal.addEventListener('click', (e) => {
        if (e.target === elements.tweetModal) {
            closeTweetModal();
        }
    });

    // Style picker in Tweet Composer
    elements.templateChips.forEach(chip => {
        chip.addEventListener('click', () => {
            elements.templateChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            activeTweetStyle = chip.dataset.style;
            generateTweetDraft();
        });
    });

    // Live character counting in editor textarea
    elements.tweetTextarea.addEventListener('input', updateCharCount);
}

// Fetch Release Notes from API
async function fetchFeed(forceRefresh = false) {
    setLoadingState(true);
    
    try {
        const url = `/api/updates${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.status === 'success') {
            allUpdates = data.updates;
            elements.cacheTimeText.textContent = data.cached_at;
            updateStats();
            renderFeed();
        } else {
            throw new Error(data.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showErrorState(error.message);
    } finally {
        setLoadingState(false);
    }
}

// Set visual loader UI
function setLoadingState(isLoading) {
    if (isLoading) {
        elements.feedLoader.classList.remove('hidden');
        elements.feedGrid.classList.add('hidden');
        elements.feedEmpty.classList.add('hidden');
        
        elements.refreshSpinner.classList.add('spinning');
        elements.btnRefresh.disabled = true;
    } else {
        elements.feedLoader.classList.add('hidden');
        elements.refreshSpinner.classList.remove('spinning');
        elements.btnRefresh.disabled = false;
    }
}

// Show error messages in Feed section
function showErrorState(message) {
    elements.feedGrid.classList.add('hidden');
    elements.feedEmpty.classList.remove('hidden');
    
    const titleEl = elements.feedEmpty.querySelector('h3');
    const descEl = elements.feedEmpty.querySelector('p');
    
    titleEl.textContent = "Unable to fetch notes";
    descEl.innerHTML = `${message}<br><br><button class="btn btn-secondary btn-sm" onclick="fetchFeed(true)">Try Again</button>`;
}

// Render dynamic stats on Sidebar panel
function updateStats() {
    const total = allUpdates.length;
    const features = allUpdates.filter(u => u.category.toLowerCase() === 'feature').length;
    const announcements = allUpdates.filter(u => u.category.toLowerCase() === 'announcement').length;
    const issues = allUpdates.filter(u => ['issue', 'deprecation'].includes(u.category.toLowerCase())).length;

    animateCounter(elements.statTotal, total);
    animateCounter(elements.statFeatures, features);
    animateCounter(elements.statAnnouncements, announcements);
    animateCounter(elements.statIssues, issues);
}

// Counter animation
function animateCounter(el, targetVal) {
    const startVal = parseInt(el.textContent, 10) || 0;
    if (startVal === targetVal) return;
    
    const duration = 800; // ms
    const startTime = performance.now();
    
    function update(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Ease out quad
        const easeVal = progress * (2 - progress);
        const currentVal = Math.round(startVal + easeVal * (targetVal - startVal));
        
        el.textContent = currentVal;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    requestAnimationFrame(update);
}

// Filters, sorts, and renders the release cards grid
function renderFeed() {
    // 1. Filter
    let filtered = allUpdates.filter(update => {
        // Category Filter
        if (activeCategory !== 'all' && update.category.toLowerCase() !== activeCategory.toLowerCase()) {
            return false;
        }
        
        // Search Filter
        if (searchQuery) {
            const matchesCategory = update.category.toLowerCase().includes(searchQuery);
            const matchesDate = update.date.toLowerCase().includes(searchQuery);
            const matchesText = update.text.toLowerCase().includes(searchQuery);
            return matchesCategory || matchesDate || matchesText;
        }
        
        return true;
    });

    // 2. Sort
    filtered.sort((a, b) => {
        // Use the Atom entry ISO timestamp for precise sort order
        const timeA = a.updated || '';
        const timeB = b.updated || '';
        
        if (sortOrder === 'newest') {
            return timeB.localeCompare(timeA);
        } else {
            return timeA.localeCompare(timeB);
        }
    });

    // 3. Render Cards
    elements.feedGrid.innerHTML = '';
    
    if (filtered.length === 0) {
        elements.feedGrid.classList.add('hidden');
        elements.feedEmpty.classList.remove('hidden');
        
        const titleEl = elements.feedEmpty.querySelector('h3');
        const descEl = elements.feedEmpty.querySelector('p');
        titleEl.textContent = "No updates found";
        descEl.textContent = "Try adjusting your search keywords or filter badges.";
        return;
    }

    elements.feedEmpty.classList.add('hidden');
    elements.feedGrid.classList.remove('hidden');

    filtered.forEach((update, idx) => {
        const card = createCardElement(update, idx);
        elements.feedGrid.appendChild(card);
    });
}

// Returns a single visual card element
function createCardElement(update, index) {
    const card = document.createElement('article');
    card.className = 'update-card';
    
    // Staggered loading visual effect
    card.style.animationDelay = `${Math.min(index * 0.04, 0.6)}s`;

    const badgeClass = `badge-${update.category.toLowerCase()}`;
    const cleanBadgeClass = document.createElement('div').classList.contains(badgeClass) ? badgeClass : 'badge-default';

    card.innerHTML = `
        <header class="card-header">
            <span class="badge ${badgeClass}">${update.category}</span>
            <time class="card-date" datetime="${update.updated}">${update.date}</time>
        </header>
        <h3 class="card-title">${update.date} Update</h3>
        <div class="card-content">
            ${update.html}
        </div>
        <div class="card-actions">
            <button class="btn btn-secondary btn-share" data-id="${update.id}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" class="icon">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Share Update</span>
            </button>
        </div>
    `;

    // Hook click action to Share Button
    const shareBtn = card.querySelector('.btn-share');
    shareBtn.addEventListener('click', () => openTweetModal(update.id));

    return card;
}

// Open tweet builder overlay modal
function openTweetModal(updateId) {
    selectedUpdate = allUpdates.find(u => u.id === updateId);
    if (!selectedUpdate) return;

    // Load static values
    elements.modalCategory.textContent = selectedUpdate.category;
    elements.modalCategory.className = `snippet-tag badge-${selectedUpdate.category.toLowerCase()}`;
    elements.modalDate.textContent = selectedUpdate.date;
    elements.modalText.textContent = selectedUpdate.text;

    // Reset layout details
    activeTweetStyle = 'professional';
    elements.templateChips.forEach(c => {
        c.classList.toggle('active', c.dataset.style === 'professional');
    });

    generateTweetDraft();
    
    // Display Modal
    elements.tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scrolling
}

// Close tweet builder modal
function closeTweetModal() {
    elements.tweetModal.classList.add('hidden');
    document.body.style.overflow = ''; // Unlock background scrolling
    selectedUpdate = null;
}

// Generates suggested tweet text based on selected template style
function generateTweetDraft() {
    if (!selectedUpdate) return;

    const date = selectedUpdate.date;
    const category = selectedUpdate.category;
    const text = selectedUpdate.text;
    const docUrl = "https://docs.cloud.google.com/bigquery/docs/release-notes";

    let templateText = '';
    
    // Calculate space budget for text preview to guarantee fitting in 280 characters
    // Twitter URL (t.co) is always counted as exactly 23 characters.
    const urlPlaceholderLen = 23; 
    
    if (activeTweetStyle === 'professional') {
        // Form: "📢 BigQuery [Category] ([Date]): [Text] ... #BigQuery #GoogleCloud [URL]"
        const prefix = `📢 BigQuery ${category} (${date}): "`;
        const suffix = `..." #BigQuery #GoogleCloud \n${docUrl}`;
        
        // Space available for truncated plain text:
        // 280 limit - prefix - suffix (substituting URL len)
        const budget = 280 - prefix.length - (suffix.length - docUrl.length + urlPlaceholderLen);
        const truncatedText = truncateToBudget(text, budget);
        
        templateText = `${prefix}${truncatedText}${suffix}`;
        
    } else if (activeTweetStyle === 'buzz') {
        // Form: "🚀 New BigQuery Update! [Text]... Check the docs: [URL] #BigQuery #CloudData"
        const prefix = `🚀 New BigQuery Update!\n\n"`;
        const suffix = `..."\n\nDocs: ${docUrl} #BigQuery #CloudData`;
        
        const budget = 280 - prefix.length - (suffix.length - docUrl.length + urlPlaceholderLen);
        const truncatedText = truncateToBudget(text, budget);
        
        templateText = `${prefix}${truncatedText}${suffix}`;
        
    } else if (activeTweetStyle === 'short') {
        // Form: "BigQuery Update ([Date]) - [Category]: [Text] #BigQuery [URL]"
        const prefix = `BigQuery (${date}) [${category}]: `;
        const suffix = ` #BigQuery ${docUrl}`;
        
        const budget = 280 - prefix.length - (suffix.length - docUrl.length + urlPlaceholderLen);
        const truncatedText = truncateToBudget(text, budget);
        
        templateText = `${prefix}${truncatedText}${suffix}`;
    }

    elements.tweetTextarea.value = templateText;
    updateCharCount();
}

// Truncates strings cleanly to fit inside char budgets
function truncateToBudget(str, budget) {
    if (str.length <= budget) return str;
    // Backtrack to find last space character so we don't truncate words
    let sliceIdx = budget;
    const truncated = str.slice(0, sliceIdx);
    const lastSpace = truncated.lastIndexOf(' ');
    
    if (lastSpace > sliceIdx * 0.75) {
        sliceIdx = lastSpace;
    }
    return str.slice(0, sliceIdx).trim();
}

// Compute characters counts, supporting URL length mapping rules
function updateCharCount() {
    const rawText = elements.tweetTextarea.value;
    
    // Twitter counts ALL URLs (http/https) as exactly 23 characters.
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = rawText.match(urlRegex) || [];
    
    let textLengthWithoutUrls = rawText;
    urls.forEach(url => {
        textLengthWithoutUrls = textLengthWithoutUrls.replace(url, '');
    });
    
    // Total count = length of text without urls + 23 for each url
    const charCount = textLengthWithoutUrls.length + (urls.length * 23);
    
    // Update labels
    elements.charCounter.textContent = `${charCount} / 280`;
    
    // Progress Ring circle calculations
    const radius = 10;
    const perimeter = 2 * Math.PI * radius; // ~62.83
    elements.progressCircle.style.strokeDasharray = perimeter;
    
    const percentage = Math.min(charCount / 280, 1);
    const offset = perimeter - (percentage * perimeter);
    elements.progressCircle.style.strokeDashoffset = offset;

    // Apply color highlights based on limit margins
    if (charCount > 280) {
        elements.charCounter.className = "char-count invalid";
        elements.progressCircle.style.stroke = "var(--color-issue)";
        elements.charWarning.classList.remove('hidden');
        elements.modalTweetBtn.disabled = true;
    } else if (charCount >= 260) {
        elements.charCounter.className = "char-count warning";
        elements.progressCircle.style.stroke = "var(--color-announcement)";
        elements.charWarning.classList.add('hidden');
        elements.modalTweetBtn.disabled = false;
    } else {
        elements.charCounter.className = "char-count";
        elements.progressCircle.style.stroke = "var(--primary)";
        elements.charWarning.classList.add('hidden');
        elements.modalTweetBtn.disabled = false;
    }
}

// Redirects using Twitter intent window
function postTweet() {
    const tweetText = elements.tweetTextarea.value.trim();
    if (!tweetText) return;
    
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    // Open Twitter intent window
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
    
    // Close overlay
    closeTweetModal();
}

// Run Initializer on window DOM loaded
document.addEventListener('DOMContentLoaded', init);
