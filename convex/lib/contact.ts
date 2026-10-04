import type { QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

/* What a company invoice prints for the person it names as its contact,
   read from that person's own personal space: their name and designation
   (the personal letterhead's, else Profile's "What you do"), their phone,
   and the email they sign in with. desk.load hands these to the desk with
   the company's people; a recurring draft copies them on itself. */
export async function contactOf(ctx: QueryCtx, userId: Id<"users">) {
  const u = await ctx.db.get(userId);
  const own = await ctx.db
    .query("businessSettings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.eq(q.field("teamId"), undefined))
    .first();
  return {
    id: String(userId),
    name: own?.ownerName || u?.name || u?.email?.split("@")[0] || "Member",
    title: own?.contactTitle || own?.occupation || "",
    email: u?.email ?? "",
    phone: own?.phone || "",
  };
}
