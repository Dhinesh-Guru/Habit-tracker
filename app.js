// HabitFlow Firebase-Connected App Logic
import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Helper: Format Date as YYYY-MM-DD
function formatDate(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

// Helper: Check if date is in the future
function isFutureDate(date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const check = new Date(date);
    check.setHours(0, 0, 0, 0);
    return check > today;
}

// Generate Date range helper (past N days)
function getPastDaysList(count) {
    const list = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        list.push(d);
    }
    return list;
}

// Calculate streaks dynamically
function calculateStreak(completedDates) {
    if (!completedDates || completedDates.length === 0) return 0;
    
    const datesSet = new Set(completedDates);
    const today = new Date();
    const todayStr = formatDate(today);
    
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const yesterdayStr = formatDate(yesterday);
    
    let startFrom = null;
    if (datesSet.has(todayStr)) {
        startFrom = today;
    } else if (datesSet.has(yesterdayStr)) {
        startFrom = yesterday;
    } else {
        return 0;
    }
    
    let streak = 0;
    let checkDate = new Date(startFrom);
    
    let iterations = 0;
    while (iterations < 1000) {
        const checkStr = formatDate(checkDate);
        if (datesSet.has(checkStr)) {
            streak++;
            checkDate.setDate(checkDate.getDate() - 1);
            iterations++;
        } else {
            break;
        }
    }
    
    return streak;
}

// Toast Notifications System
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// Password Validator: Min length 8, at least 1 number or special character
function validatePassword(password) {
    if (password.length < 8) return false;
    const hasNumOrSpec = /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password);
    return hasNumOrSpec;
}

// Initial seed data generator
function getSeedHabits() {
    const habits = [
        {
            id: 'habit-1',
            name: 'Walking',
            emoji: '🚶',
            color: '#4CAF50',
            frequency: 'Everyday',
            completedDates: []
        },
        {
            id: 'habit-2',
            name: 'Coding',
            emoji: '💻',
            color: '#FF9800',
            frequency: 'Everyday',
            completedDates: []
        },
        {
            id: 'habit-3',
            name: 'Running',
            emoji: '🏃',
            color: '#9C27B0',
            frequency: 'Everyday',
            completedDates: []
        }
    ];

    const pastDays = getPastDaysList(45);
    
    // Walking (Streak: 13 days)
    pastDays.forEach((day, index) => {
        const dayStr = formatDate(day);
        const daysAgo = 44 - index;
        if (daysAgo < 13) {
            habits[0].completedDates.push(dayStr);
        } else if (daysAgo === 13) {
            // Missed
        } else {
            if (Math.random() < 0.8) {
                habits[0].completedDates.push(dayStr);
            }
        }
    });

    // Coding (Streak: 20 days)
    pastDays.forEach((day, index) => {
        const dayStr = formatDate(day);
        const daysAgo = 44 - index;
        if (daysAgo < 20) {
            habits[1].completedDates.push(dayStr);
        } else if (daysAgo === 20) {
            // Missed
        } else {
            if (Math.random() < 0.75) {
                habits[1].completedDates.push(dayStr);
            }
        }
    });

    // Running (Streak: 6 days)
    pastDays.forEach((day, index) => {
        const dayStr = formatDate(day);
        const daysAgo = 44 - index;
        if (daysAgo < 6) {
            habits[2].completedDates.push(dayStr);
        } else if (daysAgo === 6) {
            // Missed
        } else {
            if (Math.random() < 0.5) {
                habits[2].completedDates.push(dayStr);
            }
        }
    });

    return habits;
}

// Quotes Database
const QUOTES = [
    "Small habits create extraordinary results.",
    "Discipline today, freedom tomorrow.",
    "Show up, even when you don't feel like it.",
    "Consistency beats intensity.",
    "Your habits shape your future.",
    "Progress comes from repetition, not perfection.",
    "One good habit can change your life.",
    "Success is built one habit at a time.",
    "Keep the promise you made to yourself.",
    "Every day is another chance to improve.",
    "Don't break the chain.",
    "Tiny actions, massive transformations.",
    "Motivation fades, habits remain.",
    "Win the morning, win the day.",
    "Be consistent, not perfect.",
    "The hardest step is starting—take it.",
    "Your future self will thank you.",
    "Daily effort compounds into greatness.",
    "Stay committed longer than your excuses.",
    "Repeat what makes you stronger."
];

