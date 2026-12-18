# 🚀 PromiseKeeper AI
### Intelligent Customer Support & Promise Tracking Platform

PromiseKeeper AI is an AI-powered customer support and commitment management platform designed to improve customer experience, track promises, monitor resolutions, and provide intelligent operational insights.

## 🌟 Project Overview

PromiseKeeper AI helps organizations manage customer support conversations and ensure that customer commitments are tracked and fulfilled.

The platform combines AI-powered assistance, customer support workflows, promise tracking, and operational intelligence in one unified dashboard.

## ✨ Key Features

- **Executive Overview:** Monitor important business KPIs, customer activity, and performance.
- **Customer Support Workspace:** Manage customer conversations and generate AI-assisted responses.
- **Promise Tracker:** Track commitments, deadlines, pending promises, and overdue tasks.
- **AI Memory Center:** Organize customer-related memories and generate useful insights.
- **Operations Intelligence:** Monitor operational bottlenecks and resolution performance.
- **Settings:** Manage application preferences and configurations.

## 🛠️ Technology Stack

**Frontend**
- React 19
- TypeScript
- Vite
- Tailwind CSS
- Three.js

**Backend**
- Node.js
- Express.js
- Google Gemini API
- Google GenAI SDK

**Storage**
- Browser LocalStorage for demo application records.

## 📁 Project Structure

```text
PromiseKeeper-AI/
├── src/
│   ├── components/
│   ├── utils/
│   └── App.tsx
├── server.ts
├── package.json
├── vite.config.ts
├── vercel.json
├── render.yaml
├── .env.example
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/madalayashasri-76/promisekeeper-ai.git
```

### 2. Open the project

```bash
cd promisekeeper-ai
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file using `.env.example` as a reference.

Configure the required Gemini API key:

```env
GEMINI_API_KEY=your_api_key
```

Never publish your actual API key.

### 5. Run the production build

```bash
npm run build
```

### 6. Start the application

```bash
npm start
```

## 🚀 Deployment

The application is prepared for deployment using:

- **Render:** Node.js and Express backend hosting.
- **Vercel:** React and Vite frontend hosting.

Configure environment variables and connect the frontend API URL to the deployed backend.

## 🔐 Data and Security

- API credentials should be stored securely in environment variables.
- Demo records are stored in browser LocalStorage.
- The application includes synthetic demo data and fallback behavior when the Gemini API key is unavailable.
- Shared multi-user persistent storage requires a future database integration.

## 🎯 Project Goal

Our goal is to make customer support more intelligent, transparent, and reliable by ensuring that every customer commitment is visible, measurable, and trackable.

## 👩‍💻 Project

**PromiseKeeper AI**

Built as an AI-powered customer support and promise tracking solution.

