// Every technology the profile can show: label, group, simple-icons slug, and
// how to detect it from a repo's dependency names, dependency files or languages.
export const GROUPS = {
  lang: "languages",
  fe: "frontend",
  motion: "3d & motion",
  be: "backend",
  infra: "devops",
  ai: "ai",
};

const t = (label, group, icon, deps = [], extra = {}) => ({ label, group, icon, deps, ...extra });

export const TECH = {
  typescript: t("TypeScript", "lang", "typescript", [], { lang: "TypeScript" }),
  javascript: t("JavaScript", "lang", "javascript", [], { lang: "JavaScript" }),
  python: t("Python", "lang", "python", [], { lang: "Python" }),
  rust: t("Rust", "lang", "rust", [], { lang: "Rust" }),
  go: t("Go", "lang", "go", [], { lang: "Go" }),

  react: t("React", "fe", "react", ["react"]),
  nextjs: t("Next.js", "fe", "nextdotjs", ["next"]),
  vue: t("Vue", "fe", "vuedotjs", ["vue"]),
  nuxt: t("Nuxt", "fe", "nuxt", ["nuxt"]),
  angular: t("Angular", "fe", "angular", ["@angular/core"]),
  vite: t("Vite", "fe", "vite", ["vite"]),
  tailwind: t("Tailwind", "fe", "tailwindcss", ["tailwindcss"]),
  shadcn: t("shadcn/ui", "fe", "shadcnui", ["shadcn", "class-variance-authority"]),
  radix: t("Radix UI", "fe", "radixui", [/^@radix-ui\//]),
  mui: t("MUI", "fe", "mui", ["@mui/material"]),
  redux: t("Redux", "fe", "redux", ["@reduxjs/toolkit", "redux"]),
  zustand: t("Zustand", "fe", null, ["zustand"]),
  tanstack: t("TanStack Query", "fe", "reactquery", ["@tanstack/react-query"]),
  ngrx: t("NgRx", "fe", "ngrx", [/^@ngrx\//]),
  zod: t("Zod", "fe", "zod", ["zod"]),
  pwa: t("PWA", "fe", "pwa", ["vite-plugin-pwa", "workbox-window"]),

  threejs: t("Three.js", "motion", "threedotjs", ["three"]),
  r3f: t("R3F", "motion", null, ["@react-three/fiber"]),
  gsap: t("GSAP", "motion", "gsap", ["gsap"]),
  framer: t("Motion", "motion", "framer", ["framer-motion", "motion"]),
  pixi: t("PixiJS", "motion", null, ["pixi.js"]),
  d3: t("D3", "motion", "d3", ["d3"]),
  tonejs: t("Tone.js", "motion", null, ["tone"]),
  remotion: t("Remotion", "motion", "remotion", ["remotion"]),
  blender: t("Blender", "motion", "blender"),

  node: t("Node.js", "be", "nodedotjs", ["@nestjs/core", "express", "serverless", "ts-node"]),
  nestjs: t("NestJS", "be", "nestjs", ["@nestjs/core"]),
  fastapi: t("FastAPI", "be", "fastapi", ["fastapi"]),
  sqlalchemy: t("SQLAlchemy", "be", "sqlalchemy", ["sqlalchemy"]),
  pydantic: t("Pydantic", "be", "pydantic", ["pydantic"]),
  prisma: t("Prisma", "be", "prisma", ["prisma", "@prisma/client"]),
  typeorm: t("TypeORM", "be", "typeorm", ["typeorm"]),
  shopify: t("Shopify", "be", "shopify"),

  postgres: t("PostgreSQL", "be", "postgresql", ["pg", "asyncpg", "psycopg2-binary", "psycopg"], { lang: "PLpgSQL" }),
  supabase: t("Supabase", "be", "supabase", ["@supabase/supabase-js"], { file: /supabase\/config\.toml$/ }),
  redis: t("Redis", "be", "redis", ["redis", "ioredis", "cache-manager-redis-store"]),
  sqlite: t("SQLite", "be", "sqlite", ["aiosqlite", "better-sqlite3"]),
  dynamodb: t("DynamoDB", "be", "amazondynamodb", ["@aws-sdk/client-dynamodb"]),
  sanity: t("Sanity", "be", "sanity", ["sanity", "next-sanity"]),

  docker: t("Docker", "infra", "docker", [], { file: /(^|\/)(Dockerfile|docker-compose[^/]*\.ya?ml)$/ }),
  vercel: t("Vercel", "infra", "vercel", ["@vercel/analytics"], { file: /(^|\/)vercel\.json$/ }),
  cloudflare: t("Cloudflare", "infra", "cloudflare", ["wrangler", "@opennextjs/cloudflare"]),
  aws: t("AWS", "infra", "amazonwebservices", [/^@aws-sdk\//, "boto3"]),
  ghactions: t("GH Actions", "infra", "githubactions", [], { file: /^\.github\/workflows\// }),
  playwright: t("Playwright", "infra", "playwright", ["playwright", "@playwright/test"]),
  jest: t("Jest", "infra", "jest", ["jest"]),
  pytest: t("pytest", "infra", "pytest", ["pytest"]),

  tauri: t("Tauri", "fe", "tauri", ["@tauri-apps/api"]),
  egui: t("egui", "fe", "egui", ["eframe", "egui"]),

  openai: t("OpenAI", "ai", "openai", ["openai"]),
  gemini: t("Gemini", "ai", "googlegemini", ["google-genai", "@google/genai"]),
  groq: t("Groq", "ai", null, ["groq"]),
  comfyui: t("ComfyUI", "ai", null),
  claude: t("Claude Code", "ai", "claude", [], { file: /(^|\/)CLAUDE\.md$/ }),
  codex: t("Codex", "ai", null, [], { mono: "Cx" }),
  antigravity: t("Antigravity", "ai", null, [], { mono: "Ag" }),
  grok: t("Grok", "ai", null, [], { mono: "Gk" }),
  claudeapi: t("Claude API", "ai", "anthropic", ["@anthropic-ai/sdk", "anthropic"]),
  mcp: t("MCP", "ai", "modelcontextprotocol", ["@modelcontextprotocol/sdk", "mcp", "fastmcp"]),
  higgsfield: t("Higgsfield", "ai", null),
  tripo: t("Tripo 3D", "ai", null),
};

export function detectFromDeps(names, files, langs) {
  const found = new Set();
  for (const [id, tech] of Object.entries(TECH)) {
    const depHit = tech.deps.some((d) => (d instanceof RegExp ? [...names].some((n) => d.test(n)) : names.has(d)));
    const fileHit = tech.file && files.some((f) => tech.file.test(f));
    const langHit = tech.lang && langs.includes(tech.lang);
    if (depHit || fileHit || langHit) found.add(id);
  }
  // "motion" is also a dependency name of Framer Motion's successor; "tone" may collide
  // with unrelated Python packages, so only count it in JS projects.
  if (found.has("tonejs") && !names.has("@tonejs/midi") && !langs.includes("TypeScript") && !langs.includes("JavaScript")) found.delete("tonejs");
  return found;
}