// App State
let currentUser = null;
let habits = [];
let activeTab = 'today';
let editingHabitId = null;
let darkMode = false;
let authMode = 'login'; // 'login' or 'signup'
let sessionQuote = '';

function setSessionQuote() {
    const idx = Math.floor(Math.random() * QUOTES.length);
    sessionQuote = QUOTES[idx];
}

// Check configuration and initialize Firebase SDK
let app, auth, db;
let unsubUser = null;
let unsubHabits = null;

if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY") {
    try {
        app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);
    } catch (e) {
        console.error("Firebase SDK init failed:", e);
    }
} else {
    // Show setup instructions panel if keys are empty
    document.getElementById('firebase-guide-overlay').style.display = 'flex';
}

// Convert user login username input to mock email format
function getEmailFromUsername(username) {
    return `${username.trim().toLowerCase()}@habitflow.com`;
}

// User Registries via Firebase Auth
async function registerUser(username, password) {
    if (!validatePassword(password)) {
        showToast("Password criteria not met!", "error");
        return false;
    }

    const email = getEmailFromUsername(username);
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const uid = userCredential.user.uid;

        // Create profile document
        await setDoc(doc(db, "users", uid), {
            username: username.trim(),
            darkMode: false
        });

        // Initialize with empty habits
        await setDoc(doc(db, "users", uid, "data", "habitsList"), {
            list: []
        });

        showToast("Account created successfully!", "success");
    } catch (error) {
        console.error("Firebase registration failed:", error);
        if (error.code === 'auth/email-already-in-use') {
            showToast("Username already exists!", "error");
        } else {
            showToast("Failed to create account. Try again.", "error");
        }
    }
}

async function loginUser(username, password) {
    const email = getEmailFromUsername(username);
    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        // Intercept first-time login of the demo user to register and seed it automatically
        if (username.trim().toLowerCase() === 'demo' && password === 'demo123!' && (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential')) {
            try {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                const uid = userCredential.user.uid;

                await setDoc(doc(db, "users", uid), {
                    username: "demo",
                    darkMode: false
                });

                const seedHabits = getSeedHabits();
                await setDoc(doc(db, "users", uid, "data", "habitsList"), {
                    list: seedHabits
                });

                showToast("Demo profile initialized automatically!", "success");
                return;
            } catch (createErr) {
                console.error("Auto demo account seeding failed:", createErr);
            }
        }
        console.error("Firebase login failed:", error);
        showToast("Invalid username or password!", "error");
    }
}

async function logoutUser() {
    try {
        if (unsubUser) { unsubUser(); unsubUser = null; }
        if (unsubHabits) { unsubHabits(); unsubHabits = null; }
        await signOut(auth);
        showToast("Logged out successfully.", "info");
    } catch (error) {
        console.error("Firebase logout failed:", error);
        showToast("Failed to log out.", "error");
    }
}

// Setup real-time listeners for data persistence
function startSyncingData(firebaseUser) {
    const uid = firebaseUser.uid;
    const userRef = doc(db, "users", uid);
    const habitsRef = doc(db, "users", uid, "data", "habitsList");

    if (unsubUser) unsubUser();
    if (unsubHabits) unsubHabits();

    // Listen to user details (profile attributes, themes)
    unsubUser = onSnapshot(userRef, (snap) => {
        if (snap.exists()) {
            const data = snap.data();
            currentUser = {
                uid: uid,
                username: data.username || firebaseUser.email.split('@')[0]
            };

            // Read user-scoped dark mode preference
            darkMode = data.darkMode === true;
            document.body.classList.toggle('dark-mode', darkMode);
            updateThemeIcons();

            document.getElementById('dashboard-greeting').innerHTML = `Hello, <span class="username-accent">${currentUser.username}</span>!`;
        }
    });

    // Listen to habits list changes
    unsubHabits = onSnapshot(habitsRef, (snap) => {
        if (snap.exists()) {
            habits = snap.data().list || [];
        } else {
            habits = [];
        }
        renderDashboardView();
        if (pageCalendar.classList.contains('active')) {
            renderCalendarView();
        }
    });
}

