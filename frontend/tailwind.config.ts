import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#0d1117",
          50: "#151a24",
          100: "#1a2030",
          200: "#1f2738",
          300: "#262e42",
          400: "#2d374f",
        },
        amber: {
          DEFAULT: "#f0a500",
          50: "rgba(240,165,0,0.06)",
          100: "rgba(240,165,0,0.12)",
          200: "rgba(240,165,0,0.2)",
          300: "rgba(240,165,0,0.35)",
          400: "#e89800",
          500: "#f0a500",
          600: "#f5b830",
          700: "#f8ca55",
        },
        steel: {
          DEFAULT: "#5b8def",
          50: "rgba(91,141,239,0.08)",
          100: "rgba(91,141,239,0.15)",
          200: "rgba(91,141,239,0.25)",
          400: "#4a7de0",
          500: "#5b8def",
          600: "#7ba3f3",
        },
        emerald: {
          DEFAULT: "#10b981",
          dim: "rgba(16,185,129,0.12)",
          glow: "rgba(16,185,129,0.3)",
        },
        ruby: {
          DEFAULT: "#ef4444",
          dim: "rgba(239,68,68,0.1)",
          glow: "rgba(239,68,68,0.25)",
        },
      },
      fontFamily: {
        display: ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', "sans-serif"],
        body: ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', "sans-serif"],
        mono: ['"JetBrains Mono"', '"SF Mono"', '"Cascadia Code"', "monospace"],
      },
      boxShadow: {
        glow: "0 0 20px -6px rgba(240,165,0,0.25)",
        "glow-sm": "0 0 10px -3px rgba(240,165,0,0.15)",
        "glow-lg": "0 0 40px -12px rgba(240,165,0,0.35)",
        "glow-emerald": "0 0 20px -6px rgba(16,185,129,0.25)",
        "glow-steel": "0 0 20px -6px rgba(91,141,239,0.25)",
        "inner-glow": "inset 0 1px 0 0 rgba(255,255,255,0.03)",
        card: "0 1px 2px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.3)",
        elevated: "0 4px 16px rgba(0,0,0,0.6), 0 2px 6px rgba(0,0,0,0.4)",
        "control-bar": "0 8px 32px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.5)",
      },
      backgroundImage: {
        "noise-pattern": "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.02'/%3E%3C/svg%3E\")",
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "cockpit-gradient": "linear-gradient(180deg, #0f141e 0%, #0d1117 50%, #0c1019 100%)",
        "card-gradient": "linear-gradient(160deg, rgba(24,29,40,0.8) 0%, rgba(18,23,34,0.95) 100%)",
        "ambient-strip": "linear-gradient(90deg, transparent 0%, rgba(240,165,0,0.05) 50%, transparent 100%)",
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-out forwards",
        "slide-up": "slideUp 0.35s ease-out forwards",
        "slide-in-right": "slideInRight 0.3s ease-out forwards",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "pulse-ring": "pulseRing 2s ease-in-out infinite",
        "glow-pulse": "glowPulse 2.5s ease-in-out infinite",
        "gauge-rise": "gaugeRise 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        "shimmer": "shimmer 3.5s ease-in-out infinite",
        "ambient-drift": "ambientDrift 10s ease-in-out infinite",
        "scale-in": "scaleIn 0.25s ease-out forwards",
        "float": "float 6s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideInRight: {
          "0%": { opacity: "0", transform: "translateX(20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        glowPulse: {
          "0%, 100%": { boxShadow: "0 0 8px -2px rgba(240,165,0,0.15)" },
          "50%": { boxShadow: "0 0 20px -2px rgba(240,165,0,0.4)" },
        },
        gaugeRise: {
          "0%": { transform: "scaleX(0)", opacity: "0.3" },
          "100%": { transform: "scaleX(1)", opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
        ambientDrift: {
          "0%, 100%": { opacity: "0.02" },
          "50%": { opacity: "0.05" },
        },
        pulseRing: {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(16,185,129,0.4)" },
          "50%": { boxShadow: "0 0 0 10px rgba(16,185,129,0)" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.95)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
      transitionTimingFunction: {
        "out-expo": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
