import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { generatePreliminaryAssessment } from "./assessment";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  assessment: router({
    preliminary: publicProcedure
      .input(z.object({
        animal: z.string().min(2).max(50),
        symptoms: z.string().max(1200).default(""),
        urgencyHint: z.enum(["HIGH", "MEDIUM", "LOW"]).optional(),
        location: z.string().max(160).optional(),
        image: z.object({
          data: z.string().min(8).max(8_000_000),
          mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        }).optional(),
      }))
      .mutation(({ input }) => generatePreliminaryAssessment(input)),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