// Push local habit array state updates to Firestore
async function saveUserHabits() {
    if (!auth || !auth.currentUser) return;
    const habitsRef = doc(db, "users", auth.currentUser.uid, "data", "habitsList");
    try {
        await setDoc(habitsRef, { list: habits });
    } catch (e) {
        console.error("Cloud database save failed:", e);
        showToast("Failed to save changes to cloud database.", "error");
    }
}

// Dark Mode Theme Toggles
function initTheme() {
    if (!auth || !auth.currentUser) {
        // Force authentication view to remain in dark mode
        darkMode = true;
        document.body.classList.add('dark-mode');
        updateThemeIcons();
        return;
    }
}

async function toggleTheme() {
    if (!auth || !auth.currentUser) return;
    
    darkMode = !darkMode;
    const userRef = doc(db, "users", auth.currentUser.uid);
    try {
        await setDoc(userRef, { darkMode: darkMode }, { merge: true });
        showToast(`${darkMode ? 'Dark' : 'Light'} Mode enabled`, "info");
    } catch (e) {
        console.error("Failed to save theme in cloud:", e);
    }
}

function updateThemeIcons() {
    document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
        const sunIcon = btn.querySelector('.icon-sun');
        const moonIcon = btn.querySelector('.icon-moon');
        if (darkMode) {
            sunIcon.style.display = 'none';
            moonIcon.style.display = 'block';
        } else {
            sunIcon.style.display = 'block';
            moonIcon.style.display = 'none';
        }
    });
}

// Router Event Listeners
const pageDashboard = document.getElementById('page-dashboard');
const pageCalendar = document.getElementById('page-calendar');
const btnGoCalendar = document.getElementById('btn-go-calendar');
const btnBackDashboard = document.getElementById('btn-back-dashboard');

btnGoCalendar.addEventListener('click', () => {
    pageDashboard.classList.remove('active');
    pageCalendar.classList.add('active');
    renderCalendarView();
});

btnBackDashboard.addEventListener('click', () => {
    pageCalendar.classList.remove('active');
    pageDashboard.classList.add('active');
    renderDashboardView();
});

// Setup click events for the twin theme toggles and logout buttons
document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.addEventListener('click', toggleTheme);
});

document.querySelectorAll('.btn-logout').forEach(btn => {
    btn.addEventListener('click', logoutUser);
});

// Tab Switcher on Insights Page
const tabs = document.querySelectorAll('.tab-item');
tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.dataset.tab;
        renderCalendarView();
    });
});

// Auth form submission handler
const authForm = document.getElementById('auth-form');
const authSwitchLink = document.getElementById('auth-switch-link');
const authTitle = document.getElementById('auth-title');
const btnAuthSubmit = document.getElementById('btn-auth-submit');
const passwordHintText = document.getElementById('password-hint-text');

authSwitchLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (authMode === 'login') {
        authMode = 'signup';
        authTitle.textContent = 'Sign Up';
        btnAuthSubmit.textContent = 'Register & Login';
        authSwitchLink.textContent = 'Already have an account? Log In';
        passwordHintText.style.display = 'block';
    } else {
        authMode = 'login';
        authTitle.textContent = 'Log In';
        btnAuthSubmit.textContent = 'Log In';
        authSwitchLink.textContent = "Don't have an account? Sign Up";
        passwordHintText.style.display = 'none';
    }
});

authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('auth-username').value.trim();
    const password = document.getElementById('auth-password').value;

    if (!username || !password) {
        showToast("Please fill in all fields", "error");
        return;
    }

    if (authMode === 'login') {
        loginUser(username, password);
    } else {
        registerUser(username, password);
    }
});

