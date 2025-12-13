import { sql } from "drizzle-orm";
import { pgTable, text, varchar, real, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema (keeping existing)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Session status enum
export type SessionStatus = "active" | "stopped" | "settled";

// Session interface for StreamFlow pay-per-second streaming
export interface Session {
  sessionId: string;
  viewerAddress: string;
  creatorAddress: string;
  ratePerSecond: number;
  startTime: number;
  endTime: number | null;
  totalSeconds: number;
  totalPaid: number;
  status: SessionStatus;
  txHash: string | null;
}

// API Request/Response types
export interface StartSessionRequest {
  viewerAddress: string;
  creatorAddress: string;
  ratePerSecond: number;
}

export interface StartSessionResponse {
  sessionId: string;
  message: string;
}

export interface StopSessionRequest {
  sessionId: string;
}

export interface StopSessionResponse {
  sessionId: string;
  totalSeconds: number;
  totalPaid: number;
  txHash: string | null;
  message: string;
}

export interface GetSessionResponse {
  session: Session | null;
  message: string;
}

export interface GetAllSessionsResponse {
  sessions: Session[];
  message: string;
}

// x402 Integration types
export interface X402OpenSessionResult {
  sessionId: string;
  success: boolean;
}

export interface X402SettleSessionResult {
  success: boolean;
  txHash: string;
  settledAmount: number;
}

// Zod schemas for request validation
export const startSessionSchema = z.object({
  viewerAddress: z.string().min(1, "Viewer address is required"),
  creatorAddress: z.string().min(1, "Creator address is required"),
  ratePerSecond: z.number().positive("Rate per second must be positive"),
});

export const stopSessionSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
});
