import type { Request, Response } from "express";
import asyncHandler from "../utils/asyncHandler";
import { getDashboardSummary } from "../services/dashboard.service";

export const getDashboardSummaryController = asyncHandler(
  async (_req: Request, res: Response) => {
    const summary = await getDashboardSummary();
    res.status(200).json({
      success: true,
      message: "Dashboard summary retrieved successfully",
      data: summary,
    });
  },
);
