import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongodb", "exceljs", "bcryptjs"],
  devIndicators: false,
};

export default nextConfig;
