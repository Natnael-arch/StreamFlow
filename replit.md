# StreamFlow

## Overview

StreamFlow is a pay-per-second livestreaming payment platform built on the Movement blockchain. The application enables viewers to pay creators in real-time micropayments using the x402 protocol. Viewers connect their wallets via Privy embedded wallets and pay a configurable rate per second while watching livestreams.

The core workflow:
1. Viewer starts watching → payment session opens
2. Real-time cost accumulates per second
3. Viewer stops watching → session settles with total payment calculated

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style)
- **Build Tool**: Vite with custom development plugins for Replit
- **Design System**: Custom CSS variables for theming with light/dark mode support

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript with ES modules
- **API Pattern**: RESTful JSON endpoints under `/api` prefix
- **Session Endpoints**:
  - `POST /api/session/start` - Opens payment session with viewer/creator addresses and rate
  - `POST /api/session/stop` - Closes session, calculates total time and payment
  - `GET /api/session/:id` - Retrieves session details
  - `GET /api/sessions` - Lists all sessions

### Data Storage
- **Session Storage**: In-memory Map for development (sessionStore.ts)
- **Database Schema**: Drizzle ORM configured for PostgreSQL (ready for production use)
- **Schema Location**: `shared/schema.ts` contains both database tables and TypeScript interfaces

### Payment Integration (x402 Protocol)
- **Location**: `server/x402.ts` and `client/src/hooks/use-x402.ts`
- **Protocol Flow**:
  1. Client calls `POST /api/session/:id/settle` without payment header
  2. Server returns HTTP 402 with `PaymentRequirements` JSON
  3. Client generates payment header (demo or signed)
  4. Client retries with `X-PAYMENT` header
  5. Server verifies payment and returns transaction hash
- **Settle Endpoint**: `POST /api/session/:sessionId/settle`
- **Functions**:
  - `openX402Session()` - Creates payment channel between viewer and creator
  - `settleX402Session()` - Finalizes payment with calculated total
  - `createPaymentRequirements()` - Generates 402 response payload
  - `verifyPaymentHeader()` - Validates payment header with facilitator
- **Frontend Hook**: `useX402()` - Handles 402 flow automatically

### Environment Variables for x402
- `MOVEMENT_PAY_TO` - Wallet address to receive payments (production)
- `PLATFORM_PRIVATE_KEY` - Server signing key (production)
- `MOVEMENT_NETWORK` - Blockchain network (default: movement-testnet)
- `MOVEMENT_FACILITATOR_URL` - x402 facilitator URL
- `X402_ACCEPT_DEMO_PAYMENTS=true` - Accept demo payments in dev (for testing)
- `VITE_USE_MOCK_WALLET=true` - Use mock wallet instead of Privy (for testing)

### Project Structure
```
client/           # React frontend
  src/
    components/ui/  # shadcn/ui components
    pages/          # Route components
    hooks/          # Custom React hooks
    lib/            # Utilities and query client
server/           # Express backend
  index.ts        # Server entry point
  routes.ts       # API route handlers
  sessionStore.ts # In-memory session storage
  x402.ts         # Payment protocol integration
  storage.ts      # User storage interface
shared/           # Shared TypeScript types
  schema.ts       # Database schema and API types
```

### Build Configuration
- **Development**: `tsx` for running TypeScript directly
- **Production Build**: esbuild for server, Vite for client
- **Output**: Server bundles to `dist/index.cjs`, client to `dist/public`

## External Dependencies

### Blockchain & Payments
- **x402 Protocol**: Movement blockchain micropayment protocol (placeholder integration)
- **Reference**: github.com/Rahat-ch/movement-x402

### Authentication
- **Privy**: Embedded wallet provider for Web3 authentication (frontend integration expected)
- **Wallet Addresses**: Backend is wallet-agnostic, expects addresses from frontend

### Database
- **PostgreSQL**: Production database via Drizzle ORM
- **Drizzle Kit**: Database migrations and schema push
- **Connection**: Requires `DATABASE_URL` environment variable

### UI Components
- **Radix UI**: Headless component primitives (dialogs, dropdowns, tooltips, etc.)
- **shadcn/ui**: Pre-styled component library built on Radix
- **Lucide**: Icon library

### Fonts
- **Inter**: Primary UI font
- **JetBrains Mono / Fira Code / Geist Mono**: Monospace fonts for payment amounts and code