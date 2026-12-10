import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera um servidor Node autocontido para a imagem de produção do Docker.
  output: "standalone",
};

export default nextConfig;
