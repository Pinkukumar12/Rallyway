// ==========================================
// ⚙️ APP CONFIGURATION (पासवर्ड सेटिंग्स)
// ==========================================
const ENABLE_PASSWORD = true;      // इसे false करने पर पासवर्ड नहीं मांगेगा
const APP_PASSWORD = "1234";       // यहाँ अपना पासवर्ड लिखें

const JSON_URL = 'https://raw.githubusercontent.com/Pinkukumar12/Pmtuber/main/Video.json';

// Variables
let allVideos = [];
let filteredVideos = [];
let currentSubject = 'All';
let currentPlayingVideo = null;
let currentPage = 1;
const itemsPerPage = 20;

let hls = null;
let autoPlayTimer = null;
let selectedVideoToPlay = null;

const HISTORY_KEY = 'eduHistory';
const FAV_KEY = 'eduFavs';
const NOTES_KEY = 'eduNotes';

// ==========================================
// 1. AUTHENTICATION LOGIC (लॉगिन)
// ==========================================
window.onload = () => {
    initTheme();
    if (ENABLE_PASSWORD) {
        document.getElementById('login-screen').style.display = 'flex';
        document.getElementById('main-app').style.display = 'none';
    } else {
        startApp(); // Direct Start
    }
};

function verifyPassword() {
    const input = document.getElementById('pwd-input').value;
    const errorMsg = document.getElementById('pwd-error');
    if (input === APP_PASSWORD) {
        startApp();
    } else {
        errorMsg.style.display = 'block';
    }
}

function startApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-app').style.display = 'flex';
    fetchData(); // Fetch JSON data after login
}

// Listen for "Enter" key on password field
document.getElementById('pwd-input')?.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') verifyPassword();
});


// ==========================================
// 2. DATA FETCHING
// ==========================================
async function fetchData() {
    try {
        const response = await fetch(JSON_URL);
        const data = await response.json();
        
        Object.keys(data.subjects).forEach(subject => {
            data.subjects[subject].forEach(vid => {
                allVideos.push({
                    ...vid,
                    subject: subject,
                    uid: `${subject.replace(/\s+/g, '_')}_${vid.id}`
                });
            });
        });

        document.getElementById('total-count').innerText = allVideos.length;
        setupTabs(Object.keys(data.subjects));
        applyFilters();
        updateOverallProgress();

    } catch (e) {
        console.error("Data Load Error:", e);
        document.getElementById('video-grid').innerHTML = '<p style="color:red; text-align:center; grid-column:1/-1;">Failed to load data. Please check internet or JSON link.</p>';
    }
}

// ==========================================
// 3. UI, TABS & FILTERS
// ==========================================
function setupTabs(subjects) {
    const container = document.getElementById('tabs-container');
    container.innerHTML = `<button class="tab-btn active" onclick="setSubject('All', this)">All</button>
                           <button class="tab-btn" onclick="setSubject('Favs', this)"><i class="fas fa-heart"></i> My Favourites</button>`;
    subjects.forEach(sub => {
        container.innerHTML += `<button class="tab-btn" onclick="setSubject('${sub}', this)">${sub}</button>`;
    });
}

function setSubject(sub, btn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentSubject = sub;
    currentPage = 1;
    applyFilters();
}

document.getElementById('search-input').addEventListener('input', () => {
    currentPage = 1;
    applyFilters();
});

function applyFilters() {
    const query = document.getElementById('search-input').value.toLowerCase();
    const sort = document.getElementById('sort-select').value;
    const favs = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');

    filteredVideos = allVideos.filter(vid => {
        const matchSub = currentSubject === 'All' ? true : (currentSubject === 'Favs' ? favs.includes(vid.uid) : vid.subject === currentSubject);
        const matchSearch = vid.title.toLowerCase().includes(query);
        return matchSub && matchSearch;
    });

    if (sort === 'newest') filteredVideos.reverse();

    document.getElementById('video-grid').innerHTML = ''; 
    renderGrid();
}

