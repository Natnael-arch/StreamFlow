import type { Express } from "express";
import { createServer, type Server } from "http";
import { sessionStore } from "./sessionStore";
import { openX402Session, settleX402Session, isValidWalletAddress } from "./x402";
import { startSessionSchema, stopSessionSchema } from "@shared/schema";
import type {
  StartSessionRequest,
  StartSessionResponse,
  StopSessionRequest,
  StopSessionResponse,
  GetSessionResponse,
  GetAllSessionsResponse,
} from "@shared/schema";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  /**
   * POST /api/session/start
   * 
   * Opens a new streaming payment session.
   * Called when a viewer starts watching a creator's livestream.
   * 
   * Request Body:
   * - viewerAddress: string - Viewer's wallet address (from Privy embedded wallet)
   * - creatorAddress: string - Creator's wallet address
   * - ratePerSecond: number - Payment rate in MOVE tokens per second
   * 
   * Response:
   * - sessionId: string - Unique session identifier
   * - message: string - Status message
   */
  app.post("/api/session/start", async (req, res) => {
    console.log("[API] POST /api/session/start - Request received");
    console.log("[API] Request body:", JSON.stringify(req.body, null, 2));

    try {
      // Validate request body
      const parseResult = startSessionSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        console.log("[API] Validation error:", parseResult.error.errors);
        return res.status(400).json({
          error: "Invalid request body",
          details: parseResult.error.errors,
        });
      }

      const { viewerAddress, creatorAddress, ratePerSecond }: StartSessionRequest = parseResult.data;

      // Validate wallet addresses
      if (!isValidWalletAddress(viewerAddress)) {
        console.log("[API] Invalid viewer address:", viewerAddress);
        return res.status(400).json({
          error: "Invalid viewer wallet address",
        });
      }

      if (!isValidWalletAddress(creatorAddress)) {
        console.log("[API] Invalid creator address:", creatorAddress);
        return res.status(400).json({
          error: "Invalid creator wallet address",
        });
      }

      // Check if viewer already has an active session with this creator
      const existingSessions = sessionStore.getActiveSessionsForViewer(viewerAddress);
      const duplicateSession = existingSessions.find(
        s => s.creatorAddress === creatorAddress
      );
      
      if (duplicateSession) {
        console.log("[API] Duplicate session found:", duplicateSession.sessionId);
        return res.status(409).json({
          error: "Active session already exists with this creator",
          sessionId: duplicateSession.sessionId,
        });
      }

      // Open x402 payment session
      const x402Result = await openX402Session(viewerAddress, creatorAddress, ratePerSecond);
      
      if (!x402Result.success) {
        console.log("[API] Failed to open x402 session");
        return res.status(500).json({
          error: "Failed to open payment session",
        });
      }

      // Store session in memory
      const session = sessionStore.createSession(
        x402Result.sessionId,
        viewerAddress,
        creatorAddress,
        ratePerSecond
      );

      console.log("[API] Session started successfully:", session.sessionId);

      const response: StartSessionResponse = {
        sessionId: session.sessionId,
        message: "Payment session started successfully",
      };

      return res.status(201).json(response);
    } catch (error) {
      console.error("[API] Error starting session:", error);
      return res.status(500).json({
        error: "Internal server error",
      });
    }
  });

  /**
   * POST /api/session/stop
   * 
   * Stops an active streaming payment session and settles the payment.
   * Called when a viewer stops watching or leaves the stream.
   * 
   * Request Body:
   * - sessionId: string - The session ID to stop
   * 
   * Response:
   * - sessionId: string - The stopped session ID
   * - totalSeconds: number - Total viewing duration in seconds
   * - totalPaid: number - Total amount paid in MOVE tokens
   * - txHash: string | null - Settlement transaction hash
   * - message: string - Status message
   */
  app.post("/api/session/stop", async (req, res) => {
    console.log("[API] POST /api/session/stop - Request received");
    console.log("[API] Request body:", JSON.stringify(req.body, null, 2));

    try {
      // Validate request body
      const parseResult = stopSessionSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        console.log("[API] Validation error:", parseResult.error.errors);
        return res.status(400).json({
          error: "Invalid request body",
          details: parseResult.error.errors,
        });
      }

      const { sessionId }: StopSessionRequest = parseResult.data;

      // Get session
      const existingSession = sessionStore.getSession(sessionId);
      
      if (!existingSession) {
        console.log("[API] Session not found:", sessionId);
        return res.status(404).json({
          error: "Session not found",
        });
      }

      if (existingSession.status !== "active") {
        console.log("[API] Session already stopped:", sessionId);
        return res.status(400).json({
          error: "Session is not active",
          status: existingSession.status,
        });
      }

      // Stop the session and calculate totals
      const stoppedSession = sessionStore.stopSession(sessionId);
      
      if (!stoppedSession) {
        console.log("[API] Failed to stop session:", sessionId);
        return res.status(500).json({
          error: "Failed to stop session",
        });
      }

      // Settle the x402 payment
      const settlementResult = await settleX402Session(
        sessionId,
        stoppedSession.totalPaid
      );

      if (settlementResult.success) {
        // Update session with transaction hash
        sessionStore.settleSession(sessionId, settlementResult.txHash);
      }

      console.log("[API] Session stopped and settled:", sessionId);

      const response: StopSessionResponse = {
        sessionId: stoppedSession.sessionId,
        totalSeconds: stoppedSession.totalSeconds,
        totalPaid: stoppedSession.totalPaid,
        txHash: settlementResult.success ? settlementResult.txHash : null,
        message: settlementResult.success 
          ? "Session stopped and payment settled successfully"
          : "Session stopped but payment settlement pending",
      };

      return res.status(200).json(response);
    } catch (error) {
      console.error("[API] Error stopping session:", error);
      return res.status(500).json({
        error: "Internal server error",
      });
    }
  });

  /**
   * GET /api/session/:sessionId
   * 
   * Retrieves details of a specific session.
   */
  app.get("/api/session/:sessionId", (req, res) => {
    const { sessionId } = req.params;
    console.log("[API] GET /api/session/:sessionId -", sessionId);

    const session = sessionStore.getSession(sessionId);

    if (!session) {
      return res.status(404).json({
        session: null,
        message: "Session not found",
      } as GetSessionResponse);
    }

    // If session is active, calculate current cost
    if (session.status === "active") {
      const currentCost = sessionStore.calculateCurrentCost(sessionId);
      if (currentCost) {
        session.totalSeconds = currentCost.seconds;
        session.totalPaid = currentCost.cost;
      }
    }

    return res.status(200).json({
      session,
      message: "Session retrieved successfully",
    } as GetSessionResponse);
  });

  /**
   * GET /api/sessions
   * 
   * Retrieves all sessions, optionally filtered by viewer or creator address.
   * Query params: viewerAddress, creatorAddress, status
   */
  app.get("/api/sessions", (req, res) => {
    console.log("[API] GET /api/sessions");
    
    const { viewerAddress, creatorAddress, status } = req.query;

    const sessions = sessionStore.getAllSessions({
      viewerAddress: viewerAddress as string | undefined,
      creatorAddress: creatorAddress as string | undefined,
      status: status as "active" | "stopped" | "settled" | undefined,
    });

    // Calculate current costs for active sessions
    const enrichedSessions = sessions.map(session => {
      if (session.status === "active") {
        const currentCost = sessionStore.calculateCurrentCost(session.sessionId);
        if (currentCost) {
          return {
            ...session,
            totalSeconds: currentCost.seconds,
            totalPaid: currentCost.cost,
          };
        }
      }
      return session;
    });

    return res.status(200).json({
      sessions: enrichedSessions,
      message: `Retrieved ${enrichedSessions.length} session(s)`,
    } as GetAllSessionsResponse);
  });

  /**
   * GET /api/session/:sessionId/cost
   * 
   * Gets the current running cost of an active session.
   * Useful for real-time cost display on the frontend.
   */
  app.get("/api/session/:sessionId/cost", (req, res) => {
    const { sessionId } = req.params;
    
    const cost = sessionStore.calculateCurrentCost(sessionId);
    
    if (!cost) {
      return res.status(404).json({
        error: "Session not found",
      });
    }

    return res.status(200).json({
      sessionId,
      seconds: cost.seconds,
      cost: cost.cost,
    });
  });

  /**
   * GET /api/stats
   * 
   * Gets overall session statistics.
   */
  app.get("/api/stats", (req, res) => {
    const stats = sessionStore.getStats();
    
    return res.status(200).json(stats);
  });

  return httpServer;
}