// Render Page 1: Dashboard View
function renderDashboardView() {
    if (!currentUser) return;
    
    // Render Date
    const today = new Date();
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    document.getElementById('dashboard-date').textContent = today.toLocaleDateString('en-US', options);

    const habitsList = document.getElementById('dashboard-habits-list');
    habitsList.innerHTML = '';

    let completedTodayCount = 0;
    const todayStr = formatDate(today);

    habits.forEach(habit => {
        const isCompletedToday = habit.completedDates.includes(todayStr);
        if (isCompletedToday) completedTodayCount++;

        const currentStreak = calculateStreak(habit.completedDates);
        
        const card = document.createElement('div');
        card.className = 'habit-card';
        card.style.setProperty('--habit-theme-color', habit.color);
        card.style.setProperty('--habit-theme-bg', `${habit.color}15`);
        card.style.setProperty('--habit-theme-shadow', `${habit.color}40`);

        card.innerHTML = `
            <div class="habit-icon-wrapper">${habit.emoji}</div>
            <div class="habit-details">
                <h4 class="habit-name">${habit.name}</h4>
                <div class="habit-streak">
                    <span>🔥 ${currentStreak} Days</span>
                </div>
            </div>
            <button class="check-btn ${isCompletedToday ? 'checked' : ''}" aria-label="Toggle Complete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </button>
            <div class="habit-actions-wrapper">
                <button class="habit-action-btn btn-edit" aria-label="Edit Habit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                </button>
                <button class="habit-action-btn btn-delete" aria-label="Delete Habit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                </button>
            </div>
        `;

        // Toggle Event
        card.querySelector('.check-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleCompletion(habit.id, todayStr);
        });

        // Edit Event
        card.querySelector('.btn-edit').addEventListener('click', (e) => {
            e.stopPropagation();
            openEditModal(habit);
        });

        // Delete Event
        card.querySelector('.btn-delete').addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`Are you sure you want to delete "${habit.name}"?`)) {
                deleteHabit(habit.id);
            }
        });

        card.querySelector('.habit-details').addEventListener('click', () => {
            toggleCompletion(habit.id, todayStr);
        });

        habitsList.appendChild(card);
    });

    // Update Progress Ring
    const totalHabits = habits.length;
    const progressText = document.getElementById('progress-text');
    const progressPercentage = document.getElementById('progress-percentage');
    const progressCircle = document.querySelector('.progress-ring__circle');

    if (totalHabits === 0) {
        progressText.textContent = 'Add a habit to get started!';
        progressPercentage.textContent = '0%';
        progressCircle.style.strokeDashoffset = 213.628;
    } else {
        const pct = Math.round((completedTodayCount / totalHabits) * 100);
        progressText.textContent = `${completedTodayCount} of ${totalHabits} completed today`;
        progressPercentage.textContent = `${pct}%`;
        
        const radius = 34;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (pct / 100) * circumference;
        progressCircle.style.strokeDashoffset = offset;
    }
}

// Toggle completion for a specific habit and date
function toggleCompletion(habitId, dateStr) {
    if (!currentUser) return;
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return;

    const idx = habit.completedDates.indexOf(dateStr);
    const wasCompleted = idx > -1;

    if (wasCompleted) {
        habit.completedDates.splice(idx, 1);
    } else {
        habit.completedDates.push(dateStr);
    }
    
    // Save to Firestore
    saveUserHabits();
}

// Add a habit
function addHabit(name, emoji, color) {
    if (!currentUser) return;
    const newHabit = {
        id: 'habit-' + Date.now(),
        name,
        emoji,
        color,
        frequency: 'Everyday',
        completedDates: []
    };
    habits.push(newHabit);
    saveUserHabits();
    showToast(`Habit "${name}" created successfully!`, "success");
}

// Edit habit function
function updateHabit(id, name, emoji, color) {
    if (!currentUser) return;
    const habit = habits.find(h => h.id === id);
    if (!habit) return;

    habit.name = name;
    habit.emoji = emoji;
    habit.color = color;
    
    saveUserHabits();
    showToast(`Habit "${name}" updated successfully!`, "success");
}

// Delete a habit
function deleteHabit(habitId) {
    if (!currentUser) return;
    const habit = habits.find(h => h.id === habitId);
    const name = habit ? habit.name : 'Habit';

    habits = habits.filter(h => h.id !== habitId);
    saveUserHabits();
    showToast(`Habit "${name}" deleted!`, "error");
}

