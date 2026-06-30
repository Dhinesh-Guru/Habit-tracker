# HabitFlow - Premium Habit Tracker

HabitFlow is a modern, responsive, 2-page web application designed to help you build consistency and shape your daily routine. It features full cross-device synchronization (PC and Mobile) powered by **Firebase Authentication** and **Cloud Firestore**, displaying your progress in beautiful calendar grids and GitHub-style contribution heatmaps.

---

## ✨ Features

- **📱 Fully Responsive Design**: Seamlessly transforms from a desktop viewport mockup into a full-height, full-width native experience on mobile screens.
- **🔒 Multi-User Accounts**: Safe signup and login screens with password validation rules (minimum 8 characters, at least 1 number or symbol).
- **⚡ Real-Time Cloud Sync**: Toggle a checkmark on your mobile phone and watch it update instantly on your computer screen without reloading, powered by Firestore active snapshot listeners.
- **🌓 Light & Dark Theme Toggle**: Features a premium HSL-tailored dark theme layout that automatically adapts to the login screen and remembers individual user preferences.
- **📅 4 Insightful Calendar Views**:
  - **Today**: Toggle completions for the current day with streak flame indicators.
  - **Weekly**: A Monday-to-Sunday interactive checklist layout for the current week.
  - **Monthly**: A calendar grid layout of the current month.
  - **Overall**: A horizontally scrollable 364-day contribution heatmap arranged by columns of weeks and rows of weekdays.
- **📝 Habit Editing & Management**: Inline options to edit emoji icons, change color highlights, or delete habits entirely.
- **💬 Daily Motivational Quotes**: Picks and caches a random quote from a curated discipline pool upon logging in.

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5, ES6 JavaScript, and Vanilla CSS (Glassmorphism & animations).
- **Backend Database**: Firebase Auth (Email/Password) and Cloud Firestore.

---

## 🚀 Getting Started

### 1. Configure Firebase Credentials
1. Duplicate the template file:
   - Rename `firebase-config.example.js` to `firebase-config.js`.
2. Go to the [Firebase Console](https://console.firebase.google.com/), create a project, and add a **Web App** `</>`.
3. Copy your app credentials and paste them inside **`firebase-config.js`**:
   ```javascript
   export const firebaseConfig = {
       apiKey: "YOUR_API_KEY",
       authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
       databaseURL: "https://YOUR_PROJECT_ID.firebaseio.com",
       projectId: "YOUR_PROJECT_ID",
       storageBucket: "YOUR_PROJECT_ID.appspot.com",
       messagingSenderId: "YOUR_SENDER_ID",
       appId: "YOUR_APP_ID"
   };
   ```

### 2. Configure Firebase Console Services
* **Enable Authentication**:
  - In the Firebase Console sidebar, go to **Build > Authentication > Sign-in method**.
  - Enable the **Email/Password** provider under *Native Providers*.
* **Enable Cloud Firestore**:
  - Go to **Build > Firestore Database** and click **Create database**.
  - Start in **Test Mode** (or update your rules in the *Rules* tab to allow users to read/write their own data):
    ```javascript
    rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /users/{userId}/{document=**} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }
      }
    }
    ```

### 3. Run Locally
Serve the directory using a simple local web server of your choice:
```bash
# Example using Python:
python -m http.server 8000
```
Open **`http://localhost:8000`** in your browser. You can log in using the preloaded mock account:
- **Username**: `demo`
- **Password**: `demo123!`
*(Logging in as `demo` for the first time registers the profile in Auth and automatically seeds the database withWalking, Coding, and Running history).*