// ==========================================
// 4. RENDERING & PAGINATION
// ==========================================
function renderGrid() {
    const grid = document.getElementById('video-grid');
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const paginated = filteredVideos.slice(start, end);

    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}');
    const favs = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');

    paginated.forEach(vid => {
        const isYt = vid.url.includes('youtube') || vid.url.includes('youtu.be');
        const isFav = favs.includes(vid.uid);
        const vidHistory = history[vid.uid] || { time: 0, duration: 1, watched: false };
        const percent = Math.min(100, (vidHistory.time / vidHistory.duration) * 100);
        
        let badgeHTML = '';
        if(vidHistory.watched) badgeHTML = `<span class="badge">✅ Watched</span>`;
        else if(percent > 0) badgeHTML = `<span class="badge" style="background:var(--primary)">▶ ${Math.floor(percent)}%</span>`;

        grid.innerHTML += `
            <div class="card">
                ${badgeHTML}
                <i class="fas fa-heart fav-btn ${isFav ? 'active' : ''}" onclick="toggleFav('${vid.uid}', event)"></i>
                <div class="card-icon"><i class="${isYt ? 'fab fa-youtube' : 'fas fa-play-circle'}" style="${isYt ? 'color:red;' : ''}"></i></div>
                <h3 class="card-title">${vid.title}</h3>
                <div class="card-meta"><span>${vid.subject}</span></div>
                <div class="progress-tiny"><div class="progress-tiny-fill" style="width:${percent}%"></div></div>
                <button class="play-btn ${isYt ? 'yt' : ''}" onclick="initPlay('${vid.uid}')">
                    <i class="fas fa-play"></i> Watch Now
                </button>
            </div>
        `;
    });

    document.getElementById('load-more-btn').style.display = end < filteredVideos.length ? 'inline-block' : 'none';
}

function loadMore() { currentPage++; renderGrid(); }

// ==========================================
// 5. LOCAL STORAGE (FAVS & PROGRESS)
// ==========================================
function toggleFav(uid, e) {
    e.stopPropagation();
    let favs = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    if (favs.includes(uid)) favs = favs.filter(id => id !== uid);
    else favs.push(uid);
    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
    applyFilters(); 
}

function saveProgress(uid, time, duration) {
    let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}');
    let watched = history[uid]?.watched || (time / duration > 0.9); 
    history[uid] = { time, duration, watched };
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    updateOverallProgress();
}

function markAsWatched() {
    if(!currentPlayingVideo) return;
    let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}');
    history[currentPlayingVideo.uid] = { ...history[currentPlayingVideo.uid], watched: true };
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    updateOverallProgress();
    alert("Class marked as completed! ✅");
}

function updateOverallProgress() {
    let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}');
    let completedCount = Object.values(history).filter(h => h.watched).length;
    document.getElementById('watched-count').innerText = completedCount;
    if(allVideos.length > 0) {
        let perc = (completedCount / allVideos.length) * 100;
        document.getElementById('main-progress').style.width = `${perc}%`;
    }
}

// ==========================================
// 6. VIDEO PLAYER LOGIC
// ==========================================
function initPlay(uid) {
    selectedVideoToPlay = allVideos.find(v => v.uid === uid);
    if(selectedVideoToPlay.url.includes('youtube')) {
        confirmPlay(false); 
    } else {
        document.getElementById('choice-dialog').style.display = 'block';
    }
}

function confirmPlay(isSmart) {
    document.getElementById('choice-dialog').style.display = 'none';
    document.getElementById('videoModal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
    currentPlayingVideo = selectedVideoToPlay;
    document.getElementById('modal-title').innerText = currentPlayingVideo.title;
    
    loadTimestamps();
    renderRelated();

    const isYt = currentPlayingVideo.url.includes('youtube') || currentPlayingVideo.url.includes('youtu.be');
    const vPlayer = document.getElementById('hls-player');
    const ytPlayer = document.getElementById('yt-player');
    const customCtrl = document.getElementById('custom-controls');

    vPlayer.style.display = 'none';
    ytPlayer.style.display = 'none';
    customCtrl.style.display = 'none';
    document.getElementById('autoplay-overlay').style.display = 'none';

    let resumeTime = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}')[currentPlayingVideo.uid]?.time || 0;

    if (isYt) {
        ytPlayer.style.display = 'block';
        let vidId = currentPlayingVideo.url.split('v=')[1] || currentPlayingVideo.url.split('youtu.be/')[1];
        if(vidId && vidId.includes('&')) vidId = vidId.split('&')[0];
        ytPlayer.src = `https://www.youtube.com/embed/${vidId}?autoplay=1&start=${Math.floor(resumeTime)}`;
    } else {
        vPlayer.style.display = 'block';
        if(isSmart) {
            customCtrl.style.display = 'flex';
            vPlayer.removeAttribute('controls');
            initSmartPlayer(currentPlayingVideo.url, resumeTime);
        } else {
            vPlayer.setAttribute('controls', 'controls');
            vPlayer.src = currentPlayingVideo.url;
            vPlayer.currentTime = resumeTime;
            vPlayer.play();
            vPlayer.ontimeupdate = () => saveProgress(currentPlayingVideo.uid, vPlayer.currentTime, vPlayer.duration);
        }
    }
}

