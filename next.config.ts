import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pdf-parse", "@react-pdf/renderer", "pdfkit", "bcryptjs"],
};

export default nextConfig;
