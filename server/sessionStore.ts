/**
 * Session Store for StreamFlow
 * 
 * In-memory storage for payment sessions.
 * Uses a Map for O(1) lookups by session ID.
 * 
 * Note: This is suitable for development and hackathon demos.
 * For production, replace with a persistent database (PostgreSQL, Redis, etc.)
 */

import type { Session, SessionStatus } from "@shared/schema";

class SessionStore {
  private sessions: Map<string, Session>;

  constructor() {
    this.sessions = new Map();
    console.log("[SessionStore] Initialized in-memory session storage");
  }

  /**
   * Creates a new session and stores it
   */
  createSession(
    sessionId: string,
    viewerAddress: string,
    creatorAddress: string,
    ratePerSecond: number
  ): Session {
    const session: Session = {
      sessionId,
      viewerAddress,
      creatorAddress,
      ratePerSecond,
      startTime: Date.now(),
      endTime: null,
      totalSeconds: 0,
      totalPaid: 0,
      status: "active",
      txHash: null,
    };

    this.sessions.set(sessionId, session);
    console.log(`[SessionStore] Created session: ${sessionId}`);
    
    return session;
  }

  /**
   * Retrieves a session by ID
   */
  getSession(sessionId: string): Session | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Gets all sessions, optionally filtered by status or address
   */
  getAllSessions(filters?: {
    viewerAddress?: string;
    creatorAddress?: string;
    status?: SessionStatus;
  }): Session[] {
    let sessions = Array.from(this.sessions.values());

    if (filters) {
      if (filters.viewerAddress) {
        sessions = sessions.filter(s => s.viewerAddress === filters.viewerAddress);
      }
      if (filters.creatorAddress) {
        sessions = sessions.filter(s => s.creatorAddress === filters.creatorAddress);
      }
      if (filters.status) {
        sessions = sessions.filter(s => s.status === filters.status);
      }
    }

    // Sort by start time, most recent first
    return sessions.sort((a, b) => b.startTime - a.startTime);
  }

  /**
   * Gets all active sessions for a viewer
   */
  getActiveSessionsForViewer(viewerAddress: string): Session[] {
    return this.getAllSessions({ viewerAddress, status: "active" });
  }

  /**
   * Gets all sessions for a creator
   */
  getSessionsForCreator(creatorAddress: string): Session[] {
    return this.getAllSessions({ creatorAddress });
  }

  /**
   * Stops a session and calculates the final payment
   */
  stopSession(sessionId: string): Session | null {
    const session = this.sessions.get(sessionId);
    
    if (!session) {
      console.log(`[SessionStore] Session not found: ${sessionId}`);
      return null;
    }

    if (session.status !== "active") {
      console.log(`[SessionStore] Session already stopped: ${sessionId}`);
      return session;
    }

    const endTime = Date.now();
    const totalSeconds = Math.floor((endTime - session.startTime) / 1000);
    const totalPaid = totalSeconds * session.ratePerSecond;

    session.endTime = endTime;
    session.totalSeconds = totalSeconds;
    session.totalPaid = totalPaid;
    session.status = "stopped";

    this.sessions.set(sessionId, session);
    
    console.log(`[SessionStore] Stopped session: ${sessionId}`);
    console.log(`  - Duration: ${totalSeconds} seconds`);
    console.log(`  - Total Paid: ${totalPaid} MOVE`);

    return session;
  }

  /**
   * Marks a session as settled with transaction hash
   */
  settleSession(sessionId: string, txHash: string): Session | null {
    const session = this.sessions.get(sessionId);
    
    if (!session) {
      console.log(`[SessionStore] Session not found for settlement: ${sessionId}`);
      return null;
    }

    session.status = "settled";
    session.txHash = txHash;

    this.sessions.set(sessionId, session);
    
    console.log(`[SessionStore] Settled session: ${sessionId}`);
    console.log(`  - Transaction Hash: ${txHash}`);

    return session;
  }

  /**
   * Calculates the current cost of an active session
   */
  calculateCurrentCost(sessionId: string): { seconds: number; cost: number } | null {
    const session = this.sessions.get(sessionId);
    
    if (!session) {
      return null;
    }

    if (session.status !== "active") {
      return {
        seconds: session.totalSeconds,
        cost: session.totalPaid,
      };
    }

    const currentTime = Date.now();
    const seconds = Math.floor((currentTime - session.startTime) / 1000);
    const cost = seconds * session.ratePerSecond;

    return { seconds, cost };
  }

  /**
   * Gets session statistics
   */
  getStats(): {
    totalSessions: number;
    activeSessions: number;
    totalRevenue: number;
  } {
    const sessions = Array.from(this.sessions.values());
    
    return {
      totalSessions: sessions.length,
      activeSessions: sessions.filter(s => s.status === "active").length,
      totalRevenue: sessions.reduce((sum, s) => sum + s.totalPaid, 0),
    };
  }

  /**
   * Clears all sessions (for testing/development)
   */
  clear(): void {
    this.sessions.clear();
    console.log("[SessionStore] Cleared all sessions");
  }
}

// Export singleton instance
export const sessionStore = new SessionStore();