// === SMART HLS CONTROLS ===
const vid = document.getElementById('hls-player');
        
function initSmartPlayer(url, resumeTime) {
    if (hls) hls.destroy();
    if (Hls.isSupported()) {
        hls = new Hls();
        hls.loadSource(url);
        hls.attachMedia(vid);
        hls.on(Hls.Events.MANIFEST_PARSED, function (e, data) {
            vid.currentTime = resumeTime;
            vid.play();
            document.getElementById('play-icon').className = 'fas fa-pause';
            const qSelect = document.getElementById('quality-selector');
            qSelect.innerHTML = '<option value="-1">Auto</option>';
            data.levels.forEach((level, i) => {
                qSelect.innerHTML += `<option value="${i}">${level.height}p</option>`;
            });
        });
    } else if (vid.canPlayType('application/vnd.apple.mpegurl')) {
        vid.src = url; vid.currentTime = resumeTime; vid.play();
    }
    vid.ontimeupdate = () => {
        const perc = (vid.currentTime / vid.duration) * 100;
        document.getElementById('time-fill').style.width = `${perc}%`;
        document.getElementById('current-time').innerText = formatTime(vid.currentTime);
        document.getElementById('duration-time').innerText = formatTime(vid.duration);
        saveProgress(currentPlayingVideo.uid, vid.currentTime, vid.duration);
    };
    vid.onended = triggerAutoPlayNext;
}

function togglePlay() {
    if(vid.paused) { vid.play(); document.getElementById('play-icon').className = 'fas fa-pause'; }
    else { vid.pause(); document.getElementById('play-icon').className = 'fas fa-play'; }
}
function skipTime(sec) { vid.currentTime += sec; }
function seekVideo(e) {
    const rect = document.getElementById('time-bar').getBoundingClientRect();
    vid.currentTime = ((e.clientX - rect.left) / rect.width) * vid.duration;
}
function changeQuality(val) { if(hls) hls.currentLevel = parseInt(val); }
function toggleSettings() { 
    const m = document.getElementById('settings-menu'); m.style.display = m.style.display === 'flex' ? 'none' : 'flex';
}
function togglePiP() {
    if (document.pictureInPictureElement) document.exitPictureInPicture();
    else if (document.pictureInPictureEnabled) vid.requestPictureInPicture();
}
function toggleTheater() { document.getElementById('player-container').classList.toggle('theater'); }
function toggleFullScreen() {
    const wrap = document.getElementById('video-wrapper');
    if (!document.fullscreenElement) wrap.requestFullscreen().catch(e => console.log(e)); else document.exitFullscreen();
}
function formatTime(sec) {
    if(isNaN(sec)) return "00:00";
    let m = Math.floor(sec / 60); let s = Math.floor(sec % 60);
    return (m<10?'0':'')+m + ":" + (s<10?'0':'')+s;
}

// Double Tap Mobile
let lastTap = 0;
document.getElementById('dt-left')?.addEventListener('touchstart', (e) => { e.preventDefault(); handleDT(-10, 'dt-left'); });
document.getElementById('dt-right')?.addEventListener('touchstart', (e) => { e.preventDefault(); handleDT(10, 'dt-right'); });
function handleDT(skip, id) {
    const now = new Date().getTime();
    if (now - lastTap < 500 && now - lastTap > 0) {
        skipTime(skip);
        const el = document.getElementById(id);
        el.style.opacity = 1; setTimeout(() => el.style.opacity = 0, 500);
    }
    lastTap = now;
}

