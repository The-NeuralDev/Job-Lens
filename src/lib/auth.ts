import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { prisma } from "@/lib/prisma";
import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider !== "github") return false;

      const email = user.email?.toLowerCase().trim();
      if (!email) return false;

      const ghProfile = (profile ?? {}) as Record<string, unknown>;
      const ghName =
        (typeof user.name === "string" && user.name.trim()) ||
        (typeof ghProfile.name === "string" && ghProfile.name.trim()) ||
        (typeof ghProfile.login === "string" && ghProfile.login.trim()) ||
        null;
      const ghUrl =
        typeof ghProfile.html_url === "string" ? ghProfile.html_url.trim() : "";
      const ghLocation =
        typeof ghProfile.location === "string" ? ghProfile.location.trim() : "";
      const ghBio =
        typeof ghProfile.bio === "string" ? ghProfile.bio.trim() : "";
      const ghBlog =
        typeof ghProfile.blog === "string" ? ghProfile.blog.trim() : "";
      const ghImage =
        (typeof user.image === "string" && user.image.trim()) ||
        (typeof ghProfile.avatar_url === "string" &&
          ghProfile.avatar_url.trim()) ||
        null;

      const syncedFields: string[] = ["email"];
      if (ghName) syncedFields.push("name");
      if (ghUrl) syncedFields.push("githubUrl");
      if (ghLocation) syncedFields.push("currentLocation");
      if (ghBio) syncedFields.push("bio");
      if (ghBlog) syncedFields.push("portfolioUrl");

      const dbUser = await prisma.user.upsert({
        where: { email },
        create: {
          email,
          name: ghName,
          image: ghImage,
        },
        update: {
          ...(ghName ? { name: ghName } : {}),
          ...(ghImage ? { image: ghImage } : {}),
        },
        select: { id: true, name: true, email: true, image: true },
      });

      const existingProfile = await prisma.accountProfile.findUnique({
        where: { userId: dbUser.id },
        select: {
          currentLocation: true,
          bio: true,
          portfolioUrl: true,
          githubUrl: true,
        },
      });

      await prisma.accountProfile.upsert({
        where: { userId: dbUser.id },
        create: {
          userId: dbUser.id,
          githubUrl: ghUrl || null,
          currentLocation: ghLocation || null,
          bio: ghBio || null,
          portfolioUrl: ghBlog || null,
          githubSyncedFields: syncedFields,
        },
        update: {
          ...(ghUrl && !existingProfile?.githubUrl
            ? { githubUrl: ghUrl }
            : {}),
          ...(ghLocation && !existingProfile?.currentLocation
            ? { currentLocation: ghLocation }
            : {}),
          ...(ghBio && !existingProfile?.bio ? { bio: ghBio } : {}),
          ...(ghBlog && !existingProfile?.portfolioUrl
            ? { portfolioUrl: ghBlog }
            : {}),
          githubSyncedFields: syncedFields,
        },
      });

      // Ensure NextAuth JWT receives the Prisma User ID (not GitHub's numeric ID)
      user.id = dbUser.id;
      user.name = dbUser.name;
      user.email = dbUser.email;
      return true;
    },
  },
});
