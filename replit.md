# Solar Optimizer — Project Documentation

## Overview

Solar Optimizer is a commercial-grade, AI-powered solar panel monitoring and management platform. It provides real-time performance tracking across a 50-panel farm, predictive analytics, smart maintenance recommendations, and an integrated payment and enterprise booking flow.

**Target Users:** Homeowners, housing societies, commercial offices, and enterprises with rooftop solar installations in India.

---

## Application Architecture

### Frontend

- **Framework:** React 18 + TypeScript, built with Vite
- **UI Components:** shadcn/ui (Radix UI primitives) + Tailwind CSS
- **State Management:** TanStack Query (React Query v5) — all server data fetched and cached here
- **Routing:** Wouter — lightweight client-side router
- **Charting:** Recharts — all data visualizations
- **Icons:** Lucide React

### Backend

- **Runtime:** Node.js + Express.js (TypeScript via tsx)
- **Storage:** In-memory (MemStorage) — Map-based data structures, no database required
- **AI:** Google Gemini + Groq SDK for recommendations; AWS Lambda (SouryaNova-Brain) optional
- **IoT:** Wokwi simulator + Blynk IoT for sensor data (v1=voltage, v2=LDR, v3=dust)
- **Real-time:** WebSocket server for live sensor streaming

### Key Directories

```
client/src/
  pages/          ← All page components (one file per route)
  components/     ← Shared UI components (sidebar, charts, badges)
  contexts/       ← React contexts (auth, city)
  lib/            ← Utilities (queryClient, utils)

server/
  routes.ts       ← All API route definitions
  storage.ts      ← IStorage interface + MemStorage implementation
  ai-engine.ts    ← AI recommendation engine
  sensor-simulator.ts ← IoT sensor simulation
  wokwi-integration.ts ← Wokwi/Blynk connector

shared/
  schema.ts       ← Drizzle ORM schema + Zod validators (type source of truth)
```

---

## Page Routes

| Route | Page | Access |
|-------|------|--------|
| `/login` | Login | Public |
| `/signup` | Sign Up | Public |
| `/` | Dashboard | Protected |
| `/panels` | Solar Panels Grid | Protected |
| `/panels/:id` | Panel Detail | Protected |
| `/analytics` | Analytics & Forecasts | Protected |
| `/recommendations` | AI Recommendations | Protected |
| `/system-health` | System Health | Protected |
| `/cost-analysis` | Cost Analysis | Protected |
| `/reports` | Reports | Protected |
| `/settings` | Settings | Protected |
| `/payment` | Payment & Pricing | Protected |
| `/demo-booking` | Book a Site Assessment | Protected |

---

## API Routes

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Create account (name, email, password) |
| POST | `/api/auth/login` | Authenticate user, return token |
| GET | `/api/auth/me` | Get current user from Bearer token |
| POST | `/api/auth/logout` | Invalidate session token |

### Panels
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/panels` | All panels with current readings |
| GET | `/api/panels/:id` | Single panel detail |
| POST | `/api/panels` | Add panels (batch) |
| DELETE | `/api/panels/:id` | Remove a panel |
| DELETE | `/api/panels/reset` | Remove all panels |
| PATCH | `/api/panels/:id/rename` | Rename a panel |

### Sensors & Dashboard
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/sensors/latest` | Latest sensor reading |
| GET | `/api/dashboard/stats` | Aggregated dashboard statistics |
| GET | `/api/dashboard/history` | Historical readings (hours param) |
| GET | `/api/predictions` | AI forecasts |
| GET | `/api/recommendations` | Smart maintenance recommendations |
| PATCH | `/api/recommendations/:id/implement` | Mark a recommendation done |
| GET | `/api/alerts` | Active system alerts |
| POST | `/api/alerts/:id/dismiss` | Dismiss an alert |

### AI & AQI
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/aqi` | Air Quality Index for a city |
| POST | `/api/aqi/ai-explain` | AI explanation of AQI impact on panels |
| POST | `/api/ai/hf-advice` | HuggingFace Mistral advice |
| POST | `/api/ai/lambda-advice` | AWS Lambda (SouryaNova-Brain) advice |
| POST | `/api/ai/chat` | Groq-powered chat assistant |

---

## Authentication

- **Method:** Token-based (Bearer token in Authorization header)
- **Storage:** Token stored in `localStorage` on the client; server stores sessions in a `Map<token, userId>`
- **Password hashing:** SHA-256 with a static salt (server-side, `crypto` module)
- **Flow:** Register → token issued → stored in localStorage → all API calls include `Authorization: Bearer <token>` → `/api/auth/me` validates token on app load
- **Protected Routes:** All app routes except `/login` and `/signup` redirect to `/login` if no valid session

---

## Payment Tiers

| Plan | Price | Panels | Technology |
|------|-------|--------|------------|
| Essential | ₹2,000 | 2–4 | 550W Standard |
| Standard | ₹15,000 | 6–8 | 550W Standard |
| High Load | ₹30,000 | 10–12 | 550W N-Type TOPCon |
| Commercial | Custom | 14–20 | 550W N-Type TOPCon (enterprise quote) |

Commercial tier skips the payment form and routes to the demo booking flow for a free site assessment.

---

## External Integrations

| Service | Purpose | Env Variable |
|---------|---------|--------------|
| WAQI | Real-time AQI data | `WAQI_TOKEN` |
| HuggingFace | Mistral-7B AI recommendations | `HF_API_KEY` |
| Groq | Fast LLM chat responses | `GROQ_API_KEY` |
| Google Gemini | AI analytics | `GEMINI_API_KEY` |
| AWS Lambda | SouryaNova-Brain AI | `AWS_LAMBDA_URL` |
| OpenWeatherMap | Weather data | `WEATHER_API_KEY` |
| Blynk IoT | Hardware sensor data | `BLYNK_TOKEN` |

---

## User Preferences

- Communication style: Simple, everyday language
- Prices in Indian Rupees (₹)
- Default city context: Delhi (AQI, weather)

---

## Planned Improvements

1. **Persistent database** — migrate from in-memory to PostgreSQL (Drizzle schema already defined)
2. **Email verification** on signup
3. **Role-based access** — admin vs. viewer
4. **Mobile app** — React Native companion for on-site alerts
5. **PDF reports** — downloadable energy reports per time period
6. **Webhook alerts** — push notifications for critical panel failures
7. **Multi-site support** — manage multiple solar farms under one account
