import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import userService from "./user.service.ts";

const userRoleSchema = z.enum(["user", "operator", "admin"]);

const listUsersQuerySchema = z.object({
  search: z.string().trim().optional(),
  role: userRoleSchema.optional(),
});

const updateUserRoleBodySchema = z.object({
  role: userRoleSchema,
});

// GET /api/v1/users — সব ইউজারের তালিকা রিটার্ন করে (অপশনাল search ও role ফিল্টারসহ)
const getAllUsers = async (req: Request, res: Response): Promise<void> => {
  const parsedQuery = listUsersQuerySchema.safeParse({
    search:
      typeof req.query.search === "string" && req.query.search.trim().length > 0
        ? req.query.search
        : undefined,
    role:
      typeof req.query.role === "string" && req.query.role.trim().length > 0
        ? req.query.role
        : undefined,
  });

  if (!parsedQuery.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid user filter parameters.",
        details: parsedQuery.error.flatten().fieldErrors,
      },
    });
    return;
  }

  try {
    const users = await userService.loadAllUsers(parsedQuery.data);
    res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    console.error("Failed to fetch users:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to load users from database.",
      },
    });
  }
};

// PATCH /api/v1/users/:id/role — নির্দিষ্ট ইউজারের রোল ("user" | "operator" | "admin") আপডেট করে
const updateUserRole = async (req: Request, res: Response): Promise<void> => {
  const rawId = req.params.id;
  const userId = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!userId || !ObjectId.isValid(userId)) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_USER_ID",
        message: "A valid MongoDB user ID is required.",
      },
    });
    return;
  }

  const parsedBody = updateUserRoleBodySchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Role must be one of: user, operator, admin.",
        details: parsedBody.error.flatten().fieldErrors,
      },
    });
    return;
  }

  try {
    const updatedUser = await userService.updateUserRole(
      userId,
      parsedBody.data.role
    );

    if (!updatedUser) {
      res.status(404).json({
        success: false,
        error: {
          code: "USER_NOT_FOUND",
          message: "No user found with the provided ID.",
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: updatedUser,
    });
  } catch (error) {
    console.error("Failed to update user role:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Failed to update user role.",
      },
    });
  }
};

export default {
  getAllUsers,
  updateUserRole,
};