// Render Page 2: Calendar tabs view
function renderCalendarView() {
    const container = document.getElementById('calendar-content');
    container.innerHTML = '';

    if (habits.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-secondary);">
                <p>No habits active. Add some on the dashboard page!</p>
            </div>
        `;
        return;
    }

    if (activeTab === 'today') {
        renderInsightsTodayTab(container);
    } else if (activeTab === 'weekly') {
        renderInsightsWeeklyTab(container);
    } else if (activeTab === 'monthly') {
        renderInsightsMonthlyTab(container);
    } else if (activeTab === 'overall') {
        renderInsightsOverallTab(container);
    }
}

// Calendar Tab 1: Today View
function renderInsightsTodayTab(container) {
    const todayStr = formatDate(new Date());

    habits.forEach(habit => {
        const isCompletedToday = habit.completedDates.includes(todayStr);
        const streak = calculateStreak(habit.completedDates);

        const card = document.createElement('div');
        card.className = 'habit-card';
        card.style.setProperty('--habit-theme-color', habit.color);
        card.style.setProperty('--habit-theme-bg', `${habit.color}15`);
        card.style.setProperty('--habit-theme-shadow', `${habit.color}40`);

        card.innerHTML = `
            <div class="habit-icon-wrapper">${habit.emoji}</div>
            <div class="habit-details">
                <h4 class="habit-name">${habit.name}</h4>
                <div class="habit-streak">
                    <span>🔥 ${streak} Days</span>
                </div>
            </div>
            <button class="check-btn ${isCompletedToday ? 'checked' : ''}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </button>
            <div class="habit-actions-wrapper">
                <button class="habit-action-btn btn-edit" aria-label="Edit Habit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                </button>
                <button class="habit-action-btn btn-delete" aria-label="Delete Habit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    </svg>
                </button>
            </div>
        `;

        card.querySelector('.check-btn').addEventListener('click', () => {
            toggleCompletion(habit.id, todayStr);
        });

        card.querySelector('.btn-edit').addEventListener('click', () => {
            openEditModal(habit);
        });

        card.querySelector('.btn-delete').addEventListener('click', () => {
            if (confirm(`Are you sure you want to delete "${habit.name}"?`)) {
                deleteHabit(habit.id);
            }
        });

        container.appendChild(card);
    });
}

// Calendar Tab 2: Weekly View
function renderInsightsWeeklyTab(container) {
    const today = new Date();
    const currentDay = today.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(today);
    monday.setDate(today.getDate() + distanceToMonday);

    const weekDays = [];
    const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    for (let i = 0; i < 7; i++) {
        const day = new Date(monday);
        day.setDate(monday.getDate() + i);
        weekDays.push(day);
    }

    habits.forEach(habit => {
        const streak = calculateStreak(habit.completedDates);
        
        const card = document.createElement('div');
        card.className = 'weekly-card';
        card.style.setProperty('--habit-theme-color', habit.color);
        card.style.setProperty('--habit-theme-bg', `${habit.color}15`);
        card.style.setProperty('--habit-theme-shadow', `${habit.color}40`);

        let daysHtml = '';
        weekDays.forEach((day, index) => {
            const dateStr = formatDate(day);
            const isCompleted = habit.completedDates.includes(dateStr);
            const isFuture = isFutureDate(day);
            
            let statusClass = 'unchecked';
            if (isCompleted) statusClass = 'checked';
            if (isFuture) statusClass = 'future';

            daysHtml += `
                <div class="weekly-day-col">
                    <span class="weekly-day-label">${weekdayLabels[index]}</span>
                    <button class="weekly-day-circle ${statusClass}" 
                            data-date="${dateStr}" 
                            ${isFuture ? 'disabled' : ''}
                            aria-label="Toggle ${weekdayLabels[index]}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </button>
                </div>
            `;
        });

        card.innerHTML = `
            <div class="weekly-card-header">
                <div class="weekly-card-info">
                    <div class="habit-icon-wrapper" style="width: 36px; height: 36px; font-size: 1.1rem; margin-right: 10px;">${habit.emoji}</div>
                    <div>
                        <h4 class="habit-name" style="font-size: 0.95rem; margin-bottom: 0;">${habit.name}</h4>
                        <span class="habit-streak" style="font-size: 0.75rem;">🔥 ${streak} Days</span>
                    </div>
                </div>
                <span class="weekly-card-schedule">${habit.frequency}</span>
            </div>
            <div class="weekly-days-row">
                ${daysHtml}
            </div>
        `;

        card.querySelectorAll('.weekly-day-circle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const clickedDate = btn.dataset.date;
                toggleCompletion(habit.id, clickedDate);
            });
        });

        container.appendChild(card);
    });
}

// Calendar Tab 3: Monthly View
function renderInsightsMonthlyTab(container) {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    
    const gridLayout = document.createElement('div');
    gridLayout.className = 'monthly-grid-layout';

    habits.forEach(habit => {
        const streak = calculateStreak(habit.completedDates);
        
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const numDays = lastDay.getDate();
        const startDayIndex = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
        
        const card = document.createElement('div');
        card.className = 'monthly-card';
        card.style.setProperty('--habit-theme-color', habit.color);
        card.style.setProperty('--habit-theme-bg', `${habit.color}15`);
        card.style.setProperty('--habit-theme-shadow', `${habit.color}40`);

        card.innerHTML = `
            <div class="weekly-card-header">
                <div class="weekly-card-info">
                    <div class="habit-icon-wrapper" style="width: 36px; height: 36px; font-size: 1.1rem; margin-right: 10px;">${habit.emoji}</div>
                    <div>
                        <h4 class="habit-name" style="font-size: 0.95rem; margin-bottom: 0;">${habit.name}</h4>
                        <span class="habit-streak" style="font-size: 0.75rem;">🔥 ${streak} Days</span>
                    </div>
                </div>
                <span class="weekly-card-schedule">${monthNames[month]}</span>
            </div>
            <div class="monthly-calendar" id="calendar-grid-${habit.id}"></div>
        `;

        const gridElement = card.querySelector(`.monthly-calendar`);

        for (let i = 0; i < startDayIndex; i++) {
            const pad = document.createElement('div');
            pad.style.visibility = 'hidden';
            gridElement.appendChild(pad);
        }

        for (let i = 1; i <= numDays; i++) {
            const currentDate = new Date(year, month, i);
            const dateStr = formatDate(currentDate);
            const isCompleted = habit.completedDates.includes(dateStr);
            const isFuture = isFutureDate(currentDate);

            const dayBox = document.createElement('div');
            dayBox.className = `monthly-day-box ${isCompleted ? 'completed' : ''} ${isFuture ? 'future' : ''}`;
            dayBox.title = `${monthNames[month]} ${i}, ${year}`;
            
            if (!isFuture) {
                dayBox.addEventListener('click', () => {
                    toggleCompletion(habit.id, dateStr);
                });
            }

            gridElement.appendChild(dayBox);
        }

        gridLayout.appendChild(card);
    });

    container.appendChild(gridLayout);
}

// Calendar Tab 4: Overall Heatmap View
function renderInsightsOverallTab(container) {
    const today = new Date();
    const currentDay = today.getDay();
    const distanceToSunday = currentDay === 0 ? 0 : 7 - currentDay;
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + distanceToSunday);
    
    const totalDays = 364;
    const dates = [];
    for (let i = totalDays - 1; i >= 0; i--) {
        const d = new Date(endOfWeek);
        d.setDate(endOfWeek.getDate() - i);
        dates.push(d);
    }

    habits.forEach(habit => {
        const streak = calculateStreak(habit.completedDates);

        const card = document.createElement('div');
        card.className = 'overall-card';
        card.style.setProperty('--habit-theme-color', habit.color);
        card.style.setProperty('--habit-theme-bg', `${habit.color}15`);
        card.style.setProperty('--habit-theme-shadow', `${habit.color}40`);

        card.innerHTML = `
            <div class="weekly-card-header">
                <div class="weekly-card-info">
                    <div class="habit-icon-wrapper" style="width: 36px; height: 36px; font-size: 1.1rem; margin-right: 10px;">${habit.emoji}</div>
                    <div>
                        <h4 class="habit-name" style="font-size: 0.95rem; margin-bottom: 0;">${habit.name}</h4>
                        <span class="habit-streak" style="font-size: 0.75rem;">🔥 ${streak} Days</span>
                    </div>
                </div>
                <span class="weekly-card-schedule">Past Year Heatmap</span>
            </div>
            <div class="overall-heatmap-scroll">
                <div class="overall-heatmap-grid" id="heatmap-grid-${habit.id}"></div>
            </div>
        `;

        const gridElement = card.querySelector('.overall-heatmap-grid');

        dates.forEach(date => {
            const dateStr = formatDate(date);
            const isCompleted = habit.completedDates.includes(dateStr);
            const isFuture = isFutureDate(date);

            const dayElement = document.createElement('div');
            dayElement.className = `heatmap-day ${isCompleted ? 'completed' : ''} ${isFuture ? 'future' : ''}`;
            
            const options = { month: 'short', day: 'numeric', year: 'numeric' };
            dayElement.title = `${date.toLocaleDateString('en-US', options)} - ${isCompleted ? 'Completed' : 'Not completed'}`;

            if (!isFuture) {
                dayElement.addEventListener('click', () => {
                    toggleCompletion(habit.id, dateStr);
                });
            }

            gridElement.appendChild(dayElement);
        });

        container.appendChild(card);
        const scrollContainer = card.querySelector('.overall-heatmap-scroll');
        scrollContainer.scrollLeft = scrollContainer.scrollWidth;
    });
}

// Modal Form & Button handlers
const habitModal = document.getElementById('habit-modal');
const btnAddHabit = document.getElementById('btn-add-habit');
const btnCancel = document.getElementById('modal-cancel');
const btnClose = document.getElementById('modal-close');
const habitForm = document.getElementById('habit-form');
const emojiPicker = document.getElementById('emoji-picker');
const colorPicker = document.getElementById('color-picker');
const modalTitle = document.getElementById('modal-title');
const btnModalSubmit = document.getElementById('btn-modal-submit');

let selectedEmoji = '🚶';
let selectedColor = '#4CAF50';

// Trigger Create Habit Modal
btnAddHabit.addEventListener('click', () => {
    editingHabitId = null;
    modalTitle.textContent = "New Habit";
    btnModalSubmit.textContent = "Create Habit";
    
    habitModal.classList.add('active');
    
    document.getElementById('habit-name').value = '';
    resetModalSelections('🚶', '#4CAF50');
});

// Edit Button Click: Open pre-populated Modal
function openEditModal(habit) {
    editingHabitId = habit.id;
    modalTitle.textContent = "Edit Habit";
    btnModalSubmit.textContent = "Save Changes";
    
    habitModal.classList.add('active');
    
    document.getElementById('habit-name').value = habit.name;
    resetModalSelections(habit.emoji, habit.color);
}

function resetModalSelections(emoji, color) {
    document.querySelectorAll('.emoji-option').forEach(opt => {
        if (opt.dataset.emoji === emoji) {
            opt.classList.add('selected');
            selectedEmoji = emoji;
        } else {
            opt.classList.remove('selected');
        }
    });

    document.querySelectorAll('.color-option').forEach(opt => {
        if (opt.dataset.color.toLowerCase() === color.toLowerCase()) {
            opt.classList.add('selected');
            selectedColor = color;
        } else {
            opt.classList.remove('selected');
        }
    });
}

// Close Modal
function closeModal() {
    habitModal.classList.remove('active');
    editingHabitId = null;
}
btnCancel.addEventListener('click', closeModal);
btnClose.addEventListener('click', closeModal);

// Emoji Picker Selection
emojiPicker.addEventListener('click', (e) => {
    const option = e.target.closest('.emoji-option');
    if (!option) return;
    document.querySelectorAll('.emoji-option').forEach(opt => opt.classList.remove('selected'));
    option.classList.add('selected');
    selectedEmoji = option.dataset.emoji;
});

// Color Picker Selection
colorPicker.addEventListener('click', (e) => {
    const option = e.target.closest('.color-option');
    if (!option) return;
    document.querySelectorAll('.color-option').forEach(opt => opt.classList.remove('selected'));
    option.classList.add('selected');
    selectedColor = option.dataset.color;
});

// Modal Form Submit
habitForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('habit-name').value.trim();
    if (!name) return;

    if (editingHabitId) {
        updateHabit(editingHabitId, name, selectedEmoji, selectedColor);
    } else {
        addHabit(name, selectedEmoji, selectedColor);
    }
    closeModal();
});

// App Startup init
if (auth) {
    initTheme(); // Forces dark mode by default for login screen since currentUser is null initially

    // Setup Firebase Auth Observer
    onAuthStateChanged(auth, (user) => {
        if (user) {
            document.getElementById('page-auth').classList.remove('active');
            document.getElementById('page-dashboard').classList.add('active');
            setSessionQuote();
            startSyncingData(user);
        } else {
            if (unsubUser) { unsubUser(); unsubUser = null; }
            if (unsubHabits) { unsubHabits(); unsubHabits = null; }
            currentUser = null;
            habits = [];

            document.getElementById('page-dashboard').classList.remove('active');
            document.getElementById('page-calendar').classList.remove('active');
            document.getElementById('page-auth').classList.add('active');

            darkMode = true;
            document.body.classList.add('dark-mode');
            updateThemeIcons();
        }
    });
}