// ==========================================
// 7. AUTOPLAY & NOTES
// ==========================================
function triggerAutoPlayNext() {
    const idx = filteredVideos.findIndex(v => v.uid === currentPlayingVideo.uid);
    if (idx !== -1 && idx < filteredVideos.length - 1) {
        const nextVid = filteredVideos[idx + 1];
        document.getElementById('next-title').innerText = nextVid.title;
        document.getElementById('autoplay-overlay').style.display = 'flex';
        let count = 5; document.getElementById('countdown').innerText = count;
        autoPlayTimer = setInterval(() => {
            count--; document.getElementById('countdown').innerText = count;
            if(count <= 0) { clearInterval(autoPlayTimer); initPlay(nextVid.uid); }
        }, 1000);
    }
}
function cancelAutoPlay() { clearInterval(autoPlayTimer); document.getElementById('autoplay-overlay').style.display = 'none'; }
function playNextVideoImmediate() {
    clearInterval(autoPlayTimer);
    initPlay(filteredVideos[filteredVideos.findIndex(v => v.uid === currentPlayingVideo.uid) + 1].uid);
}

function saveTimestamp() {
    if(!currentPlayingVideo || currentPlayingVideo.url.includes('youtube')) return alert('Only in Smart Player!');
    const note = prompt("Enter note for " + formatTime(vid.currentTime));
    if(note) {
        let notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}');
        if(!notes[currentPlayingVideo.uid]) notes[currentPlayingVideo.uid] = [];
        notes[currentPlayingVideo.uid].push({ time: vid.currentTime, note });
        localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
        loadTimestamps();
    }
}
function loadTimestamps() {
    let notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}')[currentPlayingVideo?.uid] || [];
    const cont = document.getElementById('timestamps-list');
    if(notes.length > 0) {
        cont.style.display = 'block';
        document.getElementById('ts-container').innerHTML = notes.map(n => `<span class="ts-item" onclick="vid.currentTime=${n.time}; vid.play()">⏱ ${formatTime(n.time)} - ${n.note}</span><br>`).join('');
    } else { cont.style.display = 'none'; }
}

function renderRelated() {
    const relGrid = document.getElementById('related-grid'); relGrid.innerHTML = '';
    const related = allVideos.filter(v => v.subject === currentPlayingVideo.subject && v.uid !== currentPlayingVideo.uid).slice(0, 4);
    related.forEach(v => {
        relGrid.innerHTML += `<div style="background:#111; border:1px solid #333; padding:10px; border-radius:8px; display:flex; align-items:center; gap:10px; cursor:pointer;" onclick="initPlay('${v.uid}')">
            <i class="fas fa-play-circle" style="color:var(--primary); font-size:1.5rem;"></i><div style="font-size:0.85rem;">${v.title}</div></div>`;
    });
}

// ==========================================
// 8. GLOBAL HELPERS
// ==========================================
function closePlayer() {
    document.getElementById('videoModal').style.display = 'none';
    document.body.style.overflow = 'auto';
    document.getElementById('yt-player').src = '';
    vid.pause(); vid.src = '';
    if (hls) { hls.destroy(); hls = null; }
    cancelAutoPlay(); applyFilters();
}

function toggleView() {
    const grid = document.getElementById('video-grid');
    grid.classList.toggle('list-view');
    document.getElementById('view-icon').className = grid.classList.contains('list-view') ? 'fas fa-th-large' : 'fas fa-list';
}

function toggleTheme() {
    const body = document.body; const icon = document.getElementById('theme-icon');
    if(body.getAttribute('data-theme') === 'dark') {
        body.removeAttribute('data-theme'); localStorage.setItem('theme', 'light'); icon.className = 'fas fa-moon';
    } else {
        body.setAttribute('data-theme', 'dark'); localStorage.setItem('theme', 'dark'); icon.className = 'fas fa-sun';
    }
}
function initTheme() {
    if(localStorage.getItem('theme') === 'dark') {
        document.body.setAttribute('data-theme', 'dark'); document.getElementById('theme-icon').className = 'fas fa-sun';
    }
}
